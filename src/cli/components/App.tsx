import React, { useCallback, useRef, useEffect, useState } from "react"
import { Box, useApp, useInput } from "ink"
import type { CoreServices } from "../../core.js"
import { resolveConfig } from "../../config.js"
import { query } from "../../core/query/query.js"
import type { QueryDeps } from "../../core/query/types.js"
import { createUserMessage } from "../../utils/messages.js"
import type { StreamMessage, ImageAttachment } from "../../utils/messages.js"
import { tryReadImageFromPath } from "../../utils/clipboard.js"
import { microcompact, compactMessages } from "../../query/compaction.js"
import { snipHistory } from "../../core/context/snipHistory.js"
import { MessageList } from "./MessageList.js"
import { InputBox } from "./InputBox.js"
import { Spinner } from "./Spinner.js"
import { StatusBar } from "./StatusBar.js"
import { PermissionPrompt } from "./PermissionPrompt.js"
import type { PendingPermission } from "./PermissionPrompt.js"
import { CommandRegistry } from "../../core/commands/registry.js"
import { toCoreCommands } from "../../commands/bridge.js"
import { skillsToCommands } from "../../core/commands/skillBridge.js"
import { useAppState, useSetAppState } from "../state/hooks.js"
import { dispatchQueryEvent } from "../dispatch.js"
import { useStoreContext } from "../state/context.js"
import { useKeybindingContext } from "./KeybindingSetup.js"
import type { PermissionMode } from "../../core/state/AppState.js"
import { buildPermissionContext } from "../../permissions/engine.js"

interface AppProps {
  services: CoreServices | null
  initialPrompt?: string
}

