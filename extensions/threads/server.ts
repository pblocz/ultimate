/**
 * Threads: a thread is an ordinary conversation forked at a message of another one, labelled `thread`, with its fork
 * origin naming that message. It has no lifecycle of its own: opening one is a fork and a label, closing one is the
 * ordinary conclusion, and its title comes from the ordinary summary pipeline.
 */
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { AgentDoc, defineExtension, defineTask } from '@earendil-works/pi-durable'
import type { ConversationId, Cursor, EntryId, Tx } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import { imageLimitMessage } from '@ultimate/lib/image-limits.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { InputImage } from '@ultimate/shared/channel-host.ts'
import { ConversationsApi } from '@ultimate/ext/conversations/api.ts'
import { isCompleteMessage, isMessageEntry, resultCalls } from './logic.ts'
import { StartAction } from './refs.ts'

export const userActions = ['start']
const terminal = { status: 'terminal', outcome: { status: 'completed', result: null } } as const

/**
 * Generations finish after each tool round; only a settled input's answer proves that the run finished. Undefined when
 * the run has no settled answer yet, as while a question card is parked.
 */
async function lastAnswer(
  host: ExtensionHost,
  source: ConversationId,
): Promise<EntryId | undefined> {
  let cursor: Cursor | undefined
  let answer: EntryId | undefined
  do {
    const page = await host.scanSubmissions(
      { conversationId: source, status: 'done' },
      100,
      cursor,
      context,
    )
    for (const input of page.items)
      if (
        input.type === 'input' &&
        input.status === 'done' &&
        (answer === undefined || input.answer > answer)
      )
        answer = input.answer
    cursor = page.next
  } while (cursor)
  return answer
}

/**
 * The newest complete message entry of this conversation: a message whose tool calls each have a tool result after it.
 * The scan runs newest first and skips entries inherited from another conversation, so a message with a pending call
 * such as the parked question is skipped and the message before it is found.
 */
async function lastCompleteMessage(tx: Tx, source: ConversationId): Promise<EntryId | undefined> {
  const results = new Set<string>()
  let cursor: Cursor | undefined
  do {
    const page = await tx.scanEntries({ conversationId: source, order: 'descending' }, 100, cursor)
    for (const entry of page.items) {
      if (entry.conversationId !== source) continue
      if (isCompleteMessage(entry, results)) return entry.id
      for (const id of resultCalls(entry)) results.add(id)
    }
    cursor = page.next
  } while (cursor)
  return undefined
}

/** A tool-terminated answer (notably message to user) ends at its tool results, so the thread inherits them finished. */
async function closingEntry(tx: Tx, source: ConversationId, answer: EntryId): Promise<EntryId> {
  const entry = (await tx.entry(answer))!
  const pending = new Set(
    entry.model?.flatMap((message) =>
      message.role === 'assistant'
        ? message.content.flatMap((part) => (part.type === 'toolCall' ? [part.id] : []))
        : [],
    ) ?? [],
  )
  if (!pending.size) return answer
  let cursor: Cursor | undefined
  do {
    const page = await tx.scanEntries(
      { conversationId: source, minEntryId: answer, order: 'ascending' },
      100,
      cursor,
    )
    for (const result of page.items) {
      for (const message of result.model ?? [])
        if (message.role === 'toolResult') pending.delete(message.toolCallId)
      if (!pending.size) return result.id
    }
    cursor = page.next
  } while (cursor)
  throw new Error(`Finished answer #${source}/${answer} is missing its tool results`)
}

/** A thread's first input: its text block when not empty, then its image blocks. */
function firstInput(text: string, images: readonly InputImage[] | undefined) {
  const attached = images ?? []
  if (!attached.length) return text
  return [
    ...(text ? [{ type: 'text' as const, text }] : []),
    ...attached.map(({ data, mimeType }) => ({ type: 'image' as const, data, mimeType })),
  ]
}

/** The thread's first input, submitted after the fork commits so a crash leaves a thread the user can still type in. */
const Start = defineTask<
  { thread: number; text: string; images?: InputImage[] },
  { phase: 'submit' },
  null
