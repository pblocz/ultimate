/** A reload of the extension: the kinds registry outlives a load, so each load registers its own providers again. */
import { EventEmitter } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterEach, expect, it, vi } from 'vitest'
import type { Group } from '@ultimate/lib/process-group.ts'
import { spawnGroup } from '@ultimate/lib/process-group.ts'
import { AutomationsApi } from '../api.ts'
import { kindsOf } from '../registry.ts'
import { automationFolder, runFolder } from '../runner.ts'
import { text } from '../types.ts'
import { fixture, until } from './fixture.ts'

vi.mock('@ultimate/lib/process-group.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('@ultimate/lib/process-group.ts')>()
  return { ...original, spawnGroup: vi.fn<typeof spawnGroup>() }
})

afterEach(() => {
  vi.mocked(spawnGroup).mockReset()
})

/** A fake wrapper shell: it writes `7` to the run's `exit` file and then ends with shell code 0. */
function fakeShell() {
  const calls: Parameters<typeof spawnGroup>[2][] = []
  vi.mocked(spawnGroup).mockImplementation((_program, _args, options) => {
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
  const fired = await current.run(created.id)
  expect(fired.runs.at(-1)).toMatchObject({ outcome: 'done', output: 'kept' })
  expect(asked).toEqual([created.id])
  expect(ran).toEqual(['kept'])
  expect((await current.status(created.id)).words).toEqual({
    trigger: 'on the kept trigger',
    condition: 'always',
    action: 'records the fire',
  })
})
