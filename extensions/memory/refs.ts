/**
 * Memory in the browser: one memory's shape, the stored memory document, the action that forgets one and the recall
 * bookkeeping. Browser-safe.
 */
import { actionRef, docRef } from '@ultimate/shared/extension-api.ts'

/** One project memory: a durable decision, fact or lesson a future branch needs. */
export type MemoryItem = {
  kind: 'decision' | 'fact' | 'lesson'
  /** One line, at most 120 characters: what the index shows. */
  line: string
  /** The full memory, at most 2000 characters. */
  body: string
  /** Where it was learned, `#<conversation>/<entry>`. */
  source?: string
  /** When it was last written, epoch ms. */
  updated: number
}
/** `{ memories }` on conversation 1: the project memory by slug (`^[a-z0-9][a-z0-9-]{0,47}$`), at most 150. */
export const MemoryDoc = docRef<{ memories: Record<string, MemoryItem> }>('lineage.memory')
/** `{ slug }` → `{ summary }`: delete memory `slug` of the project. User-only. */
export const ForgetAction = actionRef<{ slug: string }, { summary: string }>('memory', 'forget')

export type RecallState = {
  pending?: number
  last?: number
}
/**
 * Recall's bookkeeping on @ultimate's conversation: `pending`, the input entry being checked now (its bubble shimmers);
 * `last`, the newest input checked.
 */
export const RecallDoc = docRef<RecallState>('recall.state')
