/** Which conversations a pause parked, from the live task graph. Browser-safe. */
import type { TaskGraph } from '@earendil-works/pi-durable'
import type { PausedConversationsState } from './refs.ts'

/**
 * While the host is paused, the conversations whose foreground work it holds: they have live foreground tasks and none
 * of them executes. One whose bash call or model response still runs is not parked yet. Empty while not paused.
 */
export function parkedConversations(graph: TaskGraph | undefined, paused: boolean) {
  const parked = new Set<number>()
  if (!paused) return parked
  const executing = new Set<number>()
  for (const task of Object.values(graph?.tasks ?? {})) {
    if (task.background) continue
    parked.add(task.conversationId)
    if (task.state.status === 'running') executing.add(task.conversationId)
  }
  for (const id of executing) parked.delete(id)
  return parked
}

/** The top-level conversations held paused by the kill switch. */
export function pausedConversationIds(
  doc: PausedConversationsState | null | undefined,
): ReadonlySet<number> {
  return new Set(Object.keys(doc?.paused ?? {}).map(Number))
}

/** The rows a host pause parked, plus every conversation the kill switch paused. */
export function parkedRuns(
  graph: TaskGraph | undefined,
  paused: boolean,
  pausedConversations: PausedConversationsState | null | undefined,
): ReadonlySet<number> {
  return new Set([
    ...parkedConversations(graph, paused),
    ...pausedConversationIds(pausedConversations),
  ])
}
