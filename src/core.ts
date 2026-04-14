import * as path from "node:path"
import * as os from "node:os"
import * as fs from "node:fs/promises"
import { existsSync } from "node:fs"
import { execSync, spawn } from "node:child_process"

import { resolveConfig, type ItertronConfig } from "./config.js"
import { initExtractMemories, executeExtractMemories } from "./memory/extraction.js"
import { initAutoDream, executeAutoDream } from "./memory/dream/orchestrator.js"
import type { StopHook } from "./query/types.js"
import { createLocalDb, type Db } from "./storage/db.js"
import { LocalStorageAdapter, type StorageAdapter } from "./storage/storage.js"
import { Bus } from "./bus.js"
import { SessionManager } from "./session/manager.js"
import { ProviderRegistry } from "./providers/registry.js"
import { createAnthropicProvider } from "./providers/anthropic.js"
import { createOpenAIProvider } from "./providers/openai.js"
import { createOpenRouterProvider } from "./providers/openrouter.js"
import { createGeminiProvider } from "./providers/gemini.js"
import { createLocalProvider } from "./providers/local.js"
import { registerAllTools } from "./tools/index.js"
import { ToolRegistry } from "./tools/registry.js"
import { buildPermissionContext, type PermissionContext } from "./permissions/engine.js"
import { buildSystemPrompt } from "./prompt/builder.js"
import { loadIdentityContent } from "./prompt/identity.js"
import { buildMemoryPrompt } from "./memory/prompt.js"
import { MemoryDb } from "./memory/db.js"
import { AgentRegistry } from "./agents/registry.js"
import { InProcessRunner, type BackgroundRunner } from "./agents/backgroundRunner.js"
import { TaskStore } from "./tasks/store.js"
import { SkillRegistry } from "./core/skills/registry.js"
import { parseSkillMarkdown } from "./core/skills/parser.js"
import { createSkillDefinition } from "./core/skills/types.js"
import type { SkillSource } from "./core/skills/types.js"
import { MCPConnectionManager } from "./core/mcp/connectionManager.js"
import { createStdioTransport } from "./core/mcp/stdioTransport.js"
import type { McpServerConfig, McpStdioConfig, ScopedMcpServerConfig } from "./core/mcp/types.js"
import { resolveGitShell } from "./tools/shellUtil.js"
import { initFeatureFlags } from "./core/features/runtime.js"

// ── CoreServices ─────────────────────────────────────────────────────────────

export interface CoreServices {
  config: ItertronConfig
  db: Db
  storage: StorageAdapter
  bus: Bus
  sessions: SessionManager
  providers: ProviderRegistry
  tools: ToolRegistry
  permissions: PermissionContext
  sandboxManager: null
  agentRegistry: AgentRegistry
  backgroundRunner: BackgroundRunner
  taskStore: TaskStore
  skillRegistry: SkillRegistry
  mcpConnectionManager: MCPConnectionManager
  buildSystemPrompt: (agent: string, directory: string, model?: string) => Promise<string>
  memoryStopHooks: StopHook[]
}

// ── WSL1 detection ─────────────────────────────────────────────────────────
function isWSL1(): boolean {
  try {
    const release = require("node:fs").readFileSync("/proc/version", "utf-8")
    // WSL1 has "Microsoft" in /proc/version, WSL2 has "microsoft-standard-WSL2"
    return /microsoft/i.test(release) && !/microsoft-standard-WSL2/i.test(release)
  } catch {
    return false
  }
}

// ── Local LLM server lifecycle ──────────────────────────────────────────────
// Uses llama-server (Linux/Windows) or mlx-lm (macOS) — both serve OpenAI-compatible API

/** PID of a local LLM server we spawned (so we can kill it on exit). */
let localLLMChildPid: number | undefined

function localLLMHealthURL(baseURL: string): string {
  // llama-server health: GET /health on the base (non-v1) URL
  // mlx-lm health: GET /v1/models works
  return baseURL.replace(/\/v1\/?$/, "/health")
}

async function isLocalLLMReachable(baseURL: string): Promise<boolean> {
  // Try both /health (llama-server) and /v1/models (mlx-lm)
  // Use AbortSignal.timeout to avoid hanging indefinitely on slow networks/ARM
  const opts = { signal: AbortSignal.timeout(3000) }
  return fetch(localLLMHealthURL(baseURL), opts).then(() => true).catch(() =>
    fetch(baseURL.replace(/\/?$/, "/models"), opts).then(() => true).catch(() => false)
  )
}

