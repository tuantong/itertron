import type { Provider } from "../providers/types.js"
import type { MemoryManifestEntry } from "./db.js"
import { sideQuery } from "./sideQuery.js"

const SELECT_MEMORIES_SYSTEM_PROMPT = `You are selecting memories that will be useful to the assistant as it processes a user's query. You will be given the user's query and a list of available memories with their IDs, names, types, and descriptions.

Return a JSON object with a single key "selected_memories" containing an array of memory IDs (up to 5) that will clearly be useful as the assistant processes the user's query. Only include memories that you are certain will be helpful based on their name and description.
- If you are unsure if a memory will be useful in processing the user's query, then do not include it in your list. Be selective and discerning.
- If there are no memories in the list that would clearly be useful, return an empty array.`

export function formatManifest(entries: MemoryManifestEntry[]): string {
  return entries.map((e) => `${e.id} (${e.name}, ${e.type}): ${e.description}`).join("\n")
}

export interface SelectRelevantOptions {
  query: string
  manifest: MemoryManifestEntry[]
  provider: Provider
  model: string
  alreadySurfaced?: Set<string>
  signal?: AbortSignal
}

export async function selectRelevantMemories(opts: SelectRelevantOptions): Promise<string[]> {
  const { query, manifest, provider, model, alreadySurfaced, signal } = opts

  const filtered = alreadySurfaced
    ? manifest.filter((e) => !alreadySurfaced.has(e.id))
    : manifest

  if (filtered.length === 0) return []

  const validIds = new Set(filtered.map((e) => e.id))
  const manifestText = formatManifest(filtered)

  try {
    const response = await sideQuery({
      provider,
      model,
      system: SELECT_MEMORIES_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [{ type: "text", text: `Query: ${query}\n\nAvailable memories:\n${manifestText}` }],
        },
      ],
      maxTokens: 256,
      signal,
    })

    const parsed: { selected_memories: string[] } = JSON.parse(response)
    return parsed.selected_memories.filter((id) => validIds.has(id))
  } catch {
    return []
  }
}
