/** A restart over a `script` run: adopt a command still going, settle one that ended, stop one on pause or delete. */
import { writeFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setImmediate as yieldIO } from 'node:timers/promises'
import { expect, it, vi } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { Automations, settleRun } from '../ledger.ts'
import { runFolder } from '../runner.ts'
import type { Runner } from '../runner.ts'
import { fakeClock, fixture, until } from './fixture.ts'
import type { Fixture } from './fixture.ts'

/** The reason the runner gives a command that ended without writing an exit code. */
const NO_EXIT = 'the command ended without an exit code'

/** A fake process launcher: pids the test declares alive, and the starts and stops it was asked for. */
function fakeRunner(options: { identify?: (pid: number) => string | undefined } = {}) {
  const alive = new Map<number, string>()
  const launched: unknown[] = []
  const stopped: { pid: number; pidFile?: string; marker?: string }[] = []
  let identifies = 0
  let sleeps = 0
  const runner: Runner = {
    launch(input) {
      launched.push(input)
      throw new Error('The runner must not start a command here')
    },
    async stop(pid, stopOptions) {
      stopped.push({ pid, pidFile: stopOptions.pidFile, marker: stopOptions.marker })
      alive.delete(pid)
      return true
    },
    identify(pid) {
      identifies++
      return options.identify ? options.identify(pid) : alive.get(pid)
    },
    clock: {
      sleep: (ms) => {
        sleeps++
        return fakeClock.sleep(ms)
      },
    },
  }
  return {
    runner,
    alive,
    launched,
    stopped,
    identifies: () => identifies,
    sleeps: () => sleeps,
  }
}

/** Store one automation with a run still marked running, as a server that died mid-command leaves it. */
async function stored(f: Fixture, id: string, runId: string, at: number) {
  await f.opened.harness.commit(async (tx) => {
    const ledger = await tx.doc(Automations)
    ledger.automations[id] = {
      id,
      name: `Command ${id}`,
      enabled: false,
      createdAt: at,
      updatedAt: at,
      trigger: { kind: 'schedule', every: '1d' },
      action: { kind: 'script', command: 'the command' },
      fires: 1,
      runs: [{ id: runId, firedAt: at, outcome: 'running' }],
    }
  }, context)
  await mkdir(runFolder(f.host, id, runId), { recursive: true })
}

/** The pid and start time of the command the fake process table knows. */
async function pidFiles(f: Fixture, id: string, runId: string, pid: number, start: string) {
  const folder = runFolder(f.host, id, runId)
  await writeFile(join(folder, 'pid'), `${pid}\n`)
  await writeFile(join(folder, 'pid.start'), `${start}\n`)
}

it('adopts a command still running after a restart and records its real end', async () => {
  const fake = fakeRunner()
  fake.alive.set(999_999, 'boot:7')
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await pidFiles(f, 'A1', 'R1', 999_999, 'boot:7')
  await f.reopen()
  expect((await f.records())[0].runs[0]).toMatchObject({ id: 'R1', outcome: 'running' })
  expect(fake.launched).toEqual([])
  expect(fake.stopped).toEqual([])
  // The watcher of this server holds its run while it sleeps on the clock.
  await until(() => fake.sleeps() >= 1)
  // A second start adopts it again in place of the first watcher, and starts and stops nothing.
  await f.reopen()
  expect((await f.records())[0].runs[0]).toMatchObject({ id: 'R1', outcome: 'running' })
  expect(fake.launched).toEqual([])
  expect(fake.stopped).toEqual([])
  // The command writes its exit code and its output: the adopted run settles with both.
  const folder = runFolder(f.host, 'A1', 'R1')
  await writeFile(join(folder, 'output.log'), 'the output\n')
  await writeFile(join(folder, 'exit'), '5')
  fake.alive.delete(999_999)
  await until(async () => (await f.records())[0].runs[0].outcome === 'done')
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'done', exitCode: 5 })
  expect((await f.records())[0].runs[0].output).toContain('the output')
  expect(fake.launched).toEqual([])
  expect(fake.stopped).toEqual([])
})

