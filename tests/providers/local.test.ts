import { describe, it, expect, afterEach } from "vitest"
import http from "node:http"
import type { AddressInfo } from "node:net"
import { createLocalProvider } from "../../src/providers/local.js"

let server: http.Server | undefined

afterEach(() => {
  server?.close()
  server = undefined
})

async function serveDeltas(deltas: Record<string, unknown>[]): Promise<string> {
  server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/event-stream" })
    for (const delta of deltas) {
      const chunk = { id: "c", object: "chat.completion.chunk", created: 0, model: "m", choices: [{ index: 0, delta, finish_reason: null }] }
      res.write(`data: ${JSON.stringify(chunk)}\n\n`)
    }
    res.write("data: [DONE]\n\n")
    res.end()
  })
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve))
  return `http://127.0.0.1:${(server!.address() as AddressInfo).port}/v1`
}

async function thinkingText(baseURL: string): Promise<string> {
  const provider = createLocalProvider(baseURL)
  let text = ""
  for await (const event of provider.stream({ model: "local:m", system: "", messages: [], tools: [] })) {
    if (event.type === "thinking-delta") text += event.text
  }
  return text
}

describe("local provider reasoning", () => {
  it("reads the reasoning field", async () => {
    const url = await serveDeltas([{ reasoning: "a" }, { reasoning: "b" }, { content: "done" }])
    expect(await thinkingText(url)).toBe("ab")
  })

  it("reads the reasoning_content field (SGLang, vLLM, llama-server)", async () => {
    const url = await serveDeltas([{ reasoning_content: "x" }, { reasoning_content: "y" }, { content: "done" }])
    expect(await thinkingText(url)).toBe("xy")
  })
})
