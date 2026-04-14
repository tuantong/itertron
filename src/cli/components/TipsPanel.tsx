import React from "react"
import { Box, Text } from "ink"
import { theme } from "../../constants/theme.js"
import type { TipLine, ActivityLine } from "../../utils/tips.js"

interface TipsPanelProps {
  tips: TipLine[]
  activities: ActivityLine[]
}

export function TipsPanel({ tips, activities }: TipsPanelProps) {
  return (
    <Box flexDirection="column">
      {/* Tips section */}
      <Text bold color={"rgb(255,145,175)"}>Tips for getting started</Text>
      {tips.map((tip, i) => (
        <Text key={i} dimColor={!tip.bold} bold={tip.bold} color={tip.bold ? "yellow" : undefined}>{tip.text}</Text>
      ))}

      {/* Divider — simple single-line text, not full-width Divider component */}
      <Text color={"rgb(255,145,175)"}>{"─".repeat(30)}</Text>

      {/* Recent activity section */}
      <Text bold color={"rgb(255,145,175)"}>Recent activity</Text>
      {activities.length === 0 ? (
        <Text dimColor>No recent activity</Text>
      ) : (
        activities.map((act, i) => (
          <Text key={i} dimColor>
            {act.timestamp && <Text color={theme.inactive}>{act.timestamp} </Text>}
            {act.text}
          </Text>
        ))
      )}
    </Box>
  )
}
