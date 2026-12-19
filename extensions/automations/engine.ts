/**
 * The automation engine: the ledger, the fire path, the scheduler that waits for a time, and the operations the tool,
 * the service and the panel share. Every behaviour of a fire belongs to a registered kind.
 */
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import type { Context } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import { defineTask, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId, TaskId, Tx } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { defineEvent, EVENT_FEED } from '@ultimate/shared/events.ts'
import type { EventRecord } from '@ultimate/shared/events.ts'
import { Automations, settleRun, usable } from './ledger.ts'
import { Created, Fired } from './refs.ts'
import { tailOutput } from './runner.ts'
import {
  actionOf,
  conditionOf,
  kindsOf,
  missingKind,
  summaries,
  triggerOf,
  wordsFor,
} from './registry.ts'
import type { Kinds } from './registry.ts'
import type {
  ActionProvider,
  Args,
  Automation,
  AutomationListItem,
  ConditionProvider,
  FireContext,
  KindArgs,
  Run,
  Spec,
  TriggerProvider,
} from './types.ts'
import { KEPT_RUNS } from './types.ts'

const owner = {
  ownership: { kind: 'conversation' as const },
  conversationId: ROOT_CONVERSATION_ID,
  background: true,
}
const terminal = {
  status: 'terminal' as const,
  outcome: { status: 'completed' as const, result: null },
}
const stopped = { status: 'terminal' as const, outcome: { status: 'aborted' as const } }
/** A change the commit made, and the outside work it asks for once it commits. */
export type Change = { result: JsonValue; abort?: TaskId }
/** What `prepare` settles before a transaction: the checked kinds. */
export type Prepared = {
  name?: string
  trigger?: Spec
  condition?: Spec
  action?: Spec
  key?: string
}
export const operations = [
  'list',
  'kinds',
  'describe',
  'create',
  'update',
  'pause',
  'resume',
  'run',
  'runs',
  'delete',
] as const
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

