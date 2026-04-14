import type { InstructionFile, InstructionDiscoveryFs } from "./types.js"

const INSTRUCTION_FILENAMES = ["CLAUDE.md", "IDENTITY.md", "AGENTS.md", "README.md"]
const SUBDIRS = [".claude", ".itertron"]

export interface DiscoverOptions {
  cwd: string
  homedir: string
  fs: InstructionDiscoveryFs
}

export async function discoverInstructionFiles(
  opts: DiscoverOptions,
): Promise<InstructionFile[]> {
  const { cwd, homedir, fs } = opts
  const seen = new Set<string>()
  const result: InstructionFile[] = []

  async function tryAdd(
    dirPath: string,
    filename: string,
    source: InstructionFile["source"],
  ): Promise<void> {
    const fullPath = joinPath(dirPath, filename)
    if (seen.has(fullPath)) return
    seen.add(fullPath)
    try {
      if (await fs.exists(fullPath)) {
        const content = await fs.readFile(fullPath)
        result.push({ path: fullPath, content, filename, source })
      }
    } catch {
      // skip
    }
  }

  // 1. Global: ~/.claude/ and ~/.itertron/
  for (const subdir of SUBDIRS) {
    for (const filename of INSTRUCTION_FILENAMES) {
      await tryAdd(joinPath(homedir, subdir), filename, "global")
    }
  }

  // 2. Parent walk: from homedir down to cwd
  const dirs = getDirectoryChain(cwd, homedir)
  for (const dir of dirs) {
    const source: InstructionFile["source"] = dir === cwd ? "project" : "parent"
    for (const filename of INSTRUCTION_FILENAMES) {
      await tryAdd(dir, filename, source)
      for (const subdir of SUBDIRS) {
        await tryAdd(joinPath(dir, subdir), filename, source)
      }
    }
  }

  return result
}

function getDirectoryChain(cwd: string, homedir: string): string[] {
  const normalizedCwd = normalizePath(cwd)
  const normalizedHome = normalizePath(homedir)

  if (!normalizedCwd.startsWith(normalizedHome)) {
    return [cwd]
  }

  const relative = normalizedCwd.slice(normalizedHome.length)
  const parts = relative.split("/").filter(Boolean)

  const dirs: string[] = []
  let current = normalizedHome
  dirs.push(current)

  for (const part of parts) {
    current = joinPath(current, part)
    dirs.push(current)
  }

  return dirs
}

function joinPath(...segments: string[]): string {
  return segments.join("/").replace(/\/+/g, "/")
}

function normalizePath(p: string): string {
  return p.length > 1 && p.endsWith("/") ? p.slice(0, -1) : p
}
