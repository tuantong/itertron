import React, { useState, useCallback } from "react"
import { Box, Text, useInput } from "ink"
import { SETTINGS, type SettingDef } from "./settings.js"
import { patchJsoncConfig, readJsoncConfig } from "./writer.js"
import { readModelsForVendor } from "./vendor.js"
import { checkLocalModelReady, downloadLocalModel, type DownloadProgress } from "./localModelCheck.js"
import type { ItertronConfig } from "../config.js"
import type { VendorId } from "../core/state/AppState.js"
import * as path from "node:path"
import { resolveEnvFilePath, readEnvKey, patchEnvFile } from "./envWriter.js"
import { BaseTextInput } from "../cli/components/BaseTextInput.js"

interface Props {
  onDone: (result?: string) => void
  config?: ItertronConfig
  getState: () => any
  setState: (updater: (s: any) => any) => void
  reloadConfig?: () => ItertronConfig
  mode?: "dev" | "prod"
}

export function ConfigPanel({ onDone, config, getState, setState, reloadConfig, mode }: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [scrollOffset, setScrollOffset] = useState(0)
  const maxVisible = 14
  const [editingField, setEditingField] = useState<SettingDef | null>(null)
  const [inputValue, setInputValue] = useState("")
  const [editedEnvValues, setEditedEnvValues] = useState<Record<string, string>>({})
  const [localModelPrompt, setLocalModelPrompt] = useState<{ format: "mlx" | "gguf"; defaultModel: string } | null>(null)
  const [localModelInput, setLocalModelInput] = useState("")
  const [downloadStatus, setDownloadStatus] = useState<DownloadProgress | null>(null)

  const jsoncPath = config
    ? path.join(config.cwd, "itertron.jsonc")
    : path.join(process.cwd(), "itertron.jsonc")
  const [jsoncData, setJsoncData] = useState(() => readJsoncConfig(jsoncPath))
  const state = getState()
  const envFilePath = resolveEnvFilePath(mode ?? "dev", config?.cwd)

  function getValue(setting: SettingDef): unknown {
    if (setting.source === "jsonc") {
      let current: any = jsoncData
      for (const key of setting.jsoncPath ?? []) {
        current = current?.[key]
      }
      if (current === undefined && config) {
        let fallback: any = config
        for (const key of setting.jsoncPath ?? []) {
          fallback = fallback?.[key]
        }
        return fallback
      }
      return current
    }
    if (setting.source === "state" && setting.stateKey) {
      const keys = setting.stateKey.split(".")
      let current: any = state
      for (const key of keys) {
        current = current?.[key]
      }
      return current
    }
    if (setting.source === "env" && setting.envKey) {
      // For env settings that also have stateKey, prefer state (it's the hot-reloaded value)
      if (setting.stateKey) {
        const keys = setting.stateKey.split(".")
        let current: any = state
        for (const key of keys) {
          current = current?.[key]
        }
        if (current !== undefined) return current
      }
      // Fall back to locally edited value, then config object
      if (setting.id.startsWith("keys.")) {
        if (editedEnvValues[setting.id] !== undefined) return editedEnvValues[setting.id]
        const vendor = setting.id.replace("keys.", "")
        return (config?.provider as any)?.[vendor]?.apiKey
      }
      const key = typeof setting.envKey === "function" ? setting.envKey(state) : setting.envKey
      return readEnvKey(envFilePath, key)
    }
    return undefined
  }

  function formatValue(setting: SettingDef, value: unknown): string {
    if (setting.format) return setting.format(value)
    if (value === undefined || value === null || value === "") return "(not set)"
    if (typeof value === "boolean") return value ? "ON" : "OFF"
    return String(value)
  }

  function getRawKeyValue(setting: SettingDef): string {
    if (editedEnvValues[setting.id] !== undefined) return editedEnvValues[setting.id]
    if (setting.id === "keys.anthropic") return config?.provider?.anthropic?.apiKey ?? ""
    if (setting.id === "keys.openai") return config?.provider?.openai?.apiKey ?? ""
    if (setting.id === "keys.openrouter") return config?.provider?.openrouter?.apiKey ?? ""
    if (setting.id === "keys.gemini") return config?.provider?.gemini?.apiKey ?? ""
    return ""
  }

  const setValue = useCallback(
    (setting: SettingDef, value: unknown) => {
      if (setting.readOnly) return

      if (setting.source === "jsonc" && setting.jsoncPath) {
        patchJsoncConfig(jsoncPath, setting.jsoncPath, value)
        setJsoncData(readJsoncConfig(jsoncPath))
      }

      if (setting.source === "env" && setting.envKey) {
        const key = typeof setting.envKey === "function" ? setting.envKey(state) : setting.envKey
        patchEnvFile(envFilePath, key, String(value))
      }

      // Update AppState for settings with stateKey (both "state" and "env" sources)
      if ((setting.source === "state" || setting.source === "env") && setting.stateKey) {
        if (setting.id === "vendor") {
          const vendor = value as VendorId
          const models = readModelsForVendor(vendor)
          setState((s: any) => ({
            ...s,
            vendor,
            modelConfig: models,
            mainLoopModel: models.default,
          }))
          if (vendor === "local") {
            const check = checkLocalModelReady()
            if (!check.ready) {
              setLocalModelPrompt({ format: check.format, defaultModel: check.defaultModel })
              setLocalModelInput(check.defaultModel)
            } else {
              setLocalModelPrompt(null)
            }
            setDownloadStatus(null)
          } else {
            setLocalModelPrompt(null)
            setDownloadStatus(null)
          }
        } else if (setting.stateKey === "mainLoopModel") {
          setState((s: any) => ({
            ...s,
            mainLoopModel: value,
            modelConfig: { ...s.modelConfig, default: value },
          }))
        } else {
          const keys = setting.stateKey.split(".")
          if (keys.length === 1) {
            setState((s: any) => ({ ...s, [keys[0]]: value }))
          } else {
            setState((s: any) => {
              const top = keys[0]
              const nested = keys[1]
              return {
                ...s,
                [top]: { ...s[top], [nested]: value },
              }
            })
          }
        }
      }

      // Update local display + hot-reload config for API key changes
      if (setting.id.startsWith("keys.")) {
        setEditedEnvValues((prev) => ({ ...prev, [setting.id]: String(value) }))
        if (reloadConfig) reloadConfig()
      }
    },
    [jsoncPath, config, setState, envFilePath, state, reloadConfig],
  )

  const toggleOrCycle = useCallback(
    (direction: 1 | -1 = 1) => {
      const setting = SETTINGS[selectedIndex]
      if (!setting || setting.readOnly) return

      const current = getValue(setting)

      if (setting.type === "boolean") {
        setValue(setting, !current)
        return
      }

      if (setting.type === "enum" && setting.options) {
        const opts = setting.options
        const idx = opts.indexOf(String(current))
        const next = (idx + direction + opts.length) % opts.length
        setValue(setting, opts[next])
        return
      }

      if (setting.type === "number") {
        const num = typeof current === "number" ? current : 0
        const step = setting.id.includes("threshold") ? 10000 : 1
        const next = Math.max(0, num + step * direction)
        setValue(setting, next)
        return
      }

      // Action: download local model
      if (setting.type === "action" && setting.id === "local.download") {
        const check = checkLocalModelReady()
        setLocalModelPrompt({ format: check.format, defaultModel: check.defaultModel })
        setLocalModelInput(check.defaultModel)
        setDownloadStatus(null)
        return
      }

      // String fields with env source — open modal prompt
      if (setting.type === "string" && setting.source === "env") {
        const rawValue = setting.id.startsWith("keys.")
          ? getRawKeyValue(setting)
          : String(current ?? "")
        setEditingField(setting)
        setInputValue(rawValue)
        return
      }
    },
    [selectedIndex, setValue],
  )

  useInput((input, key) => {
    // When the local model download prompt is showing, only Esc dismisses it
    if (localModelPrompt) {
      if (key.escape) {
        setLocalModelPrompt(null)
        setDownloadStatus(null)
      }
      // All other input handled by BaseTextInput
      return
    }

    // When editing a field, Esc cancels the edit (not the panel)
    if (editingField) {
      if (key.escape) {
        setEditingField(null)
        setInputValue("")
      }
      // All other input is handled by BaseTextInput
      return
    }

    if (key.escape) {
      onDone()
      return
    }

    if (key.upArrow) {
      setSelectedIndex((prev) => {
        const next = Math.max(0, prev - 1)
        if (next < scrollOffset) setScrollOffset(next)
        return next
      })
      return
    }

    if (key.downArrow) {
      setSelectedIndex((prev) => {
        const next = Math.min(SETTINGS.length - 1, prev + 1)
        if (next >= scrollOffset + maxVisible) setScrollOffset(next - maxVisible + 1)
        return next
      })
      return
    }

    if (key.return || input === " ") {
      toggleOrCycle(1)
      return
    }

    if (key.rightArrow) {
      toggleOrCycle(1)
      return
    }

    if (key.leftArrow) {
      toggleOrCycle(-1)
      return
    }
  })

  const visible = SETTINGS.slice(scrollOffset, scrollOffset + maxVisible)

  return (
    <Box flexDirection="column" paddingX={1}>
      <Box marginBottom={1}>
        <Text bold color="cyan">
          {" "}Settings{" "}
        </Text>
        <Text dimColor> (↑↓ navigate · Enter/Space toggle · ←→ cycle · Esc close)</Text>
      </Box>

      {scrollOffset > 0 && (
        <Text dimColor>  ↑ {scrollOffset} more above</Text>
      )}

      {visible.map((setting, i) => {
        const actualIndex = scrollOffset + i
        const isSelected = actualIndex === selectedIndex
        const value = getValue(setting)
        const display = formatValue(setting, value)

        return (
          <Box key={setting.id}>
            <Text color={isSelected ? "cyan" : undefined} bold={isSelected}>
              {isSelected ? "❯ " : "  "}
              {setting.label.padEnd(24)}
            </Text>
            <Text
              color={
                setting.type === "boolean"
                  ? value
                    ? "green"
                    : "red"
                  : undefined
              }
              bold={setting.type === "boolean"}
            >
              {display}
            </Text>
            {isSelected && (
              <Text dimColor>  {setting.description}</Text>
            )}
          </Box>
        )
      })}

      {scrollOffset + maxVisible < SETTINGS.length && (
        <Text dimColor>
          {"  "}↓ {SETTINGS.length - scrollOffset - maxVisible} more below
        </Text>
      )}

      {localModelPrompt && !downloadStatus && (
        <Box marginTop={1} paddingX={1} flexDirection="column">
          <Text color="yellow" bold>
            Enter model name to download ({localModelPrompt.format.toUpperCase()}):
          </Text>
          <Box paddingX={1}>
            <BaseTextInput
              value={localModelInput}
              onChange={setLocalModelInput}
              onSubmit={(val: string) => {
                const name = val.trim()
                if (!name) return
                downloadLocalModel(name, localModelPrompt.format, (p) => {
                  setDownloadStatus({ ...p })
                  if (p.status === "done") {
                    setLocalModelPrompt(null)
                  }
                })
                setDownloadStatus({ status: "downloading", message: "Starting download..." })
              }}
              placeholder="Press Enter to download, Esc to skip"
            />
          </Box>
        </Box>
      )}

      {downloadStatus && (
        <Box marginTop={1} paddingX={1} flexDirection="column">
          <Text
            color={downloadStatus.status === "error" ? "red" : downloadStatus.status === "done" ? "green" : "yellow"}
            bold={downloadStatus.status !== "downloading"}
          >
            {downloadStatus.status === "downloading" ? "⏳ " : downloadStatus.status === "done" ? "✔ " : "✖ "}
            {downloadStatus.message}
          </Text>
          {downloadStatus.status === "done" && (
            <Text color="cyan">  Run /exit and re-launch itertron to start the local LLM server.</Text>
          )}
        </Box>
      )}

      {editingField && (
        <Box marginTop={1} paddingX={1} flexDirection="column">
          <Box>
            <Text color="cyan" bold>Set {editingField.label}: </Text>
          </Box>
          <Box paddingX={1}>
            <BaseTextInput
              value={inputValue}
              onChange={setInputValue}
              onSubmit={(val: string) => {
                if (val.trim()) {
                  setValue(editingField, val.trim())
                }
                setEditingField(null)
                setInputValue("")
              }}
              placeholder="Type value and press Enter (Esc to cancel)"
            />
          </Box>
        </Box>
      )}
    </Box>
  )
}
