/** Place an agent message, watch its open record, or deliver an explicit reply. */
import type { Context } from '@earendil-works/chord/context'
import { awaitWithContext } from '@earendil-works/chord/context'
import { InboxDoc, defineTask, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { Standing, SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { Messages } from './api.ts'
import type { Message } from './api.ts'
import { imagesOf } from '@ultimate/lib/entries.ts'
import { terminal } from './log.ts'
import { isOpen } from '@ultimate/lib/message-state.ts'
import { remoteLabel } from './addresses.ts'

export type DeliveryInput = {
  message: Message
  steer: boolean
  note: boolean
  fromLabel: string
  toLabel: string
  /** A recorded answer to deliver through the reply phase. */
  reply?: { message: Message; failed: boolean; stopped?: boolean }
}

export function delivery(host: ExtensionHost) {
  // A standing recipient is reconfigured from its current definition before each delivery, by name or by number.
  const refresh = async (id: number, ctx: Context) => {
    const index = await host.harness().snapshot(Standing, ROOT_CONVERSATION_ID, ctx)
    const name = Object.keys(index ?? {}).find((candidate) => index![candidate] === id)
    if (name === undefined) return
    const service = host.need(SubagentsApi)
    // A retired agent's conversation stays addressable by id until the next open prunes it.
    if ((await service.residents(ctx)).some((agent) => agent.name === name))
      await service.standing(name, ctx)
  }
  return defineTask<
    DeliveryInput,
    | { phase: 'deliver' }
    | { phase: 'open' }
    /** `stopped`: the recipient's run was stopped before it answered; `failed` is set too, as for any non-answer. */
    | {
        phase: 'reply'
        message: Message
        failed: boolean
        stopped?: boolean
      },
    null
  >({
    name: 'board.delivery',
    version: 1,
    initial: (input) => (input.reply ? { phase: 'reply', ...input.reply } : { phase: 'deliver' }),
    phases: {
      deliver: async (task, runtime, ctx) => {
        const m = task.input.message
        if (typeof m.to !== 'number') throw new Error('Only conversations take a delivery')
        await refresh(m.to, ctx)
        const recipient = await host.harness().conversation(m.to as ConversationId, ctx)
        if (!recipient) throw new Error(`Unknown conversation #${m.to}`)
        // Entries never change, so a replayed delivery attaches the same images.
        const images = m.images
          ? imagesOf(await host.harness().commit((tx) => tx.entry(m.images!.entry), ctx))
          : []
        const entry = {
          kind: 'board.message',
          data: {
            id: m.id,
            from: m.from,
            text: m.text,
            reply: m.reply,
            // The question an answer answers, kept with the entry: the log it is in drops old messages.
            ...(m.re !== undefined ? { re: m.re } : {}),
            delivery: task.input.note ? 'note' : task.input.steer ? 'steer' : 'followUp',
            ...(images.length ? { images: images.length } : {}),
            ...(m.remote ? { remote: m.remote } : {}),
          },
        }
        // The user's answer names the message it answers, so one among several open cards is never guessed.
        const answering =
          m.from === 'user' && m.re !== undefined ? `Answer to message ${m.re}:\n` : ''
        const expected =
          m.reply && typeof m.from === 'number'
            ? `\n${task.input.fromLabel} expects a reply to message ${m.id}. Answer with \`agent_message {re: ${m.id}}\`.`
            : ''
        const body = task.input.note
          ? `Note from ${task.input.fromLabel}:\n${m.text}${expected}`
          : `Message from ${task.input.fromLabel}${m.from === 'remote' ? " (another project's Ultimate, not the user)" : ''}:\n${answering}${m.text}${expected}`
        const content = images.length ? [{ type: 'text' as const, text: body }, ...images] : body
        const requestId = `board:${m.id}`
        const placing = task.input.note
          ? recipient.submit(
              {
                type: 'write',
                requestId,
                entry: { ...entry, model: [{ role: 'user', content, timestamp: Date.now() }] },
              },
              ctx,
            )
          : recipient.submit(
              {
                type: 'input',
                requestId,
                whenBusy: task.input.steer ? 'steer' : 'followUp',
                entry,
                content,
              },
              ctx,
            )
        // A recipient's input hook can refuse the input; its placement rolled back, so the message failed, with why.
        const receipt = await placing.catch(async (cause: unknown) => {
          if (runtime.signal.aborted) throw cause
          const error = `Not delivered to ${task.input.toLabel}: ${cause instanceof Error ? cause.message : String(cause)}`
          await runtime.commit(async (tx) => {
            const stored = (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.find(
              (item) => item.id === m.id,
            )
            if (stored?.state === 'sent') {
              stored.state = 'failed'
              stored.error = error
            }
            return terminal
          }, ctx)
          return undefined
        })
        if (!receipt) return
        // Admission can precede placement while a recipient is busy. Watch its durable queue,
        // not a timer, so messages become delivered only after leaving the queue.
        const inbox = await runtime.watchDoc(InboxDoc, recipient.id, ctx)
        if (inbox) {
          let wake!: () => void
          const placed = new Promise<void>((done) => {
            wake = done
          })
          const inspect = (value: typeof inbox.value) => {
            if (!value?.items.some((item) => item.id === receipt.id)) wake()
          }
          inbox.start(async (call) => {
            if (call.kind === 'value') inspect(call.value)
          })
          try {
            inspect(inbox.value)
            await awaitWithContext(placed, ctx)
          } finally {
            await inbox.stop()
          }
        }
        const placement = await receipt.status(ctx)
        await runtime.commit(async (tx) => {
          const stored = (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.find(
            (item) => item.id === m.id,
          )
          // A recipient that answered with a message before this commit has moved it past delivered already.
          if (stored?.state === 'sent') {
            // A queued input withdrawn by a Stop or a cancel was stopped, not failed.
            stored.state =
              placement.status !== 'unanswered'
                ? 'delivered'
                : placement.reason === 'aborted'
                  ? 'stopped'
                  : 'failed'
            if ('entry' in placement && placement.entry !== undefined)
              stored.entry = placement.entry
          }
          return stored && isOpen(stored)
            ? { status: 'running', checkpoint: { phase: 'open' } }
            : terminal
        }, ctx)
      },
      open: async (task, runtime, ctx) => {
        const log = (await runtime.watchDoc(Messages, ROOT_CONVERSATION_ID, ctx))!
        let wake!: () => void
        const closed = new Promise<void>((done) => {
          wake = done
        })
        const inspect = (value: typeof log.value) => {
          const message = value?.messages.find((item) => item.id === task.input.message.id)
          if (!message || !isOpen(message)) wake()
        }
        log.start(async (call) => {
          if (call.kind === 'value') inspect(call.value)
        })
        try {
          inspect(log.value)
          await awaitWithContext(closed, ctx)
        } finally {
          await log.stop()
        }
        await runtime.commit(() => terminal, ctx)
      },
      reply: async (task, runtime, ctx) => {
        const { message: m, failed, stopped } = task.state.checkpoint
        if (m.to === 'remote') {
          // An answer to a message from another project's Ultimate, logged before cross-instance messages were
          // removed: nothing can carry it back, so it fails here without a network call.
          const error = `The reply did not reach ${remoteLabel(m.remote!)}: messages to other Ultimate instances are not supported`
          await runtime.commit(async (tx) => {
            const stored = (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.find(
              (item) => item.id === m.id,
            )
            if (stored) {
              stored.state = 'failed'
              stored.error = error
            }
            return terminal
          }, ctx)
          return
        }
        if (m.to !== 'user') {
          await refresh(m.to, ctx)
          const sender = await runtime.conversation(m.to as ConversationId, ctx)
          // Entries never change, so a replayed reply attaches the same images.
          const images = m.images
            ? imagesOf(await host.harness().commit((tx) => tx.entry(m.images!.entry), ctx))
            : []
          const entry = {
            kind: 'board.reply',
            data: {
              id: m.id,
              re: m.re!,
              from: m.from,
              text: m.text,
              failed,
              ...(stopped ? { stopped } : {}),
              ...(images.length ? { images: images.length } : {}),
              ...(m.remote ? { remote: m.remote } : {}),
            },
          }
          const body = `Reply from ${task.input.toLabel} to your message ${m.re}${stopped ? ' (stopped)' : failed ? ' (failed)' : ''}:\n${m.text}`
          const content = images.length ? [{ type: 'text' as const, text: body }, ...images] : body
          await sender?.submit(
            {
              type: 'input',
              requestId: `board-reply:${m.id}`,
              whenBusy: 'steer',
              entry,
              content,
            },
            ctx,
          )
        }
        await runtime.commit(async (tx) => {
          const stored = (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.find(
            (item) => item.id === m.id,
          )
          if (stored && !failed) stored.state = 'delivered'
          return {
            status: 'terminal',
            outcome: { status: 'completed', result: null },
          }
        }, ctx)
      },
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
}
