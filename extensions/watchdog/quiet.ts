import type { Context } from '@earendil-works/chord/context'
import { awaitWithContext } from '@earendil-works/chord/context'
import {
  defineDoc,
  defineTask,
  GenerationTask,
  InboxDoc,
  LiveDoc,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import type {
  ConversationId,
  Cursor,
  GenerationResult,
  SubmissionId,
  TaskId,
  Tx,
} from '@earendil-works/pi-durable'
import { ConversationsApi, Resumed } from '@ultimate/ext/conversations/api.ts'
import { Branch } from '@ultimate/ext/lineage/api.ts'
import { Messages, MessagesApi, Started } from '@ultimate/ext/messages/api.ts'
import type { Message } from '@ultimate/ext/messages/api.ts'
import { Branches } from '@ultimate/ext/workspaces/api.ts'
import { isInput } from '@ultimate/lib/entries.ts'
import { isOpen, isOwed, openQuestion } from '@ultimate/lib/message-state.ts'
import { readSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { lastActivity } from './idle.ts'

const Receipt = defineDoc<{
  generation?: TaskId
  task?: TaskId
  card?: number
  resumedAt?: number
}>({
  kind: 'watchdog.quiet-receipt',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  checkpointWhen: () => false,
  initial: () => ({}),
})
const terminal = { status: 'terminal', outcome: { status: 'completed', result: null } } as const
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const RECHECK = MINUTE
const period = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback

type Wake = {
  to: ConversationId
  requestId: string
  text: string
  skipConcluded?: true
  nudge?: number
}
type Input = { conversation: ConversationId } & (
  | { generation: TaskId<GenerationResult>; lastSubmission?: SubmissionId; resumedAt?: never }
  | { resumedAt: number; generation?: never; lastSubmission?: never }
)
type Checkpoint =
  | { phase: 'settle' }
  | { phase: 'check'; ended: number; quiet: number; stale: number }
  | { phase: 'wake'; ended: number; stale: number; wakes: Wake[]; branch: boolean }
  | { phase: 'stale'; ended: number; stale?: number }
  | { phase: 'answer'; ended: number; card: number; stale?: number; generation?: TaskId }
  | { phase: 'conclude'; through: TaskId }

// These phases hold a wake or cleanup that was already committed and must finish.
function canStopQuiet(record: {
  abortRequested?: boolean
  state: { status: string; checkpoint?: unknown }
}) {
  const phase = (record.state.checkpoint as Checkpoint | undefined)?.phase
  return (
    !record.abortRequested &&
    record.state.status !== 'terminal' &&
    phase !== 'wake' &&
    phase !== 'conclude'
  )
}

async function watchdogSettings(host: ExtensionHost) {
  const settings = (await readSettings(userSettingsPath(host.userHome))).watchdog
  return settings && typeof settings === 'object' && !Array.isArray(settings) ? settings : {}
}

const ledger = async (tx: Tx) => (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages
const owedBy = (id: ConversationId, message: Message) =>
  message.to === id && typeof message.from === 'number' && isOwed(message)

async function lastInput(tx: Tx, conversationId: ConversationId) {
  let cursor: Cursor | undefined
  do {
    const page = await tx.scanEntries({ conversationId, order: 'descending' }, 32, cursor)
    const entry = page.items.find(isInput)
    if (entry) return entry
    cursor = page.next
  } while (cursor)
  return undefined
}

async function delegated(
  tx: Tx,
  id: ConversationId,
  owed: Message[],
  concluded: ReadonlySet<ConversationId>,
) {
  if (!owed.length) return []
  const arrivals = await Promise.all(
    owed.map(async (m) => {
      const entry = m.entry === undefined ? undefined : await tx.entry(m.entry)
      return entry?.model?.[0]?.timestamp ?? m.at
    }),
  )
  let newest = -Infinity
  let cursor: Cursor | undefined
  do {
    const page = await tx.scanConversations({}, 100, cursor)
    for (const record of page.items) {
      if (record.owner || concluded.has(record.id)) continue
      const started = await tx.doc(Started, record.id)
      if (started.by === id && started.at !== undefined) newest = Math.max(newest, started.at)
    }
    cursor = page.next
  } while (cursor)
  return owed.filter((_m, i) => newest <= arrivals[i])
}

export function quietWatch(host: ExtensionHost) {
  host.need(ConversationsApi)
  host.need(MessagesApi)
  const messagesApi = () => host.need(MessagesApi)
  host.want(Branches)
  const conversations = () => host.need(ConversationsApi)
  const newestGeneration = async (tx: Tx, id: ConversationId) =>
    (
      await tx.scanTasks(
        { conversationId: id, kind: GenerationTask.definition.name, order: 'descending' },
        1,
      )
    ).items[0]?.id
  const resumedAt = async (tx: Tx, id: ConversationId) =>
    (await tx.doc(Resumed, ROOT_CONVERSATION_ID)).at[id]
  const current = async (tx: Tx, id: ConversationId, task: TaskId) => {
    const receipt = await tx.doc(Receipt, id)
    return receipt.task === task && receipt.resumedAt === (await resumedAt(tx, id))
  }
  const busy = async (tx: Tx, id: ConversationId) => {
    if ((await tx.doc(LiveDoc, id)).run) return true
    for (const item of (await tx.doc(InboxDoc, id)).items) {
      const queued = await tx.submission(item.id)
      if (
        queued?.requestId?.startsWith('watchdog-retry:') ||
        queued?.type === 'input' ||
        queued?.type === 'continue'
      )
        return true
    }
    return false
  }
  const moved = async (tx: Tx, input: Input, ended: number, now: number) => {
    const id = input.conversation
    if ((await conversations().concludedIn(tx)).has(id)) return true
    if (input.resumedAt !== undefined) return (await resumedAt(tx, id)) !== input.resumedAt
    if ((await newestGeneration(tx, id)) !== input.generation || (await busy(tx, id))) return true
    const activity = lastActivity(await tx.doc(host.metadata, id))
    return activity !== undefined && activity > ended && activity <= now
  }
  const active = async (tx: Tx, id: ConversationId) => {
    const branches = host.want(Branches)
    return branches && ((await branches.working(tx, id)) || (await branches.submitting(tx, id)))
  }
  const dismiss = async (tx: Tx, id: ConversationId, card: number) => {
    const receipt = await tx.doc(Receipt, id)
    if (receipt.card === card) delete receipt.card
    const message = (await ledger(tx)).find((m) => m.id === card)
    if (message && openQuestion(message)) message.state = 'dismissed'
  }
  const task = defineTask<Input, Checkpoint, null>({
    name: 'watchdog.quiet',
    version: 1,
    initial: () => ({ phase: 'settle' }),
    phases: {
      settle: async ({ input }, runtime, ctx) => {
        let ended = input.resumedAt
        if (input.generation !== undefined) {
          const { state } = await runtime.waitForTask(input.generation, ctx)
          if (state.outcome.status !== 'completed') {
            await runtime.commit(() => terminal, ctx)
            return
          }
          ended = (await runtime.getTask(input.generation, ctx))?.endedAt ?? runtime.now()
        }
        const values = await watchdogSettings(host)
        const quiet = period(values.quietMinutes, 30)
        const stale = period(values.staleHours, 48)
        ended ??= runtime.now()
        await runtime.sleepUntil(
          ended + quiet * MINUTE,
          { phase: 'check', ended, quiet, stale },
          ctx,
        )
      },
      check: ({ input, state: { checkpoint } }, runtime, ctx) =>
        runtime.commit(async (tx) => {
          if (checkpoint.phase !== 'check') return terminal
          const { ended, quiet, stale } = checkpoint
          const id = input.conversation
          if (!(await current(tx, id, runtime.taskId))) return terminal
          if (await moved(tx, input, ended, runtime.now())) return terminal
          if (input.resumedAt !== undefined && ((await busy(tx, id)) || (await active(tx, id))))
            return {
              status: 'sleeping',
              checkpoint,
              until: runtime.now() + Math.max(quiet * MINUTE, RECHECK),
            }
          const starter = (await tx.doc(Started, id)).by as ConversationId | undefined
          const messages = await ledger(tx)
          const concluded = await conversations().concludedIn(tx)
          const owed = await delegated(
            tx,
            id,
            messages.filter((m) => owedBy(id, m)),
            concluded,
          )
          const wakes: Wake[] = []
          const branches = host.want(Branches)
          if (
            starter !== undefined &&
            branches &&
            !(await branches.working(tx, id)) &&
            !(await branches.submitting(tx, id)) &&
            !messages.some((m) => m.from === id && isOpen(m))
          ) {
            const last =
              input.lastSubmission === undefined
                ? undefined
                : await tx.submission(input.lastSubmission)
            const user =
              input.resumedAt === undefined &&
              (await lastInput(tx, id))?.kind === 'pi.user' &&
              !last?.requestId?.startsWith('watchdog-retry:')
            wakes.push({
              to: starter,
              requestId: `watchdog-quiet:${input.generation ?? `resume:${id}:${input.resumedAt}`}`,
              text: `#${id} is quiet for ${quiet} min.${user ? ' The last input came from the user.' : ''}`,
            })
          }
          for (const message of owed) {
            if (!message.nudged) {
              wakes.push({
                to: id,
                nudge: message.id,
                requestId: `watchdog-nudge:${message.id}`,
                text: `Message ${message.id} from #${message.from} still waits for your answer. Answer with \`agent_message {re: ${message.id}}\`.`,
              })
            } else {
              message.state = 'unanswered'
              const sender = message.from as ConversationId
              if (!concluded.has(sender))
                wakes.push({
                  to: sender,
                  skipConcluded: true,
                  requestId: `watchdog-unanswered:${message.id}`,
                  text: `#${id} did not answer message ${message.id}. Do not wait for a reply.`,
                })
            }
          }
          return {
            status: 'running',
            // Every lineage branch gets the stale card, with or without a starter; only the quiet wake needs one.
            checkpoint: {
              phase: 'wake',
              ended,
              stale,
              wakes,
              branch: !!(await tx.doc(Branch, id)).branch,
            },
          }
        }, ctx),
      wake: async ({ input, state: { checkpoint } }, runtime, ctx) => {
        if (checkpoint.phase !== 'wake') return
        const { ended, stale, wakes, branch } = checkpoint
        for (const wake of wakes) {
          const target = await runtime.conversation(wake.to, ctx)
          if (!target) continue
          await runtime.commit(async (tx) => {
            if (input.resumedAt !== undefined && (await moved(tx, input, ended, runtime.now())))
              return
            if (wake.skipConcluded && (await conversations().concludedIn(tx)).has(wake.to)) return
            const message =
              wake.nudge === undefined
                ? undefined
                : (await ledger(tx)).find((m) => m.id === wake.nudge)
            if (wake.nudge !== undefined) {
              if (!message || !isOwed(message) || message.nudged) return
              if ((await conversations().concludedIn(tx)).has(wake.to)) return
            }
            await target.submit(tx, {
              type: 'input',
              whenBusy: 'followUp',
              content: wake.text,
              requestId: wake.requestId,
              entry: {
                kind: 'watchdog.quiet',
                data: { conversation: input.conversation, text: wake.text },
              },
            })
            if (message) message.nudged = 1
          }, ctx)
        }
        await runtime.commit(async (tx) => {
          // A superseded wake must send what it committed, but it must not sleep again.
          if (!branch || !(await current(tx, input.conversation, runtime.taskId))) return terminal
          return {
            status: 'sleeping',
            until: ended + stale * HOUR,
            checkpoint: { phase: 'stale', ended, stale },
          }
        }, ctx)
      },
      stale: ({ input, state: { checkpoint } }, runtime, ctx) =>
        runtime.commit(async (tx) => {
          if (checkpoint.phase !== 'stale') return terminal
          const { ended } = checkpoint
          const id = input.conversation
          if (await moved(tx, input, ended, runtime.now())) return terminal
          if (!(await current(tx, id, runtime.taskId))) return terminal
          const receipt = await tx.doc(Receipt, id)
          if ((input.resumedAt !== undefined && (await busy(tx, id))) || (await active(tx, id)))
            return {
              status: 'sleeping',
              checkpoint,
              until: runtime.now() + RECHECK,
            }
          const generation = input.generation ?? (await newestGeneration(tx, id))
          const metadata = await tx.doc(host.metadata, id)
          const text = `Conclude #${id} ${metadata.title ?? 'Untitled'}?`
          const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
          const message = await messagesApi().append(tx, {
            from: id,
            to: 'user',
            text,
            reply: true,
            state: 'delivered',
            questions: [{ kind: 'confirm', ref: '1', text }],
          })
          const key = String(message.id)
          log.messages.find((m) => m.id === message.id)!.parked = {
            task: runtime.taskId,
            signalKey: key,
            deadline: Number.MAX_SAFE_INTEGER,
            system: true,
          }
          receipt.card = message.id
          return {
            status: 'running',
            checkpoint: {
              ...checkpoint,
              phase: 'answer',
              card: message.id,
              ...(generation === undefined ? {} : { generation }),
            },
          }
        }, ctx),
      // Watch the card rather than parking on the answer alone: input and conclusion can close it
      // with only a document write.
      answer: async ({ input, state: { checkpoint } }, runtime, ctx) => {
        if (checkpoint.phase !== 'answer') return
        const { card, ended } = checkpoint
        const log = (await runtime.watchDoc(Messages, ROOT_CONVERSATION_ID, ctx))!
        const live = (await runtime.watchDoc(LiveDoc, input.conversation, ctx))!
        const closed = Promise.withResolvers<void>()
        const superseded = () =>
          runtime.commit(async (tx) => {
            if (
              (await newestGeneration(tx, input.conversation)) !==
              (input.generation ?? checkpoint.generation)
            )
              closed.resolve()
          }, ctx)
        const inspect = (value: typeof log.value) => {
          const message = value?.messages.find((m) => m.id === card)
          if (!message || !openQuestion(message)) closed.resolve()
        }
        log.start(async (call) => {
          if (call.kind === 'value') inspect(call.value)
        })
        // Continue can end without placing input or reaching a generation hook. Check on
        // opening the watch too, in case that happened before this phase started or resumed.
        live.start(async (call) => {
          if (call.kind === 'value') await superseded()
        })
        try {
          inspect(log.value)
          await superseded()
          await awaitWithContext(closed.promise, ctx)
        } finally {
          await Promise.all([log.stop(), live.stop()])
        }
        // The answer commit delivers the answer on the card's signal and closes the card.
        const signal = await runtime.readSignal(messagesApi().questionAnswered, String(card), ctx)
        const answer = signal && 'value' in signal ? signal.value : undefined
        const choice =
          answer?.outcome === 'answered'
            ? (answer.answers[0]?.answer ?? answer.text).trim().toLowerCase()
            : undefined
        const stale =
          checkpoint.stale ??
          (choice === 'no' ? period((await watchdogSettings(host)).staleHours, 48) : undefined)
        await runtime.commit(async (tx) => {
          const id = input.conversation
          const receipt = await tx.doc(Receipt, id)
          if (receipt.card !== card || !(await current(tx, id, runtime.taskId))) return terminal
          await dismiss(tx, id, card)
          if (choice !== 'yes' && choice !== 'no') return terminal
          const now = runtime.now()
          if (await moved(tx, input, ended, now)) return terminal
          const due =
            choice === 'no' && stale !== undefined
              ? (answer?.at ?? now) + stale * HOUR
              : (input.resumedAt !== undefined && (await busy(tx, id))) || (await active(tx, id))
                ? now + RECHECK
                : undefined
          if (due !== undefined)
            return {
              status: 'sleeping',
              checkpoint: { phase: 'stale', ended, ...(stale === undefined ? {} : { stale }) },
              until: due,
            }
          // Capture existing work, so cleanup does not stop a run admitted after this conclusion.
          const through =
            (await tx.scanTasks({ order: 'descending' }, 1)).items[0]?.id ?? runtime.taskId
          await conversations().concludeIn(tx, [input.conversation])
          return { status: 'running', checkpoint: { phase: 'conclude', through } }
        }, ctx)
      },
      conclude: async ({ input, state: { checkpoint } }, runtime, ctx) => {
        await conversations().stopConcluded(
          [input.conversation],
          {
            callerTool: runtime.taskId,
            through: checkpoint.through,
          },
          ctx,
        )
        await runtime.commit(() => terminal, ctx)
      },
    },
    abort: ({ input, state: { checkpoint } }, runtime, ctx) =>
      runtime.commit(async (tx) => {
        if (checkpoint?.phase === 'answer') await dismiss(tx, input.conversation, checkpoint.card)
        return { status: 'terminal', outcome: { status: 'aborted' } }
      }, ctx),
  })
  const replace = async (tx: Tx, input: Input, at: number | undefined) => {
    const id = input.conversation
    const receipt = await tx.doc(Receipt, id)
    const old = receipt.task === undefined ? undefined : await tx.task(receipt.task)
    if (receipt.card !== undefined) await dismiss(tx, id, receipt.card)
    if (input.generation !== undefined) receipt.generation = input.generation
    if (at !== undefined) receipt.resumedAt = at
    receipt.task = await tx.createTask(task, input, {
      // Concluding the conversation can stop its watchdog and dismiss its card.
      conversationId: id,
      ownership: { kind: 'conversation' },
      background: true,
    })
    return old && canStopQuiet(old) ? old.id : undefined
  }
  return {
    task,
    rearm: async (id: ConversationId, at: number, ctx: Context) => {
      const harness = host.harness()
      const replaced = await harness.commit(async (tx) => {
        if ((await resumedAt(tx, id)) !== at || (await conversations().concludedIn(tx)).has(id))
          return undefined
        if (!(await tx.doc(Branch, id)).branch || (await tx.doc(Receipt, id)).resumedAt === at)
          return undefined
        return replace(tx, { conversation: id, resumedAt: at }, at)
      }, ctx)
      if (replaced !== undefined) await harness.abortTask(replaced, ctx)
    },
    stopSuperseded: async (ctx: Context) => {
      const harness = host.harness()
      const tasks = (await harness.inspect(ctx)).tasks.filter(
        ({ record }) => record.kind === task.definition.name && canStopQuiet(record),
      )
      const superseded = await harness.commit(async (tx) => {
        const ids: TaskId[] = []
        for (const { record } of tasks) {
          const saved = await tx.task(record.id)
          if (!saved || !canStopQuiet(saved)) continue
          const receipt = await tx.doc(Receipt, saved.conversationId)
          if (receipt.task !== saved.id) ids.push(saved.id)
        }
        return ids
      }, ctx)
      for (const id of superseded) await harness.abortTask(id, ctx)
    },
    schedule: async (id: ConversationId, generation: TaskId, ctx: Context) => {
      const harness = host.harness()
      const replaced = await harness.commit(async (tx) => {
        const record = await tx.conversation(id)
        if (!record || (await conversations().concludedIn(tx)).has(id)) return undefined
        if (record.owner && !(await ledger(tx)).some((m) => m.to === id && isOpen(m)))
          return undefined
        const receipt = await tx.doc(Receipt, id)
        if (receipt.generation !== undefined && receipt.generation >= generation) return undefined
        if (
          !record.owner &&
          !record.parent &&
          (await tx.doc(host.metadata, id)).label === 'chat' &&
          !(await tx.doc(Branch, id)).branch &&
          !(await ledger(tx)).some((message) => owedBy(id, message))
        ) {
          if (receipt.task === undefined) return undefined
          const old = await tx.task(receipt.task)
          receipt.generation = generation
          delete receipt.task
          return old && canStopQuiet(old) ? old.id : undefined
        }
        const lastSubmission = (await tx.doc(LiveDoc, id)).run?.inputs.at(-1)
        return replace(
          tx,
          {
            conversation: id,
            generation: generation as TaskId<GenerationResult>,
            ...(lastSubmission === undefined ? {} : { lastSubmission }),
          },
          await resumedAt(tx, id),
        )
      }, ctx)
      if (replaced !== undefined) await harness.abortTask(replaced, ctx)
    },
    // Runs in `beforeInput`: documents only. A task write here makes the later hooks' table reads fail.
    input: async (tx: Tx, id: ConversationId) => {
      const receipt = await tx.doc(Receipt, id)
      if (receipt.task === undefined || receipt.card === undefined) return
      await dismiss(tx, id, receipt.card)
    },
  }
}
