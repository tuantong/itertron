import { normalizeNameForMCP } from "./normalization.js"

export function mcpInfoFromString(
  toolString: string
): { serverName: string; toolName: string | undefined } | null {
  if (!toolString.startsWith("mcp__")) {
    return null
  }
  const withoutPrefix = toolString.slice("mcp__".length)
  const separatorIndex = withoutPrefix.indexOf("__")
  if (separatorIndex === -1) {
    return { serverName: withoutPrefix, toolName: undefined }
  }
  const serverName = withoutPrefix.slice(0, separatorIndex)
  const toolName = withoutPrefix.slice(separatorIndex + "__".length)
  return { serverName, toolName }
}

export function buildMcpToolName(serverName: string, toolName: string): string {
  return `mcp__${normalizeNameForMCP(serverName)}__${normalizeNameForMCP(toolName)}`
}

export function getMcpPrefix(serverName: string): string {
  return `mcp__${normalizeNameForMCP(serverName)}__`
}

export function getMcpDisplayName(fullName: string, serverName: string): string {
  const prefix = getMcpPrefix(serverName)
  if (fullName.startsWith(prefix)) {
    return fullName.slice(prefix.length)
  }
  return fullName
}

export function isMcpToolName(name: string): boolean {
  return mcpInfoFromString(name) !== null
}
