/**
 * Lineage in the browser: the project memory, the project's recent events and the actions behind them, and the branch
 * event. Browser-safe.
 */
import { actionRef, docRef } from '@ultimate/shared/extension-api.ts'
import { defineEvent } from '@ultimate/shared/events.ts'
import type { ProjectEvent } from './types.ts'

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
 * `{ limit?, types? }` → the newest events of conversation 1 (landings, notes, branches, compactions), newest first:
 * `limit` defaults to 3, at most 20, only of `types` when given. Landings on a GitHub `origin` carry a compare link.
 */
export const RecentAction = actionRef<
  { limit?: number; types?: ProjectEvent['type'][] },
  ProjectEvent[]
>('lineage', 'recent')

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
/**
 * A landing note reached conversation 1: the landing `submission`. Emitted once the note is there, so the sidebar reads
 * the project's landings again.
 */
export const Noted = defineEvent<{ submission: string }>('lineage.noted')
