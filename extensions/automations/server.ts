/**
 * Automations: one durable record of a trigger, an optional condition and an action. Any extension adds a kind; this
 * extension owns the ledger, the timer, the fire path and the tool.
 */
import { arr, bool, map, num, obj, opt, str, union } from '@earendil-works/pi-schema'
import { defineDoc, defineExtension, defineTool, section } from '@earendil-works/pi-durable'
import type { JsonValue } from '@earendil-works/chord/json'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { strEnum } from '@ultimate/lib/schema.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { MessagesApi } from '@ultimate/ext/messages/api.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { AutomationsApi } from './api.ts'
import { engine, operations } from './engine.ts'
import type { Prepared } from './engine.ts'
import { Automations, usable } from './ledger.ts'
import {
  CreateAction,
  DeleteAction,
  DescribeAction,
  KindsAction,
  ListAction,
  OutputAction,
  PauseAction,
  ResumeAction,
  RunAction,
  RunsAction,
  UpdateAction,
} from './refs.ts'
import { kindsOf, kindsService, wordsFor } from './registry.ts'
import { codemodeAction } from './providers/codemode.ts'
import { conversationAction } from './providers/conversation.ts'
import { commandAction } from './providers/script.ts'
import { eventTrigger } from './providers/event.ts'
import { rateCondition } from './providers/rate.ts'
import { scheduleTrigger } from './providers/schedule.ts'
import { wakeAction } from './providers/wake.ts'
import type { Change } from './engine.ts'
import type { Args, Automation, AutomationListItem, KindsSummary, Run } from './types.ts'
export type { Automation, Run } from './types.ts'
export { Automations } from './ledger.ts'

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
/** Per tool call, by call id: a codemode script's nested calls share its task, so the task alone does not name a call. */
const Receipts = defineDoc<Record<string, Partial<Change>>>({
  kind: 'ultimate.automation-receipts',
  checkpointWhen: () => false,
  version: 1,
  scope: 'task',
  initial: () => ({}),
})
/** The arguments of a kind: flat fields beside its `kind`, which a provider checks. */
const spec = map(union([str(), num(), bool(), arr(str()), map(union([str(), num(), bool()]))]))

function input(args: unknown, operation: string): Args {
  return { ...(args as Omit<Args, 'operation'>), operation }
}

export const actions = {
  list: implementAction(ListAction, async (args, { host }) => {
    const listed = (await engine(host).operate(input(args, 'list'))) as AutomationListItem[]
    return listed
  }),
  kinds: implementAction(KindsAction, async (args, { host }) => {
    const registered = await engine(host).operate(input(args, 'kinds'))
    return registered as unknown as KindsSummary
  }),
  describe: implementAction(DescribeAction, async (args, { host }) => {
    const described = (await engine(host).operate(input(args, 'describe'))) as {
      description: string
      next: number[]
    }
    return described
  }),
  create: implementAction(CreateAction, async (args, { host, conversationId }) => {
    const created = (await engine(host).operate(
      input(args, 'create'),
      conversationId,
    )) as Automation
    return created
  }),
  update: implementAction(UpdateAction, async (args, { host }) => {
    const updated = (await engine(host).operate(input(args, 'update'))) as Automation
    return updated
  }),
  pause: implementAction(PauseAction, async (args, { host }) => {
    const paused = (await engine(host).operate(input(args, 'pause'))) as Automation
    return paused
  }),
  resume: implementAction(ResumeAction, async (args, { host }) => {
    const resumed = (await engine(host).operate(input(args, 'resume'))) as Automation
    return resumed
  }),
  run: implementAction(RunAction, async (args, { host }) => {
    const run = (await engine(host).operate(input(args, 'run'))) as Run
    return run
  }),
  runs: implementAction(RunsAction, async (args, { host }) => {
    const runs = (await engine(host).operate(input(args, 'runs'))) as Run[]
    return runs
  }),
  output: implementAction(OutputAction, async (args, { host }) => {
    const value = (args && typeof args === 'object' && !Array.isArray(args) ? args : {}) as {
      id?: unknown
      run?: unknown
    }
    const id = typeof value.id === 'string' ? value.id : ''
    const runId = typeof value.run === 'string' ? value.run : ''
    return engine(host).tail(id, runId)
  }),
  delete: implementAction(DeleteAction, async (args, { host }) => {
    const deleted = (await engine(host).operate(input(args, 'delete'))) as { id: string }
    return deleted
  }),
}
export const pollActions = ['list', 'kinds', 'output']

