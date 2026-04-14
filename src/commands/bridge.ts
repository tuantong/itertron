// src/commands/bridge.ts
import { createCommand } from "../core/commands/types.js"
import type { Command as CoreCommand, CommandContext as CoreCommandContext, CommandResult } from "../core/commands/types.js"
import { getCommands } from "./index.js"
import type { Command as LegacyCommand, CommandContext as LegacyCommandContext } from "./index.js"

/**
 * Adapt a legacy CommandContext from a core CommandContext.
 * This is a lossy conversion — legacy commands that need config/bus/db/tools
 * will need the full legacy context passed separately.
 */
function adaptContext(core: CoreCommandContext): Partial<LegacyCommandContext> {
  const state = core.getState((s: any) => s)
  return {
    config: {
      model: { default: state?.mainLoopModel ?? "unknown" },
      tools: { eager: [], deferred: [] },
    },
  } as unknown as Partial<LegacyCommandContext>
}

function adaptLegacy(legacy: LegacyCommand): CoreCommand {
  return createCommand({
    name: legacy.name,
    description: legacy.description,
    type: legacy.type,
    source: "builtin",
    execute: legacy.execute
      ? async (args: string, ctx: CoreCommandContext): Promise<CommandResult> => {
          // Legacy execute returns string | void; wrap in CommandResult
          const output = await legacy.execute!(args, adaptContext(ctx) as LegacyCommandContext)
          return { output: output ?? undefined, handled: true }
        }
      : undefined,
    getPrompt: legacy.getPrompt,
  })
}

/** Convert all legacy commands to core Command objects. Also adds /exit. */
export function toCoreCommands(): CoreCommand[] {
  const adapted = getCommands().map(adaptLegacy)

  // Add /exit command (hardcoded in TUI, not in legacy registry)
  adapted.push(
    createCommand({
      name: "exit",
      description: "Exit the session",
      type: "local",
      source: "builtin",
      aliases: ["quit", "q"],
      execute: async () => ({ handled: true }),
    }),
  )

  // /config — interactive settings panel (replaces /vendor, /models, /keys, /model)
  adapted.push(
    createCommand({
      name: "config",
      description: "Open settings panel",
      type: "local-jsx",
      source: "builtin",
      aliases: ["settings"],
      load: async () => {
        const React = await import("react")
        const { ConfigPanel } = await import("../config/ConfigPanel.js")
        return {
          call: (onDone: (result?: string) => void, ctx: any) =>
            React.createElement(ConfigPanel, {
              onDone,
              config: ctx.config,
              getState: ctx.getState,
              setState: ctx.setState,
              reloadConfig: ctx.reloadConfig,
              mode: ctx.mode,
            }),
        }
      },
    }),
  )

  return adapted
}
