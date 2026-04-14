import type { StreamMessage } from "../providers/types.js"
import type { ToolRegistry } from "../tools/registry.js"
import type { ToolUseContext } from "../tools/types.js"
import { checkPermission, type PermissionContext } from "../permissions/engine.js"

interface ToolCall {
  id: string
  name: string
  args: Record<string, unknown>
}

export interface ToolExecutionUpdate {
  toolUseId: string
  message: StreamMessage
  newMessages?: StreamMessage[]
}

export class StreamingToolExecutor {
  private queue: ToolCall[] = []
  private finalized = false
  private getPermissions: () => PermissionContext

  constructor(
    private registry: ToolRegistry,
    private ctx: ToolUseContext,
    permissions: PermissionContext | (() => PermissionContext),
    private bus?: { requestPermission: (tool: string, input: Record<string, unknown>, message: string) => Promise<"allow" | "deny"> },
  ) {
    this.getPermissions = typeof permissions === "function" ? permissions : () => permissions
  }

  addTool(call: ToolCall): void {
    this.queue.push(call)
  }

  finalize(): void {
    this.finalized = true
  }

  async *results(): AsyncGenerator<ToolExecutionUpdate> {
    const concurrent: ToolCall[] = []
    const sequential: ToolCall[] = []

    for (const call of this.queue) {
      const tool = this.registry.get(call.name)
      if (tool && tool.isConcurrencySafe(call.args)) {
        concurrent.push(call)
      } else {
        sequential.push(call)
      }
    }

    if (concurrent.length > 0) {
      const promises = concurrent.map((call) => this.executeTool(call))
      const results = await Promise.all(promises)
      for (const result of results) {
        yield result
      }
    }

    for (const call of sequential) {
      yield await this.executeTool(call)
    }
  }

  private async executeTool(call: ToolCall): Promise<ToolExecutionUpdate> {
    const tool = this.registry.get(call.name)

    if (!tool) {
      return {
        toolUseId: call.id,
        message: {
          role: "user",
          content: [{
            type: "tool_result",
            tool_use_id: call.id,
            content: `Error: Unknown tool "${call.name}"`,
            is_error: true,
          }],
        },
      }
    }

    const ruleContent =
      typeof call.args === "object" && call.args !== null
        ? Object.values(call.args).join(" ")
        : undefined

    const permResult = checkPermission(call.name, ruleContent, this.getPermissions())

    if (permResult.behavior === "deny") {
      return {
        toolUseId: call.id,
        message: {
          role: "user",
          content: [{
            type: "tool_result",
            tool_use_id: call.id,
            content: `Error: ${permResult.message}`,
            is_error: true,
          }],
        },
      }
    }

    if (permResult.behavior === "ask") {
      const decision = this.bus
        ? await this.bus.requestPermission(call.name, call.args, permResult.message!)
        : "deny"

      if (decision === "deny") {
        return {
          toolUseId: call.id,
          message: {
            role: "user",
            content: [{
              type: "tool_result",
              tool_use_id: call.id,
              content: `Error: Permission denied for tool "${call.name}"`,
              is_error: true,
            }],
          },
        }
      }
    }

    try {
      const result = await this.registry.execute(call.name, call.args, this.ctx)
      const resultContent =
        typeof result.data === "string" ? result.data : JSON.stringify(result.data)

      return {
        toolUseId: call.id,
        message: {
          role: "user",
          content: [{
            type: "tool_result",
            tool_use_id: call.id,
            content: resultContent,
          }],
        },
        newMessages: result.newMessages,
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return {
        toolUseId: call.id,
        message: {
          role: "user",
          content: [{
            type: "tool_result",
            tool_use_id: call.id,
            content: `Error: ${message}`,
            is_error: true,
          }],
        },
      }
    }
  }
}