function killProcessOnPort(port: number): void {
  try {
    if (process.platform === "win32") {
      const output = execSync(`netstat -ano | findstr :${port} | findstr LISTENING`, { encoding: "utf-8" }).trim()
      for (const line of output.split("\n")) {
        const pid = line.trim().split(/\s+/).pop()
        if (pid && /^\d+$/.test(pid)) {
          try { execSync(`taskkill /F /PID ${pid}`, { stdio: "ignore" }) } catch {}
        }
      }
    } else {
      const pids = execSync(`lsof -ti :${port}`, { encoding: "utf-8" }).trim()
      if (pids) {
        for (const pid of pids.split("\n")) {
          try { process.kill(Number(pid), "SIGKILL") } catch {}
        }
      }
    }
  } catch {
    // No process on port — nothing to kill
  }
}

function startLocalLLMServer(config: ItertronConfig): void {
  const platform = process.platform
  const home = process.env.HOME ?? process.env.USERPROFILE ?? ""

  killProcessOnPort(8080)

  if (platform === "darwin") {
    // macOS: mlx-lm server (from venv)
    const model = "mlx-community/Qwen3.5-4B-4bit"
    const venvPython = path.join(home, ".itertron", "bin", "mlx-venv", "bin", "python3")
    const pythonBin = existsSync(venvPython) ? venvPython : "python3"
    const child = spawn(pythonBin, ["-m", "mlx_lm.server", "--model", model, "--port", "8080"], {
      stdio: "ignore",
    })
    localLLMChildPid = child.pid
  } else if (platform === "win32") {
    // Windows: llama-server
    const appData = process.env.LOCALAPPDATA ?? ""
    const llamaBin = path.join(appData, "itertron", "bin", "llama-server.exe")
    const modelPath = path.join(appData, "itertron", "models", "Qwen3.5-4B-Q4_0.gguf")

    // Check if binary exists before trying to start it
    if (!existsSync(llamaBin)) {
      console.error(`[llama-server] Binary not found at: ${llamaBin}`)
      return
    }
    if (!existsSync(modelPath)) {
      console.error(`[llama-server] Model file not found at: ${modelPath}`)
      return
    }

    const threads = String(os.cpus().length)
    const child = spawn(llamaBin, ["-m", modelPath, "--host", "127.0.0.1", "--port", "8080", "-c", "8192", "-n", "2048", "--threads", threads], {
      stdio: "ignore",
    })
    localLLMChildPid = child.pid
  } else {
    // Linux: llama-server
    const llamaBin = path.join(home, ".itertron", "bin", "llama-server")
    const modelPath = path.join(home, ".itertron", "models", "Qwen3.5-4B-Q4_0.gguf")
    const threads = String(os.cpus().length)
    const llamaDir = path.dirname(llamaBin)

    // WSL1 workaround: getauxval() returns 0x0 for all HWCAP values, so
    // llama-server's CPU backend detection fails. Build a tiny shim .so that
    // returns basic ARM features and inject it via LD_PRELOAD.
    const shimPath = path.join(llamaDir, "hwcap_fix.so")
    const env: Record<string, string> = {
      ...process.env as Record<string, string>,
      LD_LIBRARY_PATH: `${llamaDir}${process.env.LD_LIBRARY_PATH ? `:${process.env.LD_LIBRARY_PATH}` : ""}`,
    }
    if (isWSL1() && !existsSync(shimPath)) {
      try {
        const shimSrc = `#include <sys/auxv.h>\nunsigned long getauxval(unsigned long type) {\n  if (type == 16) return 0x3f;\n  if (type == 26) return 0x0;\n  return 0;\n}\n`
        const srcPath = path.join(llamaDir, "hwcap_fix.c")
        require("node:fs").writeFileSync(srcPath, shimSrc)
        execSync(`gcc -shared -fPIC -o "${shimPath}" "${srcPath}"`, { stdio: "ignore" })
        require("node:fs").unlinkSync(srcPath)
      } catch {
        console.warn("[llama-server] WSL1 detected but could not build hwcap shim (install gcc)")
      }
    }
    if (existsSync(shimPath)) {
      env.LD_PRELOAD = shimPath
    }

    const child = spawn(llamaBin, ["-m", modelPath, "--host", "127.0.0.1", "--port", "8080", "-c", "8192", "-n", "2048", "--threads", threads], {
      stdio: "ignore",
      env,
    })
    localLLMChildPid = child.pid
  }
}

