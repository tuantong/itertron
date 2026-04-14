import type { ItertronConfig } from "../../config.js"

export function isAutoDreamEnabled(config: ItertronConfig): boolean {
  return config.autoDreamEnabled ?? false
}

export function getDreamConfig(config: ItertronConfig): { minHours: number; minSessions: number } {
  return {
    minHours: config.dreamMinHours ?? 24,
    minSessions: config.dreamMinSessions ?? 5,
  }
}