export default function automations(host: ExtensionHost) {
  host.need(SubagentsApi)
  host.need(MessagesApi)
  const api = engine(host)
  const kinds = kindsOf(host)
  const service = kindsService(host)
  const conversation = conversationAction(host)
  const codemode = codemodeAction(host)
  const wake = wakeAction(host)

  /**
   * Register the kinds this extension ships, with this load's providers. The close removes them again, so the next
   * load registers its own code, and a disabled extension leaves no stale providers. The built-in kind names are
   * reserved in their groups: this load replaces any provider of the same group under them, left by an older version
   * or registered by another extension. Kinds under other names keep their places.
   */
  let removals: (() => void)[] = []
  function builtins() {
    const added: (() => void)[] = []
    removals = added
    kinds.triggers.delete('schedule')
    kinds.triggers.delete('event')
    kinds.conditions.delete('rate')
    kinds.actions.delete('wake')
    kinds.actions.delete('conversation')
    kinds.actions.delete('codemode')
    kinds.actions.delete('script')
    added.push(service.registerTrigger('schedule', scheduleTrigger()))
    added.push(service.registerTrigger('event', eventTrigger()))
    added.push(service.registerCondition('rate', rateCondition()))
    added.push(service.registerAction('wake', wake.provider))
    added.push(service.registerAction('conversation', conversation.provider))
    added.push(service.registerAction('codemode', codemode.provider))
    added.push(service.registerAction('script', commandAction(host)))
  }

  host.implement(AutomationsApi, {
    create: async (args) => (await api.operate({ ...args, operation: 'create' })) as Automation,
    delete: async (id) => void (await api.operate({ operation: 'delete', id })),
    resume: async (id) => (await api.operate({ operation: 'resume', id }), api.status(id)),
    pause: async (id) => (await api.operate({ operation: 'pause', id }), api.status(id)),
    run: async (id) => (await api.operate({ operation: 'run', id }), api.status(id)),
    status: api.status,
    read: async (tx, id) => {
      const record = (await tx.doc(Automations)).automations[id]
      return usable(record) ? json(record) : undefined
    },
    ...service,
  })

  let arming: (() => void) | undefined
  host.onOpen(async () => {
    // Arming belongs to the load that opens: the callback may be from a version that never cleared it.
    kinds.changed = undefined
    builtins()
    const opening = api.open()
    arming = kinds.changed
    await opening
  })

  host.onClose(async () => {
    // A failed replacement closes while the previous load stays active: clear the callback only when this load owns it.
    if (kinds.changed === arming) kinds.changed = undefined
    for (const remove of removals.splice(0)) remove()
  })

  return defineExtension({
    name: 'automations',
    tasks: [api.Scheduler, conversation.RunTask, codemode.RunTask, wake.Deliver],
    sections: [
      // Empty, not undefined, with none enabled: the slot keeps its place, so coming back patches only this section
      // (Pi re-sends every section when one would land out of order).
      section(
        'automations',
        async ({ read }, context) => {
          const state = await read.snapshot(Automations, context)
          const lines = Object.values(state?.automations ?? {})
            .filter((record) => usable(record) && record.enabled)
            .map((record) => {
              const words = wordsFor(kinds, record)
              return `${record.id} ${record.name}: ${words.trigger}${words.condition ? ` · ${words.condition}` : ''} · ${words.action}`
            })
          return lines.length ? `<automations>\n${lines.join('\n')}\n</automations>` : ''
        },
        { tag: false },
      ),
    ],
    tools: [
      defineTool({
        name: 'automation',
        // Receipts deduplicate ledger changes; a fire commits once and its outside work is at least once.
        replay: 'safe',
        // Calls in one round apply in the order written: an update could otherwise commit before the create it names.
        executionMode: 'sequential',
        description:
          'When background work is needed, create an automation: one durable trigger (schedule or event), an optional condition (rate) and an action (wake a conversation, start one, or run a command). Use kinds to list what is registered and describe to preview a schedule. Use list to check state. These take id: update, pause, resume, run, runs, delete. A trigger kind another extension registers works the same way. Read extensions/automations/README.md in the installed application for the record shape and the command protocol.',
        parameters: obj({
          operation: strEnum(operations),
          id: opt(str()),
          name: opt(str()),
          trigger: opt(spec),
          condition: opt(spec),
          action: opt(spec),
          key: opt(str()),
        }),
        execute: async (args, tool, context) => {
          const cached = await tool.memo<{ output: { type: 'text'; text: string }[] }>(
            'result',
            context,
          )
          if (cached) return cached
          const viewed = await api.read(args as Args)
          if (viewed !== undefined)
            return tool.memo(
              'result',
              { output: [{ type: 'text' as const, text: concise(viewed) }] },
              context,
            )
          const caller = tool.conversationId
          const receipt = await tool.commit(
            async (tx) => json((await tx.doc(Receipts, tool.taskId))[tool.callId] ?? {}),
            context,
          )
          if (receipt.result !== undefined)
            return tool.memo(
              'result',
              { output: [{ type: 'text' as const, text: concise(receipt.result) }] },
              context,
            )
          const prepared: Prepared = await api.prepare(args as Args)
          const after: (() => Promise<void>)[] = []
          const changed = await tool.commit(async (tx) => {
            const saved = await tx.doc(Receipts, tool.taskId)
            saved[tool.callId] ??= json(
              await api.change(tx, args as Args, prepared, caller, context, after),
            )
            return json(saved[tool.callId])
          }, context)
          await api.apply({ after })
          return tool.memo(
            'result',
            { output: [{ type: 'text' as const, text: concise(changed.result!) }] },
            context,
          )
        },
      }),
    ],
  })
}

function concise(value: JsonValue): string {
  if (Array.isArray(value)) return value.length ? value.map(concise).join('\n') : 'None.'
  if (value && typeof value === 'object' && 'trigger' in value) {
    const record = value as AutomationListItem
    const words = record.words ?? { trigger: record.trigger.kind, action: record.action.kind }
    const next =
      record.nextAt !== undefined ? ` · next ${new Date(record.nextAt).toISOString()}` : ''
    return `${record.id} ${record.name} — ${words.trigger}${words.condition ? ` · ${words.condition}` : ''} · ${words.action}${next} — ${record.enabled ? 'enabled' : 'paused'} · ${record.fires} fires`
  }
  if (value && typeof value === 'object' && 'outcome' in value) {
    const run = value as Run
    return `${run.id} ${run.outcome}${run.exitCode !== undefined ? ` exit ${run.exitCode}` : ''}${run.reason ? ` — ${run.reason}` : ''}`
  }
  return JSON.stringify(value)
}
