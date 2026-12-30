/**
 * Processes: a command that runs on in the background, with a record the agent reads and stops, a row in the Tasks
 * panel while it runs, and a card in the transcript with a Kill button.
 */
import { resolve } from 'node:path'
import type { Context } from '@earendil-works/chord/context'
import { BACKGROUND_CONTEXT, withCancel } from '@earendil-works/chord/context'
import { num, obj, opt, str } from '@earendil-works/pi-schema'
import {
  defineDoc,
  defineExtension,
  defineTask,
  defineTool,
  LiveDoc,
} from '@earendil-works/pi-durable'
import type {
  ConversationId,
  ToolExecutionApi,
  ToolExecutionResult,
} from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { secretMatcher } from '@ultimate/lib/secrets.ts'
import type { SecretHost } from '@ultimate/lib/secrets.ts'
import { ToolGuards } from '@ultimate/ext/coding-tools/api.ts'
import { strEnum } from '@ultimate/lib/schema.ts'
import { watchSteer } from '@ultimate/lib/steer.ts'
import { ProcessLaunchers } from './api.ts'
import { groups } from './groups.ts'
import {
  CancelAction,
  CancelledDoc,
  KillAction,
  ListAction,
  OutputAction,
  StatusAction,
} from './refs.ts'
import type { ProcessRecord } from './refs.ts'
import * as runner from './runner.ts'
import type { Deps, Live } from './runner.ts'

const operations = ['run', 'list', 'status', 'output', 'wait', 'kill'] as const

type Args = ReturnType<typeof schema>

const schema = () =>
  obj({
    operation: strEnum(operations),
    command: opt(str()),
    cwd: opt(str()),
    id: opt(str()),
    lines: opt(num()),
    timeout: opt(num()),
  })

/** What a result carries for the card: the record, with the tail of its output or the processes listed. */
type Details = Partial<ProcessRecord> & {
  output?: string
  processes?: ProcessRecord[]
  /** Why a `wait` returned while its process still runs: it reached its cap, or the user or a steer ended it. */
  waited?: 'cap' | 'cancel' | 'steer'
}

/** How long `run` waits for a command that ends at once, so a command that fails says so in its result. */
const SETTLE_WAIT = 1000
/** How long one `wait` blocks, in milliseconds: 600 s, as long as the bash tripwire. `timeout` overrides it. */
export const WAIT_CAP = 600_000
/** How many lines `status` shows and `output` gives without a count. */
const TAIL = 200
/** How many lines the message about an end carries: the whole tail stays one `status` call away. */
const END_LINES = 20

/** The groups this process holds; a facet reload keeps them, so a reload does not end a running process. */
function liveOf(host: Pick<ExtensionHost, 'resource' | 'onClose'>): Map<string, Live> {
  return host.resource('processes.live', () => {
    const live = new Map<string, Live>()
    host.onClose(async () => runner.stopAll({ live }, runner.CLOSED_REASON))
    return live
  })
}

/** The records, the launcher and the live groups of one host: what every operation of this extension works on. */
export function depsOf(host: ExtensionHost): Deps {
  return {
    launcher: host.want(ProcessLaunchers) ?? groups,
    root: runner.rootOf(host),
    live: liveOf(host),
    settleWait: SETTLE_WAIT,
    waitCap: WAIT_CAP,
  }
}

/**
 * The waits the user cancelled (`CancelAction`), by call id → when. Durable, so a wait started before an extension
 * reload sees a cancel made after it, and copied from the shape `coding-tools` uses for a bash call.
 */
const Cancelled = defineDoc<{ calls: Record<string, number> }>({
  kind: CancelledDoc.kind,
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ calls: {} }),
})
export const docs = [Cancelled]

/** The id an operation names; anything else can only be an unknown process. */
function idOf(args: unknown) {
  const value = args && typeof args === 'object' && !Array.isArray(args) ? args : undefined
  const id = (value as Record<string, unknown> | undefined)?.id
  if (typeof id !== 'string' || !id.trim()) throw new Error('Expected a process id')
  return id
}

function linesOf(args: unknown) {
  const value = args && typeof args === 'object' && !Array.isArray(args) ? args : undefined
  const lines = (value as Record<string, unknown> | undefined)?.lines
  if (lines === undefined) return TAIL
  if (typeof lines !== 'number' || !Number.isSafeInteger(lines) || lines < 0)
    throw new Error('Expected a number of lines')
  return lines
}

/** The largest delay `setTimeout` honors; a longer one fires at once. */
const MAX_TIMER = 2_147_483_647

