/** The runner's exit code bookkeeping, over a fake process group: a real shell would spawn a process. */
import { EventEmitter } from 'node:events'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { setImmediate as yieldIO } from 'node:timers/promises'
import { afterEach, expect, it, vi } from 'vitest'
import type { Group } from '@ultimate/lib/process-group.ts'
import { spawnGroup, spawnOutputGroup, stopGroup, stopTree } from '@ultimate/lib/process-group.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { temp, until } from '@ultimate/test/helpers.ts'
import {
  automationFolder,
  outcomeOf,
  recoverCommand,
  runFolder,
  runnerOf,
  startCommand,
  stopCommand,
} from '../runner.ts'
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
    stop: () => Promise.resolve(true),
    identify: () => undefined,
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
  const pending = `${exitFile}.tmp`
  const script = `(\necho hi\n)\ncode=$?\nprintf '%s' "$code" > ${JSON.stringify(pending)} && /bin/mv ${JSON.stringify(pending)} ${JSON.stringify(exitFile)}\n`
  expect(spawnOutputGroup).toHaveBeenCalledWith('/bin/sh', ['-c', script], {
    cwd: automationFolder(host, 'A1'),
    env: expect.objectContaining({
      AUTOMATION_ID: 'A1',
      AUTOMATION_STATE: join(automationFolder(host, 'A1'), 'state'),
    }),
    pidFile: join(runFolder(host, 'A1', 'r1'), 'pid'),
    output: { stdout: log, stderr: log },
    marker: join(runFolder(host, 'A1', 'r1'), 'owner'),
  })
})

it('passes a stop to the tree stop and returns whether it signalled', async () => {
  const host = {
    resource: (_key: string, create: () => unknown) => create(),
    onClose: () => {},
  } as unknown as ExtensionHost
  const runner = runnerOf(host)
  vi.mocked(stopTree).mockResolvedValueOnce(true)
  await expect(runner.stop(7, { pidFile: 'the-pid-file' })).resolves.toBe(true)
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
      return true
    },
    identify: () => undefined,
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
      options: {
        leader: group,
        pidFile: join(runFolder(host, 'A1', 'r1'), 'pid'),
        marker: join(runFolder(host, 'A1', 'r1'), 'owner'),
      },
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
  const child = Object.assign(new EventEmitter(), {
    stdout: new PassThrough(),
    stderr: new PassThrough(),
  })
  const launcher: Runner = {
    launch: () => ({
      child: child as unknown as Group['child'],
      ended: Promise.resolve(true),
      closed: Promise.resolve(),
    }),
    stop: async (pid) => {
      stops.push(pid)
      return true
    },
    identify: () => undefined,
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
  expect(stops).toEqual([])
  expect(patches[0]).toEqual({ outcome: 'failed', reason: 'stopped' })

  // A run whose command ended leaves nothing to stop.
  const ended = Object.assign(new EventEmitter(), {
    pid: 4322,
    stdout: new PassThrough(),
    stderr: new PassThrough(),
  })
  const ending: Runner = {
    ...launcher,
    launch: () => ({
      child: ended as unknown as Group['child'],
      ended: Promise.resolve(true),
      closed: Promise.resolve(),
    }),
  }
  const finished = Promise.withResolvers<RunPatch>()
  await startCommand(
    host,
    { automation: { id: 'A2' }, run: { id: 'r2' }, command: 'true' },
    async (patch) => finished.resolve(patch),
    ending,
  )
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
    stop: () => Promise.resolve(false),
    identify: () => 'boot:1',
    clock: {
      sleep: () => {
        sleeps++
        return new Promise<void>(() => {})
      },
    },
  }
  const settle = () => Promise.resolve()
  expect(await recoverCommand(host, 'A1', 'R1', settle, launcher)).toBeUndefined()
  await until(
    () => sleeps >= 1,
    1000,
    () => yieldIO(),
  )
  expect(sleeps).toBe(1)
  expect(await recoverCommand(host, 'A1', 'R1', settle, launcher)).toBeUndefined()
  // No second watcher starts, so no second sleep is asked for while the first one waits.
  await until(
    () => sleeps >= 2,
    30,
    () => yieldIO(),
  ).catch(() => undefined)
  expect(sleeps).toBe(1)
})

it('reads only a complete integer exit file as an exit code', async () => {
  const root = await temp('ultimate-automations-runner-')
  const host = {
    userHome: join(root, 'user'),
    home: join(root, 'home'),
    resource: (_key: string, create: () => unknown) => create(),
    onClose: () => {},
  } as unknown as ExtensionHost
  const folder = runFolder(host, 'A1', 'r1')
  await mkdir(folder, { recursive: true })
  const exitFile = join(folder, 'exit')
  for (const partial of ['', '  \n', 'abc', '5.5']) {
    await writeFile(exitFile, partial)
    expect(await outcomeOf(host, 'A1', 'r1')).toBeUndefined()
  }
  await writeFile(exitFile, '5\n')
  expect(await outcomeOf(host, 'A1', 'r1')).toMatchObject({ outcome: 'done', exitCode: 5 })
})

