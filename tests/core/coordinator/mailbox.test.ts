// tests/core/coordinator/mailbox.test.ts
import { describe, it, expect, vi } from "vitest"
import {
  sendMailboxMessage,
  broadcastMessage,
  createPermissionRequestMessage,
  createPermissionResponseMessage,
  createShutdownRequestMessage,
  createShutdownApprovedMessage,
  createShutdownRejectedMessage,
} from "../../../src/core/coordinator/mailbox.js"
import type { MailboxDeps, MailboxMessage } from "../../../src/core/coordinator/types.js"

function mockMailboxDeps(messages: MailboxMessage[] = []): MailboxDeps {
  return {
    writeMessage: vi.fn().mockResolvedValue(undefined),
    readMessages: vi.fn().mockResolvedValue(messages),
  }
}

describe("mailbox", () => {
  describe("sendMailboxMessage", () => {
    it("writes a message to the recipient via deps", async () => {
      const deps = mockMailboxDeps()
      await sendMailboxMessage(deps, {
        recipientName: "worker-1",
        from: "team-lead",
        text: "Do the thing",
        teamName: "my-team",
      })
      expect(deps.writeMessage).toHaveBeenCalledTimes(1)
      const call = vi.mocked(deps.writeMessage).mock.calls[0]
      expect(call[0]).toBe("worker-1")
      expect(call[1].from).toBe("team-lead")
      expect(call[1].text).toBe("Do the thing")
      expect(call[2]).toBe("my-team")
    })

    it("includes optional summary and color", async () => {
      const deps = mockMailboxDeps()
      await sendMailboxMessage(deps, {
        recipientName: "w-1",
        from: "lead",
        text: "hi",
        summary: "greeting",
        color: "#00ff00",
        teamName: "t",
      })
      const msg = vi.mocked(deps.writeMessage).mock.calls[0][1]
      expect(msg.summary).toBe("greeting")
      expect(msg.color).toBe("#00ff00")
    })
  })

  describe("broadcastMessage", () => {
    it("sends to all recipients", async () => {
      const deps = mockMailboxDeps()
      const recipients = await broadcastMessage(deps, {
        senderName: "lead",
        text: "all hands",
        recipientNames: ["w-1", "w-2", "w-3"],
        teamName: "t",
      })
      expect(deps.writeMessage).toHaveBeenCalledTimes(3)
      expect(recipients).toEqual(["w-1", "w-2", "w-3"])
    })

    it("excludes sender from recipients", async () => {
      const deps = mockMailboxDeps()
      const recipients = await broadcastMessage(deps, {
        senderName: "w-1",
        text: "hello",
        recipientNames: ["w-1", "w-2"],
        teamName: "t",
      })
      expect(deps.writeMessage).toHaveBeenCalledTimes(1)
      expect(recipients).toEqual(["w-2"])
    })

    it("returns empty array when no other recipients", async () => {
      const deps = mockMailboxDeps()
      const recipients = await broadcastMessage(deps, {
        senderName: "w-1",
        text: "echo",
        recipientNames: ["w-1"],
        teamName: "t",
      })
      expect(deps.writeMessage).not.toHaveBeenCalled()
      expect(recipients).toEqual([])
    })
  })

  describe("structured message factories", () => {
    it("createPermissionRequestMessage", () => {
      const msg = createPermissionRequestMessage({
        request_id: "perm-1",
        agent_id: "worker-1",
        tool_name: "Bash",
        tool_use_id: "tu-1",
        description: "run tests",
        input: { command: "npm test" },
      })
      expect(msg.type).toBe("permission_request")
      expect(msg.request_id).toBe("perm-1")
      expect(msg.tool_name).toBe("Bash")
    })

    it("createPermissionResponseMessage — success", () => {
      const msg = createPermissionResponseMessage({
        request_id: "perm-1",
        subtype: "success",
      })
      expect(msg.type).toBe("permission_response")
      expect(msg.subtype).toBe("success")
    })

    it("createPermissionResponseMessage — error with feedback", () => {
      const msg = createPermissionResponseMessage({
        request_id: "perm-1",
        subtype: "error",
        error: "Not allowed",
      })
      expect(msg.subtype).toBe("error")
      expect(msg.error).toBe("Not allowed")
    })

    it("createShutdownRequestMessage", () => {
      const msg = createShutdownRequestMessage({
        requestId: "sd-1",
        from: "team-lead",
        reason: "work complete",
      })
      expect(msg.type).toBe("shutdown_request")
      expect(msg.requestId).toBe("sd-1")
    })

    it("createShutdownApprovedMessage", () => {
      const msg = createShutdownApprovedMessage({
        requestId: "sd-1",
        from: "worker-1",
      })
      expect(msg.type).toBe("shutdown_approved")
      expect(msg.requestId).toBe("sd-1")
    })

    it("createShutdownRejectedMessage", () => {
      const msg = createShutdownRejectedMessage({
        requestId: "sd-1",
        from: "worker-1",
        reason: "still busy",
      })
      expect(msg.type).toBe("shutdown_rejected")
      expect(msg.reason).toBe("still busy")
    })
  })
})
