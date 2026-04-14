import { readdirSync, readFileSync, existsSync } from "fs"
import { join, extname } from "path"
import matter from "gray-matter"
import type { AgentDefinition } from "./types.js"

export async function loadAgentsFromDir(dir: string): Promise<AgentDefinition[]> {
  if (!existsSync(dir)) return []

  const files = readdirSync(dir).filter((f) => extname(f) === ".md")
  const agents: AgentDefinition[] = []

  for (const file of files) {
    try {
      const raw = readFileSync(join(dir, file), "utf8")
      const { data, content } = matter(raw)

      if (!data.name || !data.description) continue

      const def: AgentDefinition = {
        name: data.name,
        description: data.description,
        source: "custom",
        model: data.model,
        allowedTools: data.allowedTools,
        deniedTools: data.deniedTools,
        permissionMode: data.permissionMode,
        requiredMcpServers: data.requiredMcpServers,
        mcpServers: data.mcpServers,
        background: data.background,
        maxTurns: data.maxTurns,
        color: data.color,
        searchHint: data.searchHint,
        systemPromptBody: content.trim() || undefined,
      }

      agents.push(def)
    } catch {
      // Skip files that fail to parse
    }
  }

  return agents
}
