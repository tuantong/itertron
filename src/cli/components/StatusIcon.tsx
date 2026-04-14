import React from "react"
import { Text } from "ink"
import figures from "figures"
import { theme } from "../../constants/theme.js"

type Status = 'success' | 'error' | 'warning' | 'info' | 'pending' | 'loading'

const STATUS_CONFIG: Record<Status, { icon: string; color: string | undefined }> = {
  success: { icon: figures.tick, color: theme.success },
  error: { icon: figures.cross, color: theme.error },
  warning: { icon: figures.warning, color: theme.warning },
  info: { icon: figures.info, color: theme.permission },
  pending: { icon: figures.circle, color: theme.inactive },
  loading: { icon: '…', color: theme.inactive },
}

interface StatusIconProps {
  status: Status
  withSpace?: boolean
}

export function StatusIcon({ status, withSpace = false }: StatusIconProps) {
  const config = STATUS_CONFIG[status]
  return (
    <Text color={config.color} dimColor={!config.color}>
      {config.icon}{withSpace && ' '}
    </Text>
  )
}
