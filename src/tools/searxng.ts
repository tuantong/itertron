// Self-hosted SearXNG backend for WebSearch.
// Uses SEARXNG_URL when set; otherwise starts a local Docker container
// ("itertron-searxng") on first use, with settings kept in ~/.itertron/searxng.
import { execFile } from "node:child_process"
import { randomBytes } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"
import { resolveEnv } from "../utils/env.js"

const execFileAsync = promisify(execFile)

export const DEFAULT_SEARXNG_URL = "http://localhost:8888"
const CONTAINER_NAME = "itertron-searxng"
const IMAGE = "searxng/searxng:latest"

export interface SearchResult {
  title: string
  url: string
  snippet: string
}

export function searxngURL(): string {
  return process.env["SEARXNG_URL"] ?? resolveEnv("prod")["SEARXNG_URL"] ?? DEFAULT_SEARXNG_URL
}

export async function searchSearxng(baseURL: string, query: string, signal?: AbortSignal): Promise<SearchResult[]> {
  const url = new URL("search", baseURL.replace(/\/?$/, "/"))
  url.searchParams.set("q", query)
  url.searchParams.set("format", "json")

  const response = await fetch(url, { signal, headers: { Accept: "application/json" } })
  if (!response.ok) {
    // 403 means the instance has the JSON format disabled in settings.yml
    throw new Error(`SearXNG returned ${response.status} ${response.statusText}`)
  }
  const body = await response.json() as { results?: Array<{ title?: string; url?: string; content?: string }> }
  return (body.results ?? [])
    .filter((r) => r.url)
    .map((r) => ({ title: r.title ?? "", url: r.url!, snippet: r.content ?? "" }))
}

async function isReachable(baseURL: string): Promise<boolean> {
  return fetch(new URL("healthz", baseURL.replace(/\/?$/, "/")), { signal: AbortSignal.timeout(2000) })
    .then((r) => r.ok)
    .catch(() => false)
}

function settingsDir(): string {
  const dir = path.join(os.homedir(), ".itertron", "searxng")
  const file = path.join(dir, "settings.yml")
  if (!fs.existsSync(file)) {
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(file, [
      "use_default_settings: true",
      "server:",
      `  secret_key: "${randomBytes(32).toString("hex")}"`,
      "  limiter: false",
      "search:",
      "  formats: [html, json]",
      "",
    ].join("\n"))
  }
  return dir
}

/**
 * Make sure a SearXNG instance answers at baseURL. Only the default
 * localhost URL is auto-started; a custom SEARXNG_URL is used as-is.
 */
export async function ensureSearxng(baseURL: string): Promise<void> {
  if (await isReachable(baseURL)) return
  if (baseURL !== DEFAULT_SEARXNG_URL) {
    throw new Error(`SearXNG is not reachable at ${baseURL}`)
  }

  try {
    await execFileAsync("docker", ["info"], { timeout: 10_000 })
  } catch {
    throw new Error(
      "SearXNG is not running and Docker is unavailable. Start Docker, or set SEARXNG_URL to an existing SearXNG instance with the JSON format enabled.",
    )
  }

  // Reuse a stopped container if one exists, otherwise create it
  try {
    await execFileAsync("docker", ["start", CONTAINER_NAME], { timeout: 30_000 })
  } catch {
    const port = new URL(DEFAULT_SEARXNG_URL).port
    await execFileAsync("docker", [
      "run", "-d", "--name", CONTAINER_NAME, "--restart", "unless-stopped",
      "-p", `127.0.0.1:${port}:8080`,
      "-v", `${settingsDir()}:/etc/searxng`,
      IMAGE,
    ], { timeout: 5 * 60_000 })
  }

  const deadline = Date.now() + 60_000
  while (Date.now() < deadline) {
    if (await isReachable(baseURL)) return
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error(`Started ${CONTAINER_NAME} but SearXNG did not become reachable at ${baseURL}`)
}
