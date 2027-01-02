import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import {
  defineExtension,
  GenerationTask,
  hook,
  ROOT_CONVERSATION_ID,
  section,
} from '@earendil-works/pi-durable'
import type { ConversationId, Cursor, TaskId, Tx } from '@earendil-works/pi-durable'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { OnConclude } from '@ultimate/ext/conversations/api.ts'
import { isOpen, isOwed } from '@ultimate/lib/message-state.ts'
import { Standing, SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { Messages, MessagesApi, MessagesWorkflow } from './api.ts'
import { messagePark } from './park.ts'
import { QuestionAnswered } from './parked.ts'
import { gist, openQuestion, openQuestionsNote } from './questions.ts'
import { plainText } from '@ultimate/lib/plain.ts'
import { messageTools } from './tools.ts'
import { callerOf } from './caller.ts'
import { CallerAction, SettleAction } from './refs.ts'
import type { Via } from './refs.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { SCAN_PAGE } from './images.ts'
import { parentOf, senderName } from './addresses.ts'
import { delivery } from './delivery.ts'
import { append } from './log.ts'
import { leaveNote } from './notes.ts'
import { send } from './send.ts'
import type { Device } from '@ultimate/shared/events.ts'
import type { Context } from '@earendil-works/chord/context'

export { gist, openQuestionsNote } from './questions.ts'
export const docs = [Messages]

async function openMessage(host: ExtensionHost, messageId: number, ctx: Context) {
  const log = await host.harness().snapshot(Messages, ROOT_CONVERSATION_ID, ctx)
  const message = log?.messages.find((m) => m.id === messageId)
  if (!message || !openQuestion(message)) throw new Error('These questions are no longer open')
  return message
}
/** The user's answer `text` to open message `messageId`, or @ultimate's on their behalf (`via`). */
async function answer(
  host: ExtensionHost,
  messageId: number,
  text: string,
  ctx: Context,
  options: { device?: Device; via?: { via: Via; primary: number; fromLabel: string } } = {},
) {
  const message = await openMessage(host, messageId, ctx)
  // @ultimate settling its own question has the answer already: a one-way note, not another turn.
  const own = options.via !== undefined && message.from === options.via.primary
  const sent = await send(
    host,
    'user',
    { to: `#${message.from}`, text, re: messageId, ...(own ? { reply: false } : {}) },
    ctx,
    {
      answerId: messageId,
      ...(own ? { note: true } : {}),
      device: options.device,
      ...(options.via ? { via: options.via.via, fromLabel: options.via.fromLabel } : {}),
    },
  )
  return sent.id
}
/** Close open message `messageId` unanswered: the user's dismissal, or @ultimate's on their behalf with `reason`. */
async function dismiss(
  host: ExtensionHost,
  messageId: number,
  ctx: Context,
  options: { device?: Device; via?: Via; reason?: string; fromLabel?: string } = {},
) {
  const message = await openMessage(host, messageId, ctx)
  const { reason, ...rest } = options
  // A one-way note: the asker reads it with its next input, and no run starts for it.
  const sent = await send(
    host,
    'user',
    {
      to: `#${message.from}`,
      text: reason
        ? `Your question (message ${messageId}) is closed without an answer: ${reason}\nAsk again only if it still matters.`
        : `The user dismissed your question (message ${messageId}): ${gist(message)}\nIt is closed without an answer; ask again only if it still matters.`,
      reply: false,
      re: messageId,
      dismiss: true,
    },
    ctx,
    { answerId: messageId, note: true, ...rest },
  )
  return sent.id
}
function requireWorkflow(host: ExtensionHost) {
  const workflow = host.want(MessagesWorkflow)
  if (!workflow) throw new Error('The standing coordinator is not available')
  return workflow
}
export const actions = {
  [CallerAction.name]: implementAction(CallerAction, async (args, { host }) => {
    const { conversation, call } = (args ?? {}) as Record<string, unknown>
    if (!Number.isSafeInteger(conversation) || (conversation as number) < 1)
      throw new Error('conversation must be a conversation id')
    if (typeof call !== 'string' || !call) throw new Error('call must be a tool call id')
    // A nested codemode call (`<script>/<n>`) was made by the response that called the script.
    const id = call.split('/')[0]
    return host.harness().commit(async (tx) => {
      let cursor: Parameters<Tx['scanEntries']>[2]
      do {
        const page = await tx.scanEntries(
          { conversationId: conversation as ConversationId },
          SCAN_PAGE,
          cursor,
        )
        const found = callerOf(page.items, id)
        if (found) return { entry: found.id }
        cursor = page.next
      } while (cursor !== undefined)
      return {}
    }, BACKGROUND_CONTEXT)
  }),
  settle: implementAction(SettleAction, async (args, { host, conversationId }) => {
    const { messageId, text, dismiss: closing } = (args ?? {}) as Record<string, unknown>
    if (!Number.isSafeInteger(messageId)) throw new Error('messageId must be a message id')
    if (typeof text !== 'string' || !text.trim())
      throw new Error("text must hold the user's answer, or why the question no longer matters")
    if (closing !== undefined && typeof closing !== 'boolean')
      throw new Error('dismiss must be a boolean')
    const ctx = BACKGROUND_CONTEXT
    return {
      id: await requireWorkflow(host).settle(
        conversationId as ConversationId | undefined,
        {
          messageId: messageId as number,
          text: text.trim(),
          dismiss: closing,
        },
        ctx,
      ),
    }
  }),
  async addresses(_args: unknown, { host }: ActionContext) {
    const agents = await host.need(SubagentsApi).residents(BACKGROUND_CONTEXT)
    const index = await host.harness().snapshot(Standing, ROOT_CONVERSATION_ID, BACKGROUND_CONTEXT)
    const conversations = host
      .conversations()
      .filter((c) => !c.parentConversationId)
      .toSorted((a, b) => (b.inputAt ?? b.id) - (a.inputAt ?? a.id))
      .slice(0, 50)
    return {
      agents: agents.map((a) => ({
        ...a,
        ...(index?.[a.name] === undefined ? {} : { id: index[a.name] }),
      })),
      conversations,
    }
  },
}
async function prepareConclude(
  host: ExtensionHost,
  tx: Tx,
  ids: readonly ConversationId[],
  concluded: ReadonlySet<ConversationId>,
) {
  const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
  const targets = new Set<number>(ids)
  const open = log.messages.filter(
    (m) =>
      isOpen(m) &&
      ((typeof m.from === 'number' && targets.has(m.from)) ||
        (typeof m.to === 'number' && targets.has(m.to))),
  )
  const notes: { from: number; to: number; text: string }[] = []
  for (const message of open) {
    if (
      typeof message.to === 'number' &&
      targets.has(message.to) &&
      typeof message.from === 'number' &&
      !concluded.has(message.from as ConversationId) &&
      (await tx.conversation(message.from as ConversationId))
    )
      notes.push({
        from: message.to,
        to: message.from,
        text: `#${message.to} concluded without an answer to message ${message.id}.`,
      })
  }
  return async () => {
    // A document write only: a system card's waiting task sees it through its watch. A signal here, a task write,
    // would break the reads that follow in the conclusion's transaction.
    for (const message of open) message.state = 'unanswered'
    for (const note of notes) {
      const message = await append(tx, { ...note, reply: false, state: 'sent' })
      await tx.createTask(
        delivery(host),
        {
          message,
          steer: false,
          note: true,
          fromLabel: `#${note.from}`,
          toLabel: `#${note.to}`,
        },
        {
          conversationId: ROOT_CONVERSATION_ID,
          ownership: { kind: 'conversation' },
          background: true,
        },
      )
    }
  }
}

export default function messages(host: ExtensionHost) {
  host.need(SubagentsApi)
  host.implement(OnConclude, {
    prepare: (tx, ids, concluded) => prepareConclude(host, tx, ids, concluded),
  })
  host.implement(MessagesApi, {
    questionAnswered: QuestionAnswered,
    park: messagePark(host),
    answer: (messageId, text, ctx, device, via) =>
      answer(host, messageId, text, ctx, { device, via }),
    dispatch: async (from, input, ctx, options) => (await send(host, from, input, ctx, options)).id,
    append,
    notify: async (conversation, input, ctx) => {
      await conversation.submit(
        {
          type: 'input',
          content: input.text,
          whenBusy: 'followUp',
          requestId: input.requestId,
          entry: input.entry,
        },
        ctx,
      )
    },
    deliver: async (tx, input) => {
      await tx.createTask(delivery(host), input, {
        conversationId: ROOT_CONVERSATION_ID,
        ownership: { kind: 'conversation' },
        background: true,
      })
    },
    parent: (id, ctx) => parentOf(host, id, ctx),
    label: (id, ctx) => senderName(host, id, ctx),
    summary: gist,
    oneLine: plainText,
    openQuestions: async (ctx) =>
      (
        (await host.harness().snapshot(Messages, ROOT_CONVERSATION_ID, ctx))?.messages ?? []
      ).flatMap((m) =>
        openQuestion(m) && typeof m.from === 'number'
          ? [{ message: m.id, conversation: m.from, at: m.at, text: gist(m) }]
          : [],
      ),
    dismiss: (messageId, ctx, device, settlement) =>
      dismiss(host, messageId, ctx, { device, ...settlement }),
    send: async (from, input, requestId, ctx) =>
      (await send(host, from, input, ctx, { requestId })).id,
    leaveNote: (to, text, source) => leaveNote(host, to, text, source),
  })
  // A pending `lineage.notify` task has no definition once `notify` is retired: end it instead of leaving it pending.
  // Retired shape: remove this cleanup once no installation can hold a pending `lineage.notify` task.
  host.onOpen(async () => {
    const harness = host.harness()
    const stale: TaskId[] = []
    for (const status of ['pending', 'running', 'waiting', 'sleeping', 'completing'] as const) {
      let cursor: Cursor | undefined
      do {
        const page = await harness.commit(
          (tx) => tx.scanTasks({ kind: 'lineage.notify', status }, 100, cursor),
          BACKGROUND_CONTEXT,
        )
        for (const task of page.items) if (task.state.status !== 'terminal') stale.push(task.id)
        cursor = page.next
      } while (cursor !== undefined)
    }
    for (const task of stale) await harness.abortTask(task, BACKGROUND_CONTEXT)
    if (stale.length) harness.resume()
  })
  return defineExtension({
    name: 'messages',
    tasks: [delivery(host)],
    hooks: [
      hook(GenerationTask, {
        // Pi upstream: @earendil-works/pi-durable@1.12.0 provides the patched transactional beforeInput hook.
        beforeInput: async (_input, { tx, conversationId }) => {
          const now = Date.now()
          const questions = await openQuestionsNote(
            tx,
            conversationId,
            now,
            await host.want(MessagesWorkflow)?.questionContext(tx, conversationId),
          )
          const owed = (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.filter(
            (m) => m.to === conversationId && typeof m.from === 'number' && isOwed(m),
          )
          if (!owed.length) return questions
          const text = `Open agent messages you still owe an answer. Use agent_message with to and re:\n${owed
            .map((m) => `- to: '#${m.from}', re: ${m.id}: ${gist(m)}`)
            .join('\n')}`
          return {
            entries: [
              ...(questions?.entries ?? []),
              {
                kind: 'board.open',
                data: { ids: owed.map((m) => m.id) },
                model: [{ role: 'user' as const, content: text, timestamp: now }],
              },
            ],
          }
        },
      }),
    ],
    sections: [
      section('messages', async (input, ctx) => {
        if (!input.agent.tools.some((tool) => tool.name === 'agent_message')) return undefined
        const parent = await parentOf(host, input.conversationId, ctx)
        if (parent !== undefined)
          return `Your final answer reaches your parent #${parent} through the subagent reporter. Use agent_message only to contact your parent. Set reply: false to leave it a passive update. When a message expects a reply, answer with agent_message {to: '#${parent}', re: id, text}. Your final answer does not close that message.`
        const workflow = host.want(MessagesWorkflow)
        const protocol =
          "Use agent_message {to, text} with #id or @name to wake another conversation and ask for a reply. Use reply: false to inform or steer without expecting a reply. Messages to your own subagents default to reply: false. reply: true (the default) needs a recipient that can answer with agent_message. A recipient without agent_message rejects such a message, so use reply: false for it. Answer an open message with agent_message {to, re: id, text}. This closes the message and does not end your turn. Your final answer stays in your conversation. Use agent_message {to, text, wake: false} to leave a note without waking anyone. Every conversation except a subagent can use ask_user and report_user. The ask_user call waits for the user's answer and returns it as its result; wait: false returns at once and the answer arrives later as a new input. An unanswered card is not approval."
        if (workflow)
          return `${protocol}\n${await workflow.instructions(input.conversationId, ctx)}`
        const agents = await host.need(SubagentsApi).residents(ctx)
        return `${protocol}\n${agents.map((a) => `@${a.name}: ${a.description}`).join('\n')}`
      }),
    ],
    tools: messageTools(host),
  })
}
