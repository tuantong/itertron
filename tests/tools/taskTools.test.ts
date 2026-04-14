import { describe, it, expect, beforeEach } from "vitest"
import { TaskStore } from "../../src/tasks/store.js"
import { TaskCreateTool } from "../../src/tools/taskCreate.js"
import { TaskUpdateTool } from "../../src/tools/taskUpdate.js"
import { TaskGetTool } from "../../src/tools/taskGet.js"
import { TaskListTool } from "../../src/tools/taskList.js"
import { TaskStopTool } from "../../src/tools/taskStop.js"

function makeCtx(taskStore: TaskStore, sessionId = "s1") {
  return { sessionId, taskStore } as any
}

describe("task tools with TaskStore", () => {
  let store: TaskStore

  beforeEach(() => {
    store = new TaskStore()
  })

  it("TaskCreateTool creates task with integer ID", async () => {
    const result = await TaskCreateTool.execute(
      { subject: "Fix bug", description: "Fix the login bug" },
      makeCtx(store),
    )
    expect(result.data.taskId).toBe("1")
    expect(result.data.subject).toBe("Fix bug")
  })

  it("TaskUpdateTool updates status and adds dependencies", async () => {
    await TaskCreateTool.execute({ subject: "A", description: "a" }, makeCtx(store))
    await TaskCreateTool.execute({ subject: "B", description: "b" }, makeCtx(store))

    const result = await TaskUpdateTool.execute(
      { taskId: "1", status: "in_progress", addBlocks: ["2"] },
      makeCtx(store),
    )
    expect(result.data.status).toBe("in_progress")

    const taskB = store.get("s1", "2")!
    expect(taskB.blockedBy).toContain("1")
  })

  it("TaskGetTool retrieves task", async () => {
    await TaskCreateTool.execute({ subject: "Test", description: "desc" }, makeCtx(store))
    const result = await TaskGetTool.execute({ taskId: "1" }, makeCtx(store))
    expect(result.data.subject).toBe("Test")
  })

  it("TaskGetTool returns error for missing task", async () => {
    const result = await TaskGetTool.execute({ taskId: "999" }, makeCtx(store))
    expect(result.data.error).toBeDefined()
  })

  it("TaskListTool lists non-deleted tasks", async () => {
    await TaskCreateTool.execute({ subject: "A", description: "a" }, makeCtx(store))
    await TaskCreateTool.execute({ subject: "B", description: "b" }, makeCtx(store))
    store.update("s1", "2", { status: "deleted" })

    const result = await TaskListTool.execute({}, makeCtx(store))
    expect(result.data.tasks).toHaveLength(1)
  })

  it("TaskStopTool sets status to deleted", async () => {
    await TaskCreateTool.execute({ subject: "Task", description: "desc" }, makeCtx(store))
    const result = await TaskStopTool.execute({ taskId: "1" }, makeCtx(store))
    expect(result.data.stopped).toBe(true)
    expect(store.get("s1", "1")).toBeUndefined()
  })
})
