/** The runner's exit code bookkeeping, over a fake process group: a real shell would spawn a process. */
import { EventEmitter } from 'node:events'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { setImmediate as yieldIO } from 'node:timers/promises'
import { afterEach, expect, it, vi } from 'vitest'
import type { Group } from '@ultimate/lib/process-group.ts'
import {
  groupAlive,
  spawnGroup,
  spawnOutputGroup,
  stopGroup,
  stopTree,
} from '@ultimate/lib/process-group.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { temp, until } from '@ultimate/test/helpers.ts'
import { automationFolder, recoverCommand, runFolder, runnerOf, startCommand, stopCommand } from '../runner.ts'
import type { Runner } from '../runner.ts'
import type { RunPatch } from '../types.ts'

vi.mock('@ultimate/lib/process-group.ts', async (importOriginal) => {
  const original = await importOriginal<typeof import('@ultimate/lib/process-group.ts')>()
  return {
    ...original,
    spawnGroup: vi.fn<typeof spawnGroup>(),
    spawnOutputGroup: vi.fn<typeof spawnOutputGroup>(),
    stopGroup: vi.fn<typeof stopGroup>(),
    stopTree: vi.fn<typeof stopTree>(),
    groupAlive: vi.fn<typeof groupAlive>(() => false),
  }
})

afterEach(() => {
  vi.resetAllMocks()
})

