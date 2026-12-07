import type { EntryRecord } from '@earendil-works/pi-durable'
import { isOpen, isOwed, openQuestion } from '@ultimate/lib/message-state.ts'
import type { MessagesData, Message, Remote } from './refs.ts'

export { isOpen, isOwed, openQuestion }

/** How another project's Ultimate is named; the server says the same in its model text. */
export const remoteLabel = (remote: Pick<Remote, 'project' | 'machine'>) =>
  `@ultimate@${remote.project} on ${remote.machine}`

/** Only incoming requests belong to an answer, never the outgoing reply log item. */
export function answeredMessages(messages: Message[], conversation: number, entry: number) {
  return messages.filter((message) => message.to === conversation && message.answer === entry)
}

export const emptyMessages: MessagesData = { messages: [], next: 1 }
/** What waits on the user: each question to the user they have neither answered nor dismissed. */
export const waitingOnUser = (log: MessagesData) => log.messages.filter(openQuestion).length

/**
 * Where a conversation stands, the one state every view shows, first match wins:
 * - `paused`: the host is paused and its run is parked: no task of it executes until Play;
 * - `waits`: a question waits on the user, even while the conversation or a subagent of it works, since the question
 *   asks the user to act: for the primary agent (@ultimate) any question open with the user, for any other
 *   non-subagent conversation one of its own; views that can keep showing the work (a pulsing mark) do;
 * - `working`: it runs, or has input queued;
 * - `awaiting`: a non-subagent has an open reply-expected message to the primary agent (@ultimate);
 * - `done`: a subagent answered, and its answer went to its parent;
 * - `failed`: its latest input ended without an answer;
 * - `idle`: everything else.
 */
export type ConversationState =
  | 'paused'
  | 'working'
  | 'waits'
  | 'awaiting'
  | 'done'
  | 'failed'
  | 'idle'

export function conversationState(
  conversation: {
    id: number
    /** `primary`: the agent that talks to the user; `subagent`: owned by a task of its parent. */
    kind: 'primary' | 'subagent' | 'other'
    runState?: 'working' | 'queued' | 'idle' | 'answered' | 'error'
    busy?: boolean
    /** A pause of the host parked its run (the `ParkedRuns` point). */
    parked?: boolean
    /** The primary agent's conversation, which a branch's open question waits on. */
    primary?: number
  },
  log: MessagesData,
): ConversationState {
  const { id, kind, runState } = conversation
  if (conversation.parked) return 'paused'
  if (
    kind === 'primary'
      ? waitingOnUser(log) > 0
      : kind === 'other' && log.messages.some((m) => m.from === id && openQuestion(m))
  )
    return 'waits'
  if (conversation.busy || runState === 'working' || runState === 'queued') return 'working'
  if (
    kind !== 'subagent' &&
    log.messages.some((m) => m.from === id && m.to === conversation.primary && isOpen(m))
  )
    return 'awaiting'
  if (runState === 'error') return 'failed'
  if (kind === 'subagent' && runState === 'answered') return 'done'
  return 'idle'
}

/** A state in the sidebar's and System's lower-case words; `waiting` counts what waits on you. */
export function stateWord(state: ConversationState, waiting = 0) {
  if (state === 'waits') return waiting > 0 ? `${waiting} waiting on you` : 'waits on you'
  return state === 'awaiting' ? 'awaiting @ultimate' : state
}

/** The text colour each state is said in; working's comes from its phase, idle is quiet. */
export const stateTone: Partial<Record<ConversationState, string>> = {
  paused: 'text-warning',
  working: 'text-brand',
  waits: 'text-amber-700 dark:text-amber-300',
  awaiting: 'text-brand',
  done: 'text-success',
  failed: 'text-error',
}

/**
 * The active coordinator's conversation, which uses compact mode with the user. It is read from the standing index and
 * the coordinator role, whatever its title or label.
 */
export const ultimateCompact = (
  conversation: { id: number },
  standing: Readonly<Record<string, unknown>> | null | undefined,
  coordinator: unknown,
) => typeof coordinator === 'string' && standing?.[coordinator] === conversation.id

/**
 * The messages to you that tool call `call` sent, itself or through a script's nested calls, in the order sent (the log
 * keeps id order). Messages from before the log recorded calls match nothing.
 */
export const sentBy = (messages: readonly Message[], call: string) =>
  messages.filter(
    (message) =>
      message.to === 'user' &&
      message.call !== undefined &&
      (message.call === call || message.call.startsWith(`${call}/`)),
  )

/** Whether a `codemode` call messaged you, from the log alone: a script interrupted before its result counts too. */
export const scriptMessaged = (
  call: { id: string; name: string },
  log: Readonly<MessagesData> | null | undefined,
) => call.name === 'codemode' && sentBy(log?.messages ?? [], call.id).length > 0

