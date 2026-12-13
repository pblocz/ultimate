/** Threads: conversations forked at a message of another conversation, and the one action that starts one. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/**
 * `{at?, text?}` in a conversation → `{id}`, the thread forked at `at` (a message of that conversation, with the tool
 * results that close it) or, without `at`, at its last finished answer; `text` becomes the thread's first input.
 * Refuses a thread. User-only.
 */
export const StartAction = actionRef<{ at?: number; text?: string }, { id: number }>(
  'threads',
  'start',
)