export function App({ services, initialPrompt }: AppProps) {
  const { exit } = useApp()
  const store = useStoreContext()

  // Read state from store via hooks
  const messages = useAppState((s) => s.messages)
  const isLoading = useAppState((s) => s.isLoading)
  const model = useAppState((s) => s.mainLoopModel)
  const streamingText = useAppState((s) => (s as any).streamingText ?? "")
  const thinkingText = useAppState((s) => (s as any).thinkingText ?? "")
  const statusMessage = useAppState((s) => (s as any).statusMessage ?? "")
  const permissionMode = useAppState((s) => s.permissionMode)

  const setAppState = useSetAppState()

  // ── JSX overlay state (for local-jsx commands) ────────────────────────────
  const [jsxOverlay, setJsxOverlay] = useState<React.ReactNode | null>(null)

  // ── Shift+Tab: cycle permission mode ──────────────────────────────────────
  const PERMISSION_CYCLE: PermissionMode[] = [
    "plan",
    "acceptEdits",
    "bypassPermissions",
  ]

  const keybindingCtx = useKeybindingContext()

  // Register chat:cycleMode handler
  useEffect(() => {
    return keybindingCtx.registerHandler("chat:cycleMode", () => {
      setAppState((prev) => {
        const currentIdx = PERMISSION_CYCLE.indexOf(prev.permissionMode)
        const nextIdx = (currentIdx + 1) % PERMISSION_CYCLE.length
        return { ...prev, permissionMode: PERMISSION_CYCLE[nextIdx]! }
      })
    })
  }, [keybindingCtx, setAppState])

  // ── Pending image attachments keyed by ID (inline [Image #N] markers) ──────
  const [pendingImages, setPendingImages] = useState<Record<number, ImageAttachment>>({})
  const nextImageIdRef = useRef(1)

  // ── Abort controller for cancelling the current query ─────────────────────
  const abortControllerRef = useRef<AbortController | null>(null)
  const queuedInputRef = useRef<string | null>(null)

  // Register chat:cancel handler — escape aborts current query
  useEffect(() => {
    return keybindingCtx.registerHandler("chat:cancel", () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
        abortControllerRef.current = null
      }
    })
  }, [keybindingCtx])

  // Feed keypresses into the keybinding resolver
  useInput((input, key) => {
    const result = keybindingCtx.resolve(input, key as any)
    if (result.type === "match") {
      keybindingCtx.invokeAction(result.action)
    }
  })

  // ── Permission prompt state ───────────────────────────────────────────────
  const [pendingPermission, setPendingPermission] = useState<PendingPermission | null>(null)

  useEffect(() => {
    if (!services) return
    const handler = (event: { type: string; data: Record<string, unknown> }) => {
      if (event.type === "permission.request") {
        setPendingPermission({
          requestId: event.data.requestId as string,
          tool: event.data.tool as string,
          input: event.data.input as Record<string, unknown>,
          message: event.data.message as string,
        })
      }
    }
    services.bus.on("permission.request", handler)
    return () => { services.bus.off("permission.request", handler) }
  }, [services])

  const handlePermissionDecision = useCallback(
    (requestId: string, decision: "allow" | "deny") => {
      if (!services) return
      setPendingPermission(null)
      services.bus.emit({
        type: "permission.response",
        data: { requestId, decision },
      })
    },
    [services],
  )

  // Command registry — stable ref, created once
  const commandRegistryRef = useRef<CommandRegistry | null>(null)
  if (!commandRegistryRef.current) {
    const reg = new CommandRegistry()
    reg.registerAll(toCoreCommands())
    commandRegistryRef.current = reg
  }
  const commandRegistry = commandRegistryRef.current

  // Register skill-based slash commands when services become available
  useEffect(() => {
    if (!services) return
    const skills = services.skillRegistry.listUserInvocable()
    if (skills.length > 0) {
      commandRegistry.registerAll(skillsToCommands(skills))
    }
  }, [services, commandRegistry])

  // Track whether we've sent the initial prompt
  const initialPromptSent = useRef(false)
  const greetingSent = useRef(false)

  const hasConversation = (messages as any[]).length > 0 || isLoading

  const handleSubmit = useCallback(
    async (input: string) => {
      const trimmed = input.trim()
      if (!trimmed) return

      // ── Queue input if currently loading ──────────────────────────────────
      const currentlyLoading = store.getState().isLoading
      if (currentlyLoading) {
        queuedInputRef.current = trimmed
        return
      }

      // ── Slash commands ────────────────────────────────────────────────────
      if (trimmed.startsWith("/")) {
        const [rawCmd, ...rest] = trimmed.slice(1).split(" ")
        const cmdName = rawCmd.toLowerCase()
        const args = rest.join(" ").trim()

        const command = commandRegistry.resolve(cmdName)

        if (!command) {
          setAppState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              {
                role: "user",
                content: [{ type: "text", text: `Unknown command: /${rawCmd}. Type /help for commands.` }],
              } as any,
            ],
          }))
          return
        }

        // /exit, /quit, /q
        if (command.name === "exit") {
          exit()
          return
        }

        // /clear — reset messages
        if (command.name === "clear") {
          setAppState((prev) => ({ ...prev, messages: [] }))
          return
        }

        // Prompt commands — inject prompt text and send to model
        if (command.type === "prompt" && command.getPrompt) {
          const prompt = command.getPrompt(args)
          // Re-submit as a regular query so the model processes it
          void handleSubmit(prompt)
          return
        }

        // Local commands — execute and display output
        if (command.type === "local" && command.execute) {
          const ctx = {
            cwd: process.cwd(),
            sessionId: store.getState().sessionId || "tui-session",
            getState: () => store.getState() as any,
            setState: (updater: any) => store.setState(updater),
            db: services?.db,
          }
          const result = await command.execute(args, ctx)
          const output = result.output
          if (output) {
            setAppState((prev) => ({
              ...prev,
              messages: [
                ...prev.messages,
                { role: "user", content: [{ type: "text", text: output }] } as any,
              ],
            }))
          }
          return
        }

        // local-jsx commands — render an Ink component overlay
        if (command.type === "local-jsx" && command.load) {
          const mod = (await command.load()) as {
            call: (
              onDone: (result?: string) => void,
              ctx: any,
            ) => Promise<React.ReactNode> | React.ReactNode
          }
          const ctx = {
            cwd: process.cwd(),
            sessionId: store.getState().sessionId || "tui-session",
            getState: () => store.getState() as any,
            setState: (updater: any) => store.setState(updater),
            db: services?.db,
            config: services?.config,
            reloadConfig: () => resolveConfig({ cwd: process.cwd() }),
            mode: process.env.NODE_ENV === "production" ? "prod" as const : "dev" as const,
          }
          const onDone = (result?: string) => {
            setJsxOverlay(null)
            if (result) {
              setAppState((prev) => ({
                ...prev,
                messages: [
                  ...prev.messages,
                  { role: "user", content: [{ type: "text", text: result }] } as any,
                ],
              }))
            }
          }
          const element = await mod.call(onDone, ctx)
          setJsxOverlay(element)
          return
        }

        return
      }

      // ── Regular query ─────────────────────────────────────────────────────
      if (!services) {
        setAppState((prev) => ({
          ...prev,
          messages: [
            ...prev.messages,
            {
              role: "user",
              content: [{ type: "text", text: "Services not yet initialized. Please wait." }],
            } as any,
          ],
        }))
        return
      }

      // Extract inline [Image #N] refs from the submitted text
      const imageRefRe = /\[Image #(\d+)\]/g
      const referencedIds: number[] = []
      let refMatch
      while ((refMatch = imageRefRe.exec(trimmed)) !== null) {
        referencedIds.push(parseInt(refMatch[1]!, 10))
      }

      // Collect all images: inline refs + check if input itself is an image path
      const allImages: ImageAttachment[] = []
      for (const id of referencedIds) {
        const img = pendingImages[id]
        if (img) allImages.push(img)
      }
      const imageFromPath = tryReadImageFromPath(trimmed)
      if (imageFromPath) {
        allImages.push({ base64: imageFromPath.base64, mediaType: imageFromPath.mediaType })
      }

      // Append user message to display and set loading
      const images = allImages.length > 0 ? allImages : undefined
      const displayText = imageFromPath ? `[Image: ${imageFromPath.path}]` : trimmed
      const userMsg = createUserMessage(imageFromPath ? displayText : trimmed, images)
      setPendingImages({})
      nextImageIdRef.current = 1
      setAppState((prev) => ({
        ...prev,
        messages: [...prev.messages, userMsg as any],
        isLoading: true,
        streamingText: "",
        thinkingText: "",
      } as any))

      // Resolve provider — read from live state (updated by /vendor, /models)
      const currentState = store.getState() as any
      const activeModel = currentState.mainLoopModel || services.config.model.default
      const provider = services.providers.resolve(activeModel)

      if (!provider) {
        const errText = `No provider found for model "${activeModel}". Check your API keys.`
        setAppState((prev) => ({
          ...prev,
          messages: [
            ...prev.messages,
            { role: "assistant", content: [{ type: "text", text: errText }] } as any,
          ],
          isLoading: false,
        }))
        return
      }

      const systemPrompt = await services.buildSystemPrompt("tui", process.cwd(), activeModel)

      const deps: QueryDeps = {
        callModel: (opts) => provider.stream(opts),
        microcompact,
        autocompact: (msgs, mdl) => compactMessages(msgs, provider, mdl),
        snipHistory,
        uuid: () => crypto.randomUUID(),
      }

      const currentMessages = store.getState().messages as StreamMessage[]
      const permissions = () => buildPermissionContext(store.getState().permissionMode, services.config.permission)
      const abortController = new AbortController()
      abortControllerRef.current = abortController
      const gen = query({
        deps,
        model: activeModel,
        systemPrompt,
        messages: currentMessages,
        tools: services.tools,
        permissions,
        signal: abortController.signal,
        toolContext: {
          sessionId: store.getState().sessionId || "tui-session",
          directory: process.cwd(),
          abortController,
          db: services.db,
          storage: services.storage,
          bus: services.bus,
          skillRegistry: services.skillRegistry,
          mcpClients: services.mcpConnectionManager,
          modelConfig: currentState.modelConfig || services.config.model,
          providers: services.providers,
          agentRegistry: services.agentRegistry,
          backgroundRunner: services.backgroundRunner,
          taskStore: services.taskStore,
        },
        state: store,
        bus: services.bus,
        stopHooks: services.memoryStopHooks,
      })

      try {
        for await (const event of gen) {
          dispatchQueryEvent(store, event)
        }

        // Query generator finished — mark loading done
        store.setState((prev) => ({ ...prev, isLoading: false }))

        // After loop: commit streamingText to messages if any remains
        const finalStreamingText = (store.getState() as any).streamingText || ""
        if (finalStreamingText) {
          store.setState((prev) => ({
            ...prev,
            messages: [
              ...prev.messages,
              {
                role: "assistant",
                content: [{ type: "text", text: finalStreamingText }],
              } as any,
            ],
            streamingText: "",
          } as any))
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err)
        setAppState((prev) => ({
          ...prev,
          messages: [
            ...prev.messages,
            { role: "assistant", content: [{ type: "text", text: `Error: ${msg}` }] } as any,
          ],
          isLoading: false,
          streamingText: "",
        } as any))
      } finally {
        abortControllerRef.current = null
        // Process queued input if any
        const queued = queuedInputRef.current
        if (queued) {
          queuedInputRef.current = null
          void handleSubmit(queued)
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [services, store, commandRegistry, setAppState, exit, pendingImages],
  )

  // Fire initial prompt once services arrive
  useEffect(() => {
    if (services && initialPrompt && !initialPromptSent.current) {
      initialPromptSent.current = true
      void handleSubmit(initialPrompt)
    }
  }, [services, initialPrompt, handleSubmit])

  // Auto-greeting: send "hello" to the model on startup
  useEffect(() => {
    if (!services || initialPrompt || greetingSent.current) return
    greetingSent.current = true
    void handleSubmit("hello")
  }, [services, initialPrompt, handleSubmit])

  return (
    <Box flexDirection="column" width="100%">
      {jsxOverlay ? (
        jsxOverlay
      ) : (
        <>
          {hasConversation && (
            <MessageList
              messages={messages as any}
              streamingText={streamingText}
              thinkingText={thinkingText}
              isStreaming={isLoading}
            />
          )}
          {(isLoading || statusMessage) && (
            <Box paddingX={1}>
              <Spinner label={statusMessage || undefined} />
            </Box>
          )}
          {pendingPermission ? (
            <PermissionPrompt
              pending={pendingPermission}
              onDecision={handlePermissionDecision}
            />
          ) : (
            <InputBox
              isLoading={isLoading}
              statusMessage={statusMessage}
              onSubmit={(input) => handleSubmit(input)}
              onImagePath={(filePath) => {
                const img = tryReadImageFromPath(filePath)
                if (img) {
                  const id = nextImageIdRef.current++
                  setPendingImages((prev) => ({ ...prev, [id]: { base64: img.base64, mediaType: img.mediaType } }))
                  return id
                }
                return undefined
              }}
              commands={commandRegistry.listVisible().map((c) => ({
                name: `/${c.name}`,
                description: c.description,
                tag: c.source !== "builtin" ? c.source : undefined,
              }))}
            />
          )}
        </>
      )}
      <StatusBar />
    </Box>
  )
}
