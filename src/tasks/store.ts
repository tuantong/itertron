import type { Task, CreateTaskOpts, UpdateTaskOpts } from "./types.js"

export class TaskStore {
  private tasks = new Map<string, Map<string, Task>>()
  private counters = new Map<string, number>()

  create(sessionId: string, opts: CreateTaskOpts): Task {
    const id = this.nextId(sessionId)
    const now = Date.now()

    const task: Task = {
      id,
      sessionId,
      subject: opts.subject,
      description: opts.description,
      activeForm: opts.activeForm,
      status: "pending",
      metadata: opts.metadata ? { ...opts.metadata } : {},
      blocks: [],
      blockedBy: [],
      createdAt: now,
      updatedAt: now,
    }

    if (!this.tasks.has(sessionId)) {
      this.tasks.set(sessionId, new Map())
    }
    this.tasks.get(sessionId)!.set(id, task)
    return { ...task }
  }

  update(sessionId: string, taskId: string, updates: UpdateTaskOpts): Task {
    const sessionTasks = this.tasks.get(sessionId)
    if (!sessionTasks) throw new Error(`Session "${sessionId}" not found`)

    const task = sessionTasks.get(taskId)
    if (!task) throw new Error(`Task "${taskId}" not found`)

    if (updates.status !== undefined) task.status = updates.status
    if (updates.subject !== undefined) task.subject = updates.subject
    if (updates.description !== undefined) task.description = updates.description
    if (updates.activeForm !== undefined) task.activeForm = updates.activeForm
    if (updates.owner !== undefined) task.owner = updates.owner

    if (updates.metadata) {
      for (const [key, value] of Object.entries(updates.metadata)) {
        if (value === null) {
          delete task.metadata[key]
        } else {
          task.metadata[key] = value
        }
      }
    }

    if (updates.addBlocks) {
      for (const blockedId of updates.addBlocks) {
        this.addDependency(sessionId, taskId, blockedId)
      }
    }

    if (updates.addBlockedBy) {
      for (const blockerId of updates.addBlockedBy) {
        this.addDependency(sessionId, blockerId, taskId)
      }
    }

    task.updatedAt = Date.now()
    return { ...task }
  }

  get(sessionId: string, taskId: string): Task | undefined {
    const task = this.tasks.get(sessionId)?.get(taskId)
    if (!task || task.status === "deleted") return undefined
    return { ...task }
  }

  list(sessionId: string): Task[] {
    const sessionTasks = this.tasks.get(sessionId)
    if (!sessionTasks) return []
    return Array.from(sessionTasks.values())
      .filter((t) => t.status !== "deleted")
      .map((t) => ({ ...t }))
  }

  private nextId(sessionId: string): string {
    const current = this.counters.get(sessionId) ?? 0
    const next = current + 1
    this.counters.set(sessionId, next)
    return String(next)
  }

  private addDependency(sessionId: string, blockerId: string, blockedId: string): void {
    const sessionTasks = this.tasks.get(sessionId)
    if (!sessionTasks) throw new Error(`Session "${sessionId}" not found`)

    const blocker = sessionTasks.get(blockerId)
    const blocked = sessionTasks.get(blockedId)
    if (!blocker) throw new Error(`Task "${blockerId}" not found`)
    if (!blocked) throw new Error(`Task "${blockedId}" not found`)

    if (this.wouldCreateCycle(sessionId, blockerId, blockedId)) {
      throw new Error(`Adding dependency ${blockerId} → ${blockedId} would create a circular dependency`)
    }

    if (!blocker.blocks.includes(blockedId)) {
      blocker.blocks.push(blockedId)
    }
    if (!blocked.blockedBy.includes(blockerId)) {
      blocked.blockedBy.push(blockerId)
    }
  }

  private wouldCreateCycle(sessionId: string, fromId: string, toId: string): boolean {
    const sessionTasks = this.tasks.get(sessionId)
    if (!sessionTasks) return false

    const visited = new Set<string>()
    const queue = [toId]

    while (queue.length > 0) {
      const current = queue.shift()!
      if (current === fromId) return true
      if (visited.has(current)) continue
      visited.add(current)

      const task = sessionTasks.get(current)
      if (task) {
        queue.push(...task.blocks)
      }
    }

    return false
  }
}
