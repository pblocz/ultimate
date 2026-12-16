/**
 * Where a message stands, read from its stored `state`. These are the only places that say which messages still wait
 * for an answer, which ones an answer is owed for, and which are open questions to the user. The Messages log
 * (extensions/messages) stores the messages. Pure, so server and browser code of any extension can share it.
 */
import { docRef } from '../shared/extension-api.ts'

type Status = { reply: boolean; state: string; to: number | 'user' | 'remote' }

/** A reply-enabled message still waiting for its answer, whether delivered or still on its way. */
export const isOpen = (message: Status) =>
  message.reply && (message.state === 'sent' || message.state === 'delivered')

/**
 * An open message its recipient has received, so the recipient owes its answer. A message still queued is unread and
 * is not owed yet.
 */
export const isOwed = (message: Status) => message.reply && message.state === 'delivered'

/**
 * A question to the user that they have neither answered nor dismissed. A message to the user is delivered as soon as
 * it is sent.
 */
export const openQuestion = (message: Status) => message.to === 'user' && isOwed(message)

/** One message as the conversation state reads it. */
export type LoggedMessage = Status & { from: number | 'user' | 'remote' }
/** The message log data a conversation state reads; the messages extension owns the stored document. */
export type ConversationLog = { messages: readonly LoggedMessage[] }
/** The message log on conversation 1, whose kind messages owns, as a lower extension can read it. */
export const ConversationLogDoc = docRef<ConversationLog>('board')
/** An empty log, for a state that runs before the board arrives. */
export const emptyConversationLog: ConversationLog = { messages: [] }

/** Where a conversation stands, the one state every view shows, first match wins. */
export type ConversationState =
  | 'paused'
  | 'working'
  | 'waits'
  | 'awaiting'
  | 'done'
  | 'failed'
  | 'idle'

/**
 * The sidebar state of a conversation, from its run facts and the messages log: `paused` while a pause parked its run;
 * `waits` for an open question it asked the user; `working` while it runs or has input queued; `awaiting` for an open
 * message to the primary agent; `done` for a subagent that answered; `failed` for a failed run; else `idle`.
 */
export function conversationState(
  conversation: {
    id: number
    /** `primary`: the agent that talks to the user; `subagent`: owned by a task of its parent. */
    kind: 'primary' | 'subagent' | 'other'
    runState?: 'working' | 'queued' | 'idle' | 'answered' | 'error'
    busy?: boolean
    /** A pause of the host parked its run. */
    parked?: boolean
    /** The primary agent's conversation, which a branch's open question waits on. */
    primary?: number
  },
  log: ConversationLog,
): ConversationState {
  const { id, kind, runState } = conversation
  if (conversation.parked) return 'paused'
  if (kind !== 'subagent' && log.messages.some((m) => m.from === id && openQuestion(m)))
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

/** A state in the sidebar's and System's lower-case words. */
export function stateWord(state: ConversationState) {
  return state === 'waits' ? 'waits on you' : state === 'awaiting' ? 'awaiting @ultimate' : state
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

/** What a row's mark and state word say for each settled state; `working` and `idle` show no icon. */
export const settledState = {
  waits: { label: 'Waits on you', word: 'Waits on you' },
  awaiting: { label: 'Awaiting @ultimate', word: 'Awaiting @ultimate' },
  done: { label: 'Done: its answer went to its parent', word: 'Done' },
  failed: { label: 'Its latest run failed', word: 'Failed' },
  paused: { label: 'Paused: its run continues on Play', word: 'Paused' },
} as const

/** A state its row's mark shows an icon for. */
export type SettledState = keyof typeof settledState

/** Whether `state` is one a row's mark shows an icon for. */
export const isSettledState = (state: ConversationState): state is SettledState =>
  state in settledState