function required(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${field} is required`)
  return value.trim()
}

/** A record as the row shows it. */
function item(kinds: Kinds, automation: Automation): AutomationListItem {
  const missing = missingKind(kinds, automation)
  return {
    ...json(automation),
    words: wordsFor(kinds, automation),
    ...(missing ? { missing } : {}),
  }
}

export function engine(host: ExtensionHost) {
  const kinds = kindsOf(host)
  const snapshot = () => host.harness().snapshot(Automations, BACKGROUND_CONTEXT)

  /** One kind's checked arguments: an unknown kind fails with `Unknown trigger: <kind>` and the like. */
  function kindOf<P extends TriggerProvider | ConditionProvider | ActionProvider>(
    group: 'trigger' | 'condition' | 'action',
    providers: Map<string, P>,
    value: unknown,
  ): { spec: Spec; provider: P } {
    const label = { trigger: 'trigger', condition: 'condition', action: 'action' }[group]
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new Error(`${label} must be an object with a kind`)
    const args = value as KindArgs
    if (typeof args.kind !== 'string' || !args.kind.trim())
      throw new Error(`${label} must name a kind`)
    const kind = args.kind.trim()
    const provider = providers.get(kind)
    if (!provider) throw new Error(`Unknown ${label}: ${kind}`)
    const { kind: _kind, ...rest } = args
    return { spec: { kind, ...provider.check(rest) }, provider }
  }

  /** Every fire: the condition decides, the action does the work, and the run records what happened. */
  async function fire(
    tx: Tx,
    record: Automation,
    firedAt: number,
    text: string,
    ctx: Context,
    after: (() => Promise<void>)[],
  ): Promise<Run | undefined> {
    // A record whose kind is not registered never fires; it fires again once that kind registers.
    if (missingKind(kinds, record)) return undefined
    const state = await tx.doc(Automations)
    const live = state.automations[record.id]
    const action = actionOf(kinds, record.action.kind)
    const condition = record.condition ? conditionOf(kinds, record.condition.kind) : undefined
    // A ledger written before run ids existed has no counter: the first fire starts it.
    state.nextRun = (state.nextRun ?? 0) + 1
    const run: Run = { id: `R${state.nextRun}`, firedAt, outcome: 'running' }
    const refused = condition?.refuse?.({ args: record.condition!, automation: live, now: firedAt })
    record.lastFireAt = firedAt
    if (refused) {
      // The document keeps its own copy from an assignment on: every write to it is in place.
      const skipped: Run = { ...run, finishedAt: firedAt, outcome: 'skipped', reason: refused }
      record.runs.push(skipped)
      record.runs.splice(0, Math.max(0, record.runs.length - KEPT_RUNS))
      return skipped
    }
    record.fires++
    record.runs.push(run)
    record.runs.splice(0, Math.max(0, record.runs.length - KEPT_RUNS))
    // The document keeps its own copy of a value it takes: the fire works on the run it can write back to.
    const active = record.runs.at(-1)!
    // The record and the run are the document's; outside the fire, only their plain ids are read.
    const automationId = record.id
    const runId = active.id
    const context: FireContext = {
      args: record.action,
      automation: record,
      run: active,
      tx,
      ctx,
      text,
      settle: (patch) => settleRun(host, automationId, runId, patch),
      after: (work) => after.push(work),
    }
    Object.assign(active, await action.fire(context))
    if (active.outcome !== 'running') active.finishedAt = Date.now()
    await host.emit(tx, Fired, { id: record.id, text, fire: record.fires })
    return active
  }

  /**
   * One root-owned task per armed time: plan, sleep, fire. The sleep survives a restart, so an overdue fire runs once
   * when the server wakes and a recurring one plans again from now. Pause, edit and delete retire it.
   */
  const Scheduler = defineTask<
    { id: string },
    { phase: 'plan' } | { phase: 'sleep'; until: number } | { phase: 'fire'; until: number },
    null
  >({
    name: 'ultimate.automation-scheduler',
    version: 2,
    initial: () => ({ phase: 'plan' }),
    phases: {
      plan: (task, runtime, context) =>
        runtime.commit(async (tx) => {
          const record = (await tx.doc(Automations)).automations[task.input.id]
          if (!usable(record) || !record.enabled || record.scheduler !== task.id) return terminal
          const provider = kinds.triggers.get(record.trigger.kind)
          if (!provider?.next) {
            // Its kind is gone: the record waits, and arming again happens when the kind registers again.
            delete record.scheduler
            delete record.nextAt
            return terminal
          }
          const previous = record.lastFireAt ?? record.createdAt
          const until =
            record.nextAt ??
            provider.next(record.trigger, Math.max(runtime.now(), previous), previous)
          if (until === undefined) {
            delete record.nextAt
            record.enabled = false
            return terminal
          }
          record.nextAt = until
          return { status: 'running', checkpoint: { phase: 'sleep', until } }
        }, context),
      sleep: (task, runtime, context) =>
        runtime.sleepUntil(
          task.state.checkpoint.until,
          { phase: 'fire', until: task.state.checkpoint.until },
          context,
        ),
      fire: async (task, runtime, context) => {
        const after: (() => Promise<void>)[] = []
        const next = await runtime.commit(async (tx) => {
          const record = (await tx.doc(Automations)).automations[task.input.id]
          if (!usable(record) || !record.enabled || record.scheduler !== task.id) return terminal
          const provider = kinds.triggers.get(record.trigger.kind)
          if (!provider?.next) {
            delete record.scheduler
            delete record.nextAt
            return terminal
          }
          const firedAt = runtime.now()
          await fire(tx, record, firedAt, '', BACKGROUND_CONTEXT, after)
          delete record.nextAt
          const following = provider.next(record.trigger, firedAt, firedAt)
          if (following === undefined) {
            record.enabled = false
            delete record.scheduler
            return terminal
          }
          return { status: 'running', checkpoint: { phase: 'plan' } }
        }, context)
        for (const work of after) await work()
        return next
      },
    },
    abort: (_task, runtime, context) => runtime.commit(() => stopped, context),
  })

  /** Point a record's scheduler at its next fire, or leave it waiting for a source. */
  async function arm(tx: Tx, record: Automation): Promise<void> {
    const provider = kinds.triggers.get(record.trigger.kind)
    if (!provider) return
    // An event never fires a trigger that was armed after it.
    if (provider.matches) record.sinceEvent = await newestEvent(tx)
    delete record.nextAt
    delete record.scheduler
    if (!record.enabled || !provider.next) return
    const previous = record.lastFireAt ?? record.createdAt
    const at = provider.next(record.trigger, Date.now(), previous)
    if (at === undefined) return
    record.nextAt = at
    record.scheduler = await tx.createTask(Scheduler, { id: record.id }, owner)
  }

  /**
   * Arm every enabled record that has no scheduler yet: at open, and after an extension registers a kind a stored
   * record names, so a record whose kind arrives later starts firing again.
   */
  async function armAll(): Promise<void> {
    const state = await snapshot()
    const missing = Object.values(state?.automations ?? {}).filter(
      (record) =>
        usable(record) && record.enabled && !record.scheduler && !missingKind(kinds, record),
    )
    for (const record of missing)
      await host.harness().commit(async (tx) => {
        const current = (await tx.doc(Automations)).automations[record.id]
        if (usable(current) && current.enabled && !current.scheduler) await arm(tx, current)
      }, BACKGROUND_CONTEXT)
  }

  /** The newest event committed before `tx`: an event never fires a trigger armed in the same commit or later. */
  async function newestEvent(tx: Tx) {
    const token = host.doc(EVENT_FEED)
    if (!token) throw new Error('The event feed is not available')
    const feed = (await tx.doc(token, ROOT_CONVERSATION_ID)) as { events: EventRecord[] }
    return feed.events.at(-1)?.id ?? 0
  }

  /**
   * Whether `event` came from one of `record`'s own fires: its run task owns the conversation that emitted it. Read
   * from the conversation's owner, not the kept runs, so an old or long run still counts.
   */
  async function fromOwnRun(tx: Tx, record: Automation, event: EventRecord) {
    const data = event.data as Record<string, unknown>
    const ids = new Set(
      [event.context?.conversationId, data.conversation, data.conversationId].filter(
        (id): id is number => typeof id === 'number',
      ),
    )
    for (const id of ids) {
      const creator = (await tx.conversation(id as ConversationId))?.owner
      if (!creator) continue
      const task = (await tx.task(creator.taskId))!
      const input = task.input as { automationId?: string } | null
      if (input?.automationId !== record.id) continue
      // A run task's input names its automation: the conversation is this automation's own.
      return true
    }
    return false
  }

  function summary(event: EventRecord): string {
    const data = event.data as Record<string, unknown>
    if (event.name === 'workspaces.landed')
      return `${event.name} ${String(data.sha).slice(0, 7)} ${JSON.stringify(data.title)}`.slice(
        0,
        200,
      )
    return `${event.name} {${Object.entries(data)
      .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
      .join(' ')}}`
      .replace(/\s+/g, ' ')
      .slice(0, 200)
  }

  /** The names an enabled extension declares; a kind that arrives later re-registers the reactor at the next open. */
  function declared() {
    return host
      .extensions()
      .filter((extension) => extension.enabled)
      .flatMap((extension) => extension.events)
  }

  /**
   * Fire every automation whose event trigger matches `event`, except the one that emitted it. Everything happens in
   * the reactor's own transaction; the outside work of a fire runs after it returns, at least once.
   */
  async function onEvent(tx: Tx, event: EventRecord) {
    const state = await tx.doc(Automations)
    const matching: Automation[] = []
    // Every read before the first fire: a transaction may not scan tasks after it wrote.
    for (const record of Object.values(state.automations)) {
      if (!usable(record) || !record.enabled || missingKind(kinds, record)) continue
      if (!kinds.triggers.get(record.trigger.kind)?.matches?.(record.trigger, event)) continue
      if (event.id <= (record.sinceEvent ?? 0)) continue
      if (await fromOwnRun(tx, record, event)) continue
      matching.push(record)
    }
    const after: (() => Promise<void>)[] = []
    for (const record of matching)
      await fire(tx, record, Date.now(), summary(event), BACKGROUND_CONTEXT, after)
    for (const work of after) await work()
  }

  /** Every other extension's kinds arrive through these; a stored record whose kind was missing fires again after. */
  function installed() {
    kinds.changed = () =>
      void armAll().catch((error: unknown) => host.notice(`Automation arming: ${String(error)}`))
  }

  async function open() {
    installed()
    const state = await snapshot()
    const records = Object.values(state?.automations ?? {})
    const old = records.filter((record) => !usable(record))
    if (old.length)
      host.notice(
        `Automations of an older shape are ignored: ${old.map((record) => (record as { id?: string }).id ?? '?').join(', ')}`,
      )
    for (const record of records.filter(usable))
      for (const run of record.runs.filter((kept) => kept.outcome === 'running')) {
        const provider = kinds.actions.get(record.action.kind)
        if (!provider?.recover) continue
        const patch = await provider.recover({ args: record.action, automation: record, run })
        if (patch) await settleRun(host, record.id, run.id, patch)
      }
    host.react(
      'events',
      declared().map((name) => defineEvent(name)),
      async (tx, event) => onEvent(tx, event),
      { from: 'now' },
    )
    await armAll()
  }

  /** Stop the work of the record's running actions that offers a stop: a command, not a conversation. */
  async function stopRuns(record: Automation) {
    const provider = kinds.actions.get(record.action.kind)
    if (!provider?.stop) return
    for (const run of record.runs.filter((kept) => kept.outcome === 'running'))
      await provider
        .stop({ args: record.action, automation: record, run })
        .catch((error: unknown) => {
          host.notice(`Automation ${record.id}: ${String(error)}`)
        })
  }

  /** What `prepare` settles before the transaction: the kinds, and whatever needs the host to check. */
  async function prepare(args: Args): Promise<Prepared> {
    if (!operations.includes(args.operation as (typeof operations)[number]))
      throw new Error(`Unknown operation: ${args.operation}`)
    const prepared: Prepared = {}
    if (args.name !== undefined) prepared.name = required(args.name, 'name')
    if (args.trigger !== undefined) {
      const { spec, provider } = kindOf('trigger', kinds.triggers, args.trigger)
      prepared.trigger = spec
      await provider.verify?.(spec)
    }
    if (args.condition !== undefined) {
      if (args.condition === null) prepared.condition = undefined
      else {
        const { spec, provider } = kindOf('condition', kinds.conditions, args.condition)
        prepared.condition = spec
        await provider.verify?.(spec)
      }
    }
    if (args.action !== undefined) {
      const { spec, provider } = kindOf('action', kinds.actions, args.action)
      prepared.action = spec
      await provider.verify?.(spec)
    }
    if (args.operation === 'create') {
      if (!prepared.name) throw new Error('name is required')
      if (!prepared.trigger) throw new Error('trigger is required')
      if (!prepared.action) throw new Error('action is required')
      if (args.key !== undefined) prepared.key = required(args.key, 'key')
    }
    if (['update', 'pause', 'resume', 'run', 'runs', 'delete'].includes(args.operation))
      required(args.id, 'id')
    return prepared
  }

  async function change(
    tx: Tx,
    args: Args,
    prepared: Prepared,
    caller: number | undefined,
    ctx: Context,
    after: (() => Promise<void>)[],
  ): Promise<Change> {
    const state = await tx.doc(Automations)
    if (args.operation === 'list')
      return {
        result: Object.values(state.automations)
          .filter(usable)
          .map((record) => item(kinds, record)),
      }
    if (args.operation === 'create') {
      if (args.key !== undefined) {
        const made = Object.values(state.automations).find((record) => record.key === args.key)
        if (usable(made)) return { result: json(item(kinds, made)) }
      }
      const now = Date.now()
      const id = `A${state.next++}`
      const record: Automation = {
        id,
        name: prepared.name!,
        enabled: true,
        createdAt: now,
        updatedAt: now,
        trigger: prepared.trigger!,
        ...(prepared.condition ? { condition: prepared.condition } : {}),
        action: prepared.action!,
        fires: 0,
        runs: [],
        ...(prepared.key ? { key: prepared.key } : {}),
      }
      const provider = triggerOf(kinds, record.trigger.kind)
      if (provider.next && provider.next(record.trigger, now, now) === undefined)
        throw new Error('That time has passed; choose the next one')
      state.automations[id] = record
      // The document holds its own copy from the assignment on: the rest of the change reads it back.
      const live = state.automations[id]
      await arm(tx, live)
      await host.emit(tx, Created, { id, caller })
      return { result: json(item(kinds, live)) }
    }
    const id = required(args.id, 'id')
    const record = state.automations[id]
    if (!usable(record)) throw new Error(`Unknown automation: ${id}`)
    if (args.operation === 'runs') return { result: json(record.runs) }
    if (args.operation === 'delete') {
      const abort = record.scheduler
      const copy = json(item(kinds, record))
      delete state.automations[id]
      after.push(() => stopRuns(copy))
      return { result: { id }, ...(abort ? { abort } : {}) }
    }
    if (args.operation === 'pause') {
      record.enabled = false
      record.updatedAt = Date.now()
      const abort = record.scheduler
      delete record.scheduler
      delete record.nextAt
      const copy = json(item(kinds, record))
      after.push(() => stopRuns(copy))
      return { result: copy, ...(abort ? { abort } : {}) }
    }
    if (args.operation === 'resume') {
      const provider = triggerOf(kinds, record.trigger.kind)
      const previous = record.lastFireAt ?? record.createdAt
      if (provider.next && provider.next(record.trigger, Date.now(), previous) === undefined)
        throw new Error('That time has passed; update the trigger first')
      const abort = record.scheduler
      record.enabled = true
      record.updatedAt = Date.now()
      await arm(tx, record)
      return { result: json(item(kinds, record)), ...(abort ? { abort } : {}) }
    }
    if (args.operation === 'run') {
      if (missingKind(kinds, record)) throw new Error(`Unregistered ${missingKind(kinds, record)}`)
      const run = await fire(tx, record, Date.now(), '', ctx, after)
      return { result: json(run!) }
    }
    if (args.operation === 'update') {
      const previousTrigger = JSON.stringify(record.trigger)
      if (prepared.name) record.name = prepared.name
      if (prepared.trigger) record.trigger = prepared.trigger
      if (args.condition === null) delete record.condition
      else if (prepared.condition) record.condition = prepared.condition
      if (prepared.action) record.action = prepared.action
      if (prepared.key) record.key = prepared.key
      record.updatedAt = Date.now()
      if (JSON.stringify(record.trigger) !== previousTrigger) {
        const abort = record.scheduler
        await arm(tx, record)
        return { result: json(item(kinds, record)), ...(abort ? { abort } : {}) }
      }
      return { result: json(item(kinds, record)) }
    }
    throw new Error(`Unknown operation: ${args.operation}`)
  }

  /** Run the outside work a committed change asked for. */
  async function apply(receipt: { after?: (() => Promise<void>)[] }) {
    for (const work of receipt.after ?? []) await work()
  }

  /** The read operations: the registered kinds, or a trigger preview. No transaction, no receipt, no `verify`. */
  async function read(args: Args): Promise<JsonValue | undefined> {
    if (args.operation === 'kinds') return json(summaries(host, kinds))
    if (args.operation === 'describe') {
      const { spec } = kindOf('trigger', kinds.triggers, (args as { trigger?: unknown }).trigger)
      const provider = triggerOf(kinds, spec.kind)
      const description = provider.describe(spec)
      const next: number[] = []
      let time = Date.now()
      for (let i = 0; provider.next && i < 3; i++) {
        const at = provider.next(spec, time, time)
        if (at === undefined) break
        next.push(at)
        time = at
      }
      return { description, next }
    }
    return undefined
  }

  async function operate(args: Args, caller?: number): Promise<JsonValue> {
    const result = await read(args)
    if (result !== undefined) return result
    const prepared = await prepare(args)
    const after: (() => Promise<void>)[] = []
    const receipt = await host
      .harness()
      .commit(
        async (tx) => json(await change(tx, args, prepared, caller, BACKGROUND_CONTEXT, after)),
        BACKGROUND_CONTEXT,
      )
    for (const work of after) await work()
    return receipt.result
  }

  async function status(id: string): Promise<AutomationListItem> {
    const record = (await snapshot())?.automations[id]
    if (!usable(record)) throw new Error(`Unknown automation: ${id}`)
    return item(kinds, record)
  }

  /** The tail of one kept run's `output.log`: only a record and run the ledger holds reach a file. */
  async function tail(id: string, runId: string): Promise<string> {
    const record = (await snapshot())!.automations[id]
    if (!usable(record)) throw new Error(`Unknown automation: ${id}`)
    const run = record.runs.find((kept) => kept.id === runId)
    if (!run) throw new Error(`Unknown run: ${runId}`)
    return tailOutput(host, record.id, run.id)
  }

  return {
    kinds,
    Scheduler,
    fire,
    open,
    apply,
    prepare,
    change,
    read,
    operate,
    status,
    tail,
    armAll,
    stopRuns,
  }
}
export type { Automation }
