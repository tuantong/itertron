// src/core/state/selectors.ts
import type { AppState } from "./AppState.js"
import type { DeepImmutable } from "./types.js"

type State = DeepImmutable<AppState>

export const selectMessages = (s: State) => s.messages
export const selectIsLoading = (s: State) => s.isLoading
export const selectModel = (s: State) => s.mainLoopModel
export const selectPermissionMode = (s: State) => s.permissionMode
export const selectCostState = (s: State) => s.costState
export const selectTotalCost = (s: State) => s.costState.totalCostUSD
export const selectTasks = (s: State) => s.tasks
export const selectMcpClients = (s: State) => s.mcpClients
export const selectHooksConfig = (s: State) => s.hooksConfig
export const selectSessionId = (s: State) => s.sessionId
export const selectCwd = (s: State) => s.cwd