>({
  name: 'threads.start',
  version: 1,
  initial: () => ({ phase: 'submit' }),
  phases: {
    submit: async (task, runtime, ctx) => {
      const { thread, text, images } = task.input
      const id = thread as ConversationId
      await (await runtime.conversation(id, ctx))!.submit(
        { type: 'input', content: firstInput(text, images), requestId: `threads:start:${id}` },
        ctx,
      )
      await runtime.commit(() => terminal, ctx)
    },
  },
  abort: (_task, runtime, ctx) =>
    runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
})

export const actions = {
  start: implementAction(StartAction, async (args, { host, conversationId, images }) => {
    const input =
      args && typeof args === 'object' && !Array.isArray(args)
        ? args
        : ({} as Record<string, unknown>)
    const text = typeof input.text === 'string' && input.text.trim() ? input.text : undefined
    const attached = images ?? []
    const message = input.at as EntryId | undefined
    if (
      message !== undefined &&
      (typeof message !== 'number' || !Number.isSafeInteger(message) || message < 1)
    )
      throw new Error('Expected at to be a message of this conversation')
    if (conversationId === undefined) throw new Error('Start a thread from a conversation')
    const source = conversationId as ConversationId
    if ((await host.harness().snapshot(host.metadata, source, context))?.label === 'thread')
      throw new Error('A thread cannot start another thread')
    // The mode's send names no message: it forks at the source's last finished answer, or at its newest complete
    // message entry when the run has no finished answer. While a card is parked, that is the message before the card.
    const answer = message ?? (await lastAnswer(host, source))
    const summaries = host.need(ConversationsApi)
    const id = await host.harness().commit(async (tx) => {
      const origin = answer ?? (await lastCompleteMessage(tx, source))
      if (origin === undefined)
        throw new Error('This conversation has no finished turn to fork yet')
      const entry = await tx.entry(origin)
      if (!entry || entry.conversationId !== source)
        throw new Error(`#${origin} is not a message of #${source}`)
      // A thread forks at a message: a reset or an internal record has no line and no message action to lead back to it.
      if (!isMessageEntry(entry)) throw new Error(`#${origin} is not a message of #${source}`)
      const closing = await closingEntry(tx, source, origin)
      const fork = await tx.forkConversation(source, closing, { ownership: { kind: 'ownerless' } })
      const model = (await tx.doc(AgentDoc, fork.id)).model
      const refusal = imageLimitMessage(
        model,
        model ? host.modelRuntime.getModel(model.provider, model.modelId)?.inputLimits : undefined,
        attached,
      )
      if (refusal) throw new Error(refusal)
      Object.assign(await tx.doc(host.metadata, fork.id), { title: 'Thread', label: 'thread' })
      // The summary pipeline renames it once it has an answer to name it by; until then it is a thread of its source.
      await summaries.generatedTitle(tx, fork.id, 'Thread')
      await tx.appendEntry(fork.id, {
        kind: 'conversations.identity',
        model: [{ role: 'user', content: reminder(fork.id, source), timestamp: Date.now() }],
      })
      if (text !== undefined || attached.length)
        await tx.createTask(
          Start,
          {
            thread: fork.id,
            text: text ?? '',
            ...(attached.length ? { images: attached } : {}),
          },
          {
            conversationId: fork.id,
            ownership: { kind: 'conversation' },
            background: false,
          },
        )
      return fork.id
    }, context)
    host.harness().resume()
    return { id }
  }),
}

/** What the thread's agent knows about where it is: its answers stay here, and its source carries on beside it. */
export function reminder(thread: number, source: number) {
  return [
    `You are in a thread (#${thread}), forked from #${source} at one of its messages. #${source} keeps running beside you and does not read your answers.`,
    'Answer here, in place, about that message.',
    'A branch you start reports back to this thread.',
  ].join('\n')
}

export default function threads(_host: ExtensionHost) {
  return defineExtension({ name: 'threads', tasks: [Start] })
}
