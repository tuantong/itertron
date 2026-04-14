import React, { createContext, useContext, useCallback, useRef, useState, useEffect } from "react"
import type { ParsedBinding, ParsedKeystroke, KeybindingContextName, ChordResolveResult } from "../keybindings/types.js"
import { parseBindings, chordToString } from "../keybindings/parser.js"
import { resolveKeyWithChordState, getBindingDisplayText } from "../keybindings/resolver.js"
import { DEFAULT_BINDINGS } from "../keybindings/defaultBindings.js"
import type { InkKey } from "../keybindings/match.js"

const CHORD_TIMEOUT_MS = 1000

type ActionHandler = () => void

interface KeybindingContextValue {
  bindings: ParsedBinding[]
  resolve: (input: string, key: InkKey) => ChordResolveResult
  setPendingChord: (chord: ParsedKeystroke[] | null) => void
  getPendingChord: () => ParsedKeystroke[] | null
  getDisplayText: (action: string, context: KeybindingContextName) => string | null
  registerHandler: (action: string, handler: ActionHandler) => () => void
  invokeAction: (action: string) => boolean
  registerActiveContext: (context: KeybindingContextName) => () => void
  unregisterActiveContext: (context: KeybindingContextName) => void
}

const KeybindingContext = createContext<KeybindingContextValue | null>(null)

export function useKeybindingContext(): KeybindingContextValue {
  const ctx = useContext(KeybindingContext)
  if (!ctx) {
    throw new Error("useKeybindingContext must be used within a KeybindingSetup")
  }
  return ctx
}

interface KeybindingSetupProps {
  children: React.ReactNode
}

export function KeybindingSetup({ children }: KeybindingSetupProps) {
  const [, forceUpdate] = useState(0)

  const bindingsRef = useRef<ParsedBinding[]>(parseBindings(DEFAULT_BINDINGS))
  const pendingChordRef = useRef<ParsedKeystroke[] | null>(null)
  const chordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const handlersRef = useRef<Map<string, Set<ActionHandler>>>(new Map())
  const activeContextsRef = useRef<Set<KeybindingContextName>>(new Set(["Global", "Chat"]))

  const clearChordTimer = useCallback(() => {
    if (chordTimerRef.current !== null) {
      clearTimeout(chordTimerRef.current)
      chordTimerRef.current = null
    }
  }, [])

  const setPendingChord = useCallback(
    (chord: ParsedKeystroke[] | null) => {
      clearChordTimer()
      pendingChordRef.current = chord

      if (chord !== null && chord.length > 0) {
        chordTimerRef.current = setTimeout(() => {
          pendingChordRef.current = null
          forceUpdate((n) => n + 1)
        }, CHORD_TIMEOUT_MS)
      }

      forceUpdate((n) => n + 1)
    },
    [clearChordTimer],
  )

  const getPendingChord = useCallback((): ParsedKeystroke[] | null => {
    return pendingChordRef.current
  }, [])

  const resolve = useCallback((input: string, key: InkKey): ChordResolveResult => {
    const result = resolveKeyWithChordState(
      input,
      key,
      Array.from(activeContextsRef.current),
      bindingsRef.current,
      pendingChordRef.current,
    )

    if (result.type === "chord_started") {
      setPendingChord(result.pending)
    } else if (
      result.type === "match" ||
      result.type === "unbound" ||
      result.type === "chord_cancelled"
    ) {
      setPendingChord(null)
    }

    return result
  }, [setPendingChord])

  const getDisplayText = useCallback(
    (action: string, context: KeybindingContextName): string | null => {
      return getBindingDisplayText(action, context, bindingsRef.current)
    },
    [],
  )

  const registerHandler = useCallback((action: string, handler: ActionHandler): (() => void) => {
    if (!handlersRef.current.has(action)) {
      handlersRef.current.set(action, new Set())
    }
    handlersRef.current.get(action)!.add(handler)

    return () => {
      handlersRef.current.get(action)?.delete(handler)
    }
  }, [])

  const invokeAction = useCallback((action: string): boolean => {
    const handlers = handlersRef.current.get(action)
    if (!handlers || handlers.size === 0) return false
    for (const handler of handlers) {
      handler()
    }
    return true
  }, [])

  const registerActiveContext = useCallback((context: KeybindingContextName): (() => void) => {
    activeContextsRef.current.add(context)
    return () => {
      activeContextsRef.current.delete(context)
    }
  }, [])

  const unregisterActiveContext = useCallback((context: KeybindingContextName): void => {
    activeContextsRef.current.delete(context)
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearChordTimer()
    }
  }, [clearChordTimer])

  const value: KeybindingContextValue = {
    bindings: bindingsRef.current,
    resolve,
    setPendingChord,
    getPendingChord,
    getDisplayText,
    registerHandler,
    invokeAction,
    registerActiveContext,
    unregisterActiveContext,
  }

  return (
    <KeybindingContext.Provider value={value}>
      {children}
    </KeybindingContext.Provider>
  )
}
