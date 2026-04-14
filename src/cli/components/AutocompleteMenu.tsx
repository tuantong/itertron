import React from "react"
import { Box, Text } from "ink"

const MAX_VISIBLE = 6
const MAX_DESC_LEN = 60

export interface AutocompleteEntry {
  name: string
  description: string
  /** Optional source tag, e.g. "(dev-browser)" — rendered before description */
  tag?: string
}

interface AutocompleteMenuProps {
  entries: AutocompleteEntry[]
  selectedIndex: number
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return text.slice(0, max - 1) + "…"
}

export function AutocompleteMenu({ entries, selectedIndex }: AutocompleteMenuProps) {
  if (entries.length === 0) return null

  // Sliding window: keep selectedIndex visible within MAX_VISIBLE rows
  let start = 0
  if (entries.length > MAX_VISIBLE) {
    // Center the selection in the window when possible
    start = Math.min(
      Math.max(0, selectedIndex - Math.floor(MAX_VISIBLE / 2)),
      entries.length - MAX_VISIBLE,
    )
  }
  const visible = entries.slice(start, start + MAX_VISIBLE)

  return (
    <Box flexDirection="column" paddingX={2}>
      {visible.map((entry, vi) => {
        const i = start + vi
        const selected = i === selectedIndex
        const desc = entry.tag
          ? `(${entry.tag}) ${entry.description}`
          : entry.description

        return (
          <Box key={entry.name}>
            <Text color={selected ? "cyan" : "white"} bold={selected}>
              {entry.name}
            </Text>
            <Text color="gray">
              {"  "}
              {truncate(desc, MAX_DESC_LEN)}
            </Text>
          </Box>
        )
      })}
    </Box>
  )
}
