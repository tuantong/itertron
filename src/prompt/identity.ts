import * as fs from "node:fs"
import * as path from "node:path"

/** Candidate filenames to look for identity content. */
const IDENTITY_FILES = ["CLAUDE.md", "IDENTITY.md", "AGENTS.md"]

/**
 * Load identity content from well-known files in `directory` and its
 * `.claude/` subdirectory. Returns the concatenated content of all files
 * found, separated by blank lines.
 */
export function loadIdentityContent(directory: string): string {
  const candidates: string[] = []

  for (const filename of IDENTITY_FILES) {
    // Root
    candidates.push(path.join(directory, filename))
    // .claude/ subdirectory
    candidates.push(path.join(directory, ".claude", filename))
  }

  const parts: string[] = []

  for (const filePath of candidates) {
    try {
      const content = fs.readFileSync(filePath, "utf8").trim()
      if (content) {
        parts.push(content)
      }
    } catch {
      // File doesn't exist or isn't readable — skip silently
    }
  }

  return parts.join("\n\n")
}
