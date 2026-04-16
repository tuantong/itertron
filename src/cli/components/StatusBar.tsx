import React from 'react'
import os from 'node:os'
import path from 'node:path'
import { Box, Text } from 'ink'
import { theme } from '../../constants/theme.js'
import type { PermissionMode } from '../../core/state/AppState.js'
import { useAppState } from '../state/hooks.js'

const PERMISSION_LABELS: Record<PermissionMode, string> = {
  default: 'auto-allow all',
  plan: 'read-only',
  bypassPermissions: 'auto-allow all',
  acceptEdits: 'auto-allow edits',
}

function formatCost(cost: number): string {
  if (cost === 0) return '$0.00'
  if (cost < 0.01) return `$${cost.toFixed(4)}`
  return `$${cost.toFixed(2)}`
}

function formatContextWindow(used: number): string {
  const pct = Math.round(used * 100)
  return `${pct}%`
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

declare const __APP_VERSION__: string

export function StatusBar() {
  const model = useAppState((s) => s.mainLoopModel)
  const vendor = useAppState((s) => s.vendor)
  const statusMessage = useAppState((s) => (s as any).statusMessage ?? "")
  const permissionMode = useAppState((s) => s.permissionMode)
  const costState = useAppState((s) => s.costState)

  const permLabel = PERMISSION_LABELS[permissionMode] ?? permissionMode
  const isBypass = permissionMode === 'bypassPermissions'
  const isElevated = permissionMode === 'acceptEdits' || isBypass
  const version = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : (process.env.APP_VERSION ?? 'dev')

  // Aggregate tokens across models
  let totalInput = 0
  let totalOutput = 0
  for (const usage of Object.values(costState.modelUsage)) {
    totalInput += usage.inputTokens
    totalOutput += usage.outputTokens
  }

  return (
    <Box paddingX={1} marginTop={0} justifyContent="space-between">
      {/* Left: permission mode + version + cost */}
      <Box>
        {isBypass ? (
          <>
            <Text color={theme.error}>{'▶▶'} {permLabel} on</Text>
            <Text dimColor> (shift+tab to cycle)</Text>
          </>
        ) : isElevated ? (
          <>
            <Text color={theme.permission}>{'▶▶'} {permLabel} on</Text>
            <Text dimColor> (shift+tab to cycle)</Text>
          </>
        ) : permissionMode === 'plan' || permissionMode === 'default' ? (
          <>
            <Text color="cyan">{'▸'} {permLabel}</Text>
            <Text dimColor> (shift+tab to cycle)</Text>
          </>
        ) : (
          <>
            <Text dimColor>{'▸'} {permLabel}</Text>
            <Text dimColor> (shift+tab to cycle)</Text>
          </>
        )}
        <Text dimColor>  v{version}</Text>
        <Text dimColor>  {formatCost(costState.totalCostUSD)}</Text>
        <Text dimColor>  {path.join(os.homedir(), '.agents')}</Text>
      </Box>

      {/* Right: model, context %, tokens, cost */}
      <Box gap={2}>
        <Text dimColor>{vendor}:</Text>
        <Text dimColor>{model}</Text>
        {costState.contextWindowUsed > 0 && (
          <Text dimColor>ctx: {formatContextWindow(costState.contextWindowUsed)}</Text>
        )}
        {(totalInput > 0 || totalOutput > 0) && (
          <Text dimColor>{formatTokens(totalInput)}↑ {formatTokens(totalOutput)}↓</Text>
        )}
        {statusMessage && <Text color={theme.accent}>{statusMessage}</Text>}
      </Box>
    </Box>
  )
}
