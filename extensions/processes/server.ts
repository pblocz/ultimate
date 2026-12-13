/**
 * Processes: a command that runs on in the background, with a record the agent reads and stops, a row in the Tasks
 * panel while it runs, and a card in the transcript with a Kill button.
 */
import { resolve } from 'node:path'
import { num, obj, opt, str } from '@earendil-works/pi-schema'
import { defineExtension, defineTask, defineTool } from '@earendil-works/pi-durable'
import type { ToolExecutionResult } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { strEnum } from '@ultimate/lib/schema.ts'
import { ProcessLaunchers } from './api.ts'
import { groups } from './groups.ts'
import { KillAction, ListAction, OutputAction, StatusAction } from './refs.ts'
import type { ProcessRecord } from './refs.ts'
import * as runner from './runner.ts'
import type { Deps, Live } from './runner.ts'

const operations = ['run', 'list', 'status', 'output', 'kill'] as const

type Args = ReturnType<typeof schema>

const schema = () =>
  obj({
    operation: strEnum(operations),
    command: opt(str()),
    cwd: opt(str()),
    id: opt(str()),
    lines: opt(num()),
  })

/** What a result carries for the card: the record, with the tail of its output or the processes listed. */
type Details = Partial<ProcessRecord> & {
  output?: string
  processes?: ProcessRecord[]
}

/** How long `run` waits for a command that ends at once, so a command that fails says so in its result. */
const SETTLE_WAIT = 1000
/** How many lines `status` shows and `output` gives without a count. */
const TAIL = 200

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
  }
}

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
        // Where the group ends: the one this server holds, one a restart found, or the record that already says it.
        const record = await runner.settle(depsOf(host), task.input.id, runtime.signal)
        // Signalled while it waited: the abort ends this task, stops the group, and records the reason.
        if (record === undefined || runtime.signal.aborted) return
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

export const actions = {
  /** The record with the tail of its output, for the card and for a status read. */
  status: implementAction(StatusAction, async (args, { host }) => {
    const deps = depsOf(host)
    const id = idOf(args)
    const record = await runner.read(deps, id)
    return { ...record, output: await runner.linesOf(deps, id, TAIL) }
  }),
  output: implementAction(OutputAction, async (args, { host }) => {
    const deps = depsOf(host)
    return runner.linesOf(deps, idOf(args), linesOf(args))
  }),
  list: implementAction(ListAction, async (_args, { host, conversationId }) =>
    conversationId === undefined ? [] : runner.list(depsOf(host), conversationId),
  ),
  kill: implementAction(KillAction, async (args, { host }) =>
    runner.stop(depsOf(host), idOf(args), runner.KILLED_REASON),
  ),
}
export const pollActions = ['status', 'output']

export default function processes(host: ExtensionHost) {
  const Run = runTask(host)
  const tool = defineTool<Args, Details>({
    name: 'process',
    // A start is claimed by its call id, so a call replayed after a restart starts no second process.
    replay: 'safe',
    description:
      'Start a command that runs on after this call, then read its state, its output and its exit code, and stop it. Use it for a dev server, a build, a test suite or a deploy: bash runs a command to its end and keeps no handle on it. run starts it, waits at most a second and returns the id, the pid and the state; status gives the state, the exit code and the last 200 lines; output gives the last lines; kill stops its process group; list shows the processes of this conversation. A process stops when its conversation concludes, when the server closes, and when a restart finds it. Read extensions/processes/README.md in the installed application for the record and its lifetime.',
    parameters: schema(),
    async execute(args, api, context): Promise<ToolExecutionResult<Details>> {
      const deps = depsOf(host)
      switch (args.operation) {
        case 'run': {
          const command = args.command?.trim()
          if (!command) throw new Error('A command is required')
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
          const output = await runner.linesOf(deps, record.id, TAIL)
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
          const output = await runner.linesOf(deps, record.id, TAIL)
          return {
            output: [{ type: 'text', text: described(record, output) }],
            details: { ...record, output },
          }
        }
        case 'output': {
          const id = idOf(args)
          const output = await runner.linesOf(deps, id, linesOf(args))
          return {
            output: [{ type: 'text', text: output || '(no output)' }],
            details: { id, output },
          }
        }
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
      // The schema offers these five operations and no other; a call that names one more is a request this tool cannot serve.
      throw new Error(`Unknown operation: ${String(args.operation)}`)
    },
  })
  // The task is declared here so the registry resolves it by name for every conversation.
  return defineExtension({ name: 'processes', tools: [tool], tasks: [Run] })
}
