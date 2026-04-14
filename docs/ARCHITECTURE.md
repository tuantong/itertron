# Itertron — Complete System Architecture

> A comprehensive blueprint for building itertron from scratch.
> Itertron is an AI coding agent TUI built with TypeScript, React/Ink, and SQLite.

---

## Table of Contents

1. [High-Level Overview](#1-high-level-overview)
2. [Technology Stack](#2-technology-stack)
3. [Entry Points & Bootstrap Sequence](#3-entry-points--bootstrap-sequence)
4. [State Management](#4-state-management)
5. [Terminal UI (React/Ink)](#5-terminal-ui-reactink)
6. [Query Engine & LLM Integration](#6-query-engine--llm-integration)
7. [Tool System](#7-tool-system)
8. [Permission & Security System](#8-permission--security-system)
9. [Context Management](#9-context-management)
10. [Provider Abstraction](#10-provider-abstraction)
11. [System Prompt Assembly](#11-system-prompt-assembly)
12. [Skills System](#12-skills-system)
13. [Command System (Slash Commands)](#13-command-system-slash-commands)
14. [MCP (Model Context Protocol) Integration](#14-mcp-model-context-protocol-integration)
15. [Agent System](#15-agent-system)
16. [Task System](#16-task-system)
17. [Session & History Management](#17-session--history-management)
18. [Database & Storage](#18-database--storage)
19. [Memory Architecture](#19-memory-architecture)
20. [Configuration System](#20-configuration-system)
21. [Keybinding System](#21-keybinding-system)
22. [Feature Gating](#22-feature-gating)
23. [Cost Tracking](#23-cost-tracking)
24. [Build Pipeline](#24-build-pipeline)
25. [Key Design Patterns](#25-key-design-patterns)
26. [File Structure Reference](#26-file-structure-reference)

---

## 1. High-Level Overview

### What Itertron Is

Itertron is a terminal-based AI coding agent that:
- Runs as a local CLI application in the user's terminal
- Sends multi-turn conversations to LLM providers (Anthropic, OpenAI, Gemini, OpenRouter, local models)
- Executes tools (file read/write, bash, search, web fetch, etc.) on behalf of the model
- Manages permissions, context windows, and cost tracking
- Supports multi-agent orchestration, persistent memory, and MCP server integration
- Stores all data locally — no remote servers, no cloud dependencies

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     Terminal (stdin/stdout)                  │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────┴─────────────────────────────────┐
│                    React/Ink TUI Layer                       │
│  ┌──────────┐ ┌──────────┐ ┌───────────┐ ┌──────────────┐  │
│  │ InputBox │ │ Message  │ │ StatusBar │ │  Permission  │  │
│  │          │ │   List   │ │           │ │    Prompt    │  │
│  └──────────┘ └──────────┘ └───────────┘ └──────────────┘  │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────┴─────────────────────────────────┐
│                    Core Services Layer                       │
│  ┌────────┐ ┌──────────┐ ┌───────┐ ┌──────┐ ┌───────────┐ │
│  │ Config │ │Providers │ │ Tools │ │  Bus │ │Permissions│ │
│  └────────┘ └──────────┘ └───────┘ └──────┘ └───────────┘ │
│  ┌────────┐ ┌──────────┐ ┌───────┐ ┌──────┐ ┌───────────┐ │
│  │Sessions│ │  Agents  │ │Skills │ │Tasks │ │  Memory   │ │
│  └────────┘ └──────────┘ └───────┘ └──────┘ └───────────┘ │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────┴─────────────────────────────────┐
│                    Query Engine                              │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────────────┐ │
│  │  Multi-turn  │ │   Streaming  │ │  Tool Execution +    │ │
│  │    Loop      │ │   Pipeline   │ │  Compaction          │ │
│  └──────────────┘ └──────────────┘ └──────────────────────┘ │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────┴─────────────────────────────────┐
│                   Storage Layer                              │
│  ┌──────────┐ ┌──────────────┐ ┌──────────────────────────┐ │
│  │  SQLite  │ │ Local Files  │ │  MCP Servers (stdio)     │ │
│  └──────────┘ └──────────────┘ └──────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Technology Stack

| Layer | Technology |
|-------|-----------|
| Language | TypeScript (ES modules, `.js` extensions) |
| Runtime | Node.js 22+ |
| TUI Framework | React + Ink (terminal React renderer) |
| Database | SQLite via better-sqlite3 + Drizzle ORM |
| Schema Validation | Zod v4 |
| LLM SDKs | @anthropic-ai/sdk, openai |
| MCP | @modelcontextprotocol/sdk |
| Markdown | marked (lexer for streaming) |
| Bundler | esbuild |
| Test Runner | vitest |
| Frontmatter | gray-matter (YAML parsing for agents/skills) |

---

## 3. Entry Points & Bootstrap Sequence

### Entry Point

```
src/cli/entrypoint.tsx
```

The entry point performs three actions:
1. Registers process signal handlers (SIGINT, SIGTERM, exit) for cleanup
2. Extracts CLI arguments — first argument becomes `initialPrompt`
3. Calls Ink's `render()` to mount the React tree starting at `<REPL />`

### Bootstrap Sequence

```
entrypoint.tsx
  └→ render(<REPL />)
       └→ useEffect → createCoreServices()
            ├→ resolveConfig()          — merge JSONC + env + settings
            ├→ initFeatureFlags()       — runtime feature flags
            ├→ createLocalDb()          — SQLite at ~/.config/itertron/
            ├→ LocalStorageAdapter()    — file-based KV store
            ├→ Bus()                    — pub/sub event emitter
            ├→ SessionManager()         — CRUD for conversations
            ├→ ProviderRegistry()       — register all LLM providers
            ├→ ToolRegistry()           — register 30+ built-in tools
            ├→ buildPermissionContext() — permission rules from config
            ├→ AgentRegistry()          — load agents from disk
            ├→ TaskStore()              — in-memory task tracking
            ├→ SkillRegistry()          — load skills from disk
            ├→ MCPConnectionManager()   — connect to MCP servers
            ├→ initExtractMemories()    — memory extraction hooks
            ├→ initAutoDream()          — memory consolidation hooks
            └→ buildSystemPrompt()      — prompt builder function
       └→ store.setState({ services loaded })
       └→ render(<App services={services} />)
```

### createCoreServices()

The central factory function in `src/core.ts`. Accepts optional config overrides and an `onStatus` callback for boot progress reporting. Returns a `CoreServices` object:

```typescript
interface CoreServices {
  config: ItertronConfig
  db: Db
  storage: StorageAdapter
  bus: Bus
  sessions: SessionManager
  providers: ProviderRegistry
  tools: ToolRegistry
  permissions: PermissionContext
  agentRegistry: AgentRegistry
  backgroundRunner: BackgroundRunner
  taskStore: TaskStore
  skillRegistry: SkillRegistry
  mcpConnectionManager: MCPConnectionManager
  buildSystemPrompt: (agent: string, directory: string, model?: string) => Promise<string>
  memoryStopHooks: StopHook[]
}
```

### Local LLM Lifecycle

When `vendor` is `"local"`, the factory:
1. Checks if a local LLM server is already reachable
2. If not, spawns one: `mlx-lm` on macOS, `llama-server` on Linux/Windows
3. Waits for health check to pass (retries with backoff)
4. Registers cleanup on process exit

---

## 4. State Management

### External Store Pattern

Itertron uses an external reactive store (not React state) for the application state tree. This decouples state from the React render cycle and enables fine-grained subscriptions.

```
src/core/state/store.ts     — createStore<T>() factory
src/core/state/types.ts     — Store, StateAccessor, DeepImmutable
src/core/state/AppState.ts  — full state tree definition
src/core/state/selectors.ts — typed selector functions
src/core/state/onChange.ts   — store → bus bridge
src/cli/state/context.ts    — React context provider
src/cli/state/hooks.ts      — useAppState(), useSetAppState()
```

### Store Implementation

```typescript
function createStore<T>(initialState: T): Store<T> {
  let state = initialState
  const listeners = new Set<() => void>()

  return {
    getState: () => state as DeepImmutable<T>,
    setState: (updater) => {
      state = updater(state)
      listeners.forEach(l => l())
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}
```

### AppState Tree

```typescript
interface AppState {
  // Session
  sessionId: string
  cwd: string

  // Conversation
  messages: StreamMessage[]
  isLoading: boolean

  // Model
  mainLoopModel: string
  vendor: VendorId
  modelConfig: ModelTierConfig    // { default, large, medium, small }
  thinkingConfig: { enabled: boolean; budgetTokens?: number }

  // Permissions
  permissionMode: PermissionMode  // "default" | "plan" | "bypassPermissions" | "acceptEdits"

  // Tasks
  tasks: Record<string, TaskState>

  // Agents
  agentNameRegistry: Map<string, string>
  teamContext?: TeamContext

  // MCP
  mcpClients: MCPServerConnection[]

  // Cost
  costState: CostState

  // Hooks
  hooksConfig: HooksConfig
}
```

### CLI-Extended State

The TUI layer extends AppState with streaming-specific fields:

```typescript
interface CliAppState extends AppState {
  streamingText: string              // accumulating text from current stream
  thinkingText: string               // model's thinking/reasoning text
  activeToolCalls: ToolCallInfo[]    // in-flight tool calls
  statusMessage: string              // API status ("loading model", etc.)
}
```

### React Integration

Components access state via `useSyncExternalStore`:

```typescript
// Read state (re-renders only when selector value changes)
const messages = useAppState(s => s.messages)

// Update state
const setState = useSetAppState()
setState(prev => ({ ...prev, isLoading: true }))
```

### State Change → Bus Events

`attachOnChangeObservers(store, bus)` subscribes to the store and emits bus events when key state fields change (isLoading, sessionId), bridging the reactive store to the event-driven subsystems.

---

## 5. Terminal UI (React/Ink)

### Component Hierarchy

```
<REPL>                          — boot, store + services init
  <StoreProvider>               — React context for store
    <KeybindingSetup>           — keybinding context provider
      <App>                     — root: query dispatch, permission handling
        ├─ [Welcome Screen]     — when no conversation started
        │  <WelcomeBox>         — bordered container with title
        │    <WelcomeBanner>    — mascot, greeting, model, directory
        │    <TipsPanel>        — tips + recent activity
        │
        ├─ [Conversation]       — when messages exist
        │  <MessageList>        — scrollable message history
        │    <MessageRow>       — single message (text, tools, images)
        │      <ToolUseBlock>   — tool invocation display
        │      <StreamingMarkdown> — streaming text render
        │
        ├─ [Input]
        │  <PermissionPrompt>   — permission request modal (replaces input)
        │  OR
        │  <InputBox>           — text input + autocomplete + history
        │    <BaseTextInput>    — raw input with cursor
        │    <AutocompleteMenu> — slash command suggestions
        │    <PromptInputFooter> — help text / chord display
        │
        ├─ [Settings]
        │  <ConfigPanel>        — interactive settings editor (vendor, model, keys, etc.)
        │
        └─ <StatusBar>          — bottom line: mode, model, tokens, cost
```

### Component Roles

| Component | Purpose |
|-----------|---------|
| `REPL` | Boot orchestrator. Creates store, initializes services, wraps everything in providers. |
| `App` | Root component. Manages query lifecycle, permission flow, command routing. |
| `WelcomeBox` | Unicode-bordered container with title bar and left/right panel split. |
| `WelcomeBanner` | ASCII mascot, username greeting, model name, abbreviated working directory. |
| `TipsPanel` | Usage tips and recent session activity. |
| `MessageList` | Renders normalized messages. Shows `thinkingText` and `streamingText` during streaming. |
| `MessageRow` | Single message renderer. Routes content blocks: text, images, tool_use, tool_result. |
| `ToolUseBlock` | Displays tool name, arguments, and result preview with tool-specific formatting. |
| `StreamingMarkdown` | Lexes markdown incrementally. Splits into stable prefix (full render) and unstable suffix (raw ANSI). |
| `InputBox` | Text input with history navigation, image attachment, and slash command autocomplete. |
| `BaseTextInput` | Low-level Ink input hook. Tracks cursor position, handles word-aware navigation. Image markers (`[Image #N]`) are treated as atomic units. |
| `AutocompleteMenu` | Slides up when `/` typed. Filters and highlights matching commands. |
| `StatusBar` | Left: permission mode badge. Right: vendor, model, context %, tokens (in/out), status message, cost. |
| `PermissionPrompt` | Routes by tool type: `BashPermissionRequest`, `FileEditPermissionRequest`, `DefaultPermissionRequest`. User responds y/n. |
| `ConfigPanel` | Interactive settings editor. Displays all settings (vendor, models, API keys, memory, compaction). Supports enum cycling, boolean toggle, text input, and action triggers (e.g. local model download). |

### Input Flow

```
Keystroke
  → Ink useInput hook (App.tsx)
  → KeybindingContext.resolve(input, key)
    ├─ Match found → invokeAction(action) → registered handlers
    ├─ Chord started → wait for next keystroke (1s timeout)
    └─ No match → pass to BaseTextInput
        → onChange → InputBox state update
        → Enter → handleSubmit()
            ├─ Slash command → CommandRegistry.resolve(name)
            └─ Regular text → query dispatcher
```

### Query Dispatch (UI Side)

When the user submits a query:

1. `handleSubmit()` in App.tsx validates input and checks services
2. Builds `QueryDeps` (callModel, compaction functions, etc.)
3. Creates `QueryContext` with toolContext (db, bus, storage, permissions)
4. Calls `query(deps)` which returns an async generator
5. Iterates events, dispatching each to the store:

```typescript
for await (const event of gen) {
  dispatchQueryEvent(store, event)
}
```

6. `dispatchQueryEvent` maps events to state updates:

| Event | State Update |
|-------|-------------|
| `stream_request_start` | `isLoading = true` |
| `text-delta` | `streamingText += text` |
| `thinking-delta` | `thinkingText += text` |
| `tool-call` | `activeToolCalls.push(...)` |
| `tool_execution_end` | `activeToolCalls = []` |
| `usage` | `costState += tokens/cost` |
| `message` | `messages.push(message)` |
| `done` | `streamingText = ""; thinkingText = ""` |
| `error` | Format and display; `isLoading = false` if not recoverable |

---

## 6. Query Engine & LLM Integration

### The Core Loop

The query engine is a **multi-turn agentic loop** implemented as an async generator. Each iteration represents one API call + tool execution cycle.

```
src/core/query/query.ts  — core async generator
src/query/loop.ts        — legacy adapter wrapper
```

### Loop Phases (per turn)

```
Phase 1: COMPACTION
  ├─ Microcompact (truncate large tool results > 10KB)
  ├─ Snip history (drop oldest messages beyond warning threshold)
  ├─ Drain staged collapses
  ├─ Auto-compact check (LLM-driven summarization if near limit)
  └─ Blocking limit check (< 3KB headroom → terminate)

Phase 2: API CALL
  ├─ Stream to provider (model, system prompt, messages, tools)
  └─ Collect events: text-delta, thinking-delta, tool-call, usage, done

Phase 3: BUILD ASSISTANT MESSAGE
  └─ Combine text + tool_use blocks → StreamMessage

Phase 4: MAX OUTPUT TOKENS RECOVERY
  ├─ First hit → escalate to 64KB output limit
  ├─ Attempts 2-3 → re-prompt "resume from where you left off"
  └─ Attempt 4+ → terminate

Phase 5: STOP HOOKS & COMPLETION
  ├─ Execute registered stop hooks (memory extraction, etc.)
  ├─ Hook can block continuation or inject errors
  └─ No tool calls + no blocking → return Terminal("completed")

Phase 6: TOOL EXECUTION
  ├─ Classify tools: concurrent vs sequential
  ├─ Permission check each tool (allow/deny/ask)
  ├─ Execute concurrent tools in parallel (Promise.all)
  ├─ Execute sequential tools one-by-one
  └─ Wrap results in tool_result messages

Phase 7: MAX TURNS CHECK
  └─ turnCount >= maxTurns (default 50) → terminate

Phase 8: CONTINUE
  └─ Append messages, increment turn, loop to Phase 1
```

### Query State

```typescript
interface QueryState {
  messages: StreamMessage[]
  turnCount: number
  recoveryCount: number
  hasAttemptedReactiveCompact: boolean
  autoCompactTracking: {
    compacted: boolean
    turnCounter: number
    consecutiveFailures: number
  }
  maxOutputTokensOverride?: number
  stopHookActive: boolean
  lastStopReason?: string
  collapseState?: CollapseState
}
```

### Event Types

The query generator yields these events:

```typescript
type QueryEvent =
  | { type: "stream_request_start"; turnCount: number }
  | { type: "text-delta"; text: string }
  | { type: "thinking-delta"; text: string }
  | { type: "tool-call"; id: string; name: string; args: Record<string, unknown> }
  | { type: "tool_execution_start"; tools: ToolCallInfo[] }
  | { type: "tool_execution_end"; results: ToolResultInfo[] }
  | { type: "usage"; input: number; output: number; cacheRead?: number; cacheWrite?: number; model: string }
  | { type: "status"; message: string }
  | { type: "done"; stopReason: string }
  | { type: "error"; error: Error; recoverable: boolean }
  | { type: "message"; message: StreamMessage }
```

### Terminal Reasons

```typescript
type TerminalReason =
  | "completed"          // model finished naturally
  | "blocking_limit"     // context window exhausted
  | "model_error"        // provider error
  | "aborted_streaming"  // user cancelled during stream
  | "aborted_tools"      // user cancelled during tool execution
  | "prompt_too_long"    // prompt exceeds model limit
  | "max_turns"          // hit turn limit
  | "stop_hook_prevented" // stop hook blocked continuation
```

### Streaming Tool Executor

```
src/query/streamingToolExecutor.ts
```

Handles parallel/sequential tool execution after the model yields tool calls:

1. Classify each tool via `isConcurrencySafe(args)`
2. Run concurrent-safe tools in parallel (`Promise.all`)
3. Run sequential tools one-by-one
4. For each tool:
   - Check permission → allow/deny/ask
   - If "ask" → request user approval via bus
   - Execute and wrap result in `tool_result` message block

---

## 7. Tool System

### Tool Interface

```
src/core/tools/types.ts
```

Every tool implements this interface:

```typescript
interface Tool<Input, Output> {
  // Identity
  name: string
  aliases?: string[]
  inputSchema: ZodSchema
  maxResultSizeChars: number
  shouldDefer?: boolean

  // Lifecycle
  call(input: Input, context: ToolUseContext): Promise<ToolResult<Output>>
  description(): string
  prompt(): string
  checkPermissions(input: Input, context: ToolUseContext): PermissionResult

  // Security classification
  isConcurrencySafe(input: Input): boolean
  isReadOnly(input: Input): boolean
  isDestructive(input: Input): boolean
  executionTarget(input: Input): "inline" | "mcp"

  // Rendering (for TUI display)
  renderToolUseMessage(input: Input): string
  renderToolResultMessage(output: Output): string
}
```

### Tool Registry

```
src/core/tools/registry.ts
```

Two-tier registry:

```
┌─────────────────────┐    ┌─────────────────────┐
│   Eager (30 tools)  │    │  Deferred (3 tools)  │
│                     │    │                       │
│ Loaded at startup.  │    │ Available on demand.  │
│ Sent to LLM in     │    │ Activated via          │
│ tool definitions.   │    │ ToolSearch tool.       │
└─────────────────────┘    └───────────────────────┘
```

- `register(tool)` — adds to eager or deferred based on `shouldDefer`
- `get(name)` — looks up by name or alias
- `activate(name)` — moves deferred tool into eager
- `definitions()` — returns `ToolDef[]` for LLM (eager tools only)
- `deferredNames()` — returns names of deferred tools (hinted in system prompt)
- `execute(name, args, ctx)` — validate input, call tool, truncate oversized output

### Built-in Tool Catalog

**File I/O:**

| Tool | Type | Behavior |
|------|------|----------|
| Read | read-only | Read files with line numbers. Caches content for staleness checks. Blocks `/dev/*`. |
| Write | write | Write files. Requires prior Read (safety check). Creates parent dirs. |
| Edit | write | Exact string replacement. Requires prior Read. Unique match required (unless `replace_all`). |
| Glob | read-only | File pattern matching via `globSync`. Returns up to 100 results. |
| Grep | read-only | Wrapper around ripgrep (`rg`). Modes: content, files_with_matches, count. |

**Shell:**

| Tool | Type | Behavior |
|------|------|----------|
| Bash | write | Execute shell commands. Default 120s timeout, max 600s. Detects destructive commands. Background mode support. |

**Web:**

| Tool | Type | Behavior |
|------|------|----------|
| WebFetch | read-only | Fetch URL, strip HTML, return first 50KB. |
| WebSearch | read-only | Web search (stub — suggests WebFetch). |

**Agents & Skills:**

| Tool | Type | Behavior |
|------|------|----------|
| Agent | write | Spawn sub-agent with model override, optional worktree isolation, background execution. |
| SendMessage | write | Send a message to a running background agent. |
| Skill | mixed | Invoke skills from registry. Checks `userInvocable` flag. |
| Config | mixed | View/modify configuration settings. |

**Tasks:**

| Tool | Type | Behavior |
|------|------|----------|
| TaskCreate | write | Create task with subject, description, metadata. |
| TaskUpdate | write | Update status, details, dependencies. |
| TaskGet | read-only | Retrieve single task. |
| TaskList | read-only | List all tasks in session. |
| TaskOutput | read-only | Fetch completed task output. |
| TaskStop | write | Delete/cancel task. |

**Memory & Modes:**

| Tool | Type | Behavior |
|------|------|----------|
| EnterPlanMode | write | Switch to read-only permission mode. |
| ExitPlanMode | write | Restore normal permissions. |
| EnterWorktree | write | Git worktree isolation (via Agent tool). |
| ExitWorktree | write | Cleanup worktree. |

**Teams:**

| Tool | Type | Behavior |
|------|------|----------|
| TeamCreate | write | Create a multi-agent team with roles and coordination. |
| TeamDelete | write | Delete/disband an agent team. |

**Discovery:**

| Tool | Type | Behavior |
|------|------|----------|
| ToolSearch | read-only | Search deferred tools by keyword or `select:Name`. Activates matched tools. |
| AskUserQuestion | read-only | Prompt user for input. |

**MCP (Deferred):**

| Tool | Type | Behavior |
|------|------|----------|
| ListMcpResources | read-only | List MCP servers and resources. |
| ReadMcpResource | read-only | Read resource from MCP server by URI. |
| NotebookEdit | write | Edit Jupyter notebook cells. |

### ToolUseContext

Every tool receives a rich context object:

```typescript
interface ToolUseContext {
  state: StateAccessor<AppState>
  tools: { get, definitions, deferredNames }
  permissions: PermissionContext
  bus: Bus
  db: Db
  storage: StorageAdapter
  sessionId: string
  directory: string
  messages: StreamMessage[]
  readFileState: Map<string, { content: string; timestamp: number }>
  mainLoopModel: string
  modelConfig: ModelTierConfig
  thinkingConfig: ThinkingConfig
  agentId?: string
  agentType?: string
  skillRegistry?: SkillRegistry
  commandRegistry?: CommandRegistry
  mcpClients?: MCPConnectionManager
  toolRegistry?: ToolRegistry
  providers?: ProviderRegistry
  agentRegistry?: AgentRegistry
  backgroundRunner?: BackgroundRunner
  taskStore?: TaskStore
}
```

### File Staleness Protection

Read builds a cache:
```typescript
ctx.readFileState.set(filePath, { content, timestamp: stat.mtimeMs })
```

Edit/Write verify the file hasn't changed since the last Read:
```typescript
const cached = ctx.readFileState.get(filePath)
if (stat.mtimeMs > cached.timestamp) throw "File modified since last read"
```

---

## 8. Permission & Security System

```
src/permissions/
```

### Permission Modes

| Mode | Behavior |
|------|----------|
| `default` | Read-only tools allowed. Write tools require confirmation. |
| `plan` | Read-only allowed. Write tools denied. Others ask. |
| `acceptEdits` | Read and write tools allowed. Others ask. |
| `bypassPermissions` | All tools allowed without confirmation. |

### Permission Resolution

```typescript
type PermissionResult =
  | { behavior: "allow"; updatedInput?: unknown }
  | { behavior: "deny"; message: string }
  | { behavior: "ask"; message: string }
```

Resolution order (first match wins):
1. **Deny rules** — highest priority
2. **Allow rules** — explicit permits
3. **Ask rules** — require confirmation
4. **Mode defaults** — fallback based on current permission mode

### Permission Rules

Rules are loaded from config and settings files:

```typescript
interface PermissionRule {
  toolName: string      // tool name or "*" (wildcard)
  ruleContent?: string  // glob pattern for command/argument matching
  source?: string       // "config" or custom
}
```

Example config:
```json
{
  "permissions": {
    "Bash git *": "allow",
    "Bash rm *": "deny",
    "*": "ask"
  }
}
```

### Rule Matching

- Tool name matching uses shell-style wildcards (`*`, `?`), case-insensitive
- `ruleContent` is a glob pattern matched against the tool input
- Config string is split on first space: `"Bash git *"` → toolName=`"Bash"`, ruleContent=`"git *"`

### Tool Classification

Tools self-classify per input:
- `isReadOnly(input)` — no side effects
- `isDestructive(input)` — potentially harmful
- `isConcurrencySafe(input)` — safe for parallel execution

Read-only tools (13): Read, Glob, Grep, WebFetch, WebSearch, ToolSearch, TaskGet, TaskList, TaskOutput, ListMcpResources, ReadMcpResource, AskUserQuestion, Memory

### Denial Tracking

The system tracks repeated permission denials:
- Per-tool limit: 3 denials
- Per-rule limit: 1 denial
- Global threshold: 10 total denials
- When limits exceeded, `shouldFallbackToPrompting()` returns true

---

## 9. Context Management

```
src/core/context/
```

### Token Budget Tracking

```typescript
interface BudgetTracker {
  contextWindow: number
  estimatedTokens: number
  isAtBlockingLimit: boolean          // headroom <= 3K
  isAtWarningLimit: boolean           // headroom <= 20K
  shouldAutoCompact: boolean          // headroom <= 13K
  recentDeltas: number[]
  consecutiveLowDeltas: number
  shouldStopForDiminishingReturns: boolean  // 3+ deltas < 500 tokens
}
```

Token estimation: ~4 characters per token (heuristic).

### Compaction Strategies

**Microcompaction (passive, every turn):**
- Truncates tool_result blocks exceeding 10KB → 500 bytes + `...[truncated]`

**Auto-compaction (active, when threshold hit):**
1. Serialize all messages to plain text
2. Call LLM to summarize the conversation
3. Replace history with summary + last 2 messages
4. Circuit breaker: stop after 3 consecutive failures

**History snipping:**
- Drops oldest messages beyond the warning threshold
- Preserves recent context for coherent continuation

### Message Collapse

Staged collapse system for gradual context reduction:
- `armCollapse()` — enable when limit approached
- `stageCollapse()` — create summarized replacement
- `drainStagedCollapses()` — apply all staged collapses

### Instruction Discovery

Discovers and loads instruction files from the working directory:
- Searches for `CLAUDE.md`, `IDENTITY.md`, `AGENTS.md`
- Checks root directory and `.claude/` subdirectory
- Concatenates all found content into the system prompt

---

## 10. Provider Abstraction

```
src/providers/
```

### Provider Interface

All LLM providers implement a unified streaming interface:

```typescript
interface Provider {
  id: string
  name: string
  models: string[]  // supports wildcards: "claude-*"
  stream(options: StreamOptions): AsyncGenerator<StreamEvent>
}

interface StreamOptions {
  model: string
  system: string
  messages: StreamMessage[]
  tools: ToolDef[]
  maxTokens?: number
  signal?: AbortSignal
}

type StreamEvent =
  | { type: "text-delta"; text: string }
  | { type: "thinking-delta"; text: string }
  | { type: "tool-call"; id: string; name: string; args: Record<string, unknown> }
  | { type: "usage"; input: number; output: number; cacheRead?: number; cacheWrite?: number }
  | { type: "status"; message: string }
  | { type: "done"; stopReason: string }
```

### Provider Registry

```typescript
class ProviderRegistry {
  register(provider: Provider): void
  resolve(modelId: string): Provider | undefined  // exact + wildcard matching
  all(): Provider[]
}
```

### Registered Providers

| Provider | Models | API Format |
|----------|--------|-----------|
| Anthropic | `claude-opus-4-6`, `claude-sonnet-4-6`, `claude-haiku-4-5-*` | Anthropic Messages API |
| OpenAI | `gpt-*`, `o1*`, `o3*`, `o4*` | OpenAI Chat Completions |
| Gemini | `gemini-*` | OpenAI-compatible (Google endpoint) |
| OpenRouter | `qwen*` | OpenAI-compatible (OpenRouter endpoint) |
| Local | `local:*` | OpenAI-compatible (localhost) |

### Message Serialization

Each provider converts from internal `StreamMessage` format:

**Anthropic:**
- System prompt as separate `system` parameter
- Content blocks: `text`, `image`, `tool_use`, `tool_result`, `thinking`, `redacted_thinking`

**OpenAI-compatible (all others):**
- System prompt as first `role: "system"` message
- Tool results as `role: "tool"` messages
- Images as `image_url` with data: URI

### Tool Argument Streaming

All providers accumulate tool arguments from incremental JSON chunks:
```
tool_call_start  → allocate accumulator { id, name, jsonChunks: [] }
input_json_delta → jsonChunks.push(partial_json)
tool_call_end    → parse joined JSON, yield tool-call event
```

---

## 11. System Prompt Assembly

```
src/prompt/builder.ts
src/prompt/identity.ts
```

### Prompt Structure

`buildSystemPrompt()` assembles a multi-section prompt:

```
1. Identity Section
   "You are Itertron powered by {model}..."

2. Environment Section
   <environment>
   Working directory, platform, date, model, git info
   </environment>

3. Tool Instructions
   <tool_instructions>
   Guidelines for Read, Edit, Write, Glob, Grep, Bash, etc.
   </tool_instructions>

4. Deferred Tools Hint
   <deferred_tools>
   List of tools available via ToolSearch
   </deferred_tools>

5. Agent-Specific Instructions
   <agent_instructions>
   Read-only constraints, tool restrictions, etc.
   </agent_instructions>

6. Identity Content (CLAUDE.md / IDENTITY.md)
   <identity>
   Project-specific instructions from files
   </identity>

7. Memory Content
   <memory>
   Relevant memories from database
   </memory>

8. Available Skills
   <skills>
   Skill names and descriptions
   </skills>

9. MCP Servers
   <mcp_servers>
   Connected servers and their tools
   </mcp_servers>

10. Custom Instructions
    <custom_instructions>
    From config files
    </custom_instructions>
```

---

## 12. Skills System

```
src/core/skills/
```

### Skill Definition

Skills are reusable blocks of instructions that the model or user can invoke.

```typescript
interface SkillDefinition {
  name: string
  description: string
  aliases: string[]
  whenToUse: string
  argumentHint?: string
  allowedTools?: string[]
  deniedTools?: string[]
  model?: string
  disableModelInvocation: boolean
  userInvocable: boolean
  enabled: boolean
  hooks?: HooksConfig
  source: SkillSource  // "bundled" | "user" | "project" | "plugin" | "mcp" | "db"
  content: string
}
```

### Skill Format

Skills are markdown files with YAML frontmatter:

```yaml
---
name: my-skill
description: "Does something"
aliases: [alias1]
user-invocable: true
when-to-use: "When X happens"
allowed-tools: [Read, Grep]
denied-tools: [Write]
---

Skill content and instructions here...
```

### Loading

Skills are loaded from:
1. `~/.claude/skills/*/SKILL.md` (user skills)
2. `.itertron/skills/` (project skills)

### Registry

```typescript
class SkillRegistry {
  register(skill: SkillDefinition): void
  get(name: string): SkillDefinition | undefined
  getByAlias(alias: string): SkillDefinition | undefined
  resolve(nameOrAlias: string): SkillDefinition | undefined
  list(): SkillDefinition[]
  listUserInvocable(): SkillDefinition[]
  listModelInvocable(): SkillDefinition[]
}
```

### Skill → Command Bridge

`skillsToCommands()` converts user-invocable skills into slash commands for the command registry, making them accessible via `/skill-name` in the input.

---

## 13. Command System (Slash Commands)

```
src/core/commands/
```

### Command Types

```typescript
type CommandType = "prompt" | "local" | "local-jsx"
type CommandSource = "builtin" | "plugin" | "mcp" | "skill"

interface Command {
  type: CommandType
  name: string
  description: string
  source: CommandSource
  aliases: string[]
  isHidden: boolean
  execute?: (args: string, ctx: CommandContext) => Promise<CommandResult>
  getPrompt?: (args: string) => string  // for "prompt" type
  load?: () => Promise<unknown>          // for lazy-loaded JSX
}
```

### Command Execution

- **prompt** commands inject text and re-submit as a query to the LLM
- **local** commands execute with context (cwd, db, setState) and return output
- **local-jsx** commands render React components

### Registry

```typescript
class CommandRegistry {
  register(command: Command): void
  get(name: string): Command | undefined
  getByAlias(alias: string): Command | undefined
  resolve(nameOrAlias: string): Command | undefined
  list(): Command[]
  listVisible(): Command[]
}
```

Commands are registered at boot from two sources:
1. `toCoreCommands()` — built-in commands (/help, /exit, /clear, /compact, /vendor, etc.)
2. `skillsToCommands()` — user-invocable skills converted to commands

---

## 14. MCP (Model Context Protocol) Integration

```
src/core/mcp/
```

### Architecture

```
Config (mcpServers)
  └→ MCPConnectionManager
       └→ per server: MCPClient
            └→ Transport (stdio / HTTP / SSE / WebSocket)
                 └→ JSON-RPC 2.0 messages
```

### Transport

Primary transport: **stdio** — spawns child process, communicates via stdin/stdout with newline-delimited JSON-RPC messages. 30s timeout per request.

### MCPClient

Per-server JSON-RPC client:
- `initialize()` — handshake and capability negotiation
- `listTools()` — enumerate available tools
- `callTool(name, args)` — invoke a tool
- `listResources()` / `readResource(uri)` — resource access
- `disconnect()` — cleanup

### Connection Manager

```typescript
class MCPConnectionManager {
  connectAll(): Promise<void>
  disconnect(name: string): Promise<void>
  disconnectAll(): Promise<void>
  reconnect(name: string): Promise<void>
  listConnected(): MCPClient[]
  collectTools(): MCPToolSpec[]      // flatten tools from all servers
  getConnections(): MCPServerConnection[]
}
```

### MCP → Tool Bridge

`createMcpToolFromSpec()` wraps each MCP tool spec into the standard `Tool` interface, making MCP tools indistinguishable from built-in tools in the registry.

### Server Status

```typescript
type MCPServerStatus =
  | "disconnected" | "connecting" | "connected"
  | "error" | "needs-auth" | "disabled"
```

---

## 15. Agent System

```
src/agents/
```

### Agent Definition

```typescript
interface AgentDefinition {
  name: string
  description: string
  source: "builtin" | "plugin" | "user" | "custom"
  model?: string
  allowedTools?: string[]
  deniedTools?: string[]
  permissionMode?: PermissionMode
  maxTurns: number
  background: boolean
  systemPromptBody?: string
}
```

### Built-in Agents

| Agent | Purpose | Max Turns | Key Constraints |
|-------|---------|-----------|-----------------|
| `general-purpose` | Full tool access | 25 | None |
| `plan` | Read-only exploration | 10 | permissionMode: "plan", denies Edit/Write |
| `explore` | Codebase search | 15 | Only Read, Glob, Grep, Bash, WebFetch, WebSearch, ToolSearch |

### Custom Agent Loading

Agents are loaded from markdown files with YAML frontmatter:
- `~/.config/itertron/agents/` (global)
- `./workspace/agents/` (project)
- Content becomes `systemPromptBody`

### Agent Registry

```typescript
class AgentRegistry {
  registerBuiltins(): void
  loadFromDisk(dirs: string[]): void
  resolve(name: string): AgentDefinition  // falls back to "general-purpose"
  list(): AgentDefinition[]
}
```

### Background Runner

```typescript
class InProcessRunner implements BackgroundRunner {
  spawn(agentId, definition, prompt, context): Promise<void>
  getStatus(agentId): AgentStatus
  cancel(agentId): void
  list(): AgentStatus[]
}
```

Each background agent gets:
- **OutputSidechain** — JSONL log file at `~/.config/itertron/agent-output/`
- **ProgressTracker** — tracks toolUseCount, tokenCount, turnCount, recent activities
- **AbortController** — for cancellation

### Agent Isolation

```typescript
createIsolatedWorkdir(directory, slug): { workdir, cleanup }
```

- In git repos: creates a git worktree at `~/.config/itertron/worktrees/{slug}`
- Otherwise: copies directory to temp (excluding node_modules, .git)
- Cleanup: removes temp dirs; keeps worktrees with uncommitted changes

---

## 16. Task System

```
src/tasks/
```

### Task Interface

```typescript
interface Task {
  id: string
  sessionId: string
  subject: string
  description: string
  activeForm?: string          // present-continuous text for spinner
  status: "pending" | "in_progress" | "completed" | "deleted"
  owner?: string
  metadata: Record<string, unknown>
  blocks: string[]             // IDs this task blocks
  blockedBy: string[]          // IDs blocking this task
  createdAt: number
  updatedAt: number
}
```

### TaskStore

In-memory per-session store:
- `create(sessionId, opts)` — auto-incremented ID
- `update(sessionId, taskId, updates)` — partial updates + dependency management
- `get(sessionId, taskId)`, `list(sessionId)` — retrieval
- **Cycle detection**: `wouldCreateCycle()` via BFS prevents circular dependencies

Tasks are ephemeral — cleared when the session ends. They're for tracking work within a conversation, not for persistence.

---

## 17. Session & History Management

```
src/session/manager.ts
```

### SessionManager

```typescript
class SessionManager {
  create(opts): Session
  get(id: string): Session | undefined
  list(): Session[]
  delete(id: string): void
  addMessage(sessionId, role): Message
  addPart(messageId, sessionId, type, content): Part
  getHistory(sessionId): StreamMessage[]
}
```

### History Reconstruction

`getHistory(sessionId)` rebuilds full conversation from the database:
1. Query all messages for session, ordered by creation time
2. Query all parts for each message
3. Convert parts back to content blocks (text, tool_use, tool_result)
4. Return `StreamMessage[]` array

### Session Fields

```typescript
interface Session {
  id: string
  title: string
  directory: string
  agent: string            // which agent handles this session
  mode: string             // "default", "plan", etc.
  model: string
  status: string           // lifecycle state
  parentId?: string        // for sub-tasks/worktrees
  createdAt: Date
  updatedAt: Date
}
```

---

## 18. Database & Storage

### SQLite + Drizzle ORM

```
src/storage/db.ts       — createLocalDb() factory, WAL mode
src/storage/schema.ts   — Drizzle table definitions
src/storage/migrations/ — migration files
```

Database location: `~/.config/itertron/itertron.db`

### Schema

| Table | Purpose |
|-------|---------|
| `sessions` | Conversation sessions (id, title, directory, agent, mode, model, status) |
| `messages` | Message containers (id, sessionId, role, createdAt) |
| `parts` | Message content blocks (id, messageId, type, content as JSON) |
| `tasks` | Tracked work items (id, sessionId, status, description) |
| `memory` | Persistent memory entries (id, name, type, description, content) |
| `consolidation_state` | Dream lock (singleton for concurrency) |
| `skills` | Skill definitions (name, content, source, enabled) |
| `mcp_servers` | MCP server config (name, scope, config JSON, status) |
| `settings` | User settings (scope, key, value JSON) |
| `permission_rules` | Permission policies (scope, behavior, toolName, ruleContent) |
| `session_costs` | Cost tracking per model per session |
| `hook_log` | Hook execution audit trail |

### Local File Storage

```typescript
class LocalStorageAdapter {
  constructor(root: string)  // ~/.config/itertron/storage/
  read(key: string): Buffer | null
  write(key: string, data: Buffer): void
  delete(key: string): void
  list(prefix?: string): string[]
}
```

Used for agent output sidechains, large blobs, and other file-based data.

---

## 19. Memory Architecture

```
src/memory/
```

### Memory Types

| Type | Purpose | Structure |
|------|---------|-----------|
| `user` | Role, goals, preferences, knowledge | Free-form |
| `feedback` | Corrections and confirmed approaches | Rule + Why + How to apply |
| `project` | Non-code context (deadlines, decisions) | Fact + Why + How to apply |
| `reference` | Pointers to external systems | URI/location + context |

### Memory Extraction

```
src/memory/extraction.ts
```

- Runs as a stop hook after each conversation turn
- Uses a medium-tier model via side query to identify memory-worthy information
- Conservative: only persists novel, non-code, non-ephemeral info
- Gate: `config.autoMemoryEnabled`

### Memory Dream (Consolidation)

```
src/memory/dream/
```

Periodic background process that consolidates accumulated memories:

**Gates (all must pass):**
1. Feature enabled (`config.autoDreamEnabled`)
2. Time gate: ≥ `dreamMinHours` since last consolidation (default 24h)
3. Session gate: ≥ `dreamMinSessions` new sessions (default 5)
4. Lock acquisition (prevents concurrent consolidation)

**Process:**
1. Acquire process-aware lock with stale detection (1h TTL)
2. Build consolidation prompt listing new session IDs
3. Call medium model with Memory tool access
4. Model analyzes, merges duplicates, converts relative dates, prunes stale entries
5. Update lock timestamp on success; rollback for retry on failure

**Prompt phases:**
1. Orient — understand current memory state
2. Gather — collect patterns from recent sessions
3. Consolidate — merge, deduplicate, update
4. Prune — delete stale or superseded entries

### Memory Relevance Filtering

```
src/memory/relevance.ts
```

`selectRelevantMemories()` uses a medium model to pick ~5 memories matching the current query context. Filters out already-surfaced memories.

### Memory Prompt

```
src/memory/prompt.ts
```

`buildMemoryPrompt()` renders the full memory system prompt:
- Memory type taxonomy and usage instructions
- Current memory entries formatted as markdown
- Truncation: 200 lines or 25KB max per entry

---

## 20. Configuration System

### Resolution Hierarchy

```
src/config.ts              — legacy resolver
src/core/config/loader.ts  — V2 resolver
src/core/config/types.ts   — ItertronConfig interface
src/core/config/defaults.ts — defaults
src/core/config/ccCompat.ts — settings file merging
```

### ItertronConfig

```typescript
interface ItertronConfig {
  cwd: string
  vendor: "anthropic" | "openai" | "openrouter" | "gemini" | "local"
  provider: ProviderConfig    // API keys per vendor
  model: ModelConfig          // { default, large, medium, small }
  permission: Record<string, string>
  visibility: Record<string, "full" | "compact" | "hidden">
  compaction: { threshold: number }
  tools: { eager: string[]; deferred: string[] }
  server: { port: number; hostname: string }
  instructions: string[]
  mcpServers: Record<string, McpServerConfig>
  hooks: Record<string, unknown[]>
  features: Record<string, boolean>
}
```

### Resolution Order (later overrides earlier)

```
1. CONFIG_DEFAULTS                              — hardcoded defaults
2. ~/.itertron/config.jsonc                     — global itertron config
3. ~/.config/itertron/itertron.jsonc            — legacy global path
4. ./itertron.jsonc                             — project-local config
5. Settings files (merged):
   a. ~/.claude/settings.json                   — global settings
   b. .claude/settings.json                     — project settings
   c. ~/.itertron/settings.json                 — itertron global settings
   d. .itertron/settings.json                   — itertron project settings
   → Merges: mcpServers, hooks, permissions, features
6. .env.unified                                 — API keys, vendor, model overrides
7. Process env vars                             — highest priority for keys + vendor
```

### Settings File Merging

Each settings field has its own merge strategy:
- **mcpServers** — last-write-wins per server name
- **hooks** — concatenated per event (not replaced)
- **permissions** — last-write-wins per tool
- **features** — last-write-wins per flag (boolean only)

### Settings TUI (ConfigPanel)

```
src/config/ConfigPanel.tsx  — interactive settings editor
src/config/settings.ts      — setting definitions registry
src/config/writer.ts        — JSONC config writer
src/config/envWriter.ts     — .env file writer
src/config/vendor.ts        — vendor-specific model resolution
src/config/localModelCheck.ts — local model detection and download
```

The ConfigPanel is a TUI component that lets users view and modify settings interactively:

| Setting Type | Behavior |
|--------------|----------|
| `boolean` | Toggle on/off with Enter/Space |
| `enum` | Cycle through options with ←→ or Enter |
| `number` | Increment/decrement with ←→ |
| `string` | Opens text input modal |
| `action` | Triggers a custom action (e.g. local model download) |

Settings are defined in `src/config/settings.ts` with source routing:
- **`jsonc`** — reads/writes to `itertron.jsonc`
- **`env`** — reads/writes to `.env.unified`
- **`state`** — reads/writes to AppState
- **`display`** — read-only or action-only

When switching vendor to `"local"`, the panel checks for cached models and offers to download one if missing. The "Download Local Model" action is always available to download additional models on demand.

### Environment Variables

| Variable | Purpose |
|----------|---------|
| `ANTHROPIC_API_KEY` | Anthropic API key |
| `OPENAI_API_KEY` | OpenAI API key |
| `OPENROUTER_API_KEY` | OpenRouter API key |
| `GEMINI_API_KEY` | Google AI API key |
| `LLM_VENDOR` | Active vendor selection |
| `ITERTRON_{VENDOR}_MODEL_{TIER}` | Per-vendor model override |
| `ITERTRON_PORT` | Server port |
| `ITERTRON_HOSTNAME` | Server hostname |

---

## 21. Keybinding System

```
src/cli/keybindings/
```

### Architecture

```
parser.ts          — parse keystroke strings ("ctrl+shift+a")
resolver.ts        — match input against bindings, chord state
match.ts           — low-level keystroke comparison
defaultBindings.ts — 18 binding contexts with defaults
KeybindingSetup.tsx — React context provider
```

### Keystroke Parsing

```typescript
parseKeystroke("ctrl+shift+a")  → { ctrl: true, shift: true, key: "a" }
parseChord("ctrl+k ctrl+b")    → [ParsedKeystroke, ParsedKeystroke]
```

Supports aliases: ctrl/control, alt/opt/option, shift, meta/cmd, esc/escape, return/enter.

### Chord Resolution

Multi-keystroke sequences with 1s timeout:

```
Input: ctrl+k
  → chord_started (waiting for next key)
  → 1s timeout → reset

Input: ctrl+k → b (within 1s)
  → match: action "chat:toggleExpand"
```

### Default Binding Contexts

| Context | Key Bindings |
|---------|-------------|
| Global | ctrl+c (interrupt), ctrl+d (exit), ctrl+l (redraw), ctrl+r (history search) |
| Chat | enter (submit), shift+tab (cycle permission mode), ctrl+j (newline), up/down (history) |
| Autocomplete | tab (accept), up/down (navigate), escape (dismiss) |
| Confirmation | y (yes), n (no), tab (next field) |

18 total contexts: Global, Chat, Autocomplete, Confirmation, Help, Transcript, HistorySearch, Task, ThemePicker, Settings, Tabs, Attachments, Footer, MessageSelector, DiffDialog, ModelPicker, Select, Plugin.

### React Integration

`KeybindingSetup` provides context via `useKeybindingContext()`:
- `resolve(input, key)` — match against active contexts
- `invokeAction(action)` — call registered handlers
- `registerHandler(action, handler)` — register handler, returns unsubscribe
- `registerActiveContext(context)` — add context to active set

---

## 22. Feature Gating

```
src/core/features/
```

### Two-Tier System

```
┌─────────────────────────────┐  ┌─────────────────────────────┐
│       Compile-Time          │  │         Runtime              │
│                             │  │                              │
│  esbuild define injects     │  │  Config-driven flags from    │
│  __FEATURE_X__ constants.   │  │  settings.json / JSONC.      │
│  Dead code eliminated.      │  │  Cached, may be stale.       │
│                             │  │                              │
│  MEMORY_ARCH                │  │  (any key in config.features)│
│  AUTO_DREAM                 │  │                              │
│                             │  │                              │
│  __USER_TYPE__              │  │                              │
│  ("user"|"dev"|"internal")  │  │                              │
└─────────────────────────────┘  └─────────────────────────────┘
```

### Compile-Time

```typescript
// Direct constant usage (tree-shakes in production):
declare const __FEATURE_MEMORY_ARCH__: boolean
if (__FEATURE_MEMORY_ARCH__) {
  // This entire block is removed when flag is false
}

// Function API (convenience, no tree-shaking):
import { feature, USER_TYPE } from "./core/features/index.js"
if (feature("MEMORY_ARCH")) { ... }
if (USER_TYPE === "dev") { ... }
```

### Runtime

```typescript
import { getFeatureFlag, isFeatureEnabled } from "./core/features/index.js"

const enabled = getFeatureFlag("experimental_x", false)
if (isFeatureEnabled("experimental_x")) { ... }
```

Runtime flags are populated from `config.features` (merged from all settings files). Initialized once at startup via `initFeatureFlags(config)`.

---

## 23. Cost Tracking

### Per-Session Tracking

Stored in `session_costs` table per model:

```typescript
interface CostState {
  inputTokens: number
  outputTokens: number
  cacheReadTokens: number
  cacheWriteTokens: number
  totalCostUsd: number
  apiDurationMs: number
  toolDurationMs: number
  linesAdded: number
  linesRemoved: number
}
```

### Display

The StatusBar shows real-time cost in the bottom-right:
- Token counts: `in↑ out↓`
- Cost: `$0.XX`
- Context usage: `XX%`

### Token Estimation

```typescript
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)  // ~4 chars per token heuristic
}

// Context windows per model family:
// Claude: 200K, GPT-4: 128K, Gemini: 1M, etc.
```

---

## 24. Build Pipeline

```
scripts/build.mjs
```

### Stages

```
1. esbuild bundle
   ├─ Entry: src/cli/entrypoint.tsx
   ├─ Output: dist/itertron.mjs (ESM)
   ├─ Platform: node, target: node22
   ├─ Minified, no sourcemap
   ├─ Plugins: stub incompatible packages
   ├─ Define: process.env.*, __APP_VERSION__, __FEATURE_*__, __USER_TYPE__
   └─ Banner: CJS require() shim for ESM context

2. javascript-obfuscator
   ├─ String array encoding (base64)
   ├─ Identifier renaming (hexadecimal)
   └─ No control flow flattening (performance)
```

### Stubbed Packages

These packages can't be bundled and are stubbed at build time:
- `react-devtools-core` — dev-only, never called in production
- `bindings` — better-sqlite3 native binding loader (path is passed explicitly)
- `file-uri-to-path` — only used by bindings

### Feature Flags at Build Time

```javascript
define: {
  "__FEATURE_MEMORY_ARCH__": process.env.FEATURE_MEMORY_ARCH ?? "false",
  "__FEATURE_AUTO_DREAM__": process.env.FEATURE_AUTO_DREAM ?? "false",
  "__USER_TYPE__": JSON.stringify(process.env.USER_TYPE ?? "user"),
}
```

Override via environment:
```bash
FEATURE_MEMORY_ARCH=true USER_TYPE=dev node scripts/build.mjs
```

### CJS Shim

The ESM bundle needs `require()` for CJS modules wrapped by esbuild:
```javascript
import { createRequire } from 'module'
import { pathToFileURL } from 'url'
let require = createRequire(import.meta.url)
```

---

## 25. Key Design Patterns

### Factory Pattern
`createCoreServices()` orchestrates all initialization in a single factory, returning a coordinated services object.

### Pub/Sub (Event Bus)
`Bus` decouples subsystems. Events: session lifecycle, message creation, permission requests/responses, tool streaming, agent lifecycle, task updates.

```typescript
type BusEventType =
  | "session.created" | "session.updated" | "session.status"
  | "message.created" | "part.created" | "part.updated"
  | "permission.request" | "permission.response" | "permission.sync"
  | "tool.stream" | "skills.refresh" | "task.update"
  | "agent.started" | "agent.progress" | "agent.completed" | "agent.failed"
```

### Registry Pattern
SkillRegistry, CommandRegistry, AgentRegistry, ToolRegistry, ProviderRegistry — all manage named collections with alias support and lookup methods.

### External Store + Selectors
Reactive store with `DeepImmutable<T>` snapshots. Components subscribe via selectors. State updates trigger re-render only when selected value changes.

### Async Generator Pipeline
The query loop is an async generator yielding events. Consumers iterate and dispatch to the store. This enables streaming, cancellation, and composability.

### Two-Tier Tool Loading
Eager tools (loaded at startup, sent to LLM) and deferred tools (loaded on demand via ToolSearch). Reduces initial prompt size while keeping tools discoverable.

### File Staleness Protection
Read caches file content + timestamp. Edit/Write verify the file hasn't changed since the last Read, preventing overwrites of concurrent modifications.

### Transport Abstraction
MCP uses a transport interface allowing stdio, HTTP, SSE, or WebSocket implementations behind a unified JSON-RPC protocol.

### Dependency Injection via Context
`ToolUseContext`, `CommandContext`, `QueryDeps` — narrowed interfaces that provide only what each consumer needs, avoiding god-object coupling.

---

## 26. File Structure Reference

```
itertron/
├── src/
│   ├── cli/                          # TUI layer
│   │   ├── entrypoint.tsx            # Entry point
│   │   ├── dispatch.ts               # Query event → state reducer
│   │   ├── screens/
│   │   │   └── REPL.tsx              # Top-level screen
│   │   ├── components/
│   │   │   ├── App.tsx               # Main app (query loop, permissions)
│   │   │   ├── InputBox.tsx          # Text input + autocomplete
│   │   │   ├── BaseTextInput.tsx     # Raw input with cursor
│   │   │   ├── AutocompleteMenu.tsx  # Slash command suggestions
│   │   │   ├── MessageList.tsx       # Message display
│   │   │   ├── MessageRow.tsx        # Single message renderer
│   │   │   ├── ToolUseBlock.tsx      # Tool call display
│   │   │   ├── StreamingMarkdown.tsx # Incremental markdown
│   │   │   ├── Markdown.tsx          # Full markdown renderer
│   │   │   ├── StatusBar.tsx         # Bottom status line
│   │   │   ├── WelcomeBanner.tsx     # Greeting + mascot
│   │   │   ├── WelcomeBox.tsx        # Bordered container
│   │   │   ├── TipsPanel.tsx         # Tips + activity
│   │   │   ├── PermissionPrompt.tsx  # Permission modal
│   │   │   ├── KeybindingSetup.tsx   # Keybinding context
│   │   │   └── ...
│   │   ├── keybindings/
│   │   │   ├── parser.ts            # Keystroke string parsing
│   │   │   ├── resolver.ts          # Input → action resolution
│   │   │   ├── match.ts             # Low-level matching
│   │   │   └── defaultBindings.ts   # Default key mappings
│   │   └── state/
│   │       ├── context.ts           # StoreProvider
│   │       └── hooks.ts             # useAppState, useSetAppState
│   │
│   ├── core/                         # Core subsystems
│   │   ├── config/
│   │   │   ├── types.ts             # ItertronConfig interface
│   │   │   ├── defaults.ts          # CONFIG_DEFAULTS
│   │   │   ├── loader.ts            # resolveConfig()
│   │   │   └── ccCompat.ts          # Settings file merging
│   │   ├── state/
│   │   │   ├── AppState.ts          # Full state tree
│   │   │   ├── store.ts             # createStore()
│   │   │   ├── types.ts             # Store, StateAccessor
│   │   │   ├── selectors.ts         # Typed selectors
│   │   │   └── onChange.ts          # Store → bus bridge
│   │   ├── context/
│   │   │   ├── budgetTracker.ts     # Token budget management
│   │   │   ├── collapse.ts          # Message collapse system
│   │   │   ├── discoverInstructions.ts
│   │   │   └── snipHistory.ts       # History trimming
│   │   ├── query/
│   │   │   ├── query.ts             # Core async generator loop
│   │   │   └── types.ts             # QueryEvent, Terminal, QueryState
│   │   ├── commands/
│   │   │   ├── types.ts             # Command interface
│   │   │   ├── registry.ts          # CommandRegistry
│   │   │   └── skillBridge.ts       # Skills → commands adapter
│   │   ├── skills/
│   │   │   ├── types.ts             # SkillDefinition
│   │   │   ├── parser.ts            # YAML frontmatter parser
│   │   │   └── registry.ts          # SkillRegistry
│   │   ├── mcp/
│   │   │   ├── types.ts             # MCP types (transport, server, tool)
│   │   │   ├── client.ts            # MCPClient (JSON-RPC)
│   │   │   ├── stdioTransport.ts    # Stdio transport
│   │   │   ├── connectionManager.ts # MCPConnectionManager
│   │   │   ├── toolWrapper.ts       # MCP spec → Tool adapter
│   │   │   └── normalization.ts     # String formatting
│   │   ├── coordinator/              # Multi-agent coordination
│   │   │   ├── coordinatorMode.ts   # Coordinator mode logic
│   │   │   ├── teamManager.ts       # Team management
│   │   │   ├── mailbox.ts           # Agent messaging
│   │   │   ├── permissionSync.ts    # Permission synchronization
│   │   │   └── types.ts             # Coordinator types
│   │   ├── cost/
│   │   │   ├── tracker.ts           # Cost tracker
│   │   │   ├── modelCost.ts         # Per-model cost rates
│   │   │   └── types.ts             # Cost types
│   │   ├── hooks/
│   │   │   ├── executeHooks.ts      # Hook execution engine
│   │   │   ├── executors.ts         # Hook executors (bash, etc.)
│   │   │   ├── matchers.ts          # Event → hook matching
│   │   │   ├── types.ts             # HooksConfig, HookDef
│   │   │   └── index.ts             # Barrel export
│   │   ├── features/
│   │   │   ├── compile.ts           # Compile-time feature gates
│   │   │   ├── runtime.ts           # Runtime feature flags
│   │   │   └── index.ts             # Barrel export
│   │   └── tools/
│   │       ├── types.ts             # Tool interface
│   │       └── registry.ts          # ToolRegistry
│   │
│   ├── tools/                        # Tool implementations
│   │   ├── index.ts                 # registerAllTools()
│   │   ├── adaptLegacyTool.ts       # Legacy → new interface adapter
│   │   ├── bash.ts                  # Shell execution
│   │   ├── bash/                    # Bash tool helpers
│   │   ├── read.ts                  # File reading
│   │   ├── edit.ts                  # String replacement editing
│   │   ├── write.ts                 # File writing
│   │   ├── glob.ts                  # File pattern matching
│   │   ├── grep.ts                  # Content search (ripgrep)
│   │   ├── agent.ts                 # Sub-agent spawning
│   │   ├── sendMessage.ts           # Send message to agent
│   │   ├── webFetch.ts              # URL fetching
│   │   ├── webSearch.ts             # Web search
│   │   ├── skill.ts                 # Skill invocation
│   │   ├── config.ts                # Config tool
│   │   ├── taskCreate.ts            # Create task
│   │   ├── taskUpdate.ts            # Update task
│   │   ├── taskGet.ts               # Get task
│   │   ├── taskList.ts              # List tasks
│   │   ├── taskOutput.ts            # Task output
│   │   ├── taskStop.ts              # Stop/cancel task
│   │   ├── teamCreate.ts            # Create agent team
│   │   ├── teamDelete.ts            # Delete agent team
│   │   ├── toolSearch.ts            # Deferred tool discovery
│   │   ├── planMode.ts              # Enter/exit plan mode
│   │   ├── worktree.ts              # Enter/exit worktree
│   │   ├── askUser.ts               # Prompt user for input
│   │   ├── notebookEdit.ts          # Jupyter editing
│   │   ├── listMcpResources.ts      # List MCP resources
│   │   └── readMcpResource.ts       # Read MCP resource
│   │
│   ├── providers/                    # LLM provider integrations
│   │   ├── registry.ts              # ProviderRegistry
│   │   ├── types.ts                 # Provider interface
│   │   ├── anthropic.ts             # Anthropic (Claude)
│   │   ├── openai.ts                # OpenAI (GPT)
│   │   ├── gemini.ts                # Google (Gemini)
│   │   ├── openrouter.ts            # OpenRouter
│   │   └── local.ts                 # Local models (mlx-lm, llama-server)
│   │
│   ├── query/                        # Query engine
│   │   ├── loop.ts                  # Legacy query loop adapter
│   │   ├── compaction.ts            # Micro + auto compaction
│   │   ├── tokenBudget.ts           # Token estimation
│   │   ├── errorRecovery.ts         # Max tokens recovery
│   │   ├── streamingToolExecutor.ts # Parallel tool execution
│   │   ├── stopHooks.ts             # Post-turn stop hooks
│   │   └── types.ts                 # QueryEvent, QueryState types
│   │
│   ├── permissions/                  # Permission engine
│   │   ├── engine.ts                # Rules, matching, modes
│   │   ├── rules.ts                 # Rule definitions
│   │   ├── types.ts                 # PermissionResult, PermissionContext
│   │   ├── denialTracking.ts        # Denial count tracking
│   │   └── compoundCommandMatcher.ts # Compound command pattern matching
│   │
│   ├── prompt/                       # System prompt
│   │   ├── builder.ts               # buildSystemPrompt()
│   │   └── identity.ts              # CLAUDE.md / IDENTITY.md loader
│   │
│   ├── storage/                      # Database + files
│   │   ├── db.ts                    # createLocalDb()
│   │   ├── schema.ts                # Drizzle table definitions
│   │   ├── storage.ts               # LocalStorageAdapter
│   │   └── migrations/              # SQL migrations
│   │
│   ├── session/                      # Session management
│   │   └── manager.ts               # SessionManager
│   │
│   ├── agents/                       # Agent system
│   │   ├── registry.ts              # AgentRegistry
│   │   ├── builtins.ts              # Built-in agent definitions
│   │   ├── loader.ts                # Disk agent loading
│   │   ├── backgroundRunner.ts      # InProcessRunner
│   │   ├── isolation.ts             # Worktree isolation
│   │   ├── outputSidechain.ts       # JSONL output logging
│   │   ├── progressTracker.ts       # Agent progress tracking
│   │   └── types.ts                 # AgentDefinition, AgentStatus
│   │
│   ├── tasks/                        # Task tracking
│   │   └── store.ts                 # TaskStore (in-memory)
│   │
│   ├── memory/                       # Memory system
│   │   ├── db.ts                    # Memory DB adapter
│   │   ├── tool.ts                  # Memory tool implementation
│   │   ├── extraction.ts            # Auto memory extraction
│   │   ├── relevance.ts             # Memory relevance filtering
│   │   ├── prompt.ts                # Memory prompt builder
│   │   ├── command.ts               # /memory command
│   │   ├── sideQuery.ts             # Lightweight LLM calls
│   │   ├── types.ts                 # Memory types
│   │   └── dream/
│   │       ├── orchestrator.ts      # Dream consolidation loop
│   │       ├── config.ts            # Dream settings
│   │       └── prompt.ts            # Consolidation prompt
│   │
│   ├── config/                       # Settings TUI + config writers
│   │   ├── ConfigPanel.tsx          # Interactive settings editor
│   │   ├── settings.ts             # Setting definitions registry
│   │   ├── writer.ts               # JSONC config reader/writer
│   │   ├── envWriter.ts            # .env file reader/writer
│   │   ├── vendor.ts               # Vendor-specific model resolution
│   │   └── localModelCheck.ts      # Local model detection + download
│   │
│   ├── commands/                     # Slash command implementations
│   │   ├── index.ts                 # Command registration
│   │   ├── bridge.ts               # Command → query bridge
│   │   ├── clear.ts                # /clear command
│   │   ├── compact.ts              # /compact command
│   │   ├── context.ts              # /context command
│   │   ├── cost.ts                 # /cost command
│   │   ├── help.ts                 # /help command
│   │   ├── plan.ts                 # /plan command
│   │   └── status.ts               # /status command
│   │
│   ├── config.ts                     # Legacy config (re-exports V2)
│   ├── core.ts                       # createCoreServices() factory
│   ├── bus.ts                        # Event bus
│   │
│   ├── constants/
│   │   ├── theme.ts                 # Color theme
│   │   ├── themes/                  # Theme variants
│   │   ├── spinnerVerbs.ts          # Spinner verb animations
│   │   └── figures.ts               # Unicode figures
│   │
│   └── utils/
│       ├── tokens.ts                # Token estimation
│       ├── errors.ts                # Error types
│       ├── env.ts                   # .env.unified parser
│       ├── messages.ts              # StreamMessage helpers
│       ├── clipboard.ts             # Clipboard I/O
│       ├── json.ts                  # JSON utilities
│       ├── cost.ts                  # Cost calculations
│       └── tips.ts                  # Usage tips
│
├── scripts/
│   └── build.mjs                    # esbuild + obfuscation
│
├── dist/
│   └── itertron.mjs                 # Production bundle
│
├── run.sh                           # Launch script (version bump + run)
├── package.json
├── tsconfig.json
└── itertron.jsonc                   # Project-local config
```

---

*This document describes the complete architecture of itertron. Rebuilding requires implementing each system described above with the specified interfaces, data flows, and integration points.*
