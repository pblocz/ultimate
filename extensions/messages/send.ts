/** `send()`: validating, admitting and logging a message, and starting its delivery. */
import type { Context } from '@earendil-works/chord/context'
import { defineDoc, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId, TaskId, Tx } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { Files } from '@ultimate/ext/files/api.ts'
import { checkFileCount, resolveFilePaths } from './file-paths.ts'
import { Messages, MessageSent, MessagesPosted, MessagesWorkflow } from './api.ts'
import type { ImagesRef, Question } from './api.ts'
import type { MessageFile, Via } from './refs.ts'
import { checkQuestions, openQuestion } from './questions.ts'
import { isOpen, isOwed } from '@ultimate/lib/message-state.ts'
import { UserInputEvent } from '@ultimate/shared/events.ts'
import type { Device } from '@ultimate/shared/events.ts'
import { resolveImages } from './images.ts'
import { append } from './log.ts'
import { answerOf, QuestionAnswered } from './parked.ts'
import { parentIn, resolve, senderName } from './addresses.ts'
import { delivery } from './delivery.ts'

// The receipt commits with the message, closing the gap before api.memo records its id.
const Sent = defineDoc<{ ids: Record<string, number> }>({
  kind: 'board.sent-calls',
  checkpointWhen: () => false,
  version: 1,
  scope: 'task',
  initial: () => ({ ids: {} }),
})
// Pipeline requests outlive their calling task, so their receipts belong to the sender conversation.
const Requests = defineDoc<{ ids: Record<string, number> }>({
  kind: 'board.requests',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ ids: {} }),
})

