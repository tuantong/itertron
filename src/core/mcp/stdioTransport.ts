// src/core/mcp/stdioTransport.ts

import { spawn, type ChildProcess } from "node:child_process"
import type { MCPTransportDeps, JSONRPCMessage, McpStdioConfig } from "./types.js"

/**
 * Stdio transport for MCP servers.
 * Spawns a child process and communicates via stdin/stdout using JSON-RPC.
 */
export function createStdioTransport(config: McpStdioConfig): MCPTransportDeps {
  let child: ChildProcess | null = null
  let buffer = ""
  let onCloseHandler: (() => void) | null = null
  let onErrorHandler: ((error: Error) => void) | null = null

  // Pending requests waiting for responses
  const pending = new Map<
    string | number,
    { resolve: (msg: JSONRPCMessage) => void; reject: (err: Error) => void }
  >()

  function processBuffer() {
    // JSON-RPC messages are newline-delimited
    while (true) {
      const newlineIdx = buffer.indexOf("\n")
      if (newlineIdx === -1) break

      const line = buffer.slice(0, newlineIdx).trim()
      buffer = buffer.slice(newlineIdx + 1)

      if (!line) continue

      try {
        const msg = JSON.parse(line) as JSONRPCMessage
        if (msg.id != null && pending.has(msg.id)) {
          const { resolve } = pending.get(msg.id)!
          pending.delete(msg.id)
          resolve(msg)
        }
        // Notifications (no id) are ignored for now
      } catch {
        // Malformed line — skip
      }
    }
  }

  return {
    async connect() {
      const env = { ...process.env, ...config.env }
      child = spawn(config.command, config.args, {
        env,
        stdio: ["pipe", "pipe", "pipe"],
      })

      child.stdout!.setEncoding("utf-8")
      child.stdout!.on("data", (chunk: string) => {
        buffer += chunk
        processBuffer()
      })

      child.stderr!.on("data", (chunk: Buffer) => {
        // MCP servers may log to stderr — ignore unless debugging
        // Could forward to a logger if needed
      })

      child.on("close", () => {
        // Reject all pending requests
        for (const [, { reject }] of pending) {
          reject(new Error("MCP server process exited"))
        }
        pending.clear()
        onCloseHandler?.()
      })

      child.on("error", (err) => {
        onErrorHandler?.(err)
      })
    },

    async disconnect() {
      if (child) {
        child.kill("SIGTERM")
        child = null
      }
      for (const [, { reject }] of pending) {
        reject(new Error("Transport disconnected"))
      }
      pending.clear()
    },

    async send(message: JSONRPCMessage): Promise<JSONRPCMessage> {
      if (!child || !child.stdin) {
        throw new Error("Transport not connected")
      }

      return new Promise((resolve, reject) => {
        const timeoutMs = 30_000
        const timer = setTimeout(() => {
          if (message.id != null) pending.delete(message.id)
          reject(new Error(`MCP request timed out after ${timeoutMs}ms`))
        }, timeoutMs)

        if (message.id != null) {
          pending.set(message.id, {
            resolve: (msg) => {
              clearTimeout(timer)
              resolve(msg)
            },
            reject: (err) => {
              clearTimeout(timer)
              reject(err)
            },
          })
        }

        const payload = JSON.stringify(message) + "\n"
        child!.stdin!.write(payload, (err) => {
          if (err) {
            clearTimeout(timer)
            if (message.id != null) pending.delete(message.id)
            reject(err)
          }
          // For notifications (no id), resolve immediately after write
          if (message.id == null) {
            clearTimeout(timer)
            resolve({ jsonrpc: "2.0" })
          }
        })
      })
    },

    onClose(handler: () => void) {
      onCloseHandler = handler
    },

    onError(handler: (error: Error) => void) {
      onErrorHandler = handler
    },
  }
}