/** A run's `exit` file, or undefined while it is not there. */
async function exitOf(path: string) {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

/** How the fake shell ends: with a code, stopped by a signal, or with a spawn error. */
type Ending = { code: number } | { signal: NodeJS.Signals } | { error: true }

/**
 * Start one command over a fake process group that stands in for the wrapper shell: it writes `writes` to the run's
 * `exit` file before the shell ends the given way.
 */
async function started(options: { writes?: string; ending: Ending }) {
  const root = await temp('ultimate-automations-runner-')
  const host = {
    userHome: join(root, 'user'),
    home: join(root, 'home'),
    resource: (_key: string, create: () => unknown) => create(),
    onClose: () => {},
  } as unknown as ExtensionHost
  const automation = { id: 'A1' }
  const run = { id: 'r1' }
  const exitPath = join(runFolder(host, automation.id, run.id), 'exit')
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
  const settled = Promise.withResolvers<RunPatch>()
  const implementation = () => {
    queueMicrotask(() => {
      void (async () => {
        if (options.writes !== undefined) await writeFile(exitPath, options.writes)
        const { ending } = options
        if ('error' in ending) child.emit('error', new Error('spawn failed'))
        else if ('signal' in ending) child.emit('exit', null, ending.signal)
        else child.emit('exit', ending.code, null)
      })().catch(settled.reject)
    })
    return group
  }
  vi.mocked(spawnGroup).mockImplementation(implementation)
  vi.mocked(spawnOutputGroup).mockImplementation(implementation)
  await startCommand(host, { automation, run, command: 'the command' }, async (patch) => {
    settled.resolve(patch)
  })
  return { patch: await settled.promise, exit: () => exitOf(exitPath) }
}

it('keeps the code the wrapper wrote when the shell itself ends with 0', async () => {
  const { patch, exit } = await started({ writes: '124', ending: { code: 0 } })
  expect(patch).toMatchObject({ outcome: 'done', exitCode: 124 })
  expect(patch.reason).toBeUndefined()
  expect(await exit()).toBe('124')
})

it('keeps the shell code when the shell ends before the wrapper writes the exit file', async () => {
  const { patch, exit } = await started({ ending: { code: 3 } })
  expect(patch).toMatchObject({ outcome: 'done', exitCode: 3 })
  expect(patch.reason).toBeUndefined()
  expect(await exit()).toBe('3')
})

it('records 128 when a signal ends the shell, over a code its wrapper wrote', async () => {
  const { patch, exit } = await started({ writes: '0', ending: { signal: 'SIGTERM' } })
  expect(patch).toMatchObject({ outcome: 'done', exitCode: 128 })
  expect(patch.reason).toBeUndefined()
  expect(await exit()).toBe('128')
})

it('records a command whose process did not start as failed, with no exit file', async () => {
  const { patch, exit } = await started({ ending: { error: true } })
  expect(patch).toMatchObject({
    outcome: 'failed',
    reason: 'the command ended without an exit code',
  })
  expect(await exit()).toBeUndefined()
})

it('gives the command its run output.log for stdout and stderr, with no pipe to the server', async () => {
  const root = await temp('ultimate-automations-runner-')
  const host = {
    userHome: join(root, 'user'),
    home: join(root, 'home'),
    resource: (_key: string, create: () => unknown) => create(),
    onClose: () => {},
  } as unknown as ExtensionHost
  const automation = { id: 'A1' }
  const run = { id: 'r1' }
  const log = join(runFolder(host, automation.id, run.id), 'output.log')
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
  let received: { stdout: string; stderr: string } | undefined
  let beforeEnd: string | undefined
  const launcher = {
    launch(options: { stdout: string; stderr: string }) {
      received = { stdout: options.stdout, stderr: options.stderr }
      // The shell writes straight to the files it was given while it still runs.
      writeFileSync(options.stdout, 'out first\n')
      appendFileSync(options.stderr, 'err second\n')
      beforeEnd = readFileSync(options.stdout, 'utf8')
      queueMicrotask(() => child.emit('exit', 0, null))
      return group
    },
    stop: () => Promise.resolve(),
    identify: () => undefined,
    alive: () => false,
    clock: { sleep: () => Promise.resolve() },
  } as Runner
  const settled = Promise.withResolvers<RunPatch>()
  vi.mocked(spawnGroup).mockReturnValue(group)
  await startCommand(
    host,
    { automation, run, command: 'the command' },
    async (patch) => {
      settled.resolve(patch)
    },
    launcher,
  )
  expect(received).toEqual({ stdout: log, stderr: log })
  expect(beforeEnd).toContain('out first')
  expect(beforeEnd).toContain('err second')
  const patch = await settled.promise
  expect(patch).toMatchObject({ outcome: 'done', exitCode: 0 })
  expect(patch.output).toContain('out first')
  expect(patch.output).toContain('err second')
})

it('starts a wrapper subshell that writes the exit code and sends output straight to the log', async () => {
  const root = await temp('ultimate-automations-runner-')
  const host = {
    userHome: join(root, 'user'),
    home: join(root, 'home'),
    resource: (_key: string, create: () => unknown) => create(),
    onClose: () => {},
  } as unknown as ExtensionHost
  const log = join(runFolder(host, 'A1', 'r1'), 'output.log')
  const exitFile = join(runFolder(host, 'A1', 'r1'), 'exit')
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
  vi.mocked(spawnOutputGroup).mockReturnValue(group)
  await startCommand(
    host,
    { automation: { id: 'A1' }, run: { id: 'r1' }, command: 'echo hi' },
    () => Promise.resolve(),
  )
  const script = `(\necho hi\n)\ncode=$?\nprintf '%s' "$code" > ${JSON.stringify(exitFile)}\n`
  expect(spawnOutputGroup).toHaveBeenCalledWith('/bin/sh', ['-c', script], {
    cwd: automationFolder(host, 'A1'),
    env: expect.objectContaining({
      AUTOMATION_ID: 'A1',
      AUTOMATION_STATE: join(automationFolder(host, 'A1'), 'state'),
    }),
    pidFile: join(runFolder(host, 'A1', 'r1'), 'pid'),
    output: { stdout: log, stderr: log },
  })
})

it('treats a group this user may not probe as alive, and stops a pid through the tree stop', async () => {
  const host = {
    resource: (_key: string, create: () => unknown) => create(),
    onClose: () => {},
  } as unknown as ExtensionHost
  const runner = runnerOf(host)
  vi.mocked(groupAlive).mockReturnValueOnce(true)
  expect(runner.alive(42)).toBe(true)
  vi.mocked(groupAlive).mockReturnValueOnce(false)
  expect(runner.alive(42)).toBe(false)
  vi.mocked(groupAlive).mockImplementationOnce(() => {
    throw Object.assign(new Error('EPERM'), { code: 'EPERM' })
  })
  expect(runner.alive(42)).toBe(true)
  vi.mocked(groupAlive).mockImplementationOnce(() => {
    throw new Error('other')
  })
  expect(() => runner.alive(42)).toThrow('other')
  vi.mocked(stopTree).mockResolvedValueOnce(undefined)
  await runner.stop(7, { pidFile: 'the-pid-file' })
  expect(stopTree).toHaveBeenCalledWith(7, { pidFile: 'the-pid-file' })
})

it('stops a live run through its group once and settles it stopped', async () => {
  const root = await temp('ultimate-automations-runner-')
  const resources = new Map<string, unknown>()
  const host = {
    userHome: join(root, 'user'),
    home: join(root, 'home'),
    resource: (key: string, create: () => unknown) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key)
    },
    onClose: () => {},
  } as unknown as ExtensionHost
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
  const stops: { pid: number; options?: { pidFile?: string; leader?: unknown } }[] = []
  const launcher: Runner = {
    launch: () => group,
    stop: async (pid, options) => {
      stops.push({ pid, options })
    },
    identify: () => undefined,
    alive: () => false,
    clock: { sleep: () => Promise.resolve() },
  }
  const patches: RunPatch[] = []
  const settle = async (patch: RunPatch) => {
    patches.push(patch)
  }
  await startCommand(
    host,
    { automation: { id: 'A1' }, run: { id: 'r1' }, command: 'sleep 60' },
    settle,
    launcher,
  )
  await stopCommand(host, 'A1', 'r1', settle, launcher)
  await stopCommand(host, 'A1', 'r1', settle, launcher)
  expect(stops).toEqual([
    {
      pid: 4321,
      options: { leader: group, pidFile: join(runFolder(host, 'A1', 'r1'), 'pid') },
    },
  ])
  expect(patches[0]).toEqual({ outcome: 'failed', reason: 'stopped' })
})

