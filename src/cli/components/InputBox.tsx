import React, { useState, useRef, useMemo } from "react"
import { Box, Text } from "ink"
import { Spinner } from "./Spinner.js"
import { Divider } from "./Divider.js"
import { BaseTextInput } from "./BaseTextInput.js"
import { AutocompleteMenu } from "./AutocompleteMenu.js"
import { PromptInputFooter } from "./PromptInputFooter.js"
import { theme } from "../../constants/theme.js"
import { chordToString } from "../keybindings/parser.js"
import { useKeybindingContext } from "./KeybindingSetup.js"

export interface SlashCommandEntry {
  name: string
  description: string
  /** Optional source tag shown before description, e.g. "(dev-browser)" */
  tag?: string
}

export interface InputBoxProps {
  isLoading: boolean
  onSubmit: (value: string) => void
  commands?: SlashCommandEntry[]
  /** Called when an image path is dropped/pasted. Returns an ID for the inline marker. */
  onImagePath?: (path: string) => number | undefined
  /** Status message shown alongside the spinner when loading (e.g. "waiting for local model to load") */
  statusMessage?: string
}

interface InputBoxInnerProps extends InputBoxProps {
  pendingChordStr: string | null
  onShiftTab?: () => void
}

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|bmp)$/i
const IMAGE_REF_RE = /\[Image #(\d+)\]/g

export interface TextHighlight {
  start: number
  end: number
  color: string
}

function parseImageHighlights(text: string): TextHighlight[] {
  const highlights: TextHighlight[] = []
  const re = new RegExp(IMAGE_REF_RE.source, "g")
  let match
  while ((match = re.exec(text)) !== null) {
    highlights.push({
      start: match.index,
      end: match.index + match[0].length,
      color: "rgb(255,145,175)",
    })
  }
  return highlights
}

function InputBoxInner({ isLoading, onSubmit, commands = [], pendingChordStr, onShiftTab, onImagePath, statusMessage }: InputBoxInnerProps & { onImagePath?: (path: string) => number | undefined; statusMessage?: string }) {
  const [value, setValue] = useState("")
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [history, setHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [savedDraft, setSavedDraft] = useState("")
  // Ref to read cursor position from BaseTextInput (not for controlling it)
  const cursorRef = useRef(0)

  const matches = useMemo(() => {
    if (!value.startsWith("/")) return []
    const query = value.toLowerCase()
    return commands.filter((c) => c.name.startsWith(query))
  }, [value, commands])

  const showMenu = matches.length > 0 && value.startsWith("/") && !value.includes(" ")

  const highlights = useMemo(() => parseImageHighlights(value), [value])

  const handleChange = (val: string) => {
    // Detect what was just pasted/typed
    // onChange is called BEFORE setCursor in BaseTextInput, so cursorRef
    // still holds the old cursor position = where the insertion happened.
    const lenDiff = val.length - value.length
    const insertPos = cursorRef.current
    const newPart = lenDiff > 0 ? val.slice(insertPos, insertPos + lenDiff) : ""

    if (newPart.length > 3 && onImagePath) {
      const lines = newPart.split(/\n/).map((l) => l.trim()).filter(Boolean)

      const allTokens: string[] = []
      for (const line of lines) {
        const cleaned = line.replace(/^['"]|['"]$/g, "")
        if (IMAGE_EXT_RE.test(cleaned)) {
          allTokens.push(line)
        } else {
          const parts = line.split(/\s+/).filter(Boolean)
          allTokens.push(...parts)
        }
      }

      const imageTokens: string[] = []
      const nonImageParts: string[] = []
      for (const token of allTokens) {
        const cleaned = token.replace(/^['"]|['"]$/g, "")
        if (IMAGE_EXT_RE.test(cleaned)) {
          imageTokens.push(cleaned)
        } else {
          nonImageParts.push(token)
        }
      }

      if (imageTokens.length > 0) {
        let replacement = ""
        for (const p of imageTokens) {
          const id = onImagePath(p)
          if (id !== undefined) {
            if (replacement.length > 0) replacement += " "
            replacement += `[Image #${id}]`
          }
        }
        if (nonImageParts.length > 0) {
          if (replacement.length > 0) replacement += " "
          replacement += nonImageParts.join(" ")
        }

        const before = value.slice(0, insertPos)
        const after = value.slice(insertPos)
        const needSpaceBefore = before.length > 0 && !before.endsWith(" ")
        const needSpaceAfter = after.length > 0 && !after.startsWith(" ")
        const finalInsert = (needSpaceBefore ? " " : "") + replacement + (needSpaceAfter ? " " : "")
        setValue(before + finalInsert + after)
        return
      }
    }

    setValue(val)
    setSelectedIndex(0)
    if (historyIndex !== -1) {
      setHistoryIndex(-1)
      setSavedDraft("")
    }
  }

  const handleUpArrow = () => {
    if (showMenu) {
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : matches.length - 1))
    } else if (history.length > 0) {
      if (historyIndex === -1) {
        setSavedDraft(value)
        const newIndex = history.length - 1
        setHistoryIndex(newIndex)
        setValue(history[newIndex])
      } else if (historyIndex > 0) {
        const newIndex = historyIndex - 1
        setHistoryIndex(newIndex)
        setValue(history[newIndex])
      }
    }
  }

  const handleDownArrow = () => {
    if (showMenu) {
      setSelectedIndex((prev) => (prev < matches.length - 1 ? prev + 1 : 0))
    } else if (historyIndex !== -1) {
      if (historyIndex < history.length - 1) {
        const newIndex = historyIndex + 1
        setHistoryIndex(newIndex)
        setValue(history[newIndex])
      } else {
        setHistoryIndex(-1)
        setValue(savedDraft)
      }
    }
  }

  const handleSubmit = (val: string) => {
    if (val.trim()) {
      const submitted = showMenu && matches[selectedIndex] ? matches[selectedIndex].name : val
      setHistory((prev) => {
        if (prev.length > 0 && prev[prev.length - 1] === submitted) return prev
        return [...prev, submitted]
      })
      setHistoryIndex(-1)
      setSavedDraft("")
      setValue("")
      onSubmit(submitted)
    }
  }

  const promptPrefix = value.startsWith("/") ? "" : "❯"

  return (
    <Box flexDirection="column">
      <Divider color={theme.border} />
      <Box paddingX={1} marginY={0}>
        <BaseTextInput
          value={value}
          onChange={handleChange}
          onSubmit={handleSubmit}
          onUpArrow={handleUpArrow}
          onDownArrow={handleDownArrow}
          onShiftTab={onShiftTab}
          placeholder=""
          prefix={promptPrefix}
          cursorRef={cursorRef}
          highlights={highlights}
        />
      </Box>
      <Divider color={theme.border} />
      {showMenu ? (
        <AutocompleteMenu entries={matches} selectedIndex={selectedIndex} />
      ) : (
        <PromptInputFooter pendingChord={pendingChordStr} />
      )}
    </Box>
  )
}

function InputBoxWithKeybindings(props: InputBoxProps) {
  const keybindingCtx = useKeybindingContext()
  const pending = keybindingCtx.getPendingChord()
  const pendingChordStr = pending && pending.length > 0 ? chordToString(pending) : null

  const handleShiftTab = () => {
    keybindingCtx.invokeAction("chat:cycleMode")
  }

  return <InputBoxInner {...props} pendingChordStr={pendingChordStr} onShiftTab={handleShiftTab} onImagePath={props.onImagePath} statusMessage={props.statusMessage} />
}

// Error boundary to fall back gracefully when not inside KeybindingSetup
class KeybindingErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

export function InputBox(props: InputBoxProps) {
  return (
    <KeybindingErrorBoundary
      fallback={<InputBoxInner {...props} pendingChordStr={null} />}
    >
      <InputBoxWithKeybindings {...props} />
    </KeybindingErrorBoundary>
  )
}
