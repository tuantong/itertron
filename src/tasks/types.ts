export interface Task {
  id: string
  sessionId: string
  subject: string
  description: string
  activeForm?: string
  status: "pending" | "in_progress" | "completed" | "deleted"
  owner?: string
  metadata: Record<string, unknown>
  blocks: string[]
  blockedBy: string[]
  createdAt: number
  updatedAt: number
}

export interface CreateTaskOpts {
  subject: string
  description: string
  activeForm?: string
  metadata?: Record<string, unknown>
}

export interface UpdateTaskOpts {
  status?: "pending" | "in_progress" | "completed" | "deleted"
  subject?: string
  description?: string
  activeForm?: string
  owner?: string
  metadata?: Record<string, unknown> | null
  addBlocks?: string[]
  addBlockedBy?: string[]
}
