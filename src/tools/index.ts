import { ToolRegistry } from "../core/tools/registry.js"
import { adaptLegacyTool } from "./adaptLegacyTool.js"

// Core tools (all still use legacy execute() interface)
import { ReadTool } from "./read.js"
import { EditTool } from "./edit.js"
import { BashTool } from "./bash.js"
import { ToolSearchTool } from "./toolSearch.js"
import { WriteTool } from "./write.js"
import { GlobTool } from "./glob.js"
import { GrepTool } from "./grep.js"
import { WebFetchTool } from "./webFetch.js"
import { WebSearchTool } from "./webSearch.js"
import { AgentTool } from "./agent.js"
import { SkillTool } from "./skill.js"
import { MemoryTool } from "../memory/tool.js"
import { AskUserQuestionTool } from "./askUser.js"
import { EnterPlanMode, ExitPlanMode } from "./planMode.js"
import { TaskCreateTool } from "./taskCreate.js"
import { TaskUpdateTool } from "./taskUpdate.js"
import { TaskGetTool } from "./taskGet.js"
import { TaskListTool } from "./taskList.js"
import { TaskOutputTool } from "./taskOutput.js"
import { TaskStopTool } from "./taskStop.js"
import { EnterWorktree, ExitWorktree } from "./worktree.js"
import { NotebookEditTool } from "./notebookEdit.js"
import { ListMcpResourcesTool } from "./listMcpResources.js"
import { ReadMcpResourceTool } from "./readMcpResource.js"
import { ConfigTool } from "./config.js"

/** All eager tools (loaded into definitions() immediately). */
const EAGER_LEGACY = [
  ReadTool, EditTool, BashTool, ToolSearchTool,
  WriteTool, GlobTool, GrepTool, WebFetchTool, WebSearchTool,
  AgentTool, SkillTool, MemoryTool, AskUserQuestionTool,
  EnterPlanMode, ExitPlanMode,
  TaskCreateTool, TaskUpdateTool, TaskGetTool, TaskListTool,
  TaskOutputTool, TaskStopTool,
  EnterWorktree, ExitWorktree,
] as any[]

/** Deferred tools (available via ToolSearch, not in initial definitions). */
const DEFERRED_LEGACY = [
  NotebookEditTool, ListMcpResourcesTool, ReadMcpResourceTool,
  ConfigTool,
] as any[]

/**
 * Create a ToolRegistry with all built-in tools registered.
 * Legacy tools are wrapped via adaptLegacyTool().
 */
export function registerAllTools(): ToolRegistry {
  const registry = new ToolRegistry()

  for (const tool of EAGER_LEGACY) {
    const adapted = adaptLegacyTool({ ...tool, shouldDefer: false })
    registry.register(adapted)
  }

  for (const tool of DEFERRED_LEGACY) {
    const adapted = adaptLegacyTool({ ...tool, shouldDefer: true })
    registry.register(adapted)
  }

  return registry
}

// Re-exports
export { ToolRegistry } from "../core/tools/registry.js"
export type { Tool, ToolUseContext, ToolResult } from "../core/tools/types.js"
export type { ToolUseContext as ToolContext } from "../core/tools/types.js"
