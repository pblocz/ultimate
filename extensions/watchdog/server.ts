import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { onCommit } from '@ultimate/lib/commits.ts'
import type { JsonValue } from '@earendil-works/chord/json'
import type { AssistantMessage } from '@earendil-works/pi-ai'
import { isRetryableAssistantError } from '@earendil-works/pi-ai/utils/retry'
import {
  defineDoc,
  defineExtension,
  defineTask,
  GenerationTask,
  hook,
  LiveDoc,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import type {
  ConversationId,
  Cursor,
  EntryId,
  SubmissionRecord,
  TaskRecord,
  Tx,
} from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { rateLimited } from '@ultimate/lib/rate-limit.ts'
import type { Message } from '@ultimate/ext/messages/api.ts'
import { Resumed } from '@ultimate/ext/conversations/api.ts'
import {
  Standing,
  Subagents,
  SubagentsApi,
  SubagentsWorkflow,
} from '@ultimate/ext/subagents/api.ts'
import { idleNote } from './idle.ts'
import { quietWatch } from './quiet.ts'
import { WatchdogApi } from './api.ts'
import type { ReportedFailure } from './api.ts'
import { RunFailed } from './refs.ts'
import type { Failure } from './refs.ts'

/** The delays of a temporary failure's continuations: up to four, after 1, 5, 15 and 30 minutes. */
export const RETRY_DELAYS_MS = [60_000, 5 * 60_000, 15 * 60_000, 30 * 60_000]
/** Reported failures kept for `failures()`; older ones drop off. */
export const FAILURE_LIMIT = 20

const continuedFailure = (input: SubmissionRecord) =>
  input.requestId?.startsWith('watchdog-retry:')
    ? Number(input.requestId.slice('watchdog-retry:'.length))
    : undefined
const retriesOf = (input: { retried: boolean; retries?: number }) =>
  input.retries ?? (input.retried ? 1 : 0)
const retryDelay = (retries: number) =>
  RETRY_DELAYS_MS[Math.min(retries, RETRY_DELAYS_MS.length - 1)]

const Reported = defineDoc<{ failures: ReportedFailure[] }>({
  kind: 'watchdog.reported',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  checkpointWhen: () => false,
  initial: () => ({ failures: [] }),
})

const Receipts = defineDoc<{ highWater?: number; tasks: Record<string, true> }>({
  kind: 'watchdog.receipts',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  checkpointWhen: () => false,
  initial: () => ({ tasks: {} }),
})
const terminal = { status: 'terminal', outcome: { status: 'completed', result: null } } as const
const reportedReasons = ['model_error', 'no_model', 'interrupted', 'restart_limit']
const failed = (task: TaskRecord<JsonValue, JsonValue, JsonValue>) =>
  task.kind === GenerationTask.definition.name &&
  task.state.status === 'terminal' &&
  task.state.outcome.status === 'failed' &&
  reportedReasons.includes(
    (task.state.outcome.error.detail as { reason?: string } | undefined)?.reason ?? '',
  )
const faultedDelivery = (task: TaskRecord<JsonValue, JsonValue, JsonValue>) =>
  task.kind === 'board.delivery' &&
  task.state.status === 'terminal' &&
  task.state.outcome.status === 'faulted'
const reportable = (task: TaskRecord<JsonValue, JsonValue, JsonValue>) =>
  failed(task) || faultedDelivery(task)
const failedInput = (input: SubmissionRecord) =>
  input.type === 'input' && input.status === 'unanswered' && reportedReasons.includes(input.reason)

/** The final error entry of a generation, excluding any later run. Pi can append several
 * assistant errors during its internal retries; only the last one ended the run. */
async function boundary(tx: Tx, task: Generation, next?: Generation) {
  let upper = Number(task.id)
  let assistant: AssistantMessage | undefined
  if (
    task.state.status === 'terminal' &&
    task.state.outcome.status === 'failed' &&
    (task.state.outcome.error.detail as { reason?: string } | undefined)?.reason === 'model_error'
  ) {
    let cursor: Cursor | undefined
    do {
      const page = await tx.scanEntries(
        {
          conversationId: task.conversationId,
          minEntryId: task.id as number as EntryId,
          ...(next ? { maxEntryId: (next.id - 1) as EntryId } : {}),
          order: 'descending',
        },
        100,
        cursor,
      )
      const entry = page.items.find((candidate) => candidate.model?.[0]?.role === 'assistant')
      const message = entry?.model?.[0]
      if (message?.role === 'assistant') {
        if (message.stopReason === 'error') {
          upper = entry!.id
          assistant = message
        }
        break
      }
      cursor = page.next
    } while (cursor)
  }
  return { upper, assistant }
}

/**
 * What a failed run's error asks for: a broken login needs the user, so it reports at once with a hint to log in again;
 * a rate limit that outlasted Pi's retries reports once and never re-prompts into the limit; an
 * incomplete Claude Code relay response (status 200 or unknown) is a dropped stream, so it retries like Pi's own
 * retryable errors.
 */
export function diagnose(error: string, assistant?: AssistantMessage) {
  if (rateLimited(error))
    return {
      hint: 'Still rate limited after Pi’s retries; once the limit resets (or the agent has another model), resume this conversation with a message',
      temporary: false,
    }
  if (/not logged in/i.test(error))
    return { hint: 'Run `claude auth login` in a terminal', temporary: false }
  // The conversation's model has no login here; its next input switches it to one that has.
  const missing = /Provider is not configured: ([\w-]+)|No API key (?:found )?for "?([\w-]+)/i.exec(
    error,
  )
  if (missing)
    return {
      hint: `${missing[1] ?? missing[2]} has no login here. Log in again (⌘K → Log in to a provider), or message the conversation: its next run switches to a model that has one`,
      temporary: false,
    }
  const provider = /OAuth refresh failed for ([\w-]+)/i.exec(error)?.[1] ?? assistant?.provider
  if (/OAuth refresh failed|invalid_grant/i.test(error))
    return {
      hint: `Log in to ${provider ?? 'the provider'} again: ⌘K → Log in to a provider`,
      temporary: false,
    }
  return {
    temporary:
      /^Incomplete Claude Code upstream response \(status (200|unknown),/.test(error) ||
      error.startsWith('Model stream stalled: ') ||
      !!(assistant && isRetryableAssistantError(assistant)),
  }
}

async function retriesBefore(tx: Tx, recipient: ConversationId, runInputs: SubmissionRecord[]) {
  const continued = runInputs.map(continuedFailure).find((id) => id !== undefined)
  if (continued === undefined) return 0
  if (!Number.isInteger(continued)) return 1
  let cursor: Cursor | undefined
  do {
    const page = await tx.scanTasks(
      { conversationId: recipient, kind: 'watchdog.failure' },
      500,
      cursor,
    )
    const previous = page.items.find(
      (task) => (task.input as { failedTask?: number }).failedTask === continued,
    )
    if (previous) return retriesOf(previous.input as { retried: boolean; retries?: number }) + 1
    cursor = page.next
  } while (cursor)
  const continuationOfAnUnknownFailureReportsRatherThanLoops = RETRY_DELAYS_MS.length
  return continuationOfAnUnknownFailureReportsRatherThanLoops
}

type Generation = TaskRecord<JsonValue, JsonValue, JsonValue>
/** Live commits give us the exact settled inputs. On reopen, only model_error/no_model
 * submissions matter: their entries lie between consecutive failed-run boundaries.
 * Successful and stopped runs cannot match that filter. No-model has no assistant entry,
 * so its generation ID supplies its boundary. All IDs share one allocation order. */
async function details(tx: Tx, metadata: ExtensionHost['metadata'], task: Generation) {
  const generations: Generation[] = []
  let cursor: Cursor | undefined
  do {
    const page = await tx.scanTasks(
      { conversationId: task.conversationId, kind: GenerationTask.definition.name },
      500,
      cursor,
    )
    generations.push(...page.items)
    cursor = page.next
  } while (cursor)
  const index = generations.findIndex((candidate) => candidate.id === task.id)
  const previous = generations.findLastIndex(
    (candidate) => candidate.id < task.id && failed(candidate),
  )
  const { upper, assistant } = await boundary(tx, task, generations[index + 1])
  const lower =
    previous < 0 ? 0 : (await boundary(tx, generations[previous], generations[previous + 1])).upper
  let step = 'model request'
  cursor = undefined
  do {
    const page = await tx.scanEntries(
      { conversationId: task.conversationId, maxEntryId: upper as EntryId },
      100,
      cursor,
    )
    for (const entry of page.items) {
      const message = entry.model?.[0]
      const call =
        message?.role === 'assistant' &&
        message.content.findLast((part) => part.type === 'toolCall')
      if (call && call.type === 'toolCall') {
        step = call.name
        break
      }
    }
    cursor = page.next
  } while (cursor && step === 'model request')
  const title = (await tx.doc(metadata, task.conversationId)).title ?? 'Untitled'
  return { upper, lower, step, assistant, title }
}

export default function watchdog(host: ExtensionHost) {
  const Watchdog = defineTask<
    Failure & {
      failedTask: number
      recipient: ConversationId
      temporary: boolean
      until: number
      delivery?: true
    },
    { phase: 'wait' } | { phase: 'retry' } | { phase: 'report' },
    null
  >({
    name: 'watchdog.failure',
    version: 1,
    initial: (input) => ({
      phase: input.temporary && retriesOf(input) < RETRY_DELAYS_MS.length ? 'wait' : 'report',
    }),
    phases: {
      wait: (task, runtime, ctx) => runtime.sleepUntil(task.input.until, { phase: 'retry' }, ctx),
      retry: async (task, runtime, ctx) => {
        const { conversation, failedTask, error } = task.input
        const request = `watchdog-retry:${failedTask}`
        const child = (await runtime.conversation(conversation as ConversationId, ctx))!
        // A replay after submit must finish, not mistake its own retry for someone else's recovery.
        let submitted = false
        // A conversation that is busy, or ran again since the failure, is left alone.
        let movedOn = false
        await runtime.commit(async (tx) => {
          submitted = !!(await tx.submissionByRequest(child.id, request))
          const newest = (
            await tx.scanTasks(
              {
                conversationId: child.id,
                kind: GenerationTask.definition.name,
                order: 'descending',
              },
              1,
            )
          ).items[0]
          movedOn =
            (await tx.doc(LiveDoc, child.id)).run !== undefined ||
            (newest !== undefined && newest.id > failedTask)
        }, ctx)
        if (!submitted && !movedOn)
          await child.submit(
            {
              type: 'input',
              content: `Your previous run stopped with a provider error (${error}). Continue from where you left off; check what you already did and do not redo it.`,
              requestId: request,
              whenBusy: 'followUp',
            },
            ctx,
          )
        await runtime.commit(() => terminal, ctx)
      },
      report: async (task, runtime, ctx) => {
        const { conversation, title, error, step, hint, failedTask, recipient } = task.input
        const retries = retriesOf(task.input)
        const target =
          recipient === conversation && !task.input.delivery
            ? undefined
            : await runtime.conversation(recipient, ctx)
        const data: Failure = {
          conversation,
          title,
          error,
          step,
          retried: retries > 0,
          ...(retries > 1 ? { retries } : {}),
          ...(hint ? { hint } : {}),
        }
        const content = `[run failed] #${conversation} "${title}": ${error}. Last step: ${step}.${retries ? ` After ${retries === 1 ? 'one automatic retry' : `${retries} automatic retries`}.` : ''}${hint ? ` ${hint}.` : ''}`
        const standing =
          recipient === conversation && !task.input.delivery
            ? await runtime.snapshot(Standing, ROOT_CONVERSATION_ID, ctx)
            : undefined
        const own = Object.values(standing ?? {}).includes(conversation as ConversationId)
          ? await runtime.conversation(recipient, ctx)
          : undefined
        if (own) {
          // Pi resumes the report task. A replay of this write uses the same request ID and starts no turn.
          await own.submit(
            {
              type: 'write',
              entry: { kind: 'watchdog.standing-failure', data },
              requestId: `watchdog-report:${failedTask}`,
            },
            ctx,
          )
        } else if (!target) {
          // Notices are process-local diagnostics, not submissions; a reopened facet retains no old notice. This one is
          // also the run's Inbox item, and the event below carries that, so the toast records nothing itself.
          host.notice(content, { record: false })
        } else {
          await target.submit(
            {
              type: 'input',
              content: `${content}\nCheck the conversation; resume it with a message, or tell the user if it needs them.`,
              entry: { kind: 'watchdog.failure', data },
              requestId: `watchdog-report:${failedTask}`,
              whenBusy: 'steer',
            },
            ctx,
          )
        }
        await runtime.commit(async (tx) => {
          const reported = await tx.doc(Reported, ROOT_CONVERSATION_ID)
          // Newest first by when the run failed: reports of older failures can finish later.
          const failure = { ...data, at: task.input.until - retryDelay(retries) }
          reported.failures.push(failure)
          reported.failures.sort((a, b) => b.at - a.at)
          reported.failures.splice(FAILURE_LIMIT)
          // The Inbox lists the run from this event, in the commit that records the report, so it never waits on a
          // report that reached no conversation.
          await host.emit(tx, RunFailed, failure)
          // Reporting ends the watchdog's hold on a subagent's provider failure: its action has given up.
          if (target) {
            const actions = Object.values((await tx.doc(Subagents, target.id)).actions)
            const action = actions.findLast(
              (candidate) => candidate.conversationId === conversation,
            )
            if (action?.status === 'failed') {
              const input = await tx.submissionByRequest(
                conversation as ConversationId,
                `subagent:${action.reporter}`,
              )
              if (input && failedInput(input)) action.status = 'given-up'
            }
          }
          return terminal
        }, ctx)
      },
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })

  async function detectFaultedDelivery(task: TaskRecord<JsonValue, JsonValue, JsonValue>) {
    let unreported: string | undefined
    await host.harness().commit(async (tx) => {
      const receipts = await tx.doc(Receipts, ROOT_CONVERSATION_ID)
      if (task.id <= (receipts.highWater ?? Infinity) || receipts.tasks[String(task.id)]) return
      receipts.tasks[String(task.id)] = true
      if (task.state.status !== 'terminal' || task.state.outcome.status !== 'faulted') return
      const { message } = task.input as { message: Message }
      const target = typeof message.to === 'number' ? (message.to as ConversationId) : undefined
      // The sender hears of it; a delivery from the user goes to the configured destination, then to its target.
      const recipient =
        typeof message.from === 'number'
          ? (message.from as ConversationId)
          : ((await host.need(SubagentsApi).defaultConversation(context, tx)) ?? target)
      const error = `Message ${message.id} to ${target === undefined ? message.to : `#${target}`} was not delivered: ${task.state.outcome.error.message}`
      if (recipient === undefined) {
        unreported = error
        return
      }
      const conversation = target ?? recipient
      const title = (await tx.doc(host.metadata, conversation)).title ?? 'Untitled'
      await tx.createTask(
        Watchdog,
        {
          failedTask: task.id,
          conversation,
          recipient,
          title,
          error,
          step: 'message delivery',
          retried: false,
          temporary: false,
          delivery: true,
          until: (task.endedAt ?? Date.now()) + retryDelay(0),
        },
        { conversationId: recipient, ownership: { kind: 'conversation' }, background: true },
      )
    }, context)
    if (unreported) host.notice(unreported)
  }

  async function detect(
    task: TaskRecord<JsonValue, JsonValue, JsonValue>,
    inputs?: SubmissionRecord[],
  ) {
    if (faultedDelivery(task)) return detectFaultedDelivery(task)
    if (!failed(task)) return
    let submissions = inputs
    if (!submissions) {
      submissions = []
      let cursor: Cursor | undefined
      do {
        const page = await host.scanSubmissions(
          { conversationId: task.conversationId, status: 'unanswered' },
          500,
          cursor,
          context,
        )
        submissions.push(...page.items.filter(failedInput))
        cursor = page.next
      } while (cursor)
    }
    await host.harness().commit(async (tx) => {
      const receipts = await tx.doc(Receipts, ROOT_CONVERSATION_ID)
      if (task.id <= (receipts.highWater ?? Infinity) || receipts.tasks[String(task.id)]) return
      const info = await details(tx, host.metadata, task)
      const runInputs = submissions.filter(
        (input) =>
          failedInput(input) &&
          input.entry !== undefined &&
          (inputs !== undefined || (input.entry > info.lower && input.entry <= info.upper)),
      )
      receipts.tasks[String(task.id)] = true
      const child = (await tx.conversation(task.conversationId))!
      // A failure must not open a new resident or run an agent that was not in use.
      const recipient =
        child.owner?.conversationId ??
        (await host.need(SubagentsApi).defaultConversation(context, tx)) ??
        child.id
      if (task.state.status !== 'terminal' || task.state.outcome.status !== 'failed') return
      const error = task.state.outcome.error.message
      const { hint, temporary } = diagnose(error, info.assistant)
      const retries = await retriesBefore(tx, recipient, runInputs)
      await tx.createTask(
        Watchdog,
        {
          failedTask: task.id,
          conversation: child.id,
          recipient,
          title: info.title,
          error,
          step: info.step,
          ...(hint ? { hint } : {}),
          retried: retries > 0,
          retries,
          temporary,
          until: (task.endedAt ?? Date.now()) + retryDelay(retries),
        },
        { conversationId: recipient, ownership: { kind: 'conversation' }, background: true },
      )
    }, context)
  }

  let unsubscribe: (() => void) | undefined
  let recovery = Promise.resolve()
  const close = async () => {
    unsubscribe?.()
    unsubscribe = undefined
    await recovery
  }
  host.onClose(close)
  host.onRelease(close)
  host.implement(WatchdogApi, {
    failures: async (since) =>
      (
        (await host.harness().snapshot(Reported, ROOT_CONVERSATION_ID, context))?.failures ?? []
      ).filter((failure) => failure.at >= since),
  })
  const quiet = quietWatch(host)
  host.onOpen(async () => {
    await quiet.stopSuperseded(context)
    unsubscribe?.()
    const seen = new Map<string, number>()
    const rearm = (at: Readonly<Record<string, number>>) => {
      for (const [id, resumedAt] of Object.entries(at)) {
        if ((seen.get(id) ?? 0) >= resumedAt) continue
        seen.set(id, resumedAt)
        recovery = recovery
          .then(() => quiet.rearm(Number(id) as ConversationId, resumedAt, context))
          .catch((error: unknown) =>
            host.notice(`Watchdog could not re-arm #${id}: ${String(error)}`),
          )
      }
    }
    unsubscribe = onCommit(host.harness(), (publication) => {
      for (const change of publication.changes)
        if (
          change.type === 'document' &&
          change.kind === 'change' &&
          change.record.kind === Resumed.definition.kind &&
          change.conversationId === ROOT_CONVERSATION_ID
        )
          rearm(change.value.at as Record<string, number>)
      const inputs = publication.changes.flatMap((change) =>
        change.type === 'submission' && failedInput(change.value) ? [change.value] : [],
      )
      for (const change of publication.changes) {
        if (change.type !== 'task' || !reportable(change.value)) continue
        recovery = recovery
          .then(() =>
            detect(
              change.value,
              inputs.filter((input) => input.conversationId === change.value.conversationId),
            ),
          )
          .catch((error: unknown) => host.notice(`Watchdog recovery failed: ${String(error)}`))
      }
    })
    // A restart between the resume commit and the arm commit is recovered from the same marker.
    const resumed = await host.harness().snapshot(Resumed, ROOT_CONVERSATION_ID, context)
    if (resumed) rearm(resumed.at)
    const tasks = await host.harness().commit(async (tx) => {
      const receipts = await tx.doc(Receipts, ROOT_CONVERSATION_ID)
      if (receipts.highWater === undefined) {
        let newest = 0
        let unfinished = Infinity
        let cursor: Cursor | undefined
        do {
          const page = await tx.scanTasks({}, 500, cursor)
          for (const task of page.items) {
            newest = task.id
            if (task.state.status !== 'terminal') unfinished = Math.min(unfinished, task.id)
            // Terminal failures are historical even when a still-running older task holds the mark back.
            if (reportable(task)) receipts.tasks[String(task.id)] = true
          }
          cursor = page.next
        } while (cursor)
        receipts.highWater = unfinished === Infinity ? newest : unfinished - 1
        return []
      }
      const all = []
      let cursor: Cursor | undefined
      do {
        const page = await tx.scanTasks({ order: 'descending' }, 500, cursor)
        all.push(...page.items.filter((task) => task.id > receipts.highWater!))
        cursor = (page.items.at(-1)?.id ?? 0) > receipts.highWater ? page.next : undefined
      } while (cursor)
      return all.toReversed()
    }, context)
    for (const task of tasks) await detect(task)
    // Do not pass unfinished tasks: an older run can fail after a newer one, even across restart.
    await host.harness().commit(async (tx) => {
      const receipts = await tx.doc(Receipts, ROOT_CONVERSATION_ID)
      for (const task of tasks) {
        if (task.state.status !== 'terminal') break
        receipts.highWater = task.id
      }
    }, context)
  })
  return defineExtension({
    name: 'watchdog',
    tasks: [Watchdog, quiet.task],
    hooks: [
      hook(GenerationTask, {
        onYield: async (_answer, api, ctx) => {
          await quiet.schedule(api.conversationId, api.taskId, ctx)
          return undefined
        },
        beforeInput: async (_input, { tx, conversationId }) => {
          await quiet.input(tx, conversationId)
          const coordinator = host.want(SubagentsWorkflow)?.coordinatorName?.()
          const standing = await tx.doc(Standing, ROOT_CONVERSATION_ID)
          if (
            coordinator &&
            Object.hasOwn(standing, coordinator) &&
            standing[coordinator] === conversationId
          )
            return idleNote(tx, host, conversationId, Date.now())
          return undefined
        },
      }),
    ],
  })
}