/** Entries that render nothing in compact mode: they join a background group without counting in it. */
const hiddenKinds = new Set([
  'board.wake',
  'board.open',
  'board.answered',
  'setup.note',
  'questions.asked',
  'questions.answers',
])
/** Entries between agents that are background to the user's conversation with @ultimate. */
const backgroundKinds = new Set([
  'lineage.note',
  'lineage.finished',
  'lineage.abstract',
  'lineage.woken',
  'subagents.report',
  'subagents.instruction',
  'workspaces.lander-report',
])

/**
 * Whether a row of @ultimate's compact transcript is background, the traffic between agents that folds into groups: messages and
 * replies from other conversations, notes, reports and landings, branches it starts, and messages it sends them.
 * User inputs and final answers stay in the thread.
 */
export function backgroundRow({
  entry,
  calls,
}: {
  entry: EntryRecord
  calls: readonly { id: string; name: string; arguments: unknown }[]
}): boolean | 'hidden' {
  if (hiddenKinds.has(entry.kind)) return 'hidden'
  if (landed(entry)) return false
  if (backgroundKinds.has(entry.kind)) return true
  if (entry.kind === 'board.message' || entry.kind === 'board.reply')
    return (entry.data as { from?: unknown } | undefined)?.from !== 'user'
  const message = entry.model?.[0]
  if (entry.kind !== 'pi.assistant' || message?.role !== 'assistant') return false
  return (
    calls.length > 0 &&
    calls.every((call) => call.name === 'branch' || call.name === 'agent_message')
  )
}

/**
 * Whether a row of @ultimate's compact transcript is the conversation itself, what the user reads: their inputs, @ultimate's
 * messages and answers to them. Everything between two such rows recedes; cards that ask the user to act (`attention`
 * renderers) stay out of it too. `hidden` for a row that renders nothing in compact mode, or that a stretch's line does
 * not count: a system prompt change.
 */
export function threadRow(
  row: { entry: EntryRecord; calls: readonly { id: string; name: string; arguments: unknown }[] },
  log: Readonly<MessagesData> | null | undefined,
): boolean | 'hidden' {
  const { entry, calls } = row
  if (hiddenKinds.has(entry.kind) || entry.kind === 'pi.system') return 'hidden'
  if (entry.kind === 'pi.user') return true
  if (entry.kind === 'board.message' || entry.kind === 'board.reply')
    return (entry.data as { from?: unknown } | undefined)?.from === 'user'
  if (entry.kind !== 'pi.assistant' || backgroundRow(row) !== false) return false
  if (calls.length)
    return calls.some(
      (call) =>
        scriptMessaged(call, log) || call.name === 'ask_user' || call.name === 'report_user',
    )
  // An answer, or a run that failed: both are for the user to read.
  const message = entry.model?.[0]
  return (
    message?.role === 'assistant' &&
    (message.stopReason === 'stop' || message.stopReason === 'error')
  )
}

/** The short commit a landing row says landed, for a summary line. */
export function landedSha(entry: EntryRecord): string | undefined {
  const data = entry.data as { sha?: unknown; outcome?: { sha?: unknown } } | undefined
  const sha = entry.kind === 'lineage.note' ? data?.sha : data?.outcome?.sha
  return typeof sha === 'string' ? sha.slice(0, 7) : undefined
}

const idOf = (value: unknown): (number | 'remote')[] =>
  typeof value === 'number' || value === 'remote' ? [value] : []

/**
 * The branch a `branch` tool result names: its conversation, its first message, and where it runs — `isolated`, or
 * `shared` with the provider's reason when it could not isolate the folder, each `in <folder>` when the branch works in
 * another folder than the project root. `settings` holds the branch settings the call gave (`task ULT-1, …`), when it
 * gave any.
 */
export function branchStarted(output: string) {
  const started =
    /^Branch #(\d+) started(?: in (?:(a worktree)(?: of (.+?))?|(the shared folder)(?: ([^:]+?))?(?:: (.+?))?))?(?:; settings: (.+))?; message (\d+) sent\.$/.exec(
      output,
    )
  if (!started) return undefined
  const [, id, worktree, isolatedIn, shared, sharedIn, reason, settings, message] = started
  const folder = (isolatedIn ?? sharedIn) === undefined ? '' : ` in ${isolatedIn ?? sharedIn}`
  return {
    id: Number(id),
    message: Number(message),
    mode: worktree
      ? `isolated${folder}`
      : shared
        ? `shared${folder}${reason === undefined ? '' : `: ${reason}`}`
        : undefined,
    ...(settings === undefined ? {} : { settings }),
  }
}

/**
 * Where a branch runs while its tool result is not in: its `isolated` argument. An omitted one leaves the folder and
 * the coordinator definition to decide, so nothing is known yet.
 */
export const branchAsked = (isolated: boolean | undefined) =>
  isolated === undefined ? undefined : isolated ? 'isolated' : 'shared'