async function checkParent(tx: Tx, from: number | 'user', to: string) {
  const parent = from === 'user' ? undefined : await parentIn(tx, from)
  if (parent !== undefined && to.replace(/^#/, '') !== String(parent))
    throw new Error(`Subagents can message only #${parent}. Your final answer reaches it anyway.`)
  return parent
}

/** Whether conversation `id`'s model is offered `agent_message`; a deferred tool it has not loaded does not count. */
async function offersMessageTool(host: ExtensionHost, id: number, ctx: Context) {
  const conversation = await host.harness().conversation(id as ConversationId, ctx)
  const agent = await conversation?.agent(ctx)
  return !!agent?.tools.some((tool) => tool.name === 'agent_message')
}

/** What `send()` answers: the message's id, and the refs of the files it attached. */
export type SentMessage = { id: number; files?: MessageFile[] }

/** The message `id` with the file refs it committed, for a repeated request or a rerun. */
async function sentMessage(host: ExtensionHost, id: number, ctx: Context): Promise<SentMessage> {
  const log = await host.harness().snapshot(Messages, ROOT_CONVERSATION_ID, ctx)
  const files = log?.messages.find((message) => message.id === id)?.files
  return { id, ...(files?.length ? { files } : {}) }
}

/** Register each path of a message to the user as a `send` file in `tx`. */
async function registerSendFiles(
  host: ExtensionHost,
  tx: Tx,
  paths: readonly string[],
  conversation: ConversationId,
) {
  const files = host.need(Files)
  const registered: MessageFile[] = []
  for (const path of paths) {
    try {
      registered.push(await files.registerIn(tx, path, { conversation, kind: 'send' }))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw new Error(`files: ${message}`, { cause: error })
    }
  }
  return registered
}

export async function send(
  host: ExtensionHost,
  from: number | 'user',
  input: {
    to: string
    text: string
    reply?: boolean
    steer?: boolean
    re?: number
    images?: ImagesRef
    /** Images belong to the caller, even when another conversation is credited as sender. */
    imagesFrom?: ConversationId
    /** Paths of local files to send with a message to the user; each registers as kind `send` in the commit. */
    files?: string[]
    /** The user's reply `re` dismisses that question instead of answering it. */
    dismiss?: boolean
    /** With `to: 'user'`, the decisions the message asks, as its answer card shows them. */
    questions?: Question[]
  },
  ctx: Context,
  options: {
    /** The sending tool call: its task-scoped receipt deduplicates admission. */
    taskId?: TaskId
    callId?: string
    /** A pipeline's request id, deduplicated in the sender conversation. */
    requestId?: string
    /** The user's answer or dismissal of open message `answerId`. */
    answerId?: number
    /**
     * This message is a question an `ask_user` call waits on: the call's task, and when its wait gives up. The message
     * records them as its park marker, in the commit that sends it.
     */
    parked?: { task: TaskId; deadline: number }
    /** Place it as a note, which starts no run; by default one-way messages from a subagent to its parent are notes. */
    note?: boolean
    device?: Device
    /** The user's answer or dismissal settled by @ultimate on their behalf, from their input `via.entry`. */
    via?: Via
    /** A trusted caller's display label, never a source of authority. */
    fromLabel?: string
  } = {},
): Promise<SentMessage> {
  const { taskId, callId, requestId, answerId, device, via } = options
  if (requestId !== undefined && from !== 'user') {
    const sent = await host.harness().snapshot(Requests, from as ConversationId, ctx)
    if (sent?.ids[requestId] !== undefined) return sentMessage(host, sent.ids[requestId], ctx)
  }
  if (taskId !== undefined) {
    const sent = await host.harness().snapshot(Sent, taskId, ctx)
    if (callId !== undefined && sent?.ids[callId] !== undefined)
      return sentMessage(host, sent.ids[callId], ctx)
  }
  const workflow = host.want(MessagesWorkflow)
  const primaryId = workflow
    ? await host.harness().commit((tx) => workflow.primary(tx), ctx)
    : undefined
  // The primary agent's messages to a busy conversation almost always steer it: new scope, a decision, a stop.
  const steer = input.steer ?? (from !== 'user' && from === primaryId)
  // Checked before resolving, which may create a standing agent's conversation.
  if (input.to.startsWith('@'))
    await host.harness().commit((tx) => checkParent(tx, from, input.to), ctx)
  if (!input.text.trim()) throw new Error('Message text must not be empty')
  if (input.questions !== undefined && (input.to !== 'user' || input.reply === false))
    throw new Error('questions go only with a reply-expected message to the user')
  const questions = input.questions === undefined ? undefined : checkQuestions(input.questions)
  if (input.files !== undefined && (from === 'user' || input.to !== 'user'))
    throw new Error('files go only in a message from an agent to the user')
  checkFileCount(input.files ?? [])
  const senderConversation = input.imagesFrom ?? (from as ConversationId)
  const filePaths =
    input.files === undefined || input.files.length === 0
      ? undefined
      : resolveFilePaths(
          input.files,
          host.conversations().find((conversation) => conversation.id === senderConversation)
            ?.cwd ?? host.projectRoot,
          host.userHome,
        )
  const to = await resolve(host, input.to, from, ctx)
  const fromLabel = options.fromLabel ?? (await senderName(host, from, ctx))
  const toLabel = await senderName(host, to, ctx)
  // Only `agent_message {re}` closes a message that expects a reply, so a recipient that is not offered the tool could
  // never answer it. Read before the commit: the offered tools come from the registry, not from a table.
  const answerable =
    to === 'user' || input.re !== undefined || input.reply === false
      ? true
      : await offersMessageTool(host, to, ctx)
  return host.harness().commit(async (tx) => {
    const receipt = taskId === undefined ? undefined : await tx.doc(Sent, taskId)
    // Whether this transaction's answer went to a parked call, which then owes no input.
    let taken = false
    // Whether the answer closes a system card, such as the watchdog's stale check: the user's own cleanup ask, which
    // no agent asked, so no agent hears about its answer.
    let system = false
    const requests =
      requestId === undefined || from === 'user'
        ? undefined
        : await tx.doc(Requests, from as ConversationId)
    if (requestId !== undefined && requests?.ids[requestId] !== undefined)
      return { id: requests.ids[requestId] }
    if (callId !== undefined && receipt?.ids[callId] !== undefined) {
      const id = receipt.ids[callId]
      const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
      const files = log.messages.find((message) => message.id === id)?.files
      return { id, ...(files?.length ? { files } : {}) }
    }
    const parent = await checkParent(tx, from, input.to)
    const ownSubagent =
      typeof from === 'number' && typeof to === 'number' && (await parentIn(tx, to)) === from
    const reply = input.reply ?? !ownSubagent
    if (reply && !answerable)
      throw new Error(
        `${toLabel} cannot answer messages: it has no agent_message tool. Send with reply: false if you need no answer.`,
      )
    if (from !== 'user' && to === 'user' && input.re !== undefined)
      throw new Error('Use re only to reply to another conversation')
    // Every conversation except a subagent may message the user: `checkParent` above refuses a subagent's message to
    // anyone but its parent.
    if (to === 'user' && from === 'user') throw new Error('The user cannot message themselves')
    if (answerId !== undefined) {
      const original = (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.find(
        (m) => m.id === answerId,
      )
      if (!original || !openQuestion(original))
        throw new Error('These questions are no longer open')
      system = original.parked?.system === true
      // A parked question takes its answer as the tool call's result, not as a new input: deliver it on the call's
      // signal, committed with the answer. A call that ended or timed out takes nothing, so the input path runs.
      if (original.parked !== undefined) {
        const outcome = input.dismiss ? ('dismissed' as const) : ('answered' as const)
        const delivered = await tx.signal(
          original.parked.task,
          QuestionAnswered,
          original.parked.signalKey,
          {
            ...answerOf(original.questions ?? [], input.text, outcome),
            ...(system ? { at: Date.now() } : {}),
          },
        )
        taken = delivered === 'delivered' || delivered === 'duplicate'
      }
    }
    if (input.images !== undefined && from === 'user')
      throw new Error('your images go along with what you submit, not with a message')
    const images =
      input.images === undefined
        ? undefined
        : await resolveImages(tx, input.imagesFrom ?? (from as ConversationId), input.images)
    // Only a Reply answers a question to the user, and only the one it replies to; a dismissal closes it unanswered.
    if (from === 'user' && input.re !== undefined)
      for (const m of (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages)
        if (openQuestion(m) && m.id === input.re) m.state = input.dismiss ? 'dismissed' : 'answered'
    let re = input.re
    if (from !== 'user' && to === 'user') {
      const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
      const pending = log.messages.find((m) => m.to === from && m.from === to && isOwed(m))
      if (pending) {
        pending.state = 'answered'
        re = pending.id
      }
    }
    if (typeof from === 'number' && typeof to === 'number' && re !== undefined) {
      const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
      const pending = log.messages.find(
        (m) => m.id === re && m.to === from && m.from === to && isOpen(m),
      )
      if (!pending) throw new Error(`Message ${re} is not an open message from ${toLabel} to you`)
      pending.state = 'answered'
      const response = await append(tx, {
        from,
        to,
        text: input.text,
        reply: false,
        re: pending.id,
        state: 'sent',
        ...(callId === undefined ? {} : { call: callId }),
        ...(images ? { images } : {}),
      })
      await tx.createTask(
        delivery(host),
        {
          message: pending,
          steer: false,
          note: false,
          fromLabel: toLabel,
          toLabel: fromLabel,
          reply: { message: response, failed: false },
        },
        {
          conversationId: ROOT_CONVERSATION_ID,
          ownership: { kind: 'conversation' },
          background: true,
        },
      )
      if (receipt && callId !== undefined) receipt.ids[callId] = response.id
      if (requests && requestId !== undefined) requests.ids[requestId] = response.id
      return { id: response.id }
    }
    const files =
      filePaths === undefined
        ? undefined
        : await registerSendFiles(host, tx, filePaths, senderConversation)
    const message = await append(tx, {
      from,
      to,
      text: input.text,
      // An answer a parked call took is no input, so it is no message that owes one: it stays the answer it is.
      reply: taken ? false : reply,
      state: to === 'user' || taken ? 'delivered' : 'sent',
      ...(re === undefined ? {} : { re }),
      ...(callId === undefined ? {} : { call: callId }),
      ...(images ? { images } : {}),
      ...(files?.length ? { files } : {}),
      ...(questions ? { questions } : {}),
      ...(via ? { via } : {}),
    })
    // The park marker commits with the question it belongs to, so its answer never races the wait.
    if (options.parked !== undefined) {
      const stored = (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.find(
        (item) => item.id === message.id,
      )
      if (stored) stored.parked = { ...options.parked, signalKey: String(message.id) }
    }
    await host.emit(tx, MessageSent, {
      message: message.id,
      from,
      to,
      reply: message.reply,
      steer,
    })
    if (!system)
      await host.want(MessagesPosted)?.posted(tx, message, { answerId, dismiss: input.dismiss })
    // The user's answer or dismissal is their input to the asker; the message's `entry` names it once delivered. One
    // @ultimate settled for them is not: their chat input that it came from counted already.
    if (from === 'user' && answerId !== undefined && typeof to === 'number' && !via)
      await host.emit(tx, UserInputEvent, {
        conversation: to,
        kind: input.dismiss ? 'dismiss' : 'answer',
        message: message.id,
        length: input.dismiss ? 0 : input.text.length,
        ...device,
      })
    if (to !== 'user' && !taken)
      await tx.createTask(
        delivery(host),
        {
          message,
          steer,
          note: options.note ?? (parent === to && !reply),
          fromLabel,
          toLabel,
        },
        {
          conversationId: ROOT_CONVERSATION_ID,
          ownership: { kind: 'conversation' },
          background: true,
        },
      )
    if (receipt && callId !== undefined) receipt.ids[callId] = message.id
    if (requests && requestId !== undefined) requests.ids[requestId] = message.id
    return { id: message.id, ...(files?.length ? { files } : {}) }
  }, ctx)
}
