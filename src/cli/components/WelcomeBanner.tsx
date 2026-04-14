import React from "react"
import * as os from "node:os"
import { Box, Text } from "ink"
import { theme } from "../../constants/theme.js"
import { getMascotLines } from "./renderImage.js"

interface WelcomeBannerProps {
  model: string
  directory: string
}

function Mascot() {
  const lines = getMascotLines()
  return (
    <Box flexDirection="column" alignItems="center">
      {lines.map((line, i) => (
        <Text key={i}>{line}</Text>
      ))}
    </Box>
  )
}

function abbreviatePath(fullPath: string): string {
  const home = process.env.HOME ?? ""
  if (home && fullPath.startsWith(home)) {
    return "~" + fullPath.slice(home.length)
  }
  return fullPath
}

/** Map raw model IDs to human-friendly display names */
function formatModelName(modelId: string): string {
  const map: Record<string, string> = {
    "claude-opus-4-6": "Opus 4.6 (1M context)",
    "claude-sonnet-4-6": "Sonnet 4.6",
    "claude-haiku-4-5-20251001": "Haiku 4.5",
  }
  return map[modelId] ?? modelId
}

function getUsername(): string | null {
  try {
    const info = os.userInfo()
    if (info.username) {
      // Capitalize first letter
      const name = info.username
      return name.charAt(0).toUpperCase() + name.slice(1)
    }
  } catch {
    // userInfo() can throw on some platforms
  }
  return null
}

export function WelcomeBanner({ model, directory }: WelcomeBannerProps) {
  const displayPath = abbreviatePath(directory)
  const username = getUsername()
  const greeting = username ? `Welcome back ${username}!` : "Welcome back!"
  const displayModel = formatModelName(model)

  return (
    <Box flexDirection="column" alignItems="center" paddingX={2}>
      <Text bold>{greeting}</Text>
      <Box marginY={0}>
        <Mascot />
      </Box>
      <Text dimColor>{displayModel}</Text>
      <Text dimColor>{displayPath}</Text>
    </Box>
  )
}