/**
 * Whether an entry says work landed: the lander's landing note, or its report of a landing. Landings are news you wait
 * for, so they stay in the compact transcript and split background around them; a failed report stays background.
 */
export function landed(entry: EntryRecord) {
  const data = entry.data as { source?: unknown; outcome?: { outcome?: unknown } } | undefined
  if (entry.kind === 'lineage.note') return data?.source === 'lander'
  return entry.kind === 'workspaces.lander-report' && data?.outcome?.outcome === 'landed'
}

/** Who a background row is with: the conversations it came from or went to, `lander` for the lander. */
export function counterparts(
  {
    entry,
    calls,
  }: { entry: EntryRecord; calls: readonly { id: string; name: string; arguments: unknown }[] },
  log: Readonly<MessagesData>,
): (number | 'remote' | 'lander')[] {
  const data = (entry.data ?? {}) as {
    from?: unknown
    sender?: unknown
    conversation?: unknown
    source?: unknown
  }
  switch (entry.kind) {
    case 'board.message':
    case 'board.reply':
    case 'lineage.finished':
      return idOf(data.from)
    case 'lineage.note':
      return data.source === 'lander' ? ['lander'] : idOf(data.from)
    case 'lineage.abstract':
      return idOf(data.conversation)
    case 'subagents.report':
    case 'subagents.instruction':
      return idOf(data.sender)
    case 'workspaces.lander-report':
      return ['lander']
  }
  if (calls.length)
    return calls.flatMap((call) => {
      const sent = log.messages.find((m) => m.call === call.id)
      if (sent) return idOf(sent.to)
      const to = /^#(\d+)$/.exec(String((call.arguments as { to?: unknown } | undefined)?.to))
      return to ? [Number(to[1])] : []
    })
  return answeredMessages(log.messages, entry.conversationId, entry.id).flatMap((m) => idOf(m.from))
}

/** The user's answer to a question they were asked, once it has one. */
export const answerTo = (messages: readonly Message[], question: Message) =>
  messages.find((m) => m.from === 'user' && m.re === question.id)

/** A conversation's open messages: answers it waits for, answers it owes, and messages still on their way. */
export function openMessages(messages: readonly Message[], id: number) {
  return {
    waiting: messages.filter((m) => m.from === id && isOwed(m)),
    owed: messages.filter((m) => m.to === id && isOwed(m)),
    delivering: messages.filter((m) => m.from === id && m.state === 'sent'),
  }
}

/** Who waits on whom for one message; `yours` is an open question to the user. */
export function messageStatus(message: Message) {
  if (message.state === 'unanswered') return 'no reply'
  if (message.state === 'failed') return 'failed'
  if (message.state === 'stopped') return 'stopped'
  if (message.state === 'answered') return 'answered'
  if (message.state === 'dismissed') return 'dismissed'
  if (isOpen(message)) return message.to === 'user' ? 'yours' : 'waiting'
  if (message.state === 'sent') return 'sending'
  return message.re === undefined ? 'one-way' : 'reply'
}

/**
 * A message in its sender's transcript: its status while the log holds it, `sending` while the call runs, and nothing once the
 * call is done and the bounded log has dropped it.
 */
export const sentStatus = (message: Message | undefined, running: boolean) =>
  message ? messageStatus(message) : running ? 'sending' : undefined

/** Where an outgoing message stands, in the sender's words; nothing once the log has dropped a sent one. */
export function outgoingState(message: Message | undefined, toUser: boolean, running: boolean) {
  if (!message) return running ? 'sending' : undefined
  if (message.state === 'unanswered') return 'no reply'
  if (message.state === 'failed') return 'failed'
  if (message.state === 'stopped') return 'stopped by the user'
  if (message.state === 'answered') return 'answered'
  if (message.state === 'dismissed') return 'dismissed'
  if (message.state === 'sent') return 'sending'
  if (!message.reply) return 'delivered'
  return toUser ? 'awaiting your reply' : 'awaiting reply'
}

/** Where an open question's card is, against the transcript's view. */
export type Place = 'above' | 'visible' | 'below'

/** A direction's pointer: how many questions wait that way, and the nearest one, which a click goes to. */
export type Pointer<T> = { count: number; nearest: T }

/**
 * The pointers to open questions out of view, from each question's place in transcript order (oldest first): one up
 * when any is above, aiming at the lowest of them, and one down when any is below, aiming at the highest.
 */
export function offscreen<T>(questions: readonly { key: T; place: Place }[]) {
  const above = questions.filter((q) => q.place === 'above')
  const below = questions.filter((q) => q.place === 'below')
  return {
    up: above.length ? { count: above.length, nearest: above.at(-1)!.key } : undefined,
    down: below.length ? { count: below.length, nearest: below[0].key } : undefined,
  } satisfies Record<'up' | 'down', Pointer<T> | undefined>
}
