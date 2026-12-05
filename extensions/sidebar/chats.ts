/** Ordinary conversations: created as chats, not branches, subagents, side chats or internal records. Browser-safe. */
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import type { OverviewRow } from '@ultimate/ext/conversations/types.ts'

/** Default number of recent ordinary conversations shown above the folded Conversations section. */
export const DEFAULT_RECENT = 5

/** Read the configured recent conversations limit from a settings object, or `undefined` when unset. */
export function configuredRecent(settings: Record<string, unknown> | undefined): unknown {
  if (!settings || typeof settings !== 'object') return undefined
  const sidebar =
    settings.sidebar && typeof settings.sidebar === 'object' && !Array.isArray(settings.sidebar)
      ? (settings.sidebar as Record<string, unknown>)
      : undefined
  if (sidebar && Object.hasOwn(sidebar, 'recentConversations')) return sidebar.recentConversations
  if (sidebar && Object.hasOwn(sidebar, 'recent')) return sidebar.recent
  if (Object.hasOwn(settings, 'recentConversations')) return settings.recentConversations
  return undefined
}

/** Valid recent conversations count: a non-negative integer (`0` puts all chats into the folded section). */
export const validRecent = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0

/**
 * Divide sorted ordinary conversations into the `recent` ones shown directly below New conversation and the older
 * `overflow` ones tucked into the folded Conversations section.
 */
export function splitChats<T>(list: readonly T[], maxRecent = DEFAULT_RECENT) {
  const limit = validRecent(maxRecent) ? maxRecent : DEFAULT_RECENT
  return {
    recent: list.slice(0, limit),
    overflow: list.slice(limit),
  }
}

/** The task graph and overview follow the run. The timestamp and title list can lag. */
export const chatBusy = (
  id: number,
  runState: OverviewRow['runState'] | undefined,
  foreground: ReadonlySet<number>,
  parked: ReadonlySet<number> | undefined,
) => !parked?.has(id) && (foreground.has(id) || runState === 'working' || runState === 'queued')

/**
 * Whether a conversation has an answer newer than what the user has seen (`ext.conversations.seen`), while idle and
 * not currently shown.
 */
export function isUnseen(
  conversation: Pick<ConversationSummary, 'id' | 'busy' | 'answerAt'>,
  seen: Readonly<Record<string, number>>,
  shownId: number | undefined,
): boolean {
  if (conversation.busy || conversation.id === shownId) return false
  const recorded = seen[conversation.id]
  return recorded !== undefined && (conversation.answerAt ?? 0) > recorded
}

/**
 * The `answerAt` timestamp to record in `ext.conversations.seen` for the currently shown top-level conversation, or
 * `undefined` when nothing needs updating. While busy, seeds `answerAt ?? 0` when not yet recorded so switching away
 * before a chat's first turn finishes still marks the reply unseen when it arrives.
 */
export function nextSeenAt(
  conversation: Pick<ConversationSummary, 'busy' | 'answerAt' | 'parentConversationId'> | undefined,
  recorded: number | undefined,
): number | undefined {
  if (!conversation || conversation.parentConversationId !== undefined) return undefined
  const answerAt = conversation.answerAt ?? 0
  if (!conversation.busy) return recorded === answerAt ? undefined : answerAt
  return recorded === undefined ? answerAt : undefined
}

/** A conversation the user created as a chat; the shared create operation marks it with the `chat` label. */
export const isChat = (conversation: ConversationSummary) =>
  conversation.label === 'chat' &&
  conversation.parentConversationId === undefined &&
  conversation.branchOf === undefined

const latest = (conversation: ConversationSummary) =>
  Math.max(conversation.inputAt ?? 0, conversation.answerAt ?? 0)

/** The ordinary conversations, the latest activity first; an empty new chat by its creation order. */
export const chats = (conversations: readonly ConversationSummary[]) =>
  conversations.filter(isChat).toSorted((a, b) => latest(b) - latest(a) || b.id - a.id)

/**
 * Where a page opens when no conversation is selected (a first load, a remembered one that is gone): the latest
 * ordinary conversation, else nothing, which shows the empty new-chat screen. It never creates or selects a primary
 * agent or the internal root.
 */
export const landing = (
  loaded: boolean,
  chosen: number | undefined,
  conversations: readonly ConversationSummary[],
): number | undefined => (loaded && chosen === undefined ? chats(conversations)[0]?.id : undefined)