it('stops a live run with no pid without calling the process stop, and forgets an ended run', async () => {
  const root = await temp('ultimate-automations-runner-')
  const resources = new Map<string, unknown>()
  const host = {
    userHome: join(root, 'user'),
    home: join(root, 'home'),
    resource: (key: string, create: () => unknown) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key)
    },
    onClose: () => {},
  } as unknown as ExtensionHost
  const stops: number[] = []
  const child = Object.assign(new EventEmitter(), { stdout: new PassThrough(), stderr: new PassThrough() })
  const launcher: Runner = {
    launch: () => ({ child: child as unknown as Group['child'], ended: Promise.resolve(true), closed: Promise.resolve() }),
    stop: async (pid) => {
      stops.push(pid)
    },
    identify: () => undefined,
    alive: () => false,
    clock: { sleep: () => Promise.resolve() },
  }
  const patches: RunPatch[] = []
  const settle = async (patch: RunPatch) => {
    patches.push(patch)
  }
  await startCommand(host, { automation: { id: 'A1' }, run: { id: 'r1' }, command: 'sleep 60' }, settle, launcher)
  await stopCommand(host, 'A1', 'r1', settle, launcher)
  expect(stops).toEqual([])
  expect(patches[0]).toEqual({ outcome: 'failed', reason: 'stopped' })

  // A run whose command ended leaves nothing to stop.
  const ended = Object.assign(new EventEmitter(), { pid: 4322, stdout: new PassThrough(), stderr: new PassThrough() })
  const ending: Runner = { ...launcher, launch: () => ({ child: ended as unknown as Group['child'], ended: Promise.resolve(true), closed: Promise.resolve() }) }
  const finished = Promise.withResolvers<RunPatch>()
  await startCommand(host, { automation: { id: 'A2' }, run: { id: 'r2' }, command: 'true' }, async (patch) => finished.resolve(patch), ending)
  ended.emit('exit', 0, null)
  await finished.promise
  await stopCommand(host, 'A2', 'r2', settle, ending)
  expect(stops).toEqual([])
})

it('watches an adopted run once when recover runs again while it watches', async () => {
  const root = await temp('ultimate-automations-runner-')
  const resources = new Map<string, unknown>()
  const host = {
    userHome: join(root, 'user'),
    home: join(root, 'home'),
    resource: (key: string, create: () => unknown) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key)
    },
    onClose: () => {},
  } as unknown as ExtensionHost
  const folder = runFolder(host, 'A1', 'R1')
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, 'pid'), '999999\n')
  await writeFile(join(folder, 'pid.start'), 'boot:1\n')
  let sleeps = 0
  const launcher: Runner = {
    launch: () => {
      throw new Error('recover must not start a command')
    },
    stop: () => Promise.resolve(),
    identify: () => 'boot:1',
    alive: () => true,
    clock: {
      sleep: () => {
        sleeps++
        return new Promise<void>(() => {})
      },
    },
  }
  const settle = () => Promise.resolve()
  expect(await recoverCommand(host, 'A1', 'R1', settle, launcher)).toBeUndefined()
  await until(() => sleeps >= 1, 1000, () => yieldIO())
  expect(sleeps).toBe(1)
  expect(await recoverCommand(host, 'A1', 'R1', settle, launcher)).toBeUndefined()
  // No second watcher starts, so no second sleep is asked for while the first one waits.
  await until(() => sleeps >= 2, 30, () => yieldIO()).catch(() => undefined)
  expect(sleeps).toBe(1)
})
