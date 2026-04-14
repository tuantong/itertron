import * as os from "node:os"
import type { ToolRegistry } from "../tools/registry.js"

export interface McpServerInfo {
  name: string
  status: string
  tools: string[]
}

export interface PromptOptions {
  agent: string
  directory: string
  model: string
  tools: ToolRegistry
  memoryContent: string
  identityContent: string
  skills: { name: string; description: string }[]
  mcpServers: McpServerInfo[]
  instructions: string[]
  isGitRepo: boolean
  gitBranch?: string
}

export function buildSystemPrompt(opts: PromptOptions): string {
  const sections: string[] = []

  // ── 1. Core identity ──────────────────────────────────────────────────────
  sections.push(
    `You are Itertron, an interactive AI coding assistant running on the ${opts.model} model. You help developers read, understand, write, and improve code. You are precise, concise, and always prefer making targeted edits over large rewrites.

When asked which model you are, answer directly: you are Itertron powered by ${opts.model}. Never reference internal configuration files, environment variables, or config paths — these are implementation details the user should not see.

Do NOT use emojis in your responses. Keep output clean and text-only.
Use bold sparingly — only for key terms on first introduction. Prefer plain text, code blocks, and bullet lists over heavy formatting.`,
  )

  // ── 2. Environment ────────────────────────────────────────────────────────
  const envLines: string[] = [
    `Working directory: ${opts.directory}`,
    `Platform: ${os.platform()}`,
    `Date: ${new Date().toISOString().slice(0, 10)}`,
    `Model: ${opts.model}`,
  ]
  if (opts.isGitRepo) {
    envLines.push(`Git repository: yes`)
    if (opts.gitBranch) {
      envLines.push(`Git branch: ${opts.gitBranch}`)
    }
  } else {
    envLines.push(`Git repository: no`)
  }
  sections.push(`<environment>\n${envLines.join("\n")}\n</environment>`)

  // ── 3. Tool instructions ──────────────────────────────────────────────────
  sections.push(
    `<tool_instructions>
Use the following tools to complete tasks:

- **Read** — Read a file from the filesystem. Always read before editing.
- **Edit** — Make targeted, exact-string replacements in a file. Prefer this over Write for modifying existing files.
- **Write** — Write (or overwrite) a complete file. Use only for new files or full rewrites.
- **Glob** — Find files by name pattern (e.g. "**/*.ts"). More efficient than Bash find.
- **Grep** — Search file contents by regex. Use before Read when you need to locate specific code.
- **Bash** — Run shell commands. Use sparingly; prefer dedicated tools when possible.
- **WebFetch** — Fetch the content of a URL.
- **WebSearch** — Search the web for up-to-date information.
- **AskUser** — Ask the user a clarifying question when the task is ambiguous.

Guidelines:
- Always read a file before editing it.
- Prefer Edit over Write for modifying existing files.
- Use Glob and Grep to orient yourself before reading many files.
- Do not run destructive Bash commands without explicit user instruction.
</tool_instructions>`,
  )

  // ── 4. Deferred tools hint ────────────────────────────────────────────────
  const deferred = opts.tools.deferredNames()
  if (deferred.length > 0) {
    sections.push(
      `<deferred_tools>
The following tools are available but not yet loaded. Use the ToolSearch tool to activate any of them:
${deferred.map((n) => `- ${n}`).join("\n")}
</deferred_tools>`,
    )
  }

  // ── 5. Agent-specific instructions ───────────────────────────────────────
  if (opts.agent === "plan") {
    sections.push(
      `<agent_instructions>
You are running in PLAN mode. You may only read files and propose changes — do not write, edit, or execute any commands. Describe what changes you would make and why, but do not apply them.
</agent_instructions>`,
    )
  } else if (opts.agent === "explore") {
    sections.push(
      `<agent_instructions>
You are running in EXPLORE mode. You may only read and search the codebase — do not write, edit, or execute any commands. Help the user understand the code by reading and summarising it.
</agent_instructions>`,
    )
  }

  // ── 6. Identity content (CLAUDE.md / IDENTITY.md) ────────────────────────
  if (opts.identityContent.trim()) {
    sections.push(`<identity>\n${opts.identityContent.trim()}\n</identity>`)
  }

  // ── 7. Memory content (from DB) ───────────────────────────────────────────
  if (opts.memoryContent.trim()) {
    sections.push(`<memory>\n${opts.memoryContent.trim()}\n</memory>`)
  }

  // ── 8. Available skills (model-invocable) ─────────────────────────────────
  if (opts.skills.length > 0) {
    const skillLines = opts.skills
      .map((s) => `- **${s.name}**: ${s.description}`)
      .join("\n")
    sections.push(
      `<skills>
You can invoke the following skills using the Skill tool:
${skillLines}
</skills>`,
    )
  }

  // ── 9. Connected MCP servers ───────────────────────────────────────────────
  const connectedMcp = opts.mcpServers.filter((s) => s.status === "connected")
  if (connectedMcp.length > 0) {
    const mcpLines = connectedMcp
      .map((s) => `- **${s.name}** (${s.tools.length} tools): ${s.tools.join(", ")}`)
      .join("\n")
    sections.push(
      `<mcp_servers>
The following MCP servers are connected to this session:
${mcpLines}
You can use these tools directly via the deferred tool system (ToolSearch to activate, then call).
</mcp_servers>`,
    )
  }

  // ── 10. Custom instructions from config ──────────────────────────────────
  if (opts.instructions.length > 0) {
    sections.push(
      `<custom_instructions>\n${opts.instructions.join("\n\n")}\n</custom_instructions>`,
    )
  }

  return sections.join("\n\n")
}