it('keeps the exit code and output of a command that ended before the restart, and starts nothing', async () => {
  const fake = fakeRunner()
  // The pid file still names a live process, but the exit file says the command ended: nothing is adopted again.
  fake.alive.set(999_999, 'boot:1')
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await pidFiles(f, 'A1', 'R1', 999_999, 'boot:1')
  const folder = runFolder(f.host, 'A1', 'R1')
  await writeFile(join(folder, 'output.log'), 'done before\n')
  await writeFile(join(folder, 'exit'), '4')
  await f.reopen()
  const run = (await f.records())[0].runs[0]
  expect(run).toMatchObject({ outcome: 'done', exitCode: 4 })
  expect(run.output).toContain('done before')
  expect(run.reason).toBeUndefined()
  expect(fake.launched).toEqual([])
  expect(fake.stopped).toEqual([])
})

it('adopts a command whose recorded start time matches, even when its group has emptied', async () => {
  const fake = fakeRunner({ identify: () => 'boot:1' })
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await pidFiles(f, 'A1', 'R1', 999_999, 'boot:1')
  await f.reopen()
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'running' })
  const folder = runFolder(f.host, 'A1', 'R1')
  await writeFile(join(folder, 'exit'), '6')
  await until(async () => (await f.records())[0].runs[0].outcome === 'done')
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'done', exitCode: 6 })
})

it('does not adopt a command with no recorded start time', async () => {
  const fake = fakeRunner()
  fake.alive.set(999_999, 'boot:1')
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await writeFile(join(runFolder(f.host, 'A1', 'R1'), 'pid'), '999999\n')
  await f.reopen()
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'failed', reason: NO_EXIT })
  expect(fake.launched).toEqual([])
  expect(fake.stopped).toEqual([])
})

it('settles a run whose command is gone once that is known, and takes a late exit file', async () => {
  // A pid the process table does not know: failed, and nothing is signalled.
  const gone = fakeRunner()
  const one = await fixture({ resources: { 'automations.runner': gone.runner } })
  await stored(one, 'A1', 'R1', 1_000)
  await pidFiles(one, 'A1', 'R1', 999_999, 'boot:1')
  await one.reopen()
  expect((await one.records())[0].runs[0]).toMatchObject({ outcome: 'failed', reason: NO_EXIT })
  expect(gone.stopped).toEqual([])
  // A pid another process holds now (its start time differs): the same, and nothing is signalled.
  const reused = fakeRunner()
  reused.alive.set(999_999, 'boot:2')
  const two = await fixture({ resources: { 'automations.runner': reused.runner } })
  await stored(two, 'A1', 'R1', 1_000)
  await pidFiles(two, 'A1', 'R1', 999_999, 'boot:1')
  await two.reopen()
  expect((await two.records())[0].runs[0]).toMatchObject({ outcome: 'failed', reason: NO_EXIT })
  expect(reused.stopped).toEqual([])
  // No pid file at all: the command is gone, and nothing is signalled.
  const missing = fakeRunner()
  const none = await fixture({ resources: { 'automations.runner': missing.runner } })
  await stored(none, 'A1', 'R1', 1_000)
  await none.reopen()
  expect((await none.records())[0].runs[0]).toMatchObject({ outcome: 'failed', reason: NO_EXIT })
  expect(missing.stopped).toEqual([])
  // No start file: a known pid with no living group, or a living group with no known pid, is not adopted.
  const quiet = fakeRunner({ identify: () => 'boot:1' })
  const three = await fixture({ resources: { 'automations.runner': quiet.runner } })
  await stored(three, 'A1', 'R1', 1_000)
  await writeFile(join(runFolder(three.host, 'A1', 'R1'), 'pid'), '999999\n')
  await three.reopen()
  expect((await three.records())[0].runs[0]).toMatchObject({ outcome: 'failed', reason: NO_EXIT })
  expect(quiet.stopped).toEqual([])
  const unknown = fakeRunner({ identify: () => undefined })
  unknown.alive.set(999_999, 'boot:1')
  const four = await fixture({ resources: { 'automations.runner': unknown.runner } })
  await stored(four, 'A1', 'R1', 1_000)
  await writeFile(join(runFolder(four.host, 'A1', 'R1'), 'pid'), '999999\n')
  await four.reopen()
  expect((await four.records())[0].runs[0]).toMatchObject({ outcome: 'failed', reason: NO_EXIT })
  expect(unknown.stopped).toEqual([])
  // The command writes its exit code after the liveness check: its own code stands.
  let late: Fixture | undefined
  const racy = fakeRunner({
    identify: (pid) => {
      if (late && pid === 999_999)
        writeFileSync(join(runFolder(late.host, 'A1', 'R1'), 'exit'), '7')
      return undefined
    },
  })
  const five = await fixture({ resources: { 'automations.runner': racy.runner } })
  late = five
  await stored(five, 'A1', 'R1', 1_000)
  await pidFiles(five, 'A1', 'R1', 999_999, 'boot:1')
  await five.reopen()
  expect((await five.records())[0].runs[0]).toMatchObject({ outcome: 'done', exitCode: 7 })
  expect(racy.stopped).toEqual([])
})

