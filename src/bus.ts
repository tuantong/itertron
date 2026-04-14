export type BusEventType =
  | "session.created"
  | "session.updated"
  | "session.status"
  | "message.created"
  | "part.created"
  | "part.updated"
  | "permission.request"
  | "permission.response"
  | "tool.stream"
  | "skills.refresh"
  | "task.update"
  | "agent.started"
  | "agent.progress"
  | "agent.completed"
  | "agent.failed"
  | "team.created"
  | "team.deleted"
  | "message.sent"
  | "permission.sync"

export interface BusEvent {
  type: BusEventType
  data: Record<string, unknown>
}

type Handler = (event: BusEvent) => void

export class Bus {
  private listeners = new Map<string, Set<Handler>>()

  on(type: string, handler: Handler): void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set())
    }
    this.listeners.get(type)!.add(handler)
  }

  off(type: string, handler: Handler): void {
    this.listeners.get(type)?.delete(handler)
  }

  emit(event: BusEvent): void {
    // Exact type listeners
    const typed = this.listeners.get(event.type)
    if (typed) {
      for (const handler of typed) {
        handler(event)
      }
    }
    // Wildcard listeners
    const wildcards = this.listeners.get("*")
    if (wildcards) {
      for (const handler of wildcards) {
        handler(event)
      }
    }
  }

  /**
   * Emit a permission.request and wait for the matching permission.response.
   * Returns "allow" or "deny".
   */
  requestPermission(
    tool: string,
    input: Record<string, unknown>,
    message: string,
  ): Promise<"allow" | "deny"> {
    const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`

    return new Promise((resolve) => {
      const handler: Handler = (event) => {
        if (
          event.type === "permission.response" &&
          event.data["requestId"] === requestId
        ) {
          this.off("permission.response", handler)
          const decision = event.data["decision"]
          resolve(decision === "allow" ? "allow" : "deny")
        }
      }

      this.on("permission.response", handler)

      this.emit({
        type: "permission.request",
        data: { requestId, tool, input, message },
      })
    })
  }
}

export const bus = new Bus()
