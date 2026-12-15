/** Helpers shared by the sidebar sections that list conversations. */
import { useConversations, useStore, useTasks, useUltimate } from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import { useOverview } from './feature.tsx'

/** The top-level conversation above `id` by parent links, or `id`'s own summary when it is top-level. */
export function topOf<T extends { id: number; parentConversationId?: number }>(
  id: number | undefined,
  conversations: readonly T[],
): T | undefined {
  let current = conversations.find((conversation) => conversation.id === id)
  while (current?.parentConversationId !== undefined) {
    const parent = current.parentConversationId
    current = conversations.find((conversation) => conversation.id === parent)
  }
  return current
}

/** Why a top-level conversation is working: its own run, or only runs of conversations below it. */
export function workingByTop(
  conversations: readonly Pick<
    ConversationSummary,
    'id' | 'busy' | 'parentConversationId' | 'ownerTaskId'
  >[],
) {
  const working = new Map<number, 'self' | 'subagents'>()
  for (const conversation of conversations) {
    if (
      !conversation.busy ||
      (conversation.parentConversationId !== undefined && conversation.ownerTaskId === undefined)
    )
      continue
    const top = topOf(conversation.id, conversations)
    if (!top) continue
    working.set(top.id, top.id === conversation.id ? 'self' : (working.get(top.id) ?? 'subagents'))
  }
  return working
}

/** Siblings by latest input, newest first. */
export const byInput = (a: ConversationSummary, b: ConversationSummary) =>
  (b.inputAt ?? 0) - (a.inputAt ?? 0) || b.id - a.id

/**
 * The conversations with their live busy state: a foreground task of the conversation or a working run, unless a pause
 * parked it. `working` says which top-level conversation has a run, its own or a subagent's.
 */
export function useLiveConversations(parked?: ReadonlySet<number>) {
  const overview = useOverview()
  const conversations = useConversations()
  const tasks = useTasks()
  const foreground = new Set<number>(
    Object.values(tasks?.tasks ?? {})
      .filter((task) => !task.background)
      .map((task) => task.conversationId),
  )
  const live = conversations.map((conversation) => ({
    ...conversation,
    busy:
      !parked?.has(conversation.id) &&
      (foreground.has(conversation.id) || overview[conversation.id]?.runState === 'working'),
  }))
  return { conversations: live, overview, working: workingByTop(live) }
}

/** The shown conversation's id, or undefined beside another surface (Memory), where no row is highlighted. */
export function useShownId() {
  const shown = useStore((state) => state.view?.conversation.id ?? state.requested)
  return useUltimate().surface === 'agent' ? shown : undefined
}