it('settles an adopted run failed when its command ends without an exit file', async () => {
  const fake = fakeRunner()
  fake.alive.set(999_999, 'boot:1')
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await pidFiles(f, 'A1', 'R1', 999_999, 'boot:1')
  await f.reopen()
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'running' })
  fake.alive.delete(999_999)
  await until(async () => (await f.records())[0].runs[0].outcome !== 'running')
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'failed', reason: NO_EXIT })
  expect(fake.stopped).toEqual([])
})

it('keeps the exit code a command wrote while its run was being watched', async () => {
  let calls = 0
  let target: Fixture | undefined
  const fake = fakeRunner({
    identify: (pid) => {
      calls++
      if (calls === 1) return 'boot:1'
      if (target && pid === 999_999)
        writeFileSync(join(runFolder(target.host, 'A1', 'R1'), 'exit'), '9')
      return undefined
    },
  })
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  target = f
  await stored(f, 'A1', 'R1', 1_000)
  await pidFiles(f, 'A1', 'R1', 999_999, 'boot:1')
  await f.reopen()
  await until(async () => (await f.records())[0].runs[0].outcome === 'done')
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'done', exitCode: 9 })
  expect(fake.stopped).toEqual([])
})

it('keeps the first end result of a run and ignores a later settle', async () => {
  const f = await fixture()
  await stored(f, 'A1', 'R1', 1_000)
  const host = f.host as unknown as ExtensionHost
  await settleRun(host, 'A1', 'R1', { outcome: 'failed', reason: 'stopped' })
  await settleRun(host, 'A1', 'R1', { outcome: 'done', exitCode: 4 })
  const run = (await f.records())[0].runs[0]
  expect(run).toMatchObject({ outcome: 'failed', reason: 'stopped' })
  expect(run.exitCode).toBeUndefined()
})

it('stops an adopted run on pause and on delete', async () => {
  const fake = fakeRunner()
  fake.alive.set(111_111, 'boot:1')
  fake.alive.set(222_222, 'boot:1')
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await stored(f, 'A2', 'R1', 2_000)
  await pidFiles(f, 'A1', 'R1', 111_111, 'boot:1')
  await pidFiles(f, 'A2', 'R1', 222_222, 'boot:1')
  await f.reopen()
  // Pause stops the adopted command and records why the run ended.
  await f.action('pause', { id: 'A1' })
  expect(fake.stopped).toContainEqual({
    pid: 111_111,
    pidFile: join(runFolder(f.host, 'A1', 'R1'), 'pid'),
    marker: join(runFolder(f.host, 'A1', 'R1'), 'owner'),
  })
  expect((await f.records()).find((record) => record.id === 'A1')!.runs[0]).toMatchObject({
    outcome: 'failed',
    reason: 'stopped',
  })
  // Delete stops the adopted command and removes the record.
  await f.action('delete', { id: 'A2' })
  expect(fake.stopped).toContainEqual({
    pid: 222_222,
    pidFile: join(runFolder(f.host, 'A2', 'R1'), 'pid'),
    marker: join(runFolder(f.host, 'A2', 'R1'), 'owner'),
  })
  expect((await f.records()).map((record) => record.id)).toEqual(['A1'])
})

