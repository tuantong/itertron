import { toJSONSchema } from "zod/v4"
import type { ToolDef } from "../../providers/types.js"
import { ToolExecutionError } from "../../utils/errors.js"
import type { Tool, ToolUseContext, ToolResult } from "./types.js"

export class ToolRegistry {
  private eager = new Map<string, Tool>()
  private deferred = new Map<string, Tool>()
  private aliases = new Map<string, string>()

  register(tool: Tool): void {
    const map = tool.shouldDefer ? this.deferred : this.eager
    map.set(tool.name, tool)
    if (tool.aliases) {
      for (const alias of tool.aliases) {
        this.aliases.set(alias, tool.name)
      }
    }
  }

  get(name: string): Tool | undefined {
    const canonical = this.aliases.get(name) ?? name
    return this.eager.get(canonical) ?? this.deferred.get(canonical)
  }

  has(name: string): boolean {
    const canonical = this.aliases.get(name) ?? name
    return this.eager.has(canonical) || this.deferred.has(canonical)
  }

  activate(name: string): boolean {
    const canonical = this.aliases.get(name) ?? name
    const tool = this.deferred.get(canonical)
    if (!tool) return false
    this.deferred.delete(canonical)
    tool.shouldDefer = false
    this.eager.set(canonical, tool)
    return true
  }

  definitions(): ToolDef[] {
    const defs: ToolDef[] = []
    for (const tool of this.eager.values()) {
      defs.push({
        name: tool.name,
        description: tool.description(),
        input_schema: toJSONSchema(tool.inputSchema) as Record<string, unknown>,
      })
    }
    return defs
  }

  deferredNames(): string[] {
    return Array.from(this.deferred.keys())
  }

  async execute(name: string, args: unknown, ctx: ToolUseContext): Promise<ToolResult> {
    const tool = this.get(name)
    if (!tool) {
      throw new ToolExecutionError(name, `Unknown tool "${name}"`)
    }

    const parsed = tool.inputSchema.parse(args)
    const result = await tool.call(parsed, ctx)

    // Truncate oversized output
    const serialized = JSON.stringify(result.data)
    if (serialized.length > tool.maxResultSizeChars) {
      const truncated = serialized.slice(0, tool.maxResultSizeChars)
      const notice = `\n... [output truncated at ${tool.maxResultSizeChars} chars]`
      return { ...result, data: truncated + notice }
    }

    return result
  }
}
