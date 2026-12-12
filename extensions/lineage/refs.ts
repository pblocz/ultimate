/**
 * Lineage in the browser: the project's roots, each root's tally size, the actions behind a root's sidebar row and
 * landing cards, and the branch and root events. Browser-safe.
 */
import { actionRef, docRef } from '@ultimate/shared/extension-api.ts'
import { defineEvent } from '@ultimate/shared/events.ts'
import type { RootEvent } from './types.ts'

/** `{ roots }` on conversation 1: the project's roots, each the top of one conversation tree. */
export const RootsDoc = docRef<{ roots: number[] }>('lineage.roots')
/**
 * A root's tally bookkeeping on the root itself: `tokens`, the estimated size of its model-visible context,
 * `briefTokens`, that of the memory brief a branch starts from (absent while it has no memories), and `since`, the
 * entry it became a tally at (absent while it is an ordinary conversation).
 */
export const TallyDoc = docRef<{ tokens: number; briefTokens?: number; since?: number }>(
  'lineage.tally',
)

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
/** `{ memories }` on a root: its project memory by slug (`^[a-z0-9][a-z0-9-]{0,47}$`), at most 150. */
export const MemoryDoc = docRef<{ memories: Record<string, MemoryItem> }>('lineage.memory')
/** `{ root, slug }` → `{ summary }`: delete memory `slug` of root `root`. User-only. */
export const ForgetAction = actionRef<{ root: number; slug: string }, { summary: string }>(
  'lineage',
  'forget',
)

/**
 * `{ id, limit?, types? }` → the newest events of root `id` (landings, notes, branches, compactions), newest first:
 * `limit` defaults to 3, at most 20, only of `types` when given. Landings on a GitHub `origin` carry a compare link.
 */
export const RecentAction = actionRef<
  { id: number; limit?: number; types?: RootEvent['type'][] },
  RootEvent[]
>('lineage', 'recent')
/**
 * No arguments → opens the project folder in Zed on the machine Ultimate runs on (`zeditor`, else `zed`, on PATH).
 * Refused when neither is installed. User-only.
 */
export const OpenEditorAction = actionRef<null, { editor: string }>('lineage', 'openEditor')
/** `{ id, instructions? }` → `{ taskId }`: compact root `id`'s tally, for its history footer and the palette. */
export const CompactAction = actionRef<{ id: number; instructions?: string }, { taskId: number }>(
  'lineage',
  'compact',
)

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
/** A root was created: conversation `id`, titled `intent`. Emitted in the creating commit. */
export const Rooted = defineEvent<{ id: number; intent: string }>('lineage.rooted')