it('records a stopped adopted run as stopped even when its command wrote its exit code', async () => {
  let target: Fixture | undefined
  const fake = fakeRunner()
  fake.alive.set(999_999, 'boot:1')
  fake.runner.stop = async (pid, stopOptions) => {
    fake.stopped.push({ pid, pidFile: stopOptions.pidFile })
    fake.alive.delete(pid)
    // The command ends while the stop is running and leaves its exit file behind.
    if (target) await writeFile(join(runFolder(target.host, 'A1', 'R1'), 'exit'), '6')
    // Let the watcher wake while the stop is still in flight: it must wait and not settle.
    await until(() => fake.sleeps() >= 2, 1000)
    return true
  }
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  target = f
  await stored(f, 'A1', 'R1', 1_000)
  await pidFiles(f, 'A1', 'R1', 999_999, 'boot:1')
  await f.reopen()
  await until(() => fake.sleeps() >= 1)
  await f.action('pause', { id: 'A1' })
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'failed', reason: 'stopped' })
  // The watcher ends once the stop has finished and cleared its stop mark.
  const sleeps = fake.sleeps()
  await vi.advanceTimersByTimeAsync(500)
  for (let index = 0; index < 50; index++) await yieldIO()
  expect(fake.sleeps()).toBe(sleeps)
})

it('keeps the exit code of an adopted command that ended before its stop signalled anything', async () => {
  let target: Fixture | undefined
  const fake = fakeRunner()
  fake.alive.set(999_999, 'boot:1')
  fake.runner.stop = async (pid, stopOptions) => {
    fake.stopped.push({ pid, pidFile: stopOptions.pidFile })
    fake.alive.delete(pid)
    if (target) await writeFile(join(runFolder(target.host, 'A1', 'R1'), 'exit'), '7')
    return false
  }
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  target = f
  await stored(f, 'A1', 'R1', 1_000)
  await pidFiles(f, 'A1', 'R1', 999_999, 'boot:1')
  await f.reopen()
  await f.action('pause', { id: 'A1' })
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'done', exitCode: 7 })
})

it('keeps watching an adopted run when stopping it fails, and settles it as gone', async () => {
  const fake = fakeRunner()
  fake.alive.set(999_999, 'boot:1')
  fake.runner.stop = async (pid) => {
    fake.stopped.push({ pid })
    throw new Error('group survived')
  }
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await pidFiles(f, 'A1', 'R1', 999_999, 'boot:1')
  await f.reopen()
  await f.action('pause', { id: 'A1' })
  expect(f.notices.some((notice) => notice.includes('group survived'))).toBe(true)
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'running' })
  fake.alive.delete(999_999)
  await until(async () => (await f.records())[0].runs[0].outcome !== 'running')
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'failed', reason: NO_EXIT })
})

it('keeps the exit code of a paused run with no pid file when its exit file exists', async () => {
  const fake = fakeRunner()
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await writeFile(join(runFolder(f.host, 'A1', 'R1'), 'exit'), '4')
  await f.action('pause', { id: 'A1' })
  expect(fake.stopped).toEqual([])
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'done', exitCode: 4 })
})

it('settles a paused run with no pid file as stopped without stopping anything', async () => {
  const fake = fakeRunner()
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await f.action('pause', { id: 'A1' })
  expect(fake.stopped).toEqual([])
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'failed', reason: 'stopped' })
})

it('stops watching an adopted run when the server closes', async () => {
  const fake = fakeRunner()
  fake.alive.set(999_999, 'boot:1')
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await pidFiles(f, 'A1', 'R1', 999_999, 'boot:1')
  await f.reopen()
  // Wait until the watcher has read the run's files and sleeps on the clock.
  await until(() => fake.sleeps() >= 1)
  const before = fake.identifies()
  await f.close()
  await vi.advanceTimersByTimeAsync(500)
  for (let index = 0; index < 50; index++) await yieldIO()
  expect(fake.identifies()).toBe(before)
})

it('reports a stop failure on a run with no watcher as it is', async () => {
  const fake = fakeRunner()
  fake.alive.set(999_999, 'boot:1')
  fake.runner.stop = async (pid) => {
    fake.stopped.push({ pid })
    throw new Error('group survived')
  }
  const f = await fixture({ resources: { 'automations.runner': fake.runner } })
  await stored(f, 'A1', 'R1', 1_000)
  await pidFiles(f, 'A1', 'R1', 999_999, 'boot:1')
  await f.action('pause', { id: 'A1' })
  expect(f.notices).toContainEqual('Automation A1: Error: group survived')
  expect((await f.records())[0].runs[0]).toMatchObject({ outcome: 'running' })
})
