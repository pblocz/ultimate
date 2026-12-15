/** A reload of the extension: the kinds registry outlives a load, so each load registers its own providers again. */
import { EventEmitter } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterEach, expect, it, vi } from 'vitest'
import type { ConversationId } from '@earendil-works/pi-durable'
import type { Group } from '@ultimate/lib/process-group.ts'
import { spawnOutputGroup } from '@ultimate/lib/process-group.ts'
import { context } from '@ultimate/server/harness.ts'
import { AutomationsApi } from '../api.ts'
import { kindsOf } from '../registry.ts'
import { automationFolder, runFolder } from '../runner.ts'
import { text } from '../types.ts'
import type { TriggerProvider } from '../types.ts'
import { fixture, until } from './fixture.ts'
import type { Fixture } from './fixture.ts'

vi.mock('@ultimate/lib/process-group.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('@ultimate/lib/process-group.ts')>()
  return { ...original, spawnOutputGroup: vi.fn<typeof spawnOutputGroup>() }
})

afterEach(() => {
  vi.mocked(spawnOutputGroup).mockReset()
})

/** A conversation a wake action can reach: ownerless, so nothing else reads its inputs. */
const scratch = async (f: Fixture) =>
  (await f.opened.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)).id
/** The inputs an automation left in a conversation, as a test reads them. */
const fired = async (f: Fixture, id: number) => {
  const conversation = (await f.opened.harness.conversation(id as ConversationId, context))!
  return (await conversation.context(context)).entries.filter(
    (entry) => entry.kind === 'automations.fired',
  )
}

/** A fake wrapper shell: it writes `7` to the run's `exit` file and then ends with shell code 0. */
function fakeShell() {
  const calls: Parameters<typeof spawnOutputGroup>[2][] = []
  vi.mocked(spawnOutputGroup).mockImplementation((_program, _args, options) => {
    calls.push(options)
    const child = Object.assign(new EventEmitter(), {
      pid: undefined as number | undefined,
      stdout: new PassThrough(),
      stderr: new PassThrough(),
    })
    const group: Group = {
      child: child as unknown as Group['child'],
      ended: Promise.resolve(true),
      closed: Promise.resolve(),
    }
    queueMicrotask(() => {
      void writeFile(join(dirname(options.pidFile!), 'exit'), '7')
        .then(() => child.emit('exit', 0, null))
        .catch(() => undefined)
    })
    return group
  })
  return calls
}

it('replaces the built-in kinds a closed load registered with the providers of the new load', async () => {
  const f = await fixture()
  const calls = fakeShell()
  const service = f.host.want(AutomationsApi)!
  const created = await service.create({
    name: 'Exit code',
    trigger: { kind: 'schedule', every: '1h' },
    action: { kind: 'script', command: 'exit 7' },
  })
  await f.first.close()
  const kinds = kindsOf(f.host)
  expect.soft(kinds.changed).toBeUndefined()
  expect
    .soft({
      triggers: [...kinds.triggers.keys()],
      conditions: [...kinds.conditions.keys()],
      actions: [...kinds.actions.keys()],
    })
    .toEqual({ triggers: [], conditions: [], actions: [] })

  const reloaded = f.reload()
  await reloaded.open()
  expect(reloaded.host.home).not.toBe(f.host.home)
  const current = reloaded.host.want(AutomationsApi)!
  await current.run(created.id)
  await until(async () => (await current.status(created.id)).runs[0]?.outcome === 'done')
  expect(calls).toHaveLength(1)
  expect.soft(calls[0].pidFile).toBe(join(runFolder(reloaded.host, created.id, 'R1'), 'pid'))
  expect.soft(calls[0].cwd).toBe(automationFolder(reloaded.host, created.id))
  expect((await current.status(created.id)).runs[0]).toMatchObject({
    outcome: 'done',
    exitCode: 7,
  })
})

it('replaces the built-in kinds left in the registry by the version before the fix', async () => {
  const f = await fixture()
  const calls = fakeShell()
  const service = f.host.want(AutomationsApi)!
  service.registerTrigger('kept-trigger', {
    label: 'Kept trigger',
    help: 'Registered by another extension.',
    fields: [],
    check: () => ({}),
    describe: () => 'on the kept trigger',
  })
  const created = await service.create({
    name: 'Exit code',
    trigger: { kind: 'schedule', every: '1h' },
    action: { kind: 'script', command: 'exit 7' },
  })
  await f.first.close()
  const kinds = kindsOf(f.host)
  // What the version before the fix left in the shared registry: its built-ins, with no cleanup.
  const stale = {
    label: 'Stale',
    help: 'Left by the version before the fix.',
    fields: [],
    check: () => ({}),
    describe: () => 'stale',
  }
  const staleAction = { ...stale, fire: async () => ({ outcome: 'done' as const }) }
  kinds.triggers.set('schedule', stale)
  kinds.triggers.set('event', stale)
  kinds.conditions.set('rate', stale)
  kinds.actions.set('wake', staleAction)
  kinds.actions.set('conversation', staleAction)
  kinds.actions.set('script', staleAction)
  const reloaded = f.reload()
  await reloaded.open()
  expect([...kinds.triggers.values()]).not.toContain(stale)
  expect([...kinds.actions.values()]).not.toContain(staleAction)
  expect(kinds.triggers.has('kept-trigger')).toBe(true)
  const current = reloaded.host.want(AutomationsApi)!
  await current.run(created.id)
  await until(async () => (await current.status(created.id)).runs[0]?.outcome === 'done')
  expect(calls).toHaveLength(1)
  expect(calls[0].pidFile).toBe(join(runFolder(reloaded.host, created.id, 'R1'), 'pid'))
})

