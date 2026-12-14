import { mkdir, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import type { JsonValue } from '@earendil-works/chord/json'
import { context } from '@ultimate/server/harness.ts'
import { fauxServer, temp, until } from '@ultimate/test/helpers.ts'
import { Automations } from '../../ledger.ts'
import type { Automation, Run } from '../../types.ts'

let server: Awaited<ReturnType<typeof fauxServer>> | undefined
afterEach(async () => {
  const app = server
  server = undefined
  await app?.close()
})

/** A server over a temporary project, and the actions an automation test calls on it. */
async function fixture() {
  const root = await temp('ultimate-automation-command-')
  const userHome = join(root, 'user')
  const home = join(root, 'project-state')
  await mkdir(userHome, { recursive: true })
  const options = {
    ultimateRoot: resolveRoot(),
    projectRoot: root,
    userHome,
    home,
    localSetup: false,
  }
  server = await fauxServer(options)
  const app = server
  const caller = await app.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  const invoke = (action: string, args: JsonValue) =>
    app.extensions.invoke('automations', action, args, new AbortController().signal, caller.id)
  const record = async (id: string) =>
    (await app.harness.snapshot(Automations, context))!.automations[id]
  return {
    root,
    userHome,
    home,
    options,
    app,
    caller: caller.id,
    invoke,
    record,
    /** The folder one fire keeps its output, exit code and pid in. */
    runFolder: (id: string, run: string) =>
      join(userHome, '.ultimate/automations', basename(home), id, 'runs', run),
    async restart() {
      const current = server!
      server = undefined
      await current.close()
      server = await fauxServer(options)
      return server
    },
  }
}
function resolveRoot() {
  return process.cwd()
}
const last = (record: Automation) => record.runs.at(-1) as Run
const output = (folder: string) => readFile(join(folder, 'output.log'), 'utf8').catch(() => '')
const exit = (folder: string) => readFile(join(folder, 'exit'), 'utf8').catch(() => '')

it('runs a command to its exit code and keeps its output', async () => {
  const f = await fixture()
  const created = (await f.invoke('create', {
    name: 'Print and fail',
    trigger: { kind: 'schedule', every: '1d' },
    action: { kind: 'script', command: 'echo checking the branch; exit 3' },
  })) as Automation
  const run = (await f.invoke('run', { id: created.id })) as Run
  await until(async () => last(await f.record(created.id)).outcome !== 'running')
  const finished = last(await f.record(created.id))
  expect(finished).toMatchObject({ outcome: 'done', exitCode: 3 })
  expect(finished.output).toContain('checking the branch')
  expect(await output(f.runFolder(created.id, finished.id))).toContain('checking the branch')
  expect((await exit(f.runFolder(created.id, finished.id))).trim()).toBe('3')
  // The run the manual fire returned is the one the record holds.
  expect(finished.id).toBe(run.id)
})

it('keeps each fire of one command apart, including a slow first run', async () => {
  const f = await fixture()
  const created = (await f.invoke('create', {
    name: 'Two runs',
    trigger: { kind: 'schedule', every: '1d' },
    action: {
      kind: 'script',
      command:
        'if [ -e "$AUTOMATION_STATE/slow" ]; then echo second; exit 7; fi; touch "$AUTOMATION_STATE/slow"; echo first; sleep 2; exit 5',
    },
  })) as Automation
  await f.invoke('run', { id: created.id })
  // The first command runs and is still sleeping when the second one fires.
  await until(async () => {
    const record = await f.record(created.id)
    const run = record.runs.at(-1)
    return !!run && (await output(f.runFolder(created.id, run.id))).includes('first')
  }, 10_000)
  await f.invoke('run', { id: created.id })
  await until(async () => (await f.record(created.id)).runs.length === 2)
  await until(
    async () => (await f.record(created.id)).runs.every((item) => item.outcome !== 'running'),
    20_000,
  )
  const [first, second] = (await f.record(created.id)).runs
  expect(first).toMatchObject({ outcome: 'done', exitCode: 5 })
  expect(first.output).toContain('first')
  expect(second).toMatchObject({ outcome: 'done', exitCode: 7 })
  expect(second.output).toContain('second')
  expect(first.id).not.toBe(second.id)
})

it('stops a running command on pause and on delete', async () => {
  const f = await fixture()
  const created = (await f.invoke('create', {
    name: 'Slow command',
    trigger: { kind: 'schedule', every: '1d' },
    action: { kind: 'script', command: 'echo started; sleep 60; echo done' },
  })) as Automation
  const started = async () => {
    await until(
      async () =>
        (await output(f.runFolder(created.id, last(await f.record(created.id)).id))).includes(
          'started',
        ),
      10_000,
    )
    return last(await f.record(created.id))
  }
  // Pause stops it, and records why.
  await f.invoke('run', { id: created.id })
  const paused = await started()
  const pausedPid = pidOf(await readFile(join(f.runFolder(created.id, paused.id), 'pid'), 'utf8'))
  expect(pausedPid).toBeGreaterThan(1)
  await f.invoke('pause', { id: created.id })
  await until(async () => last(await f.record(created.id)).outcome !== 'running', 10_000)
  expect(last(await f.record(created.id))).toMatchObject({ outcome: 'failed', reason: 'stopped' })
  await until(async () => !alive(pausedPid), 10_000)
  expect(alive(pausedPid)).toBe(false)
  // Delete stops it too.
  await f.invoke('resume', { id: created.id })
  await f.invoke('run', { id: created.id })
  const deleted = await started()
  const deletedPid = pidOf(await readFile(join(f.runFolder(created.id, deleted.id), 'pid'), 'utf8'))
  await f.invoke('delete', { id: created.id })
  await until(async () => !alive(deletedPid), 10_000)
  expect(alive(deletedPid)).toBe(false)
})

/** Whether a process of `pid` is still there: signal 0 asks without touching it. */
function alive(pid: number) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}
function pidOf(text: string) {
  return Number(text.trim())
}

