import { describe, it, expect, afterEach } from "vitest"
import http from "node:http"
import type { AddressInfo } from "node:net"
import { WebSearchTool, matchesDomains } from "../../src/tools/webSearch.js"

let server: http.Server | undefined
const savedURL = process.env["SEARXNG_URL"]

afterEach(() => {
  server?.close()
  server = undefined
  if (savedURL === undefined) delete process.env["SEARXNG_URL"]
  else process.env["SEARXNG_URL"] = savedURL
})

async function fakeSearxng(handler: (url: URL, res: http.ServerResponse) => void): Promise<string> {
  server = http.createServer((req, res) => handler(new URL(req.url!, "http://x"), res))
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve))
  return `http://127.0.0.1:${(server!.address() as AddressInfo).port}`
}

const results = [
  { title: "Itertron", url: "https://itertron.com/", content: "AI coding agent" },
  { title: "Repo", url: "https://github.com/tuantong/itertron", content: "source" },
  { title: "Docs", url: "https://docs.itertron.com/config", content: "config" },
]

describe("WebSearch via SearXNG", () => {
  it("queries the JSON API and maps results", async () => {
    let seen: URL | undefined
    process.env["SEARXNG_URL"] = await fakeSearxng((url, res) => {
      seen = url
      if (url.pathname === "/healthz") return res.end("OK")
      res.writeHead(200, { "Content-Type": "application/json" })
      res.end(JSON.stringify({ results }))
    })

    const { data } = await WebSearchTool.execute({ query: "itertron" }) as { data: { results: unknown[] } }
    expect(seen?.pathname).toBe("/search")
    expect(seen?.searchParams.get("q")).toBe("itertron")
    expect(seen?.searchParams.get("format")).toBe("json")
    expect(data.results).toEqual([
      { title: "Itertron", url: "https://itertron.com/", snippet: "AI coding agent" },
      { title: "Repo", url: "https://github.com/tuantong/itertron", snippet: "source" },
      { title: "Docs", url: "https://docs.itertron.com/config", snippet: "config" },
    ])
  })

  it("applies allowed and blocked domains", async () => {
    process.env["SEARXNG_URL"] = await fakeSearxng((url, res) => {
      if (url.pathname === "/healthz") return res.end("OK")
      res.end(JSON.stringify({ results }))
    })

    const { data } = await WebSearchTool.execute({
      query: "itertron",
      allowed_domains: ["itertron.com"],
      blocked_domains: ["docs.itertron.com"],
    }) as { data: { results: Array<{ url: string }> } }
    expect(data.results.map((r) => r.url)).toEqual(["https://itertron.com/"])
  })

  it("reports an error when JSON output is disabled", async () => {
    process.env["SEARXNG_URL"] = await fakeSearxng((url, res) => {
      if (url.pathname === "/healthz") return res.end("OK")
      res.writeHead(403, "Forbidden").end()
    })

    const { data } = await WebSearchTool.execute({ query: "x" }) as { data: { error: string } }
    expect(data.error).toContain("403")
  })

  it("does not auto-start when a custom SEARXNG_URL is unreachable", async () => {
    process.env["SEARXNG_URL"] = "http://127.0.0.1:1"
    const { data } = await WebSearchTool.execute({ query: "x" }) as { data: { error: string } }
    expect(data.error).toContain("not reachable")
  })
})

describe("matchesDomains", () => {
  it("matches subdomains but not lookalikes", () => {
    expect(matchesDomains("https://a.example.com/x", ["example.com"])).toBe(true)
    expect(matchesDomains("https://badexample.com/", ["example.com"])).toBe(false)
  })
})
