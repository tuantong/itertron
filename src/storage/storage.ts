import { readFile, writeFile, unlink, readdir, mkdir } from "fs/promises"
import { existsSync } from "fs"
import { join, dirname, relative } from "path"

// ──────────────────────────────────────────────
// StorageAdapter interface
// ──────────────────────────────────────────────

export interface StorageAdapter {
  /**
   * Retrieve a value by key. Returns null if the key does not exist.
   */
  get(key: string): Promise<string | null>

  /**
   * Store a value under the given key.
   */
  put(key: string, value: string): Promise<void>

  /**
   * Delete a key. No-op if the key does not exist.
   */
  delete(key: string): Promise<void>

  /**
   * List all keys that start with the given prefix.
   */
  list(prefix: string): Promise<string[]>
}

// ──────────────────────────────────────────────
// LocalStorageAdapter — filesystem backed
// ──────────────────────────────────────────────

export class LocalStorageAdapter implements StorageAdapter {
  constructor(private readonly rootDir: string) {}

  private keyToPath(key: string): string {
    // Prevent path traversal: normalise slashes, strip leading separators
    const safe = key.replace(/\\/g, "/").replace(/^\/+/, "")
    return join(this.rootDir, safe)
  }

  async get(key: string): Promise<string | null> {
    const filePath = this.keyToPath(key)
    try {
      return await readFile(filePath, "utf8")
    } catch (err: any) {
      if (err.code === "ENOENT") return null
      throw err
    }
  }

  async put(key: string, value: string): Promise<void> {
    const filePath = this.keyToPath(key)
    await mkdir(dirname(filePath), { recursive: true })
    await writeFile(filePath, value, "utf8")
  }

  async delete(key: string): Promise<void> {
    const filePath = this.keyToPath(key)
    try {
      await unlink(filePath)
    } catch (err: any) {
      if (err.code !== "ENOENT") throw err
    }
  }

  async list(prefix: string): Promise<string[]> {
    const prefixPath = this.keyToPath(prefix)
    const results: string[] = []
    await this._walk(this.rootDir, results)
    return results.filter((k) => k.startsWith(prefix))
  }

  private async _walk(dir: string, out: string[]): Promise<void> {
    let entries: string[]
    try {
      entries = await readdir(dir)
    } catch {
      return
    }
    for (const entry of entries) {
      const full = join(dir, entry)
      let stat: import("fs").Dirent | undefined
      try {
        const { stat: fsStat } = await import("fs/promises")
        const s = await fsStat(full)
        if (s.isDirectory()) {
          await this._walk(full, out)
        } else {
          // Convert absolute path back to relative key
          const key = relative(this.rootDir, full)
          out.push(key)
        }
      } catch {
        // skip unreadable entries
      }
    }
  }
}

