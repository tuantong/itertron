import { execSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { homedir } from "node:os"

export interface TipLine {
  text: string
  bold?: boolean
}

export interface ActivityLine {
  text: string
  timestamp?: string
}

/** Check if all cloud API keys are empty in ~/.itertron/.env */
export function hasNoApiKeys(): boolean {
  const envPath = join(homedir(), ".itertron", ".env")
  try {
    const content = readFileSync(envPath, "utf8")
    const keys = ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY"]
    for (const key of keys) {
      for (const line of content.split("\n")) {
        const trimmed = line.trim()
        if (trimmed.startsWith("#") || !trimmed) continue
        const eqIdx = trimmed.indexOf("=")
        if (eqIdx === -1) continue
        if (trimmed.slice(0, eqIdx).trim() === key) {
          const val = trimmed.slice(eqIdx + 1).trim()
          if (val) return false
        }
      }
    }
    return true
  } catch {
    return true
  }
}

export function getTips(directory: string, vendor?: string): TipLine[] {
  const tips: TipLine[] = []

  const isLocal = vendor ? vendor === "local" : hasNoApiKeys()
  if (isLocal) {
    tips.push({ text: "Using local LLM", bold: true })
    tips.push({ text: "Run /config to add cloud API keys" })
  }

  tips.push({ text: "Type a message to get started" })

  const hasClaudeMd = existsSync(join(directory, "CLAUDE.md"))
  if (!hasClaudeMd) {
    tips.push({ text: "Run /init to create a CLAUDE.md file" })
  }

  return tips
}

export function getRecentActivity(directory: string): ActivityLine[] {
  try {
    const output = execSync("git log --oneline -5 --no-color", {
      cwd: directory,
      encoding: "utf-8",
      timeout: 3000,
      stdio: ["pipe", "pipe", "pipe"],
    }).trim()

    if (!output) return []

    return output.split("\n").slice(0, 3).map((line) => {
      const spaceIdx = line.indexOf(" ")
      if (spaceIdx === -1) return { text: line }
      const hash = line.slice(0, 7)
      const msg = line.slice(spaceIdx + 1)
      return { text: msg, timestamp: hash }
    })
  } catch {
    return []
  }
}