/** Kill the local LLM server if we spawned one. */
export function shutdownLocalLLM(): void {
  if (localLLMChildPid == null) return
  try {
    process.kill(localLLMChildPid, "SIGTERM")
  } catch {
    // Already dead — ignore
  }
  localLLMChildPid = undefined
}

async function ensureLocalLLM(
  config: ItertronConfig,
  onStatus?: (message: string) => void,
): Promise<void> {
  const baseURL = config.provider.local.baseURL
  const backend = process.platform === "darwin" ? "mlx-lm" : "llama-server"

  // 1. Is the server already reachable?
  if (!await isLocalLLMReachable(baseURL)) {
    onStatus?.(`waiting for local model (${backend})`)
    startLocalLLMServer(config)

    // Wait up to 30s for the server to become reachable (model loading can take time)
    const deadline = Date.now() + 30_000
    while (Date.now() < deadline) {
      if (await isLocalLLMReachable(baseURL)) break
      await new Promise((r) => setTimeout(r, 500))
    }
    onStatus?.("")

    if (!await isLocalLLMReachable(baseURL)) {
      let errorMsg = "Failed to start local LLM server."

      if (process.platform === "win32") {
        const appData = process.env.LOCALAPPDATA ?? ""
        const llamaBin = path.join(appData, "itertron", "bin", "llama-server.exe")

        if (!existsSync(llamaBin)) {
          errorMsg = `Local LLM binary not found at: ${llamaBin}\n\nRun the installer: powershell -c "irm https://itertron.com/install.ps1 | iex"`
        } else {
          errorMsg = `Local LLM server failed to start. This may be due to:\n` +
            `• Insufficient memory (4B model needs ~8GB RAM)\n` +
            `• Corrupted binary\n` +
            `• Antivirus blocking the executable\n\n` +
            `Try switching to online provider: edit ~/.itertron/.env and set LLM_VENDOR=openrouter\n` +
            `Or reinstall: powershell -c "irm https://itertron.com/install.ps1 | iex"`
        }
      } else {
        const installCmd = "curl -fsSL https://itertron.com/install.sh | bash"
        errorMsg = `Failed to start local LLM server. Run the installer: ${installCmd}`
      }

      throw new Error(errorMsg)
    }
  }
}

// ── Factory ──────────────────────────────────────────────────────────────────

export interface CoreServicesOptions {
  overrides?: Partial<ItertronConfig>
  onStatus?: (message: string) => void
}

