import { describe, it, expect } from "vitest"
import type { AgentDefinition, AgentProgress, AgentStatus } from "../../src/agents/types.js"

describe("agent types", () => {
  it("AgentDefinition has required fields", () => {
    const def: AgentDefinition = {
      name: "test-agent",
      description: "A test agent",
      source: "builtin",
    }
    expect(def.name).toBe("test-agent")
    expect(def.source).toBe("builtin")
  })

  it("AgentDefinition supports optional fields", () => {
    const def: AgentDefinition = {
      name: "custom",
      description: "Custom agent",
      source: "custom",
      model: "claude-haiku-4-5-20251001",
      allowedTools: ["Read", "Glob"],
      deniedTools: ["Bash"],
      permissionMode: "plan",
      requiredMcpServers: ["github"],
      mcpServers: ["slack"],
      background: true,
      maxTurns: 10,
      color: "green",
      searchHint: "test runner",
      systemPromptBody: "You are a test runner.",
    }
    expect(def.model).toBe("claude-haiku-4-5-20251001")
    expect(def.allowedTools).toEqual(["Read", "Glob"])
    expect(def.systemPromptBody).toBe("You are a test runner.")
  })

  it("AgentProgress tracks execution metrics", () => {
    const progress: AgentProgress = {
      toolUseCount: 5,
      tokenCount: 1200,
      turnCount: 3,
      recentActivities: ["Read /tmp/x", "Bash: git status"],
    }
    expect(progress.toolUseCount).toBe(5)
    expect(progress.recentActivities).toHaveLength(2)
  })

  it("AgentStatus has lifecycle fields", () => {
    const status: AgentStatus = {
      agentId: "abc",
      status: "running",
      startTime: Date.now(),
      progress: { toolUseCount: 0, tokenCount: 0, turnCount: 0, recentActivities: [] },
    }
    expect(status.status).toBe("running")
  })
})
