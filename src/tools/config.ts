import { z } from "zod/v4"
import type { ToolUseContext, ToolResult } from "../core/tools/types.js"
import { getSetting, getSettingIds } from "../config/settings.js"
import { readJsoncConfig, patchJsoncConfig } from "../config/writer.js"
import * as path from "node:path"

const inputSchema = z.object({
  setting: z.string().describe(
    `The setting key to get or set. Available settings: ${getSettingIds().join(", ")}`,
  ),
  value: z
    .union([z.string(), z.boolean(), z.number()])
    .optional()
    .describe("The new value. Omit to get the current value."),
})

type Input = z.infer<typeof inputSchema>

export const ConfigTool = {
  name: "Config",
  description: `Get or set itertron configuration. Available settings: ${getSettingIds().join(", ")}`,
  inputSchema,
  maxResultSizeChars: 10_000,

  async execute(args: Input, ctx: ToolUseContext): Promise<ToolResult> {
    const { setting: settingId, value } = args

    const def = getSetting(settingId)
    if (!def) {
      return {
        data: {
          success: false,
          error: `Unknown setting: "${settingId}". Available: ${getSettingIds().join(", ")}`,
        },
      }
    }

    const jsoncPath = path.join((ctx as any).directory ?? process.cwd(), "itertron.jsonc")

    // GET operation
    if (value === undefined) {
      let current: unknown

      if (def.source === "jsonc" && def.jsoncPath) {
        const data = readJsoncConfig(jsoncPath)
        current = data
        for (const key of def.jsoncPath) {
          current = (current as any)?.[key]
        }
      } else if (def.source === "state" && def.stateKey) {
        const keys = def.stateKey.split(".")
        current = ctx.state as any
        for (const key of keys) {
          current = (current as any)?.[key]
        }
      }

      const display = def.format ? def.format(current) : current
      return { data: { success: true, operation: "get", setting: settingId, value: display } }
    }

    // SET operation
    if (def.readOnly) {
      return {
        data: {
          success: false,
          error: `Setting "${settingId}" is read-only. ${def.id.startsWith("keys.") ? "Use /config command to set API keys." : ""}`,
        },
      }
    }

    // Type coercion
    let finalValue: unknown = value
    if (def.type === "boolean") {
      if (typeof value === "string") {
        const lower = value.toLowerCase()
        if (lower === "true") finalValue = true
        else if (lower === "false") finalValue = false
      }
      if (typeof finalValue !== "boolean") {
        return { data: { success: false, error: `${settingId} requires true or false.` } }
      }
    }
    if (def.type === "number") {
      finalValue = typeof value === "string" ? Number(value) : value
      if (typeof finalValue !== "number" || isNaN(finalValue as number)) {
        return { data: { success: false, error: `${settingId} requires a number.` } }
      }
    }
    if (def.type === "enum" && def.options) {
      if (!def.options.includes(String(value))) {
        return {
          data: {
            success: false,
            error: `Invalid value "${value}". Options: ${def.options.join(", ")}`,
          },
        }
      }
      finalValue = String(value)
    }

    // Write
    if (def.source === "jsonc" && def.jsoncPath) {
      patchJsoncConfig(jsoncPath, def.jsoncPath, finalValue)
    } else if (def.source === "state") {
      return {
        data: {
          success: false,
          error: `Setting "${settingId}" is a runtime state setting. Use the /config TUI panel to change it interactively.`,
        },
      }
    } else {
      return {
        data: {
          success: false,
          error: `Setting "${settingId}" cannot be modified via this tool.`,
        },
      }
    }

    return {
      data: {
        success: true,
        operation: "set",
        setting: settingId,
        newValue: finalValue,
      },
    }
  },

  checkPermissions(args: Input) {
    if (args.value === undefined) {
      return { behavior: "allow" as const, updatedInput: args }
    }
    return {
      behavior: "ask" as const,
      message: `Set ${args.setting} to ${JSON.stringify(args.value)}`,
    }
  },

  isConcurrencySafe() {
    return true
  },

  isReadOnly(args: Input) {
    return args.value === undefined
  },

  executionTarget(): "inline" {
    return "inline"
  },
}
