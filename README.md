<p align="center">
  <img src="site/logo.svg" alt="Itertron" width="120" height="120">
</p>

<h1 align="center">Itertron</h1>

<p align="center">
  A vendor-free, local-first AI coding agent for your terminal.
  <br />
  <strong>Use any model. Run offline. Keep your data.</strong>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> &middot;
  <a href="#features">Features</a> &middot;
  <a href="#configuration">Configuration</a> &middot;
  <a href="#architecture">Architecture</a> &middot;
  <a href="#development">Development</a>
</p>

---

## Why Itertron?

Most AI coding tools lock you into a single provider, require cloud connectivity, and send your code to remote servers. Itertron takes a different approach:

- **No vendor lock-in** — Switch between Anthropic, OpenAI, Gemini, OpenRouter, or local models with a single environment variable. No subscriptions required.
- **Native GPU inference** — Built-in mlx-lm for Apple Silicon, llama-server with CUDA for Linux/Windows. No Ollama dependency — it just works.
- **Persistent memory** — Learns across sessions. Auto-extracts context and consolidates knowledge overnight.
- **Multi-agent orchestration** — Spawn background agents with git worktree isolation for parallel work.
- **CC-compatible ecosystem** — Drop in your existing `~/.claude/skills/` and `~/.claude.json` MCP configs. Zero migration effort.
- **Fully local** — No telemetry, no cloud dependency. Your code never leaves your machine.
- **Cross-platform** — macOS, Linux, and Windows. Native binaries for all.

## How It Compares

|                   | Itertron               | Claude Code      | Codex CLI    | Aider        | OpenCode     | Goose          |
| ----------------- | ---------------------- | ---------------- | ------------ | ------------ | ------------ | -------------- |
| Multi-vendor      | 5 providers            | Anthropic only   | OpenAI only  | Via litellm  | Via AI SDK   | Model-agnostic |
| Local GPU         | mlx-lm + llama-server  | No               | No           | Via Ollama   | Via Ollama   | Via Ollama     |
| Persistent memory | SQLite + auto-extract  | File-based       | No           | No           | No           | No             |
| Skills            | Yes                    | Closed-source    | No           | No           | No           | Recipes        |

## Quick Start

```bash
# Install dependencies
npm install

# Configure your API key
cp .env.example .env
# Edit .env with your API key(s)

# Launch
npm run dev
```

## Features

### Tools & Integrations

- **30+ built-in tools** — File read/write/edit, bash, glob, grep, web fetch, web search, Jupyter notebooks, and more
- **MCP integration** — Connect to Model Context Protocol servers via stdio transport
- **Skills framework** — Loadable skills with YAML frontmatter, model-invocable or user-invocable

### Workflow

- **Permission engine** — Four modes (default, plan, accept edits, bypass) with rule-based allow/deny/ask
- **Session management** — Conversation history with resume support
- **Task management** — Create, track, and manage background tasks
- **Context compaction** — Automatic message compaction to stay within token limits
- **Cost tracking** — Per-session token usage and API cost monitoring

## Configuration

### Environment Variables

Create a `.env` file (see `.env.example`):

```bash
# Required: at least one provider API key
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
OPENROUTER_API_KEY=sk-or-...
GEMINI_API_KEY=...

# Select your provider
LLM_VENDOR=anthropic   # anthropic | openai | openrouter | gemini | local

# Optional: override models per vendor/tier
ITERTRON_CLAUDE_MODEL_DEFAULT=claude-sonnet-4-6
ITERTRON_OPENAI_MODEL_DEFAULT=gpt-5.4-mini
ITERTRON_MODEL_DEFAULT=...           # generic fallback (any vendor)
```

### JSONC Config

For non-secret settings (permissions, model overrides, tool visibility):

- **Global:** `~/.config/itertron/itertron.jsonc`
- **Project-local:** `./itertron.jsonc`

## Architecture

Itertron is a local-only terminal UI application. All tools execute in-process via Node.js — no Docker, no remote containers, no HTTP servers.

For the full system design, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Core Services

`createCoreServices()` in `src/core.ts` initializes the application:

| Service         | Description                                                        |
| --------------- | ------------------------------------------------------------------ |
| **Config**      | Merged from JSONC files, `.env`, and environment variables         |
| **DB**          | SQLite via better-sqlite3 at `~/.config/itertron/itertron.db`     |
| **Providers**   | Anthropic, OpenAI, Gemini, OpenRouter, local models                |
| **Tools**       | 30+ built-in tools in `src/tools/`                                 |
| **Skills**      | Loaded from `~/.claude/skills/` and `.itertron/skills/`            |
| **MCP**         | Servers from `~/.claude.json` (stdio transport)                    |
| **Agents**      | Built-in + loaded from `~/.config/itertron/agents/` and project    |
| **Memory**      | Persistent memory with auto-extraction and dream consolidation     |
| **Permissions** | Rule-based engine with four modes                                  |

### Project Structure

```
src/
├── cli/                  # TUI layer (React/Ink)
│   ├── entrypoint.tsx    # Entry point
│   ├── screens/          # Top-level screens
│   └── components/       # UI components
├── core.ts               # createCoreServices() factory
├── config.ts             # Config resolution
├── providers/            # LLM provider integrations
├── tools/                # Tool implementations
├── query/                # Inference loop, compaction, token budget
├── permissions/          # Permission engine
├── agents/               # Agent registry, worktree isolation
├── memory/               # Long-term memory, dream consolidation
├── storage/              # SQLite schema (Drizzle ORM), migrations
├── session/              # Session management
├── core/                 # Skills, MCP, context discovery
├── commands/             # Slash commands
├── prompt/               # System prompt builder
└── constants/            # Theme, spinner verbs, Unicode figures
```

## Development

```bash
npm run dev          # Launch TUI (tsx)
npm test             # Run tests (vitest)
npm run test:watch   # Watch mode
npm run build        # Production build (esbuild)
```

### Database

SQLite managed by Drizzle ORM. Schema at `src/storage/schema.ts`, migrations in `src/storage/migrations/`.

```bash
npm run db:generate  # Generate migration from schema changes
npm run db:migrate   # Apply migrations
npm run db:studio    # Open Drizzle Studio
```

### Adding Tools

Tools live in `src/tools/`. Each tool implements the `Tool` interface from `src/core/tools/types.ts`:

- `call(input, context)` — Execute the tool
- `checkPermissions(input, context)` — Permission check
- `inputSchema` — Zod schema for input validation
- `executionTarget(input)` — Returns `"inline"` or `"mcp"`

Register new tools in `src/tools/index.ts` via `registerAllTools()`.

### Code Style

- TypeScript ES modules (`"type": "module"`)
- React/Ink for terminal UI
- Zod v4 for schema validation
- Imports use `.js` extensions (ESM convention)

## License

[MIT](LICENSE)
