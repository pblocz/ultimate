/**
 * Thread decisions the web facet makes, pure for tests: which conversations are threads, how they group under their
 * source, the line under the message they were forked at, and the sidebar rows. Browser-safe.
 */
import type { EntryRecord } from '@earendil-works/pi-durable'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'

/** The kinds of entry that are a message of a conversation: the ones a thread can start at. */
const messages = new Set(['pi.user', 'pi.assistant', 'board.message'])

/** Whether `entry` is a message, not a tool result or an internal record. */
export const isMessageEntry = (entry: { kind: string }) => messages.has(entry.kind)

/** The tool call ids a message entry makes: each needs a tool result after it for the message to be complete. */
export function messageCalls(entry: Pick<EntryRecord, 'model'>): string[] {
  if (!entry.model) return []
  return entry.model.flatMap((message) =>
    message.role === 'assistant'
      ? message.content.flatMap((part) => (part.type === 'toolCall' ? [part.id] : []))
      : [],
  )
}

/** The tool call ids that `entry` closes with its tool results. */
export function resultCalls(entry: Pick<EntryRecord, 'model'>): string[] {
  if (!entry.model) return []
  return entry.model.flatMap((message) =>
    message.role === 'toolResult' ? [message.toolCallId] : [],
  )
}

/**
 * Whether `entry` is a complete message against the call ids that newer entries have results for: a message entry
 * whose tool calls each have a tool result after it. A message with no tool calls is complete at once.
 */
export function isCompleteMessage(
  entry: Pick<EntryRecord, 'kind' | 'model'>,
  results: ReadonlySet<string>,
): boolean {
  return isMessageEntry(entry) && messageCalls(entry).every((id) => results.has(id))
}

/** The fields of a conversation summary a thread reads. */
type Summary = Pick<
  ConversationSummary,
  'id' | 'label' | 'branchOf' | 'title' | 'busy' | 'inputAt' | 'answerAt'
>

export type Thread = {
  id: number
  /** The conversation it was forked from. */
  source: number
  /** The entry it was forked at: a message of the source and the tool results that close it. */
  at: number
  title: string
  /** Its latest answer, for the row's age. */
  latest?: number
  working: boolean
  closed: boolean
}

/** A thread is a conversation forked at an entry of another one; its label keeps side chats out of the same shape. */
export const isThread = (
  conversation: Summary,
): conversation is Summary & { branchOf: NonNullable<Summary['branchOf']> } =>
  conversation.label === 'thread' && conversation.branchOf !== undefined

/**
 * The conversations no sidebar list draws: threads, which the sidebar nests under their source, and the stored side
 * chats of an earlier design, which have no place at all now that side chat is gone.
 */
export const unlistedIds = (conversations: readonly Summary[]): ReadonlySet<number> =>
  new Set(
    conversations
      .filter(
        (conversation) =>
          isThread(conversation) ||
          (conversation.label === 'side-chat' && conversation.branchOf !== undefined),
      )
      .map((conversation) => conversation.id),
  )

const latestOf = (conversation: Summary) =>
  Math.max(conversation.inputAt ?? 0, conversation.answerAt ?? 0)

/** Every thread by its source conversation, the newest first; a closed thread stays, its line still names it. */
export function threadsBySource(
  conversations: readonly Summary[],
  concluded: readonly number[],
): Map<number, Thread[]> {
  const closed = new Set(concluded)
  const bySource = new Map<number, Thread[]>()
  for (const conversation of conversations) {
    if (!isThread(conversation)) continue
    const thread: Thread = {
      id: conversation.id,
      source: conversation.branchOf.conversationId,
      at: conversation.branchOf.at,
      title: conversation.title ?? `Thread #${conversation.id}`,
      latest: latestOf(conversation) || undefined,
      working: conversation.busy,
      closed: closed.has(conversation.id),
    }
    const list = bySource.get(thread.source)
    if (list) list.push(thread)
    else bySource.set(thread.source, [thread])
  }
  for (const list of bySource.values())
    list.sort((a, b) => (b.latest ?? 0) - (a.latest ?? 0) || b.id - a.id)
  return bySource
}

const grouped = new WeakMap<
  readonly EntryRecord[],
  { threads: unknown; byMessage: Map<number, Thread[]> }
>()

/** The message entry each fork origin belongs to, by entry id. */
function originsByMessage(entries: readonly EntryRecord[]): Map<number, number> {
  const message = new Map<number, number>()
  // The message entry of each tool call, so a result is matched to the call that asked for it, not to the entry before.
  const owner = new Map<string, number>()
  for (const entry of entries) {
    if (isMessageEntry(entry)) message.set(entry.id, entry.id)
    // An entry that calls tools is a message itself, so each call belongs to it.
    for (const id of calls(entry)) owner.set(id, entry.id)
    const result = resultOf(entry)
    if (result === undefined) continue
    const of = owner.get(result)
    if (of !== undefined) message.set(entry.id, of)
  }
  return message
}

const calls = (entry: EntryRecord): string[] =>
  (entry.model ?? []).flatMap((item) =>
    item.role === 'assistant'
      ? item.content.flatMap((part) => (part.type === 'toolCall' ? [part.id] : []))
      : [],
  )

const resultOf = (entry: EntryRecord): string | undefined =>
  entry.model?.find((item) => item.role === 'toolResult')?.toolCallId

/**
 * The threads of one conversation by the message entry they fork after. A thread's fork origin is the entry that closes
 * its message, which is a tool result when the message called tools, so each origin is matched to the call that closes
 * it, never to whichever message happened to come last. Memoized on the transcript and the thread list, because every
 * message row asks while it renders.
 */
export function threadsByMessage(
  entries: readonly EntryRecord[],
  threads: readonly Thread[],
): Map<number, Thread[]> {
  const cached = grouped.get(entries)
  if (cached && cached.threads === threads) return cached.byMessage
  const origins = originsByMessage(entries)
  const byMessage = new Map<number, Thread[]>()
  for (const thread of threads) {
    const message = origins.get(thread.at)
    if (message === undefined) continue
    const list = byMessage.get(message)
    if (list) list.push(thread)
    else byMessage.set(message, [thread])
  }
  grouped.set(entries, { threads, byMessage })
  return byMessage
}

/**
 * Whether this row shows the end of its message: the compact transcript renders an assistant message in several rows,
 * each with the blocks it shows, and the line under the message goes with the last one.
 */
export function showsEnd(
  blocks: readonly number[] | undefined,
  entry: { model?: readonly { content: unknown }[] },
): boolean {
  if (blocks === undefined) return true
  const content = entry.model?.[0]?.content
  return !Array.isArray(content) || blocks.includes(content.length - 1)
}

/** What the line under a message says: the thread's title, whether it answers right now, and whether it is closed. */
export const lineText = (thread: Thread) =>
  [
    'Thread',
    thread.title,
    ...(thread.closed ? ['closed'] : thread.working ? ['replying…'] : []),
  ].join(' · ')

/** The sidebar's rows for a source: at most `limit` of them, the rest counted in `more`. */
export function rowWindow<T>(threads: readonly T[], limit = 3) {
  return { shown: threads.slice(0, limit), more: Math.max(0, threads.length - limit) }
}