/** How long this `wait` blocks: the tool's `timeout` in seconds, or the host's cap. */
export function capOf(args: unknown, fallback: number) {
  const value = args && typeof args === 'object' && !Array.isArray(args) ? args : undefined
  const seconds = (value as Record<string, unknown> | undefined)?.timeout
  if (seconds === undefined) return fallback
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0)
    throw new Error('Expected a number of seconds')
  return Math.min(seconds * 1000, MAX_TIMER)
}

/** `18s`, `3m 12s`, `1h 05m`, as a wait's notice says how long it lasted. */
export function spent(ms: number) {
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600)
    return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`
  return `${Math.floor(seconds / 3600)}h ${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}m`
}

/** `p1 running · pnpm dev`, one line per process. */
function line(record: ProcessRecord) {
  const state =
    record.state === 'running'
      ? `running · pid ${record.pid ?? 'unknown'}`
      : record.state === 'done'
        ? `done · exit ${record.exitCode}`
        : `stopped · ${record.reason}`
  return `${record.id} ${state} · ${record.command}`
}

/** What the model reads about a record, with the tail of its output. */
function described(record: ProcessRecord, output: string) {
  const head =
    record.state === 'running'
      ? `${record.id} is running (pid ${record.pid ?? 'unknown'}) in ${record.cwd}. Stop it with {"operation":"kill","id":"${record.id}"}.`
      : record.state === 'done'
        ? `${record.id} ended with exit code ${record.exitCode}.`
        : `${record.id} stopped: ${record.reason}.`
  return output ? `${head}\n${output}` : head
}

/** The record the `run` task holds: the Tasks panel names its row from the input. */
type RunInput = { id: string; command: string }

/** Why a `wait` returned while its process still runs. */
type Waited = 'cap' | 'cancel' | 'steer'

/**
 * Wait for the process of `id` to end, or stop waiting at `cap` milliseconds, at a steering message, or at the user's
 * cancel of this call. The process keeps running when the wait stops for one of those three.
 */
async function untilSettled(
  deps: Deps,
  id: string,
  cap: number,
  api: ToolExecutionApi,
  context: Context,
): Promise<{ record: ProcessRecord; waited?: Waited }> {
  const conversation = api.conversationId
  // A watch needs the document to exist; created once per conversation.
  if (!(await api.snapshot(Cancelled, conversation, context)))
    await api.commit((tx) => tx.doc(Cancelled, conversation), context)
  const cancelled = (await api.watchDoc(Cancelled, conversation, context))!
  const { context: waiting, cancel } = withCancel(context)
  let waited: Waited | undefined
  const stop = (why: Waited) => {
    if (waited !== undefined) return
    waited = why
    cancel(new Error(why))
  }
  const inspect = (value: typeof cancelled.value) => {
    if (value?.calls[api.callId] !== undefined) stop('cancel')
  }
  cancelled.start(async (call) => {
    if (call.kind === 'value') inspect(call.value)
  })
  const stopSteer = await watchSteer(api, context, () => stop('steer'))
  const timer = Number.isFinite(cap) ? setTimeout(() => stop('cap'), cap) : undefined
  try {
    inspect(cancelled.value)
    const ended = await runner.settle(deps, id, waiting.abortSignal)
    // Signalled by the run's own end, not by this wait: the caller is stopped, and nothing here outlives it.
    if (ended !== undefined) return { record: ended }
    if (waited === undefined) throw new Error('The run was stopped before the process ended')
    // The group can end in the same moment as the notice: the record decides, or a clean end reads as an interruption.
    const record = await runner.read(deps, id)
    return record.state === 'running' ? { record, waited } : { record }
  } finally {
    if (timer !== undefined) clearTimeout(timer)
    await Promise.all([cancelled.stop(), stopSteer()])
  }
}

/**
 * The last `lines` of the output of `id`, with every stored secret value replaced by `[secret NAME]`. Every reader of
 * the tail calls it, so the actions, the running details of `wait` and the `processes.ended` entry are redacted. The
 * log on disk keeps the printed text.
 */
async function tailOf(host: SecretHost, deps: Deps, id: string, lines: number) {
  const output = await runner.linesOf(deps, id, lines)
  if (!output) return output
  const matcher = await secretMatcher(host)
  return matcher ? matcher.text(output) : output
}

/** The line a `wait` that ended without its process adds, so the model knows the process still runs. */
function noticeOf(id: string, waited: Waited, ms: number) {
  if (waited === 'cap')
    return `[${id} is still running after ${spent(ms)}: the wait reached its cap. Wait again with {"operation":"wait","id":"${id}"}, or stop it with {"operation":"kill","id":"${id}"}.]`
  if (waited === 'cancel') return `[Cancelled by the user after ${spent(ms)}; ${id} keeps running.]`
  return `[Interrupted by a steering message after ${spent(ms)}; ${id} keeps running.]`
}

/** One `wait` call: the record with the tail of its output, and why the wait ended early when it did. */
export async function waitFor(
  host: ExtensionHost,
  args: unknown,
  api: ToolExecutionApi,
  context: Context,
): Promise<ToolExecutionResult<Details>> {
  const deps = depsOf(host)
  const id = idOf(args)
  const started = performance.now()
  // The card shows what is being waited for while the call blocks, and grows its output from `status`.
  const before = await runner.read(deps, id)
  await api.details({ ...before, output: await tailOf(host, deps, id, TAIL) }, context)
  const { record, waited } = await untilSettled(deps, id, capOf(args, deps.waitCap), api, context)
  const output = await tailOf(host, deps, id, TAIL)
  // The notice goes last: long output keeps its tail, so a leading notice would be cut.
  const text =
    waited === undefined
      ? described(record, output)
      : [output, noticeOf(id, waited, performance.now() - started)].filter(Boolean).join('\n')
  return {
    output: [{ type: 'text', text }],
    details: { ...record, output, ...(waited === undefined ? {} : { waited }) },
  }
}

/** What the model reads in the conversation when a process it watched ended. */
function endedText(record: ProcessRecord, output: string) {
  const how =
    record.state === 'done'
      ? `ended with exit code ${record.exitCode}`
      : `stopped: ${record.reason}`
  const lasted =
    record.endedAt === undefined ? '' : ` after ${spent(record.endedAt - record.startedAt)}`
  return `${record.id} "${record.command}" ${how}${lasted}. Read the whole tail with {"operation":"output","id":"${record.id}"}, or its state with {"operation":"status","id":"${record.id}"}.${output ? '' : ' It printed nothing.'}`
}

/**
 * The durable task of one process: alive while the process is, so the Tasks panel lists it with its elapsed time, and
 * owned by the conversation that started it, so concluding that conversation stops it.
 */
export function runTask(host: ExtensionHost) {
  return defineTask<RunInput, { phase: 'wait' }, null>({
    name: 'processes.run',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: async (task, runtime, context) => {
        const deps = depsOf(host)
        // Where the group ends: the one this server holds, one a restart found, or the record that already says it.
        const record = await runner.settle(deps, task.input.id, runtime.signal)
        // Signalled while it waited: the abort ends this task, stops the group, and records the reason.
        if (record === undefined || runtime.signal.aborted) return
        // The end, in the conversation that started it: an idle agent wakes, and a busy one gets it at its boundary. A
        // process that ended inside its own `run` call has no task, so it never reaches this line.
        const conversation = await runtime.conversation(runtime.conversationId, context)
        if (conversation) {
          const output = await tailOf(host, deps, record.id, END_LINES)
          try {
            await conversation.submit(
              {
                type: 'input',
                content: endedText(record, output),
                entry: { kind: 'processes.ended', data: { ...record, output } },
                whenBusy: 'steer',
                requestId: `processes-ended:${runtime.taskId}`,
              },
              context,
            )
          } catch (error) {
            // A conclusion that races the end stops this task and leaves the notice no conversation to reach.
            if (!runtime.signal.aborted) throw error
          }
        }
        await runtime.commit(
          () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
          context,
        )
      },
    },
    abort: async (task, runtime, context) => {
      await runner.stop(depsOf(host), task.input.id, runner.CONCLUDED_REASON)
      await runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), context)
    },
  })
}

/** The `process` calls running in `live`, by call id: a cancel marks a call only while it runs. */
function runningWaits(live: {
  tools?: readonly { name: string; callId: string; status: string }[]
  nestedTools?: readonly { name: string; callId: string; status: string }[]
}) {
  return new Set(
    [...(live.tools ?? []), ...(live.nestedTools ?? [])].flatMap((slot) =>
      slot.name === 'process' && slot.status === 'running' ? [slot.callId] : [],
    ),
  )
}

/**
 * Mark `callId` cancelled in `calls`, and drop the marks of the calls that no longer run; a call that is not running
 * cannot be cancelled, because the wait it names has ended already.
 */
export function markCancelled(
  calls: Record<string, number>,
  running: ReadonlySet<string>,
  callId: string,
  at: number,
) {
  if (!running.has(callId)) throw new Error('That process wait is not running')
  // Calls never remove their own marks (one could land as a call ends); each cancel drops those of ended calls.
  for (const ended of Object.keys(calls)) if (!running.has(ended)) delete calls[ended]
  calls[callId] = at
}

export const userActions = ['cancel']
export const actions = {
  /** The record with the tail of its output, for the card and for a status read. */
  status: implementAction(StatusAction, async (args, { host }) => {
    const deps = depsOf(host)
    const id = idOf(args)
    const record = await runner.read(deps, id)
    return { ...record, output: await tailOf(host, deps, id, TAIL) }
  }),
  output: implementAction(OutputAction, async (args, { host }) => {
    const deps = depsOf(host)
    return tailOf(host, deps, idOf(args), linesOf(args))
  }),
  list: implementAction(ListAction, async (_args, { host, conversationId }) =>
    conversationId === undefined ? [] : runner.list(depsOf(host), conversationId),
  ),
  kill: implementAction(KillAction, async (args, { host }) =>
    runner.stop(depsOf(host), idOf(args), runner.KILLED_REASON),
  ),
  cancel: implementAction(CancelAction, async (args, { host, conversationId }) => {
    const callId =
      args && typeof args === 'object' && !Array.isArray(args) ? args.callId : undefined
    if (typeof callId !== 'string' || conversationId === undefined)
      throw new Error('Invalid process wait')
    const id = conversationId as ConversationId
    await host.harness().commit(async (tx) => {
      const running = runningWaits(await tx.doc(LiveDoc, id))
      markCancelled((await tx.doc(Cancelled, id)).calls, running, callId, Date.now())
    }, BACKGROUND_CONTEXT)
    return null
  }),
}
export const pollActions = ['status', 'output']

export default function processes(host: ExtensionHost) {
  const guards = host.need(ToolGuards)
  const Run = runTask(host)
  const tool = defineTool<Args, Details>({
    name: 'process',
    // A start is claimed by its call id, so a call replayed after a restart starts no second process.
    replay: 'safe',
    description:
      'Start a command that runs on after this call, then read its state, its output and its exit code, and stop it. Use it for a dev server, a build, a test suite or a deploy: bash runs a command to its end and keeps no handle on it. run starts it, waits at most a second and returns the id, the pid and the state. wait blocks until the process ends, up to 600 s, or `timeout` seconds when given: use it instead of sleeping and asking status again. At its cap a wait returns the record and the tail and leaves the process running. status gives the state, the exit code and the last 200 lines; output gives the last lines; kill stops its process group; list shows the processes of this conversation. A process stops when its conversation concludes, when the server closes, and when a restart finds it. Read extensions/processes/README.md in the installed application for the record and its lifetime.',
    parameters: schema(),
    async execute(args, api, context): Promise<ToolExecutionResult<Details>> {
      const deps = depsOf(host)
      switch (args.operation) {
        case 'run': {
          const command = args.command?.trim()
          if (!command) throw new Error('A command is required')
          const refused = guards.refuseBash(command, {
            conversationId: api.conversationId,
            callId: api.callId,
          })
          if (refused) throw new Error(refused)
          const agent = await api.agent(context)
          const base = agent.cwd ?? process.cwd()
          const cwd = args.cwd === undefined ? base : resolve(base, args.cwd)
          const record = await runner.start(deps, {
            command,
            cwd,
            conversationId: api.conversationId,
            call: api.callId,
          })
          // A process that already ended has no row to show: its result carries what it printed.
          const output = await tailOf(host, deps, record.id, TAIL)
          if (record.state === 'running')
            await api.createTask(
              Run,
              { id: record.id, command: record.command },
              {
                ownership: { kind: 'conversation' },
                background: true,
                key: `process:${record.id}`,
              },
              context,
            )
          return {
            output: [{ type: 'text', text: described(record, output) }],
            details: { ...record, output },
          }
        }
        case 'list': {
          const listed = await runner.list(deps, api.conversationId)
          return {
            output: [
              { type: 'text', text: listed.length ? listed.map(line).join('\n') : 'No processes.' },
            ],
            details: { processes: listed },
          }
        }
        case 'status': {
          const record = await runner.read(deps, idOf(args))
          const output = await tailOf(host, deps, record.id, TAIL)
          return {
            output: [{ type: 'text', text: described(record, output) }],
            details: { ...record, output },
          }
        }
        case 'output': {
          const id = idOf(args)
          const output = await tailOf(host, deps, id, linesOf(args))
          return {
            output: [{ type: 'text', text: output || '(no output)' }],
            details: { id, output },
          }
        }
        case 'wait':
          return waitFor(host, args, api, context)
        case 'kill': {
          const record = await runner.stop(deps, idOf(args), runner.KILLED_REASON)
          return {
            output: [
              {
                type: 'text',
                text:
                  record.state === 'running'
                    ? `${record.id} could not be stopped.`
                    : `${record.id} stopped: ${record.reason}.`,
              },
            ],
            details: record,
          }
        }
      }
      // The schema offers these six operations and no other; a call that names one more is a request this tool cannot serve.
      throw new Error(`Unknown operation: ${String(args.operation)}`)
    },
  })
  // The task is declared here so the registry resolves it by name for every conversation.
  return defineExtension({ name: 'processes', tools: [tool], tasks: [Run] })
}
