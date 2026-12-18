/** The live output read, and the tail a stopped or exit-less command keeps in its record. */
import { EventEmitter } from 'node:events'
import { existsSync, writeFileSync } from 'node:fs'
import { appendFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { expect, it } from 'vitest'
import type { Group } from '@ultimate/lib/process-group.ts'
import { context } from '@ultimate/server/harness.ts'
import { Automations } from '../ledger.ts'
import { NO_EXIT, automationFolder, runFolder } from '../runner.ts'
import type { Runner } from '../runner.ts'
import { actions, pollActions } from '../server.ts'
import type { Automation } from '../types.ts'
import { fakeClock, fixture, until } from './fixture.ts'
import type { Fixture } from './fixture.ts'

/** Store one automation with a run still marked running, and create its run folder. */
async function stored(f: Fixture, id: string, runId: string) {
  await f.opened.harness.commit(async (tx) => {
    const ledger = await tx.doc(Automations)
    ledger.automations[id] = {
      id,
      name: `Command ${id}`,
      enabled: false,
      createdAt: 1_000,
      updatedAt: 1_000,
      trigger: { kind: 'schedule', every: '1d' },
      action: { kind: 'script', command: 'the command' },
      fires: 1,
      runs: [{ id: runId, firedAt: 1_000, outcome: 'running' }],
    }
  }, context)
  await mkdir(runFolder(f.host, id, runId), { recursive: true })
}

const runOf = async (f: Fixture, id: string) =>
  (await f.records()).find((record) => record.id === id)!.runs.at(-1)!

it('reads the current tail of a running log and sees lines added after it', async () => {
  const f = await fixture()
  await stored(f, 'A1', 'R1')
  const folder = runFolder(f.host, 'A1', 'R1')
  // A missing or empty log reads as empty text.
  expect(await f.action('output', { id: 'A1', run: 'R1' })).toBe('')
  await writeFile(join(folder, 'output.log'), '')
  expect(await f.action('output', { id: 'A1', run: 'R1' })).toBe('')
  await writeFile(join(folder, 'output.log'), 'first line\n')
  expect(await f.action('output', { id: 'A1', run: 'R1' })).toBe('first line\n')
  // No exit file: the read works while the command still runs.
  expect(existsSync(join(folder, 'exit'))).toBe(false)
  await appendFile(join(folder, 'output.log'), 'second line\n')
  expect(await f.action('output', { id: 'A1', run: 'R1' })).toBe('first line\nsecond line\n')
})

it('bounds the read to the last 2000 lines and 256 KiB and keeps the last line', async () => {
  const f = await fixture()
  await stored(f, 'A1', 'R1')
  const folder = runFolder(f.host, 'A1', 'R1')
  const lines = Array.from(
    { length: 2001 },
    (_, index) => `line ${String(index + 1).padStart(4, '0')}`,
  )
  await writeFile(join(folder, 'output.log'), lines.join('\n'))
  const tail = (await f.action('output', { id: 'A1', run: 'R1' })) as string
  expect(tail.split('\n')).toHaveLength(2000)
  expect(tail.startsWith('line 0002')).toBe(true)
  expect(tail.endsWith('line 2001')).toBe(true)
  // The same log ending with a newline keeps 2000 lines and its newline.
  await writeFile(join(folder, 'output.log'), `${lines.join('\n')}\n`)
  const ending = (await f.action('output', { id: 'A1', run: 'R1' })) as string
  expect(ending).toBe(`${lines.slice(1).join('\n')}\n`)
  // A single long line larger than 256 KiB keeps the last 256 KiB, including the last line.
  await writeFile(join(folder, 'output.log'), `${'x'.repeat(300 * 1024)}\nlast line\n`)
  const big = (await f.action('output', { id: 'A1', run: 'R1' })) as string
  expect(Buffer.byteLength(big)).toBe(256 * 1024)
  expect(big.endsWith('last line\n')).toBe(true)
})

it('refuses an automation or run the ledger does not hold, including a path-like run id', async () => {
  const f = await fixture()
  await stored(f, 'A1', 'R1')
  await writeFile(join(runFolder(f.host, 'A1', 'R1'), 'output.log'), 'known\n')
  // A file at the path a traversal would reach is never read.
  await mkdir(join(automationFolder(f.host, 'A1'), 'x'), { recursive: true })
  await writeFile(join(automationFolder(f.host, 'A1'), 'x', 'output.log'), 'secret path\n')
  await expect(f.action('output', { id: 'missing', run: 'R1' })).rejects.toThrow(
    /^Unknown automation: missing$/,
  )
  await expect(f.action('output', {})).rejects.toThrow(/^Unknown automation: $/)
  await expect(f.action('output', { id: 'A1', run: 'R2' })).rejects.toThrow(/^Unknown run: R2$/)
  await expect(f.action('output', { id: 'A1' })).rejects.toThrow(/^Unknown run: $/)
  await expect(f.action('output', { id: 'A1', run: '../x' })).rejects.toThrow(
    /^Unknown run: \.\.\/x$/,
  )
})

it('marks the output read as polled and registers its server action', () => {
  expect(pollActions).toEqual(['list', 'kinds', 'output'])
  expect(actions.output.ref).toMatchObject({ extension: 'automations', name: 'output' })
})

it('keeps the tail of output.log when pause stops a live command or an adopted one', async () => {
  // A command this server started.
  const child = Object.assign(new EventEmitter(), {
    pid: 4321,
    stdout: new PassThrough(),
    stderr: new PassThrough(),
  })
  const group: Group = {
    child: child as unknown as Group['child'],
    ended: Promise.resolve(true),
    closed: Promise.resolve(),
  }
  const launcher: Runner = {
    launch: (input) => {
      writeFileSync(input.stdout, 'live output before stop\n')
      return group
    },
    stop: async () => true,
    identify: () => undefined,
    clock: fakeClock,
  }
  const live = await fixture({ resources: { 'automations.runner': launcher } })
  const created = (await live.action('create', {
    name: 'Live',
    trigger: { kind: 'schedule', every: '1d' },
    action: { kind: 'script', command: 'the command' },
  })) as Automation
  await live.action('run', { id: created.id })
  await live.action('pause', { id: created.id })
  await until(async () => (await runOf(live, created.id)).outcome !== 'running')
  expect(await runOf(live, created.id)).toMatchObject({
    outcome: 'failed',
    reason: 'stopped',
    output: 'live output before stop\n',
  })
  expect((await runOf(live, created.id)).exitCode).toBeUndefined()

  // A command this server adopted.
  const stopped: number[] = []
  const adoptedRunner: Runner = {
    launch: () => {
      throw new Error('an adopted run must not start a command')
    },
    stop: async (pid) => {
      stopped.push(pid)
      return true
    },
    identify: () => 'boot:1',
    clock: fakeClock,
  }
  const adopted = await fixture({ resources: { 'automations.runner': adoptedRunner } })
  await stored(adopted, 'A1', 'R1')
  const folder = runFolder(adopted.host, 'A1', 'R1')
  await writeFile(join(folder, 'output.log'), 'adopted output before stop\n')
  await writeFile(join(folder, 'pid'), '999999\n')
  await writeFile(join(folder, 'pid.start'), 'boot:1\n')
  await adopted.action('pause', { id: 'A1' })
  await until(async () => (await runOf(adopted, 'A1')).outcome !== 'running')
  expect(await runOf(adopted, 'A1')).toMatchObject({
    outcome: 'failed',
    reason: 'stopped',
    output: 'adopted output before stop\n',
  })
  expect((await runOf(adopted, 'A1')).exitCode).toBeUndefined()
  expect(stopped).toEqual([999999])
})

it('keeps the tail of output.log when a command ends without an exit code', async () => {
  // A live command whose shell ends without a code.
  const child = Object.assign(new EventEmitter(), {
    pid: 4321,
    stdout: new PassThrough(),
    stderr: new PassThrough(),
  })
  const group: Group = {
    child: child as unknown as Group['child'],
    ended: Promise.resolve(true),
    closed: Promise.resolve(),
  }
  const launcher: Runner = {
    launch: (input) => {
      writeFileSync(input.stdout, 'live without exit\n')
      queueMicrotask(() => child.emit('exit', null, null))
      return group
    },
    stop: async () => false,
    identify: () => undefined,
    clock: fakeClock,
  }
  const live = await fixture({ resources: { 'automations.runner': launcher } })
  const created = (await live.action('create', {
    name: 'No exit',
    trigger: { kind: 'schedule', every: '1d' },
    action: { kind: 'script', command: 'the command' },
  })) as Automation
  await live.action('run', { id: created.id })
  await until(async () => (await runOf(live, created.id)).outcome !== 'running')
  expect(await runOf(live, created.id)).toMatchObject({
    outcome: 'failed',
    reason: NO_EXIT,
    output: 'live without exit\n',
  })
  expect((await runOf(live, created.id)).exitCode).toBeUndefined()

  // A process already gone when the server opens.
  const gone = await fixture({
    resources: {
      'automations.runner': {
        launch: () => {
          throw new Error('recovery must not start a command')
        },
        stop: async () => false,
        identify: () => undefined,
        clock: fakeClock,
      } satisfies Runner,
    },
  })
  await stored(gone, 'A1', 'R1')
  await writeFile(join(runFolder(gone.host, 'A1', 'R1'), 'output.log'), 'gone output\n')
  await writeFile(join(runFolder(gone.host, 'A1', 'R1'), 'pid'), '999999\n')
  await writeFile(join(runFolder(gone.host, 'A1', 'R1'), 'pid.start'), 'boot:1\n')
  await gone.reopen()
  expect(await runOf(gone, 'A1')).toMatchObject({
    outcome: 'failed',
    reason: NO_EXIT,
    output: 'gone output\n',
  })
  expect((await runOf(gone, 'A1')).exitCode).toBeUndefined()

  // A running process adopted at open that disappears before writing an exit code.
  let alive = true
  const adopted = await fixture({
    resources: {
      'automations.runner': {
        launch: () => {
          throw new Error('an adopted run must not start a command')
        },
        stop: async () => false,
        identify: () => (alive ? 'boot:1' : undefined),
        clock: fakeClock,
      } satisfies Runner,
    },
  })
  await stored(adopted, 'A1', 'R1')
  await writeFile(join(runFolder(adopted.host, 'A1', 'R1'), 'output.log'), 'adopted output\n')
  await writeFile(join(runFolder(adopted.host, 'A1', 'R1'), 'pid'), '999999\n')
  await writeFile(join(runFolder(adopted.host, 'A1', 'R1'), 'pid.start'), 'boot:1\n')
  await adopted.reopen()
  expect((await runOf(adopted, 'A1')).outcome).toBe('running')
  alive = false
  await until(async () => (await runOf(adopted, 'A1')).outcome !== 'running')
  expect(await runOf(adopted, 'A1')).toMatchObject({
    outcome: 'failed',
    reason: NO_EXIT,
    output: 'adopted output\n',
  })
  expect((await runOf(adopted, 'A1')).exitCode).toBeUndefined()
})
