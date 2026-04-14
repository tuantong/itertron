// src/core/skills/parser.ts
import type { HooksConfig } from "../state/AppState.js"

// ── Parsed result (partial — not all fields required) ────────────────────────

export interface ParsedSkillMarkdown {
  name?: string
  description?: string
  aliases?: string[]
  userInvocable?: boolean
  allowedTools?: string[]
  deniedTools?: string[]
  model?: string
  whenToUse?: string
  argumentHint?: string
  disableModelInvocation?: boolean
  hooks?: HooksConfig
  content: string
}

// ── Tool list parser (comma-separated string or array) ───────────────────────

function parseToolList(value: unknown): string[] | undefined {
  if (value === undefined || value === null) return undefined
  if (Array.isArray(value)) return value.map(String).map(s => s.trim())
  if (typeof value === "string") return value.split(",").map(s => s.trim()).filter(Boolean)
  return undefined
}

// ── Simple YAML frontmatter extractor ────────────────────────────────────────

function extractFrontmatter(raw: string): { attrs: Record<string, unknown>; body: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!match) return { attrs: {}, body: raw }

  const yamlBlock = match[1]
  const body = match[2]

  // Simple YAML parser for flat key-value + nested structures
  const attrs: Record<string, unknown> = {}
  const lines = yamlBlock.split("\n")
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const kvMatch = line.match(/^(\S[\w-]*)\s*:\s*(.*)$/)
    if (!kvMatch) { i++; continue }

    const key = kvMatch[1]
    const inlineValue = kvMatch[2].trim()

    if (inlineValue) {
      if (inlineValue === "true") attrs[key] = true
      else if (inlineValue === "false") attrs[key] = false
      else if (/^-?\d+(\.\d+)?$/.test(inlineValue)) attrs[key] = Number(inlineValue)
      else attrs[key] = inlineValue.replace(/^["']|["']$/g, "")
      i++
    } else {
      i++
      const blockLines: string[] = []
      while (i < lines.length && /^\s+/.test(lines[i])) {
        blockLines.push(lines[i])
        i++
      }
      attrs[key] = parseYamlBlock(blockLines)
    }
  }

  return { attrs, body }
}

// ── Parse indented YAML block (arrays and nested objects) ────────────────────

function parseYamlBlock(lines: string[]): unknown {
  if (lines.length === 0) return undefined
  const firstTrimmed = lines[0].trimStart()
  if (firstTrimmed.startsWith("- ")) {
    return parseYamlList(lines)
  }
  return parseYamlObject(lines)
}

function parseYamlList(lines: string[]): unknown[] {
  const result: unknown[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const itemMatch = line.match(/^(\s*)- (.*)$/)
    if (!itemMatch) { i++; continue }

    const indent = itemMatch[1].length
    const inlineValue = itemMatch[2].trim()

    i++
    const subLines: string[] = []
    while (i < lines.length) {
      const nextLine = lines[i]
      const nextIndent = nextLine.search(/\S/)
      if (nextIndent <= indent && nextLine.trimStart().startsWith("- ")) break
      if (nextIndent <= indent) break
      subLines.push(nextLine)
      i++
    }

    if (subLines.length === 0) {
      if (inlineValue.includes(": ")) {
        const obj = parseInlineAndSubKeys(inlineValue, subLines)
        result.push(obj)
      } else {
        result.push(coerceScalar(inlineValue))
      }
    } else {
      const obj = parseInlineAndSubKeys(inlineValue, subLines)
      result.push(obj)
    }
  }

  return result
}

function parseInlineAndSubKeys(inlineValue: string, subLines: string[]): Record<string, unknown> {
  const obj: Record<string, unknown> = {}

  if (inlineValue.includes(": ")) {
    const colonIdx = inlineValue.indexOf(": ")
    const k = inlineValue.slice(0, colonIdx).trim()
    const v = inlineValue.slice(colonIdx + 2).trim()
    obj[k] = v ? coerceScalar(v) : undefined
  }

  let si = 0
  while (si < subLines.length) {
    const sLine = subLines[si]
    const skvMatch = sLine.match(/^\s+([\w-]+)\s*:\s*(.*)$/)
    if (!skvMatch) { si++; continue }

    const sk = skvMatch[1]
    const sv = skvMatch[2].trim()

    if (sv) {
      obj[sk] = coerceScalar(sv)
      si++
    } else {
      si++
      const nestedLines: string[] = []
      const baseIndent = sLine.search(/\S/)
      while (si < subLines.length) {
        const nLine = subLines[si]
        const nIndent = nLine.search(/\S/)
        if (nIndent <= baseIndent) break
        nestedLines.push(nLine)
        si++
      }
      obj[sk] = parseYamlBlock(nestedLines)
    }
  }

  return obj
}

function coerceScalar(value: string): unknown {
  if (value === "true") return true
  if (value === "false") return false
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value)
  return value.replace(/^["']|["']$/g, "")
}

function parseYamlObject(lines: string[]): Record<string, unknown> {
  const obj: Record<string, unknown> = {}
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const kvMatch = line.match(/^\s+([\w-]+)\s*:\s*(.*)$/)
    if (!kvMatch) { i++; continue }
    const key = kvMatch[1]
    const value = kvMatch[2].trim()
    if (value) {
      obj[key] = coerceScalar(value)
      i++
    } else {
      i++
      const nestedLines: string[] = []
      const baseIndent = line.search(/\S/)
      while (i < lines.length) {
        const nLine = lines[i]
        const nIndent = nLine.search(/\S/)
        if (nIndent <= baseIndent) break
        nestedLines.push(nLine)
        i++
      }
      obj[key] = parseYamlBlock(nestedLines)
    }
  }
  return obj
}

// ── Main parser ──────────────────────────────────────────────────────────────

export function parseSkillMarkdown(raw: string): ParsedSkillMarkdown {
  const { attrs, body } = extractFrontmatter(raw)

  return {
    name: typeof attrs.name === "string" ? attrs.name : undefined,
    description: typeof attrs.description === "string" ? attrs.description : undefined,
    aliases: parseToolList(attrs.aliases),
    userInvocable: attrs["user-invocable"] === true ? true : undefined,
    allowedTools: parseToolList(attrs["allowed-tools"]),
    deniedTools: parseToolList(attrs["denied-tools"]),
    model: typeof attrs.model === "string" ? attrs.model : undefined,
    whenToUse: typeof attrs["when-to-use"] === "string" ? attrs["when-to-use"] : undefined,
    argumentHint: typeof attrs["argument-hint"] === "string" ? attrs["argument-hint"] : undefined,
    disableModelInvocation: attrs["disable-model-invocation"] === true ? true : undefined,
    hooks: attrs.hooks as HooksConfig | undefined,
    content: body.trim(),
  }
}
