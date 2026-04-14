import { appendFileSync, readFileSync, existsSync, mkdirSync } from "fs"
import { dirname } from "path"

export class OutputSidechain {
  private count = 0

  constructor(private filePath: string) {}

  append(entry: Record<string, unknown>): void {
    const dir = dirname(this.filePath)
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }
    const line = JSON.stringify({ ts: Date.now(), ...entry })
    appendFileSync(this.filePath, line + "\n", "utf8")
    this.count++
  }

  readAll(): Array<Record<string, unknown>> {
    if (!existsSync(this.filePath)) return []
    const content = readFileSync(this.filePath, "utf8").trim()
    if (!content) return []
    return content.split("\n").map((line) => JSON.parse(line))
  }

  readFrom(offset: number): Array<Record<string, unknown>> {
    const all = this.readAll()
    return all.slice(offset)
  }

  lineCount(): number {
    if (!existsSync(this.filePath)) return 0
    const content = readFileSync(this.filePath, "utf8").trim()
    if (!content) return 0
    return content.split("\n").length
  }

  get path(): string {
    return this.filePath
  }
}
