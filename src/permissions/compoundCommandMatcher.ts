import { splitCommandParts } from "../tools/bash/commandClassification.js"

export function matchWildcardPattern(pattern: string, text: string): boolean {
  if (pattern === "*") return true
  if (pattern.endsWith(" *")) {
    const prefix = pattern.slice(0, -2)
    return text === prefix || text.startsWith(prefix + " ")
  }
  return text === pattern
}

export function prepareCompoundMatcher(
  command: string,
): (pattern: string) => boolean {
  const parts = splitCommandParts(command)
  return (pattern: string): boolean => {
    for (const part of parts) {
      if (matchWildcardPattern(pattern, part.trim())) return true
    }
    return false
  }
}
