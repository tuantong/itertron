// src/tools/sendMessage.ts
import { z } from "zod/v4"
import { createTool } from "../core/tools/createTool.js"
import type { ToolUseContext } from "../core/tools/types.js"
import type { MailboxDeps } from "../core/coordinator/types.js"
import { sendMailboxMessage, broadcastMessage } from "../core/coordinator/mailbox.js"

const structuredMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("shutdown_request"),
    reason: z.string().optional(),
  }),
  z.object({
    type: z.literal("shutdown_response"),
    request_id: z.string(),
    approve: z.boolean(),
    reason: z.string().optional(),
  }),
  z.object({
    type: z.literal("plan_approval_response"),
    request_id: z.string(),
    approve: z.boolean(),
    feedback: z.string().optional(),
  }),
])

const inputSchema = z.object({
  to: z.string().describe("Recipient: teammate name, or \"*\" for broadcast"),
  summary: z.string().optional().describe("5-10 word preview shown in UI (required for string messages)"),
  message: z.union([
    z.string().describe("Plain text message content"),
    structuredMessageSchema,
  ]),
})

type Input = z.infer<typeof inputSchema>

export type SendMessageOutput = {
  success: boolean
  message: string
  recipients?: string[]
  routing?: {
    sender: string
    senderColor?: string
    target: string
    targetColor?: string
    summary?: string
    content?: string
  }
}

export const SendMessageTool = createTool<Input, SendMessageOutput>({
  name: "SendMessage",
  searchHint: "send messages to agent teammates (swarm protocol)",
  inputSchema,
  maxResultSizeChars: 100_000,
  shouldDefer: true,

  description: () => "Send a message to a teammate or broadcast to all teammates",

  prompt: () =>
    "Use SendMessage to communicate with teammates. Send plain text messages with a summary, " +
    "or structured messages for shutdown/plan approval flows. Use \"*\" as the recipient to broadcast.",

  async validateInput(input: Input, _context: ToolUseContext) {
    if (input.to.trim().length === 0) {
      return { valid: false, error: "to must not be empty" }
    }
    if (input.to.includes("@")) {
      return { valid: false, error: "to must be a bare teammate name or \"*\" — no @ addresses" }
    }
    if (typeof input.message === "string") {
      if (!input.summary || input.summary.trim().length === 0) {
        return { valid: false, error: "summary is required when message is a string" }
      }
    }
    if (typeof input.message !== "string" && input.to === "*") {
      return { valid: false, error: "structured messages cannot be broadcast (to: \"*\")" }
    }
    return { valid: true }
  },

  isReadOnly: (input: Input) => typeof input.message === "string",

  toAutoClassifierInput: (input: Input) => {
    if (typeof input.message === "string") {
      return `to ${input.to}: ${input.message}`
    }
    return `${input.message.type} to ${input.to}`
  },

  async call(input: Input, context: ToolUseContext) {
    const appState = context.state.get()
    const teamContext = appState.teamContext

    // Get mailbox deps from context (injected by shell layer)
    const mailboxDeps = (context as any).mailboxDeps as MailboxDeps | undefined
    if (!mailboxDeps) {
      return {
        data: {
          success: false,
          message: "Mailbox not available — swarm messaging requires team context",
        },
      }
    }

    const senderName = context.agentId ?? "team-lead"

    if (typeof input.message === "string") {
      if (input.to === "*") {
        // Broadcast
        if (!teamContext?.teamName) {
          return { data: { success: false, message: "Not in a team context" } }
        }
        const memberNames = Object.values(teamContext.teammates).map((t) => t.name)
        const recipients = await broadcastMessage(mailboxDeps, {
          senderName,
          text: input.message,
          summary: input.summary,
          recipientNames: memberNames,
          teamName: teamContext.teamName,
        })
        return {
          data: {
            success: true,
            message: `Message broadcast to ${recipients.length} teammate(s): ${recipients.join(", ")}`,
            recipients,
          },
        }
      }

      // Direct message
      await sendMailboxMessage(mailboxDeps, {
        recipientName: input.to,
        from: senderName,
        text: input.message,
        summary: input.summary,
        teamName: teamContext?.teamName,
      })
      return {
        data: {
          success: true,
          message: `Message sent to ${input.to}'s inbox`,
          routing: {
            sender: senderName,
            target: `@${input.to}`,
            summary: input.summary,
            content: input.message,
          },
        },
      }
    }

    // Structured messages — forward to mailbox as JSON
    await sendMailboxMessage(mailboxDeps, {
      recipientName: input.to,
      from: senderName,
      text: JSON.stringify(input.message),
      teamName: teamContext?.teamName,
    })
    return {
      data: {
        success: true,
        message: `${input.message.type} sent to ${input.to}`,
      },
    }
  },
})
