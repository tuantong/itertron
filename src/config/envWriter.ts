import * as fs from "node:fs"
import * as path from "node:path"
import * as os from "node:os"

/**
 * Resolve the env file path for the given mode.
 * dev  → .env in cwd
 * prod → ~/.itertron/.env
 */
export function resolveEnvFilePath(mode: "dev" | "prod", cwd?: string): string {
  if (mode === "dev") {
    return path.resolve(cwd ?? process.cwd(), ".env")
  }
  return path.join(os.homedir(), ".itertron", ".env")
}

/**
 * Read a single key's raw value from an env file.
 * Skips commented-out lines. Returns undefined if key not found or file missing.
 */
export function readEnvKey(filePath: string, key: string): string | undefined {
  let raw: string
  try {
    raw = fs.readFileSync(filePath, "utf8")
  } catch {
    return undefined
  }

  const prefix = `${key}=`
  for (const line of raw.split("\n")) {
    const trimmed = line.trim()
    if (trimmed.startsWith("#")) continue
    if (trimmed.startsWith(prefix)) {
      const rawValue = trimmed.slice(prefix.length).trim()
      return unquote(rawValue)
    }
  }
  return undefined
}

/**
 * Patch a single key=value in an env file, preserving structure.
 * - If the key exists (uncommented), replaces its value in-place.
 * - If the key doesn't exist, appends KEY=value at end.
 * - Creates the file (and parent dirs) if missing.
 */
export function patchEnvFile(filePath: string, key: string, value: string): void {
  let lines: string[]
  try {
    lines = fs.readFileSync(filePath, "utf8").split("\n")
  } catch {
    // File doesn't exist — create it
    const dir = path.dirname(filePath)
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(filePath, `${key}=${value}\n`, "utf8")
    return
  }

  const prefix = `${key}=`
  let found = false

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (trimmed.startsWith("#")) continue
    if (trimmed.startsWith(prefix)) {
      lines[i] = `${key}=${value}`
      found = true
      break
    }
  }

  if (!found) {
    // Append before final empty line if present, otherwise just append
    if (lines.length > 0 && lines[lines.length - 1] === "") {
      lines.splice(lines.length - 1, 0, `${key}=${value}`)
    } else {
      lines.push(`${key}=${value}`)
    }
  }

  fs.writeFileSync(filePath, lines.join("\n"), "utf8")
}

function unquote(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1)
  }
  return value
}