it('starts nothing when its run is stopped while its files are prepared', async () => {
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
  let launches = 0
  const stops: number[] = []
  const launcher: Runner = {
    launch: () => {
      launches++
      return group
    },
    stop: async (pid) => {
      stops.push(pid)
      return true
    },
    identify: () => undefined,
    clock: { sleep: () => Promise.resolve() },
  }
  const patches: RunPatch[] = []
  const settle = async (patch: RunPatch) => {
    patches.push(patch)
  }
  const starting = startCommand(
    host,
    { automation: { id: 'A1' }, run: { id: 'r1' }, command: 'sleep 60' },
    settle,
    launcher,
  )
  await stopCommand(host, 'A1', 'r1', settle, launcher)
  await starting
  expect(launches).toBe(0)
  expect(stops).toEqual([])
  expect(patches).toEqual([{ outcome: 'failed', reason: 'stopped' }])
})

it('watches an adopted run again after its watcher fails', async () => {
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
  let fail = false
  let failed = false
  let wake: (() => void) | undefined
  let sleeps = 0
  const runner: Runner = {
    launch: () => {
      throw new Error('recover must not start a command')
    },
    stop: () => Promise.resolve(false),
    identify: (pid) => {
      if (fail) {
        failed = true
        throw new Error('identify failed')
      }
      return pid === 999_999 ? 'boot:1' : undefined
    },
    clock: {
      sleep: () => {
        sleeps++
        return new Promise<void>((resolve) => {
          wake = resolve
        })
      },
    },
  }
  expect(await recoverCommand(host, 'A1', 'R1', () => Promise.resolve(), runner)).toBeUndefined()
  await until(
    () => sleeps >= 1,
    1000,
    () => yieldIO(),
  )
  // The watcher's next check fails, so it ends.
  fail = true
  wake?.()
  await until(
    () => failed,
    1000,
    () => yieldIO(),
  )
  for (let index = 0; index < 20; index++) await yieldIO()
  fail = false
  let settled: RunPatch | undefined
  expect(
    await recoverCommand(
      host,
      'A1',
      'R1',
      async (patch) => {
        settled = patch
      },
      runner,
    ),
  ).toBeUndefined()
  await until(
    () => sleeps >= 2,
    1000,
    () => yieldIO(),
  )
  await writeFile(join(folder, 'exit'), '5')
  wake?.()
  await until(
    () => settled !== undefined,
    1000,
    () => yieldIO(),
  )
  expect(settled).toMatchObject({ outcome: 'done', exitCode: 5 })
})

it('keeps its state out of the old process map a reload left in the resources', async () => {
  const root = await temp('ultimate-automations-runner-')
  const old = new Map()
  const resources = new Map<string, unknown>([['automations.processes', old]])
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
  const stops: number[] = []
  const launcher: Runner = {
    launch: () => group,
    stop: async (pid) => {
      stops.push(pid)
      return true
    },
    identify: () => undefined,
    clock: { sleep: () => Promise.resolve() },
  }
  await startCommand(
    host,
    { automation: { id: 'A1' }, run: { id: 'r1' }, command: 'sleep 60' },
    () => Promise.resolve(),
    launcher,
  )
  await stopCommand(host, 'A1', 'r1', () => Promise.resolve(), launcher)
  expect(stops).toEqual([4321])
  expect(resources.get('automations.processes')).toBe(old)
  expect(old.size).toBe(0)
  expect(resources.has('automations.runtime')).toBe(true)
})

it('gives a command an empty value for a disabled secret it names and the value of an enabled one', async () => {
  const root = await temp('ultimate-automations-runner-')
  const host = {
    userHome: join(root, 'user'),
    home: join(root, 'home'),
    resource: (_key: string, create: () => unknown) => create(),
    onClose: () => {},
  } as unknown as ExtensionHost
  await mkdir(join(host.userHome, '.ultimate'), { recursive: true })
  const at = '2026-01-01T00:00:00.000Z'
  await writeFile(
    join(host.userHome, '.ultimate/secrets.json'),
    JSON.stringify({
      secrets: {
        OFF: { value: 'off-value', updatedAt: at, disabled: true },
        ON: { value: 'on-value', updatedAt: at },
      },
    }),
    { mode: 0o600 },
  )
  const child = Object.assign(new EventEmitter(), { pid: 1, stdout: new PassThrough() })
  let env: NodeJS.ProcessEnv | undefined
  const launcher: Runner = {
    launch: (input) => {
      env = input.env
      return {
        child: child as unknown as Group['child'],
        ended: Promise.resolve(true),
        closed: Promise.resolve(),
      }
    },
    stop: async () => true,
    identify: () => undefined,
    clock: { sleep: () => Promise.resolve() },
  }
  await startCommand(
    host,
    { automation: { id: 'A1' }, run: { id: 'r1' }, command: 'true', secrets: ['OFF', 'ON'] },
    () => Promise.resolve(),
    launcher,
  )
  expect(env?.OFF).toBe('')
  expect(env?.ON).toBe('on-value')
})