it('keeps arming records whose kind registers after an unopened replacement closes', async () => {
  const f = await fixture()
  const service = f.host.want(AutomationsApi)!
  const target = await scratch(f)
  const tick = (): TriggerProvider => ({
    label: 'Tick',
    help: 'Fires a second later.',
    fields: [],
    check: () => ({}),
    describe: () => 'on a tick',
    next: (_args, after) => after + 1_000,
  })
  const remove = service.registerTrigger('later', tick())
  await f.action('create', {
    name: 'Later',
    trigger: { kind: 'later' },
    action: { kind: 'wake', to: [`#${target}`] },
  })
  // The kind is removed, and the due record loses its scheduler and waits for the kind to arrive again.
  remove()
  await vi.advanceTimersByTimeAsync(2_000)
  expect((await f.records())[0].runs).toEqual([])
  // A replacement that fails before it opens closes while the active load stays.
  const replacement = f.reload()
  await replacement.close()
  expect(kindsOf(f.host).changed).toBeDefined()
  service.registerTrigger('later', tick())
  await until(async () => (await fired(f, target)).length === 1)
  expect(await fired(f, target)).toHaveLength(1)
})

it('reserves the built-in kind names when another extension registered one', async () => {
  const f = await fixture()
  const calls = fakeShell()
  const service = f.host.want(AutomationsApi)!
  let otherRan = false
  await f.first.close()
  const kinds = kindsOf(f.host)
  const other = {
    label: 'Other script',
    help: 'Registered by another extension under a built-in name.',
    fields: [],
    check: () => ({}),
    describe: () => 'other script',
    fire: async () => {
      otherRan = true
      return { outcome: 'done' as const }
    },
  }
  service.registerAction('script', other)
  // The built-in names are reserved in their own group only: a trigger named `script` is another kind.
  const otherTrigger = {
    label: 'Script trigger',
    help: 'Uses a built-in action name as a trigger.',
    fields: [],
    check: () => ({}),
    describe: () => 'on the script trigger',
  }
  service.registerTrigger('script', otherTrigger)
  service.registerTrigger('other-trigger', {
    label: 'Other trigger',
    help: 'Uses another name.',
    fields: [],
    check: () => ({}),
    describe: () => 'on the other trigger',
  })
  const reloaded = f.reload()
  await reloaded.open()
  expect(kinds.actions.get('script')).not.toBe(other)
  expect(kinds.triggers.get('script')).toBe(otherTrigger)
  expect(kinds.triggers.has('other-trigger')).toBe(true)
  const current = reloaded.host.want(AutomationsApi)!
  const created = await current.create({
    name: 'Exit code',
    trigger: { kind: 'schedule', every: '1h' },
    action: { kind: 'script', command: 'exit 7' },
  })
  await current.run(created.id)
  await until(async () => (await current.status(created.id)).runs[0]?.outcome === 'done')
  expect(otherRan).toBe(false)
  expect(calls).toHaveLength(1)
  expect(calls[0].pidFile).toBe(join(runFolder(reloaded.host, created.id, 'R1'), 'pid'))
})

it('keeps the kinds another extension registered when the automations extension loads again', async () => {
  const f = await fixture()
  const service = f.host.want(AutomationsApi)!
  const asked: string[] = []
  const ran: string[] = []
  service.registerTrigger('kept-trigger', {
    label: 'Kept trigger',
    help: 'Waits for the test.',
    fields: [],
    check: () => ({}),
    describe: () => 'on the kept trigger',
  })
  service.registerCondition('kept-condition', {
    label: 'Kept condition',
    help: 'Agrees with every fire.',
    fields: [],
    check: () => ({}),
    describe: () => 'always',
    refuse: ({ automation }) => {
      asked.push(automation.id)
      return undefined
    },
  })
  service.registerAction('kept-action', {
    label: 'Kept action',
    help: 'Records the fire.',
    fields: [],
    check: (args) => args,
    describe: () => 'records the fire',
    fire: async ({ args }) => {
      const note = text(args.note)
      ran.push(note)
      return { outcome: 'done', output: note }
    },
  })
  const created = await service.create({
    name: 'Kept kinds',
    trigger: { kind: 'kept-trigger' },
    condition: { kind: 'kept-condition' },
    action: { kind: 'kept-action', note: 'kept' },
  })
  await f.first.close()
  const reloaded = f.reload()
  await reloaded.open()
  const kinds = kindsOf(f.host)
  expect([...kinds.triggers.keys()]).toEqual(
    expect.arrayContaining(['kept-trigger', 'schedule', 'event']),
  )
  expect([...kinds.conditions.keys()]).toEqual(expect.arrayContaining(['kept-condition', 'rate']))
  expect([...kinds.actions.keys()]).toEqual(
    expect.arrayContaining(['kept-action', 'wake', 'conversation', 'script']),
  )
  const current = reloaded.host.want(AutomationsApi)!
  const result = await current.run(created.id)
  expect(result.runs.at(-1)).toMatchObject({ outcome: 'done', output: 'kept' })
  expect(asked).toEqual([created.id])
  expect(ran).toEqual(['kept'])
  expect((await current.status(created.id)).words).toEqual({
    trigger: 'on the kept trigger',
    condition: 'always',
    action: 'records the fire',
  })
})
