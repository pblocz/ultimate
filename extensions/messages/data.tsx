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
