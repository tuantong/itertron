import React from "react"
import { Box, Text, useInput } from "ink"
import { theme } from "../../constants/theme.js"
import { BashPermissionRequest } from "./permissions/BashPermissionRequest.js"
import { FileEditPermissionRequest } from "./permissions/FileEditPermissionRequest.js"

export interface PendingPermission {
  requestId: string
  tool: string
  input: Record<string, unknown>
  message: string
}

interface PermissionPromptProps {
  pending: PendingPermission
  onDecision: (requestId: string, decision: "allow" | "deny") => void
}

function getToolSummary(tool: string, input: Record<string, unknown>): string {
  switch (tool) {
    case "Bash":
      return typeof input.command === "string" ? input.command : tool
    case "Write":
    case "Edit":
    case "Read":
      return typeof input.file_path === "string" ? `${tool} ${input.file_path}` : tool
    default:
      return tool
  }
}

function DefaultPermissionRequest({ pending, onDecision }: PermissionPromptProps) {
  useInput((input, key) => {
    if (input === "y" || input === "Y" || key.return) {
      onDecision(pending.requestId, "allow")
    } else if (input === "n" || input === "N" || key.escape) {
      onDecision(pending.requestId, "deny")
    }
  })

  const summary = getToolSummary(pending.tool, pending.input)

  return (
    <Box flexDirection="column" paddingX={1}>
      <Box>
        <Text color={theme.permission}>{"? "}</Text>
        <Text bold>Allow </Text>
        <Text bold color={theme.accent}>{pending.tool}</Text>
      </Box>
      <Box paddingLeft={2}>
        <Text dimColor>{summary}</Text>
      </Box>
      <Box paddingLeft={2}>
        <Text dimColor>{"(y) Allow  (n) Deny"}</Text>
      </Box>
    </Box>
  )
}

export function PermissionPrompt({ pending, onDecision }: PermissionPromptProps) {
  switch (pending.tool) {
    case "Bash":
      return (
        <BashPermissionRequest
          command={typeof pending.input.command === "string" ? pending.input.command : ""}
          description={typeof pending.input.description === "string" ? pending.input.description : undefined}
          requestId={pending.requestId}
          onDecision={onDecision}
        />
      )
    case "Edit":
    case "Write":
      return (
        <FileEditPermissionRequest
          filePath={typeof pending.input.file_path === "string" ? pending.input.file_path : ""}
          toolName={pending.tool}
          oldString={typeof pending.input.old_string === "string" ? pending.input.old_string : undefined}
          newString={typeof pending.input.new_string === "string" ? pending.input.new_string : undefined}
          requestId={pending.requestId}
          onDecision={onDecision}
        />
      )
    default:
      return <DefaultPermissionRequest pending={pending} onDecision={onDecision} />
  }
}
