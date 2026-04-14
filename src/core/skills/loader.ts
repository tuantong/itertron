// src/core/skills/loader.ts
import { createSkillDefinition } from "./types.js"
import { parseSkillMarkdown } from "./parser.js"
import type { SkillDefinition, SkillSource } from "./types.js"

// ── DI interface for filesystem operations ───────────────────────────────────

export interface SkillLoaderFs {
  readdir(dir: string): Promise<string[]>
  readFile(path: string): Promise<string>
  isDirectory(dir: string): Promise<boolean>
}

// ── Directory + source pair ──────────────────────────────────────────────────

export interface SkillDirEntry {
  path: string
  source: SkillSource
}

// ── Derive skill name from filename ──────────────────────────────────────────

function nameFromFilename(filename: string): string {
  return filename.replace(/\.md$/i, "")
}

// ── Load skills from multiple directories ────────────────────────────────────

export async function loadSkillsFromDirs(
  dirs: SkillDirEntry[],
  fs: SkillLoaderFs,
): Promise<SkillDefinition[]> {
  const results: SkillDefinition[] = []

  for (const { path: dirPath, source } of dirs) {
    const exists = await fs.isDirectory(dirPath)
    if (!exists) continue

    const entries = await fs.readdir(dirPath)
    const mdFiles = entries.filter(f => f.endsWith(".md"))

    for (const filename of mdFiles) {
      const filePath = dirPath + "/" + filename
      try {
        const raw = await fs.readFile(filePath)
        const parsed = parseSkillMarkdown(raw)

        results.push(createSkillDefinition({
          name: parsed.name ?? nameFromFilename(filename),
          description: parsed.description ?? "",
          aliases: parsed.aliases ?? [],
          content: parsed.content,
          source,
          userInvocable: parsed.userInvocable ?? false,
          allowedTools: parsed.allowedTools,
          deniedTools: parsed.deniedTools,
          model: parsed.model,
          whenToUse: parsed.whenToUse ?? "",
          argumentHint: parsed.argumentHint,
          disableModelInvocation: parsed.disableModelInvocation ?? false,
          hooks: parsed.hooks,
        }))
      } catch {
        // Skip files that can't be read (permission errors, etc.)
        continue
      }
    }
  }

  return results
}
