import * as fs from "node:fs"
import * as path from "node:path"
import {
  parse as parseJsonc,
  modify,
  applyEdits,
  type ModificationOptions,
  type ParseError,
} from "jsonc-parser"

const FORMAT_OPTIONS: ModificationOptions = {
  formattingOptions: {
    tabSize: 2,
    insertSpaces: true,
    eol: "\n",
  },
}

export function readJsoncConfig(filePath: string): Record<string, any> {
  try {
    const raw = fs.readFileSync(filePath, "utf8")
    const errors: ParseError[] = []
    const parsed = parseJsonc(raw, errors)
    if (errors.length > 0) return {}
    return parsed ?? {}
  } catch {
    return {}
  }
}

export function patchJsoncConfig(
  filePath: string,
  jsonPath: string[],
  value: unknown,
): void {
  let content: string
  try {
    content = fs.readFileSync(filePath, "utf8")
  } catch {
    content = "{}"
  }

  const edits = modify(content, jsonPath, value, FORMAT_OPTIONS)
  const updated = applyEdits(content, edits)

  const dir = path.dirname(filePath)
  fs.mkdirSync(dir, { recursive: true })

  fs.writeFileSync(filePath, updated, "utf8")
}
