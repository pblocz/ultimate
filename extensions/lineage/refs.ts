/**
 * Lineage in the browser: the project memory and the actions behind it, and the branch event. Browser-safe.
 */
import { actionRef, docRef } from '@ultimate/shared/extension-api.ts'
import { defineEvent } from '@ultimate/shared/events.ts'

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
export const ForgetAction = actionRef<{ slug: string }, { summary: string }>('lineage', 'forget')

/**
 * A branch started: conversation `id` forked from `from` at entry `at`, its prompt `intent` and, when its starter gave
 * one, its `title`. Emitted in the forking commit, before the branch's first run; react to it to set up a new branch's
 * own state.
 */
export const Branched = defineEvent<{
  id: number
  from: number
  at: number
  intent: string
  title?: string
}>('lineage.branched')