it('adopts a command still running across a restart, and keeps one that finished', async () => {
  const f = await fixture()
  const running = (await f.invoke('create', {
    name: 'Adopted',
    trigger: { kind: 'schedule', every: '1d' },
    action: { kind: 'script', command: 'echo started; sleep 4; echo done; exit 5' },
  })) as Automation
  const finished = (await f.invoke('create', {
    name: 'Finished',
    trigger: { kind: 'schedule', every: '1d' },
    action: { kind: 'script', command: 'echo done; exit 4' },
  })) as Automation
  await f.invoke('run', { id: running.id })
  const live = last(await f.record(running.id))
  expect(live.outcome).toBe('running')
  await until(
    async () => (await output(f.runFolder(running.id, live.id))).includes('started'),
    10_000,
  )
  await f.invoke('run', { id: finished.id })
  await until(async () => (await f.record(finished.id)).runs.at(-1)?.outcome === 'done', 10_000)
  const kept = last(await f.record(finished.id))
  const app = await f.restart()
  // The adopted command keeps going and its output after the restart reaches output.log.
  await until(async () => {
    const record = (await app.harness.snapshot(Automations, context))!.automations[running.id]
    return record.runs.at(-1)?.outcome !== 'running'
  }, 20_000)
  const after = (await app.harness.snapshot(Automations, context))!
  expect(after.automations[running.id].runs.at(-1)).toMatchObject({
    id: live.id,
    outcome: 'done',
    exitCode: 5,
  })
  expect(after.automations[running.id].runs.at(-1)?.output).toContain('started')
  expect(after.automations[running.id].runs.at(-1)?.output).toContain('done')
  expect(after.automations[finished.id].runs.at(-1)).toMatchObject({
    id: kept.id,
    outcome: 'done',
    exitCode: 4,
  })
  expect(after.automations[finished.id].runs.at(-1)?.output).toContain('done')
})
