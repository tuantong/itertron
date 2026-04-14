// src/core/config/ccCompat.ts
import * as fs from "node:fs"
import * as path from "node:path"
import { parse as parseJsonc } from "jsonc-parser"

/**
 * Reads a CC-format settings.json file and extracts known keys.
 * Returns partial config that can be merged into ItertronConfig.
 */
export function readCcSettingsFile(filePath: string): Record<string, unknown> {
  try {
    const raw = fs.readFileSync(filePath, "utf8")
    const errors: import("jsonc-parser").ParseError[] = []
    const parsed = parseJsonc(raw, errors)
    if (!parsed || typeof parsed !== "object") return {}
    return parsed as Record<string, unknown>
  } catch {
    return {}
  }
}

/**
 * Collects settings from all CC and itertron config paths.
 * Resolution order (later overrides earlier):
 *   1. ~/.claude/settings.json       (CC global)
 *   2. .claude/settings.json         (CC project)
 *   3. ~/.itertron/settings.json     (itertron global)
 *   4. .itertron/settings.json       (itertron project)
 */
export function collectSettingsFiles(cwd: string, homedir: string): Record<string, unknown>[] {
  const paths = [
    path.join(homedir, ".claude", "settings.json"),
    path.join(cwd, ".claude", "settings.json"),
    path.join(homedir, ".itertron", "settings.json"),
    path.join(cwd, ".itertron", "settings.json"),
  ]
  return paths.map(readCcSettingsFile)
}

/**
 * Merges MCP server configs from multiple settings sources.
 * Last-write-wins on name conflict.
 */
export function mergeMcpServers(
  settingsList: Record<string, unknown>[],
): Record<string, unknown> {
  const merged: Record<string, unknown> = {}
  for (const settings of settingsList) {
    const servers = settings["mcpServers"]
    if (servers && typeof servers === "object") {
      Object.assign(merged, servers)
    }
  }
  return merged
}

/**
 * Merges hook configs from multiple settings sources.
 * Hooks for the same event are concatenated (not replaced).
 */
export function mergeHooks(
  settingsList: Record<string, unknown>[],
): Record<string, unknown[]> {
  const merged: Record<string, unknown[]> = {}
  for (const settings of settingsList) {
    const hooks = settings["hooks"]
    if (hooks && typeof hooks === "object") {
      for (const [event, rules] of Object.entries(hooks as Record<string, unknown>)) {
        if (!merged[event]) merged[event] = []
        if (Array.isArray(rules)) {
          merged[event].push(...rules)
        }
      }
    }
  }
  return merged
}

/**
 * Merges permission rules from settings sources.
 * Later sources override earlier for same key.
 */
export function mergePermissions(
  settingsList: Record<string, unknown>[],
): Record<string, string> {
  const merged: Record<string, string> = {}
  for (const settings of settingsList) {
    const perms = settings["permissions"]
    if (perms && typeof perms === "object") {
      for (const [key, val] of Object.entries(perms as Record<string, unknown>)) {
        if (typeof val === "string") {
          merged[key] = val
        }
      }
    }
  }
  return merged
}

/**
 * Merges feature flags from settings sources.
 * Later sources override earlier for same key (last-write-wins).
 */
export function mergeFeatures(
  settingsList: Record<string, unknown>[],
): Record<string, boolean> {
  const merged: Record<string, boolean> = {}
  for (const settings of settingsList) {
    const features = settings["features"]
    if (features && typeof features === "object") {
      for (const [key, val] of Object.entries(features as Record<string, unknown>)) {
        if (typeof val === "boolean") {
          merged[key] = val
        }
      }
    }
  }
  return merged
}
