/** Pause and delete over a command this server started: a fake live group, and no process started. */
import { EventEmitter } from 'node:events'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { setImmediate as yieldIO } from 'node:timers/promises'
import { afterEach, expect, it, vi } from 'vitest'
import type { Group } from '@ultimate/lib/process-group.ts'
import * as groups from '@ultimate/lib/process-group.ts'
import { runFolder } from '../runner.ts'
import type { Automation } from '../types.ts'
import { fixture, until } from './fixture.ts'

vi.mock('@ultimate/lib/process-group.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('@ultimate/lib/process-group.ts')>()
  return {
    ...original,
    spawnGroup: vi.fn<typeof groups.spawnGroup>(),
    spawnOutputGroup: vi.fn<typeof groups.spawnOutputGroup>(),
    stopGroup: vi.fn<typeof groups.stopGroup>(),
    stopTree: vi.fn<typeof groups.stopTree>(),
    groupAlive: vi.fn<typeof groups.groupAlive>(() => true),
  }
})

afterEach(() => {
  vi.resetAllMocks()
})

it('stops a command this server started on pause and on delete', async () => {
  const stops: { pid: number; pidFile?: string; leader?: unknown }[] = []
  const spawn = (pid: number) => {
    const child = Object.assign(new EventEmitter(), {
      pid,
      stdout: new PassThrough(),
      stderr: new PassThrough(),
      exitCode: null as number | null,
      signalCode: null as NodeJS.Signals | null,
    })
    const group: Group = {
      child: child as unknown as Group['child'],
      ended: Promise.resolve(true),
      closed: Promise.resolve(),
    }
    vi.mocked(groups.spawnGroup).mockReturnValue(group)
    vi.mocked(groups.spawnOutputGroup).mockReturnValue(group)
    const stop = async (
      target: number,
      options?: { pidFile?: string; leader?: unknown },
    ) => {
      stops.push({ pid: target, ...options })
      child.exitCode = 0
      child.emit('exit', 0, null)
      return true
    }
    vi.mocked(groups.stopGroup).mockImplementation(async (target, options) => {
      await stop(target, options)
    })
    vi.mocked(groups.stopTree).mockImplementation(stop)
  }
  const f = await fixture()
  const create = async (name: string, command: string) =>
    (await f.action('create', {
      name,
      trigger: { kind: 'schedule', every: '1d' },
      action: { kind: 'script', command },
    })) as Automation
  // Pause stops the live group and records why the run ended.
  const paused = await create('Paused', 'echo paused')
  spawn(4321)
  await f.action('run', { id: paused.id })
  const pausedRun = (await f.records()).find((record) => record.id === paused.id)!.runs.at(-1)!
  await f.action('pause', { id: paused.id })
  await until(
    async () =>
      (await f.records()).find((record) => record.id === paused.id)!.runs.at(-1)?.outcome !==
      'running',
  )
  expect(stops).toHaveLength(1)
  expect(stops[0]).toMatchObject({
    pid: 4321,
    leader: expect.anything(),
    pidFile: join(runFolder(f.host, paused.id, pausedRun.id), 'pid'),
  })
  expect(
    (await f.records()).find((record) => record.id === paused.id)!.runs.at(-1),
  ).toMatchObject({ outcome: 'failed', reason: 'stopped' })
  // A stopped command records no exit code of its own shell.
  for (let index = 0; index < 5; index++) await yieldIO()
  expect(existsSync(join(runFolder(f.host, paused.id, pausedRun.id), 'exit'))).toBe(false)
  // Delete stops the live group and removes the record.
  const deleted = await create('Deleted', 'echo deleted')
  spawn(4322)
  await f.action('run', { id: deleted.id })
  await f.action('delete', { id: deleted.id })
  await until(async () => stops.some((stop) => stop.pid === 4322))
  expect(stops.some((stop) => stop.pid === 4322)).toBe(true)
  expect((await f.records()).map((record) => record.id)).toEqual([paused.id])
})
