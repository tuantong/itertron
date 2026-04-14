import type { AgentProgress } from "./types.js"

const MAX_RECENT_ACTIVITIES = 5

export class ProgressTracker {
  private toolUseCount = 0
  private tokenCount = 0
  private turnCount = 0
  private recentActivities: string[] = []

  recordToolUse(description: string): void {
    this.toolUseCount++
    this.recentActivities.push(description)
    if (this.recentActivities.length > MAX_RECENT_ACTIVITIES) {
      this.recentActivities.shift()
    }
  }

  addTokens(count: number): void {
    this.tokenCount += count
  }

  incrementTurn(): void {
    this.turnCount++
  }

  snapshot(): AgentProgress {
    return {
      toolUseCount: this.toolUseCount,
      tokenCount: this.tokenCount,
      turnCount: this.turnCount,
      recentActivities: [...this.recentActivities],
    }
  }
}
