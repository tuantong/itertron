export interface ConsolidationPromptOptions {
  sessionCount: number
  sessionIds: string[]
}

export function buildConsolidationPrompt(opts: ConsolidationPromptOptions): string {
  const { sessionCount, sessionIds } = opts

  return `# Dream: Memory Consolidation

You are performing a dream — a reflective pass over your memories. Synthesize what you've learned recently into durable, well-organized memories so that future sessions can orient quickly.

---

## Phase 1 — Orient

- Use the Memory tool with action "list" to see all current memories
- Understand the current state — types, topics, freshness
- Note any gaps, duplicates, or stale entries

## Phase 2 — Gather recent signal

Look for new information worth persisting from recent sessions. Sources in rough priority order:

1. **Session transcripts** — scan for user preferences, corrections, project context changes, stale facts
2. **Existing memories that drifted** — facts that contradict something you see in the current state

Don't exhaustively review all sessions. Look only for things you suspect matter based on the session context.

## Phase 3 — Consolidate

Use the Memory tool (create/update/delete) to:
- Merge new signal into existing memories rather than creating near-duplicates
- Convert relative dates ("yesterday", "last week") to absolute dates so they remain interpretable after time passes
- Delete contradicted facts — if new information disproves an old memory, fix it at the source
- Follow the type taxonomy: user, feedback, project, reference
- For feedback/project types, structure as: rule/fact, then **Why:** and **How to apply:**

## Phase 4 — Prune

- Remove stale or superseded entries
- Merge near-duplicate memories
- Resolve contradictions — if two memories disagree, fix the wrong one
- Keep total memory count manageable

---

Return a brief summary of what you consolidated, updated, or pruned. If nothing changed (memories are already tight), say so.

## Additional context

**Tool constraints for this run:** You may only use the Memory tool (list, get, create, update, delete). No file system access, no bash commands.

Sessions since last consolidation (${sessionCount}):
${sessionIds.map((id) => `- ${id}`).join("\n")}`
}