export async function createCoreServices(
  overridesOrOptions?: Partial<ItertronConfig> | CoreServicesOptions,
): Promise<CoreServices> {
  // Support both legacy (overrides only) and new (options object) signatures
  const opts: CoreServicesOptions =
    overridesOrOptions && ("onStatus" in overridesOrOptions || "overrides" in overridesOrOptions)
      ? overridesOrOptions as CoreServicesOptions
      : { overrides: overridesOrOptions as Partial<ItertronConfig> | undefined }
  const overrides = opts.overrides
  const onStatus = opts.onStatus
  // 1. Config
  const config = resolveConfig(overrides as Parameters<typeof resolveConfig>[0])
  initFeatureFlags(config)

  // 2. DB
  const dbDir = path.join(os.homedir(), ".config", "itertron")
  await fs.mkdir(dbDir, { recursive: true })
  const dbPath = path.join(dbDir, "itertron.db")
  const db = createLocalDb(dbPath)

  // 3. Storage
  const storageRoot = path.join(os.homedir(), ".config", "itertron", "storage")
  const storage = new LocalStorageAdapter(storageRoot)

  // 4. Bus
  const bus = new Bus()

  // 5. SessionManager
  const sessions = new SessionManager(db)

  // 6. ProviderRegistry
  const providers = new ProviderRegistry()
  if (config.provider.anthropic.apiKey) {
    providers.register(createAnthropicProvider(config.provider.anthropic.apiKey))
  }
  if (config.provider.openai.apiKey) {
    providers.register(createOpenAIProvider(config.provider.openai.apiKey))
  }
  if (config.provider.gemini.apiKey) {
    providers.register(createGeminiProvider(config.provider.gemini.apiKey))
  }
  const localBaseURL = config.provider.local.baseURL || "http://localhost:8080/v1"
  if (config.vendor === "local") {
    await ensureLocalLLM(config, onStatus)
  }
  providers.register(createLocalProvider(localBaseURL))
  // OpenRouter last — its "*/*" pattern is a catch-all for vendor/model IDs
  if (config.provider.openrouter.apiKey) {
    providers.register(createOpenRouterProvider(config.provider.openrouter.apiKey))
  }

  // 7. ToolRegistry
  const tools = registerAllTools()

  // 8. Permissions
  const mode = derivePermissionMode(config)
  const permissions = buildPermissionContext(mode, config.permission)

  // 10. AgentRegistry
  const agentRegistry = new AgentRegistry()
  agentRegistry.registerBuiltins()
  await agentRegistry.loadFromDisk([
    path.join(os.homedir(), ".config", "itertron", "agents"),
    path.join(config.cwd, ".itertron", "agents"),
    path.join(config.cwd, "workspace", "agents"),
  ])

  // 11. BackgroundRunner
  const backgroundRunner = new InProcessRunner(bus)

  // 12. TaskStore
  const taskStore = new TaskStore()

  // 13. SkillRegistry — load skills from disk (CC-compatible ~/. claude/skills/*/SKILL.md)
  const skillRegistry = new SkillRegistry()
  const skillDirs = [
    { dir: path.join(os.homedir(), ".claude", "skills"), source: "user" as SkillSource },
    { dir: path.join(config.cwd, ".itertron", "skills"), source: "project" as SkillSource },
  ]
  await Promise.all(skillDirs.map(async ({ dir, source }) => {
    try {
      const entries = await fs.readdir(dir)
      await Promise.all(entries.map(async (name) => {
        const entryPath = path.join(dir, name)
        const stat = await fs.stat(entryPath).catch(() => null)
        if (!stat?.isDirectory()) return
        const skillFile = path.join(dir, name, "SKILL.md")
        try {
          const raw = await fs.readFile(skillFile, "utf-8")
          const parsed = parseSkillMarkdown(raw)
          skillRegistry.register(createSkillDefinition({
            name: parsed.name ?? name,
            description: parsed.description ?? "",
            aliases: parsed.aliases ?? [],
            content: parsed.content,
            source,
            userInvocable: parsed.userInvocable ?? true,
            allowedTools: parsed.allowedTools,
            deniedTools: parsed.deniedTools,
            model: parsed.model,
            whenToUse: parsed.whenToUse ?? "",
            argumentHint: parsed.argumentHint,
            disableModelInvocation: parsed.disableModelInvocation ?? false,
            hooks: parsed.hooks,
          }))
        } catch {
          // SKILL.md not found or unreadable — skip
        }
      }))
    } catch {
      // Directory doesn't exist — skip
    }
  }))

  // 14. MCP — discover servers from ~/.claude.json, connect, register tools
  const mcpConnectionManager = new MCPConnectionManager((name, cfg) => {
    if (cfg.transport === "stdio") {
      return createStdioTransport(cfg as McpStdioConfig)
    }
    throw new Error(`Unsupported MCP transport: ${cfg.transport}`)
  })

  // Load MCP server configs from ~/.claude.json (CC-compatible)
  const mcpServers: Record<string, ScopedMcpServerConfig> = {}
  try {
    const claudeJsonPath = path.join(os.homedir(), ".claude.json")
    const claudeJson = JSON.parse(await fs.readFile(claudeJsonPath, "utf-8"))
    if (claudeJson.mcpServers && typeof claudeJson.mcpServers === "object") {
      for (const [name, raw] of Object.entries(claudeJson.mcpServers)) {
        const cfg = raw as Record<string, unknown>
        // CC uses "type" field; normalize to "transport"
        const transport = (cfg.transport ?? cfg.type ?? "stdio") as string
        if (transport === "stdio") {
          mcpServers[name] = {
            transport: "stdio",
            command: cfg.command as string,
            args: (cfg.args as string[]) ?? [],
            env: (cfg.env as Record<string, string>) ?? {},
            scope: "user",
          }
        }
        // Other transports can be added later
      }
    }
  } catch {
    // ~/.claude.json missing or unparseable — no MCP servers
  }

  if (Object.keys(mcpServers).length > 0) {
    await mcpConnectionManager.connectAll(mcpServers)
    const mcpTools = await mcpConnectionManager.collectTools()
    for (const tool of mcpTools) {
      tools.register(tool)
    }
  }

  // 15. buildSystemPrompt helper
  const buildPrompt = async (agent: string, directory: string, model?: string): Promise<string> => {
    const identityContent = loadIdentityContent(directory)
    const memDb = new MemoryDb(db)
    const allMemories = await memDb.list()
    const memoryContent = config.autoMemoryEnabled
      ? buildMemoryPrompt(allMemories)
      : ""

    // Collect model-invocable skills from both registry and DB
    const registrySkills = skillRegistry.listModelInvocable()
      .map((s) => ({ name: s.name, description: s.description ?? "" }))
    const dbSkills = (await db.listSkills())
      .filter((s) => s.modelInvocable && s.enabled)
      .map((s) => ({ name: s.name, description: s.description ?? "" }))
    // Merge — registry takes precedence, dedup by name
    const seen = new Set(registrySkills.map((s) => s.name))
    const skills = [...registrySkills, ...dbSkills.filter((s) => !seen.has(s.name))]

    // Git info
    const gitInfo = detectGit(directory)

    // MCP server info
    const mcpServers = mcpConnectionManager.getConnections().map((c) => ({
      name: c.name,
      status: c.status,
      tools: (tools as ToolRegistry).deferredNames().filter((n) => n.startsWith(`mcp__${c.name}__`)),
    }))

    return buildSystemPrompt({
      agent,
      directory,
      model: model ?? config.model.default,
      tools,
      memoryContent,
      identityContent,
      skills,
      mcpServers,
      instructions: config.instructions,
      isGitRepo: gitInfo.isGitRepo,
      gitBranch: gitInfo.branch,
    })
  }

  // Memory hooks
  initExtractMemories()
  initAutoDream()

  const memoryStopHooks: StopHook[] = [
    {
      name: "extractMemories",
      async execute(messages, lastAssistant) {
        await executeExtractMemories(messages, lastAssistant, config, providers, db)
        return {}
      },
    },
    {
      name: "autoDream",
      async execute(messages, lastAssistant) {
        const sessionId = ""
        await executeAutoDream(messages, lastAssistant, config, providers, db, sessionId)
        return {}
      },
    },
  ]

  return {
    config,
    db,
    storage,
    bus,
    sessions,
    providers,
    tools,
    permissions,
    sandboxManager: null,
    agentRegistry,
    backgroundRunner,
    taskStore,
    skillRegistry,
    mcpConnectionManager,
    buildSystemPrompt: buildPrompt,
    memoryStopHooks,
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

type PermissionMode = "default" | "plan" | "bypassPermissions" | "acceptEdits"

function derivePermissionMode(config: ItertronConfig): PermissionMode {
  // Check for a "mode" key in the permission config (e.g. { "mode": "plan" })
  const explicit = (config.permission as Record<string, string>)["mode"]
  if (
    explicit === "plan" ||
    explicit === "bypassPermissions" ||
    explicit === "acceptEdits"
  ) {
    return explicit
  }
  return "default"
}

interface GitInfo {
  isGitRepo: boolean
  branch?: string
}

function detectGit(directory: string): GitInfo {
  // Use MinGit on Windows, system git on Linux/macOS
  const gitShell = resolveGitShell()
  const execOptions = {
    cwd: directory,
    stdio: "ignore" as const,
    ...(gitShell ? { shell: gitShell } : {}),
  }

  try {
    execSync("git rev-parse --git-dir", execOptions)
  } catch {
    return { isGitRepo: false }
  }

  try {
    const branch = execSync("git rev-parse --abbrev-ref HEAD", {
      cwd: directory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      ...(gitShell ? { shell: gitShell } : {}),
    }).trim()
    return { isGitRepo: true, branch: branch || undefined }
  } catch {
    return { isGitRepo: true }
  }
}
