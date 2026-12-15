// fast-test-reason: child_process inspection is mocked; no subprocesses are started.
import childProcess from 'node:child_process'
import { EventEmitter } from 'node:events'
import fs, {
  existsSync,
  fstatSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
  writeSync,
} from 'node:fs'
import { rm, writeFile } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import {
  groupAlive,
  groupTarget,
  handshake,
  identify,
  realClock,
  spawnOutputGroup,
  stopTree,
} from '../lib/process-group.ts'
import type { Clock, ProcessRow, StartedGroup } from '../lib/process-group.ts'
import { removeTemp, temp, until } from './helpers.ts'

/** A clock on the test's fake timers. */
const clock: Clock = { sleep: (ms) => new Promise((resolve) => void setTimeout(resolve, ms)) }

/** Advance the fake clock until `work` settles. */
async function settleWithClock<T>(work: Promise<T>): Promise<T> {
  let done = false
  let result: T | undefined
  let failure: unknown
  void work.then(
    (value) => {
      result = value
      done = true
    },
    (error: unknown) => {
      failure = error
      done = true
    },
  )
  await until(
    () => done,
    5000,
    () => vi.advanceTimersByTimeAsync(20),
  )
  if (failure !== undefined) throw failure
  return result as T
}

const platform = process.platform
afterEach(() => {
  Object.defineProperty(process, 'platform', { value: platform })
  vi.useRealTimers()
  vi.restoreAllMocks()
  syncBuiltinESMExports()
})

/** A group the fake `process.kill` knows, with the signals it was sent. */
type Signal = { group: number; signal: string }

/** What `kill` does for a signal at or above zero: here a delivered signal is recorded. */
function recorder(alive: Set<number>, attempts: Signal[], onSignal?: (item: Signal) => void) {
  return ((target: number, signal?: string | number) => {
    const group = -target
    if (signal === 0) {
      if (alive.has(group)) return true
      throw Object.assign(new Error('ESRCH'), { code: 'ESRCH' })
    }
    const item = { group, signal: String(signal) }
    attempts.push(item)
    if (!alive.has(group)) throw Object.assign(new Error('ESRCH'), { code: 'ESRCH' })
    onSignal?.(item)
    return true
  }) as typeof process.kill
}

/** A leader this process started: unreaped until its test says otherwise. */
function leaderOf(
  pid: number,
  status: { exitCode: number | null; signalCode: NodeJS.Signals | null },
  ended: Promise<boolean> = Promise.resolve(true),
) {
  return {
    child: { pid, ...status },
    ended,
    closed: Promise.resolve(),
  } as unknown as StartedGroup
}

// #562356: a test's fake Claude Code child had pid 1, and a group kill of -1 ended the user's desktop session.
// test/no-group-signals.ts already keeps this file from signalling anything real.
it('never turns a pid that names no group into a group signal', () => {
  const kill = vi.spyOn(process, 'kill').mockImplementation(() => true)
  expect(() => groupAlive(1)).toThrow('Not a process group')
  for (const pid of [1, 0, -1, -42, 1.5, Number.NaN])
    expect(() => groupTarget(pid)).toThrow('Not a process group')
  expect(kill).not.toHaveBeenCalled()
  expect(groupTarget(42)).toBe(-42)
})

it('recognizes Darwin zombies beside unrelated unknown states without hiding a target permission failure', () => {
  Object.defineProperty(process, 'platform', { value: 'darwin' })
  const denied = Object.assign(new Error('kill EPERM'), { code: 'EPERM' })
  vi.spyOn(process, 'kill').mockImplementation(() => {
    throw denied
  })
  const inspect = vi.spyOn(childProcess, 'execFileSync')
  syncBuiltinESMExports()
  for (const state of ['?', '?E']) {
    inspect.mockReturnValue(`  999 ${state}\n   42 Z\n`)
    expect(groupAlive(42)).toBe(false)

    inspect.mockReturnValue(`  999 Z\n   42 ${state}\n`)
    expect(() => groupAlive(42)).toThrow(denied)
  }
})

it('writes a file-output group straight to its files and closes them', async () => {
  const dir = await temp()
  try {
    const stdout = join(dir, 'stdout.log')
    const stderr = join(dir, 'stderr.log')
    const pidFile = join(dir, 'pid')
    const marker = join(dir, 'owner')
    writeFileSync(stdout, 'before\n')
    writeFileSync(stderr, '')
    const fake = Object.assign(new EventEmitter(), {
      pid: process.pid,
      stdin: Object.assign(new EventEmitter(), { end: () => {} }),
    })
    let fds: number[] = []
    const spawn = vi.spyOn(childProcess, 'spawn').mockImplementation(((
      _program: string,
      _args: string[],
      options: { stdio: (string | number)[] },
    ) => {
      const [out, err, owner] = options.stdio.slice(1) as number[]
      writeSync(out, 'out\n')
      writeSync(err, 'err\n')
      writeSync(owner, 'owned\n')
      fds = [out, err, owner]
      return fake
    }) as never)
    syncBuiltinESMExports()
    const group = spawnOutputGroup('/bin/sh', ['-c', 'echo hi'], {
      cwd: dir,
      pidFile,
      output: { stdout, stderr },
      marker,
    })
    expect(group.child).toBe(fake)
    expect(spawn).toHaveBeenCalledWith(
      '/bin/sh',
      ['-c', handshake, '/bin/sh', '-c', 'echo hi'],
      expect.objectContaining({
        cwd: dir,
        detached: true,
        stdio: ['pipe', expect.any(Number), expect.any(Number), expect.any(Number)],
      }),
    )
    expect(readFileSync(stdout, 'utf8')).toBe('before\nout\n')
    expect(readFileSync(stderr, 'utf8')).toBe('err\n')
    expect(readFileSync(marker, 'utf8')).toBe('owned\n')
    expect(readFileSync(pidFile, 'utf8')).toBe(`${process.pid}\n`)
    expect(readFileSync(`${pidFile}.start`, 'utf8')).toBe(`${identify(process.pid)}\n`)
    expect(() => fstatSync(fds[0])).toThrow('EBADF')
    expect(() => fstatSync(fds[1])).toThrow('EBADF')
    expect(() => fstatSync(fds[2])).toThrow('EBADF')
  } finally {
    await removeTemp(dir)
  }
})

it('stops every group a command tree leads and leaves unrelated groups alone', async () => {
  vi.useFakeTimers()
  // The wrapper leads group 10; `timeout` leads group 11 under it; a grandchild is in group 12; a second child
  // leads group 13; group 15 has no group of its own; group 20 is unrelated.
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10 },
    { pid: 11, ppid: 10, pgid: 11, sid: 10 },
    { pid: 12, ppid: 11, pgid: 12, sid: 10 },
    { pid: 13, ppid: 10, pgid: 13, sid: 10 },
    { pid: 15, ppid: 10, pgid: 0, sid: 10 },
    { pid: 16, ppid: 10, pgid: 1, sid: 10 },
    { pid: 20, ppid: 1, pgid: 20, sid: 20 },
  ]
  const alive = new Set([10, 11, 12, 13, 20])
  const attempts: Signal[] = []
  let scans = 0
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (signal !== 'SIGTERM') throw new Error(`Unexpected ${signal} for group ${group}`)
      const delay = group === 12 ? 400 : 100
      setTimeout(() => alive.delete(group), delay)
    }),
  )
  const leader = leaderOf(10, { exitCode: null, signalCode: null })
  let settled: string | undefined
  const stopping = stopTree(10, {
    leader,
    grace: 1000,
    clock,
    table: () => {
      scans++
      // A descendant starts after the first scan: a later scan must find it and stop its group too.
      if (scans === 3 && !rows.some((row) => row.pid === 14)) {
        rows.push({ pid: 14, ppid: 10, pgid: 14, sid: 10 })
        alive.add(14)
      }
      return rows
    },
  }).then(
    () => (settled = 'stopped'),
    (error: Error) => (settled = error.message),
  )
  // Every group of the tree gets SIGTERM before any clock moves.
  expect(attempts.map((item) => item.group).toSorted((a, b) => a - b)).toEqual([10, 11, 12, 13])
  await vi.advanceTimersByTimeAsync(150)
  // Groups 10, 11, 13 and 14 are gone, but group 12 still runs: the stop waits for it.
  expect(settled).toBeUndefined()
  await vi.advanceTimersByTimeAsync(300)
  await stopping
  expect(settled).toBe('stopped')
  expect(attempts.map((item) => item.group).toSorted((a, b) => a - b)).toEqual([10, 11, 12, 13, 14])
  expect(attempts.every((item) => item.signal === 'SIGTERM')).toBe(true)
  expect(attempts.some((item) => item.group === 20)).toBe(false)
  expect(alive.has(20)).toBe(true)
  for (const group of [10, 11, 12, 13, 14]) expect(alive.has(group)).toBe(false)
})

it('sends SIGKILL to a group that ignores SIGTERM, and rejects when a group survives', async () => {
  vi.useFakeTimers()
  const alive = new Set([10, 11])
  const attempts: Signal[] = []
  let stubborn = false
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (signal === 'SIGKILL' && !stubborn) setTimeout(() => alive.delete(group), 40)
    }),
  )
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10 },
    { pid: 11, ppid: 10, pgid: 11, sid: 10 },
  ]
  const leader = leaderOf(10, { exitCode: null, signalCode: null })
  let settled: string | undefined
  const began = Date.now()
  const stopping = stopTree(10, { leader, table: () => rows, grace: 100, clock }).then(
    () => (settled = 'stopped'),
    (error: Error) => (settled = error.message),
  )
  await vi.advanceTimersByTimeAsync(400)
  await stopping
  expect(settled).toBe('stopped')
  expect(attempts.filter((item) => item.signal === 'SIGTERM').map((item) => item.group)).toEqual([
    10, 11,
  ])
  expect(attempts.filter((item) => item.signal === 'SIGKILL').map((item) => item.group)).toEqual([
    10, 11,
  ])
  expect(Date.now() - began).toBeGreaterThanOrEqual(100)

  // A group that ignores both signals: the stop rejects once the KILL grace passes.
  attempts.length = 0
  alive.add(10)
  stubborn = true
  const stubbornStop = stopTree(10, {
    leader,
    table: () => [{ pid: 10, ppid: 1, pgid: 10, sid: 10 }],
    grace: 50,
    clock,
  }).then(
    () => 'stopped',
    (error: Error) => error.message,
  )
  const second = Date.now()
  await vi.advanceTimersByTimeAsync(4000)
  expect(await stubbornStop).toBe('Process group 10 did not exit')
  expect(Date.now() - second).toBeGreaterThanOrEqual(3050)
  expect(attempts.map((item) => item.signal)).toEqual(['SIGTERM', 'SIGKILL'])
})

it('scans the tree again before KILL, for a descendant a late scan finds', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10 },
    { pid: 11, ppid: 10, pgid: 11, sid: 10 },
  ]
  const alive = new Set([10, 11])
  const attempts: Signal[] = []
  let scans = 0
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      setTimeout(() => alive.delete(group), signal === 'SIGKILL' ? 40 : 100)
    }),
  )
  const leader = leaderOf(10, { exitCode: null, signalCode: null })
  const stopping = stopTree(10, {
    leader,
    grace: 0,
    clock,
    table: () => {
      scans++
      if (scans === 2) {
        rows.push({ pid: 12, ppid: 10, pgid: 12, sid: 10 })
        alive.add(12)
      }
      return rows
    },
  })
  await vi.advanceTimersByTimeAsync(200)
  await stopping
  expect(
    attempts
      .filter((item) => item.signal === 'SIGKILL')
      .map((item) => item.group)
      .toSorted((a, b) => a - b),
  ).toEqual([10, 11, 12])
  expect(alive.has(12)).toBe(false)
})

it('returns without signalling when the leader it started is already reaped', async () => {
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(recorder(new Set(), attempts))
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10 },
    { pid: 11, ppid: 10, pgid: 11, sid: 10 },
  ]
  for (const status of [
    { exitCode: 0, signalCode: null },
    { exitCode: null, signalCode: 'SIGTERM' as const },
  ]) {
    await expect(
      stopTree(10, {
        leader: leaderOf(10, status),
        table: () => rows,
        grace: 10,
      }),
    ).resolves.toBe(false)
  }
  expect(attempts).toEqual([])
})

it('awaits a reaped leader group and reports one left behind', async () => {
  vi.useFakeTimers()
  const alive = new Set([10])
  vi.spyOn(process, 'kill').mockImplementation(recorder(alive, []))
  const reaped = (ended: Promise<boolean>) => leaderOf(10, { exitCode: 0, signalCode: null }, ended)
  await expect(
    stopTree(10, { leader: reaped(Promise.resolve(false)), table: () => [], grace: 10, clock }),
  ).rejects.toThrow('Process group 10 did not exit')
  alive.delete(10)
  await expect(
    stopTree(10, {
      leader: reaped(Promise.resolve(false)),
      table: () => [],
      grace: 10,
      clock,
    }),
  ).resolves.toBe(false)

  // A group whose `ended` never settles: the wait uses the grace, then reports what remains.
  alive.add(10)
  const began = Date.now()
  let settled: string | undefined
  let settledAt = 0
  const stopping = stopTree(10, {
    leader: reaped(new Promise<boolean>(() => {})),
    table: () => [],
    grace: 10,
    clock,
  }).then(
    () => {
      settled = 'returned'
      settledAt = Date.now()
    },
    (error: Error) => {
      settled = error.message
      settledAt = Date.now()
    },
  )
  await vi.advanceTimersByTimeAsync(5000)
  await stopping
  expect(settled).toBe('Process group 10 did not exit')
  expect(settledAt - began).toBeGreaterThanOrEqual(3500)
})

it('cancels a real clock wait when its signal aborts', async () => {
  vi.useFakeTimers()
  const controller = new AbortController()
  let state = 'waiting'
  const waiting = realClock.sleep(1000, controller.signal).then(
    () => void (state = 'done'),
    () => void (state = 'aborted'),
  )
  controller.abort()
  await vi.advanceTimersByTimeAsync(0)
  expect(state).toBe('aborted')
  await vi.advanceTimersByTimeAsync(1000)
  await waiting
})

it('stops a recorded tree only when its pid file names that same live process', async () => {
  vi.useFakeTimers()
  const dir = await temp()
  try {
    const attempts: Signal[] = []
    const alive = new Set<number>()
    let rewrite = false
    let rewriteFile = ''
    let unlink: string | undefined
    vi.spyOn(process, 'kill').mockImplementation(
      recorder(alive, attempts, ({ group, signal }) => {
        if (signal === 'SIGTERM') {
          if (rewrite) writeFileSync(rewriteFile, '54321\n')
          if (unlink !== undefined) unlinkSync(unlink)
          setTimeout(() => alive.delete(group), 20)
        }
      }),
    )
    // No session in this table: the tree is the known pids and their children. The grandchild row comes before its
    // parent, and an unrelated row is present to check the tree is not widened.
    const rootStart = identify(process.pid)
    const rows: ProcessRow[] = [
      { pid: process.pid, ppid: 1, pgid: process.pid, start: rootStart },
      { pid: 97, ppid: 98, pgid: 97, start: 'c97' },
      { pid: 98, ppid: 99, pgid: 98, start: 'c98' },
      { pid: 99, ppid: process.pid, pgid: 99, start: 'c99' },
      { pid: 50, ppid: 1, pgid: 50, start: 'x50' },
    ]
    const pidFile = join(dir, 'pid')
    const startFile = `${pidFile}.start`
    const grace = 100
    // Without a pid file, the tree is not ours.
    expect(await stopTree(process.pid, { table: () => rows, grace, clock })).toBe(false)
    // A pid file that names another pid, a missing file, or another start time: nothing is signalled.
    await writeFile(pidFile, '12345\n')
    await writeFile(startFile, `${identify(process.pid)}\n`)
    await stopTree(process.pid, { pidFile, table: () => rows, grace, clock })
    await writeFile(pidFile, `${process.pid}\n`)
    await writeFile(startFile, 'another boot\n')
    await stopTree(process.pid, { pidFile, table: () => rows, grace, clock })
    await rm(pidFile)
    await stopTree(process.pid, { pidFile, table: () => rows, grace, clock })
    await rm(startFile)
    // A pid file without the recorded start time is not verified, whether or not its pid runs.
    alive.add(process.pid)
    await writeFile(pidFile, `${process.pid}\n`)
    expect(await stopTree(process.pid, { pidFile, table: () => rows, grace, clock })).toBe(false)
    alive.add(999_999)
    await writeFile(pidFile, '999999\n')
    expect(await stopTree(999_999, { pidFile, table: () => rows, grace, clock })).toBe(false)
    // A gone pid with a live session, with no pid file or with no recorded start time, is not ours.
    const gone = 2_147_483_600
    const session: ProcessRow[] = [{ pid: 77, ppid: 1, pgid: 77, sid: gone }]
    await rm(pidFile)
    expect(await stopTree(gone, { table: () => session, grace, clock })).toBe(false)
    await writeFile(pidFile, `${gone}\n`)
    expect(await stopTree(gone, { pidFile, table: () => session, grace, clock })).toBe(false)
    expect(attempts).toEqual([])

    // The pid file names our pid and the recorded start time matches: the whole tree is ours.
    alive.add(process.pid)
    alive.add(99)
    alive.add(98)
    alive.add(97)
    await writeFile(pidFile, `${process.pid}\n`)
    await writeFile(startFile, `${identify(process.pid)}\n`)
    const stopped = stopTree(process.pid, { pidFile, table: () => rows, grace, clock })
    expect(await settleWithClock(stopped)).toBe(true)
    expect(attempts.map((item) => item.group).toSorted((a, b) => a - b)).toEqual(
      [97, 98, 99, process.pid].toSorted((a, b) => a - b),
    )
    expect(attempts.every((item) => item.group !== 50 && item.signal === 'SIGTERM')).toBe(true)
    expect(existsSync(pidFile)).toBe(false)
    expect(existsSync(startFile)).toBe(false)

    // A matching start time is ours even when the group has emptied by then. Nothing was signalled, so it says so.
    attempts.length = 0
    alive.clear()
    rows.splice(1)
    await writeFile(pidFile, `${process.pid}\n`)
    await writeFile(startFile, `${identify(process.pid)}\n`)
    expect(await stopTree(process.pid, { pidFile, table: () => rows, grace, clock })).toBe(false)
    expect(attempts).toEqual([{ group: process.pid, signal: 'SIGTERM' }])
    expect(existsSync(pidFile)).toBe(false)
    expect(existsSync(startFile)).toBe(false)

    // Nothing in the table: the stop sent nothing, and says so.
    attempts.length = 0
    await writeFile(pidFile, `${process.pid}\n`)
    await writeFile(startFile, `${identify(process.pid)}\n`)
    expect(await stopTree(process.pid, { pidFile, table: () => [], grace, clock })).toBe(false)
    expect(attempts).toEqual([])
    expect(existsSync(pidFile)).toBe(false)

    // A start file above a pid file is removed even if another process took it while the tree stopped.
    alive.add(process.pid)
    await writeFile(pidFile, `${process.pid}\n`)
    await writeFile(startFile, `${identify(process.pid)}\n`)
    unlink = startFile
    const lost = stopTree(process.pid, { pidFile, table: () => rows, grace, clock })
    expect(await settleWithClock(lost)).toBe(true)
    expect(existsSync(pidFile)).toBe(false)

    // A pid file another process rewrote while this one stopped the tree is left alone.
    attempts.length = 0
    unlink = undefined
    alive.add(process.pid)
    await writeFile(pidFile, `${process.pid}\n`)
    await writeFile(startFile, `${identify(process.pid)}\n`)
    rewrite = true
    rewriteFile = pidFile
    const rewritten = stopTree(process.pid, { pidFile, table: () => rows, grace, clock })
    expect(await settleWithClock(rewritten)).toBe(true)
    expect(readFileSync(pidFile, 'utf8')).toBe('54321\n')
    expect(existsSync(startFile)).toBe(true)
  } finally {
    await removeTemp(dir)
  }
})

it('never sends KILL to a group another process took after the group exited', async () => {
  vi.useFakeTimers()
  // Group 10 exits on TERM. Before the grace ends, an unrelated process takes group id 10; group 12 ignores TERM.
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10, start: '10' },
    { pid: 12, ppid: 10, pgid: 12, sid: 10, start: '12' },
  ]
  const alive = new Set([10, 12])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        setTimeout(() => {
          alive.delete(10)
          const index = rows.findIndex((row) => row.pid === 10)
          rows.splice(index, 1, { pid: 50, ppid: 1, pgid: 10, sid: 50, start: '50' })
          alive.add(10)
        }, 20)
      }
      if (group === 12 && signal === 'SIGKILL') setTimeout(() => alive.delete(12), 40)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 100,
    clock,
  })
  await vi.advanceTimersByTimeAsync(300)
  await stopping
  expect(attempts.filter((item) => item.signal === 'SIGKILL')).toEqual([
    { group: 12, signal: 'SIGKILL' },
  ])
  expect(alive.has(10)).toBe(true)
  expect(rows.some((row) => row.pid === 50)).toBe(true)
})

it('finds a deep descendant in the first scan, before its tree exits', async () => {
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10 },
    { pid: 12, ppid: 13, pgid: 12 },
    { pid: 13, ppid: 14, pgid: 13 },
    { pid: 14, ppid: 10, pgid: 14 },
    { pid: 50, ppid: 1, pgid: 50 },
  ]
  const alive = new Set([10, 12, 13, 14])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group }) => alive.delete(group)),
  )
  await expect(
    stopTree(10, {
      leader: leaderOf(10, { exitCode: null, signalCode: null }),
      table: () => rows,
      grace: 1000,
      clock,
    }),
  ).resolves.toBe(true)
  expect(attempts.map((item) => item.group).toSorted((a, b) => a - b)).toEqual([10, 12, 13, 14])
  expect(alive.size).toBe(0)
})

it('reads the process table on its own when no table is given', async () => {
  vi.useFakeTimers()
  const savedPlatform = process.platform
  Object.defineProperty(process, 'platform', { value: 'linux', configurable: true })
  const marker = '/run/automation/owner'
  const stat = (
    pid: number,
    name: string,
    ppid: number,
    pgid: number,
    sid: number,
    start: number,
  ) => `${pid} (${name}) S ${ppid} ${pgid} ${sid} ${'0 '.repeat(15)}${start} 0 0`
  const files = new Map<string, string>([
    ['/proc/sys/kernel/random/boot_id', 'boot\n'],
    ['/proc/10/stat', stat(10, 'root', 1, 10, 10, 100)],
    ['/proc/11/stat', stat(11, 'worker', 1, 11, 99, 200)],
  ])
  let root = true
  vi.spyOn(fs, 'readdirSync').mockImplementation((() => (root ? ['10', '11'] : ['11'])) as never)
  vi.spyOn(fs, 'readFileSync').mockImplementation(((path: string) => {
    const found = files.get(path)
    if (found === undefined) throw Object.assign(new Error('gone'), { code: 'ENOENT' })
    return found
  }) as never)
  vi.spyOn(fs, 'readlinkSync').mockImplementation(((path: string) => {
    if (path === '/proc/11/fd/3') return marker
    throw Object.assign(new Error('gone'), { code: 'ENOENT' })
  }) as never)
  syncBuiltinESMExports()
  try {
    const alive = new Set([10, 11])
    const attempts: Signal[] = []
    vi.spyOn(process, 'kill').mockImplementation(
      recorder(alive, attempts, ({ group, signal }) => {
        if (group === 10 && signal === 'SIGTERM') {
          alive.delete(10)
          root = false
        }
        if (group === 11 && signal === 'SIGKILL') setTimeout(() => alive.delete(11), 20)
      }),
    )
    const stopping = stopTree(10, {
      leader: leaderOf(10, { exitCode: null, signalCode: null }),
      marker,
      grace: 50,
      clock,
    })
    await vi.advanceTimersByTimeAsync(500)
    await expect(stopping).resolves.toBe(true)
    expect(attempts.filter((item) => item.signal === 'SIGKILL')).toEqual([
      { group: 11, signal: 'SIGKILL' },
    ])
    expect(alive.has(11)).toBe(false)
  } finally {
    Object.defineProperty(process, 'platform', { value: savedPlatform, configurable: true })
  }
})

it('stops a process holding the run marker after its parent is gone and the session is unrelated', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [{ pid: 10, ppid: 1, pgid: 10, sid: 10, start: '10', owner: true }]
  const alive = new Set([10, 50])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        alive.delete(10)
        rows.splice(
          0,
          rows.length,
          {
            pid: 11,
            ppid: 1,
            pgid: 11,
            sid: 99,
            start: 'new',
            owner: true,
          },
          { pid: 50, ppid: 1, pgid: 50, sid: 50, start: 'other', owner: false },
        )
        alive.add(11)
      }
      if (group === 11 && signal === 'SIGKILL') setTimeout(() => alive.delete(11), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 50,
    clock,
    marker: 'the-marker',
  })
  await vi.advanceTimersByTimeAsync(500)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.filter((item) => item.signal === 'SIGKILL')).toEqual([
    { group: 11, signal: 'SIGKILL' },
  ])
  expect(alive.has(11)).toBe(false)
  expect(alive.has(50)).toBe(true)
})

it('stops a worker that starts in the session after its parent exits', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [{ pid: 10, ppid: 1, pgid: 10, sid: 10, start: '10' }]
  const alive = new Set([10])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        // The wrapper starts a worker and exits before the next scan: only the worker remains, reparented.
        alive.delete(10)
        rows.splice(0, rows.length, { pid: 11, ppid: 1, pgid: 11, sid: 10, start: '11' })
        alive.add(11)
      }
      if (group === 11 && signal === 'SIGTERM') setTimeout(() => alive.delete(11), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 0,
    clock,
  })
  await vi.advanceTimersByTimeAsync(200)
  await expect(stopping).resolves.toBe(true)
  expect(attempts).toContainEqual({ group: 11, signal: 'SIGTERM' })
  expect(alive.has(11)).toBe(false)
})

it('stops a worker found by the re-scan that ignores SIGTERM', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [{ pid: 10, ppid: 1, pgid: 10, sid: 10, start: '10' }]
  const alive = new Set([10])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        alive.delete(10)
        rows.splice(0, rows.length, { pid: 11, ppid: 1, pgid: 11, sid: 10, start: '11' })
        alive.add(11)
      }
      if (group === 11 && signal === 'SIGKILL') setTimeout(() => alive.delete(11), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 100,
    clock,
  })
  await vi.advanceTimersByTimeAsync(500)
  await expect(stopping).resolves.toBe(true)
  expect(attempts).toContainEqual({ group: 11, signal: 'SIGKILL' })
  expect(alive.has(11)).toBe(false)
})

it('ends session ownership when only processes of another session remain', async () => {
  vi.useFakeTimers()
  const alive = new Set([10, 11, 20])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') alive.delete(10)
      if (group === 11 && signal === 'SIGKILL') setTimeout(() => alive.delete(11), 20)
      if (group === 20 && signal === 'SIGKILL') setTimeout(() => alive.delete(20), 20)
    }),
  )
  const root = { pid: 10, ppid: 1, pgid: 10, sid: 10, start: '10' }
  const child = { pid: 11, ppid: 10, pgid: 11, sid: 11, start: '11' }
  const newcomer = { pid: 20, ppid: 1, pgid: 20, sid: 10, start: '20' }
  let scans = 0
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => {
      scans++
      if (scans === 1) return [root, child]
      return scans >= 5 ? [child, newcomer] : [child]
    },
    grace: 50,
    clock,
  })
  await vi.advanceTimersByTimeAsync(500)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.filter((item) => item.signal === 'SIGKILL')).toEqual([
    { group: 11, signal: 'SIGKILL' },
  ])
  expect(alive.has(20)).toBe(true)
})

it('ends session ownership once the session has no member in a scan', async () => {
  vi.useFakeTimers()
  const alive = new Set([10, 11, 20])
  const attempts: Signal[] = []
  let scans = 0
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') alive.delete(10)
      if (group === 11 && signal === 'SIGKILL') setTimeout(() => alive.delete(11), 20)
      if (group === 20 && signal === 'SIGKILL') setTimeout(() => alive.delete(20), 20)
    }),
  )
  const root = { pid: 10, ppid: 1, pgid: 10, sid: 10, start: '10' }
  const child = { pid: 11, ppid: 10, pgid: 11, sid: 11, start: '11' }
  const newcomer = { pid: 20, ppid: 1, pgid: 20, sid: 10, start: '20' }
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => {
      scans++
      if (scans === 1) return [root, child]
      if (scans === 2) return []
      return scans >= 5 ? [child, newcomer] : [child]
    },
    grace: 50,
    clock,
  })
  await vi.advanceTimersByTimeAsync(500)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.filter((item) => item.signal === 'SIGKILL')).toEqual([
    { group: 11, signal: 'SIGKILL' },
  ])
  expect(alive.has(20)).toBe(true)
})

it('keeps session ownership when the root pid appears in another session', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10, start: '10' },
    { pid: 11, ppid: 10, pgid: 11, sid: 11, start: '11' },
  ]
  const alive = new Set([10, 11, 12])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        // The root pid now runs in another session; the old session still has worker 12.
        rows.splice(
          rows.findIndex((row) => row.pid === 10),
          1,
          { pid: 10, ppid: 1, pgid: 10, sid: 99, start: 'new' },
          { pid: 12, ppid: 1, pgid: 12, sid: 10, start: '12' },
        )
        alive.delete(11)
        rows.splice(
          rows.findIndex((row) => row.pid === 11),
          1,
        )
      }
      if (group === 12 && signal === 'SIGKILL') setTimeout(() => alive.delete(12), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 50,
    clock,
  })
  await vi.advanceTimersByTimeAsync(500)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.filter((item) => item.signal === 'SIGKILL')).toEqual([
    { group: 12, signal: 'SIGKILL' },
  ])
})

it('keeps session ownership when the root row has no start in a later scan', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10, start: '10' },
    { pid: 11, ppid: 10, pgid: 11, sid: 11, start: '11' },
  ]
  const alive = new Set([10, 11, 12])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        rows.splice(
          rows.findIndex((row) => row.pid === 10),
          1,
          { pid: 10, ppid: 1, pgid: 10, sid: 10 },
          { pid: 12, ppid: 1, pgid: 12, sid: 10, start: '12' },
        )
        alive.delete(11)
        rows.splice(
          rows.findIndex((row) => row.pid === 11),
          1,
        )
      }
      if (group === 12 && signal === 'SIGKILL') setTimeout(() => alive.delete(12), 20)
      if (group === 10 && signal === 'SIGKILL') setTimeout(() => alive.delete(10), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 50,
    clock,
  })
  await vi.advanceTimersByTimeAsync(500)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.filter((item) => item.signal === 'SIGKILL')).toContainEqual({
    group: 12,
    signal: 'SIGKILL',
  })
})

it('does not accept an unverified session when the root row is from another session', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 99 },
    { pid: 11, ppid: 10, pgid: 11, sid: 10 },
  ]
  const alive = new Set([10, 11])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group }) => setTimeout(() => alive.delete(group), 20)),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 100,
    clock,
  })
  await vi.advanceTimersByTimeAsync(200)
  await expect(stopping).resolves.toBe(false)
  expect(attempts).toEqual([])
  expect(alive.has(10)).toBe(true)
  expect(alive.has(11)).toBe(true)
})

it('does not accept a new session that reuses the session id while the descendant lives', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10, start: '10' },
    { pid: 11, ppid: 10, pgid: 11, sid: 11, start: '11' },
  ]
  const alive = new Set([10, 11])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        // The wrapper ends; a new process with the root pid starts a new session 10 while descendant 11 lives.
        rows.splice(
          rows.findIndex((row) => row.pid === 10),
          1,
          { pid: 10, ppid: 1, pgid: 10, sid: 10, start: 'new' },
          { pid: 20, ppid: 10, pgid: 20, sid: 10, start: '20' },
        )
        alive.add(20)
      }
      if (group === 11 && signal === 'SIGKILL') setTimeout(() => alive.delete(11), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 50,
    clock,
  })
  await vi.advanceTimersByTimeAsync(500)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.filter((item) => item.signal === 'SIGKILL')).toEqual([
    { group: 11, signal: 'SIGKILL' },
  ])
  expect(alive.has(10)).toBe(true)
  expect(alive.has(20)).toBe(true)
})

it('keeps the root pid when the table has no row for it on the first scan', async () => {
  vi.useFakeTimers()
  const alive = new Set([10])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (signal === 'SIGKILL') setTimeout(() => alive.delete(group), 20)
    }),
  )
  let scans = 0
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => {
      scans++
      return scans === 1 ? [] : [{ pid: 10, ppid: 1, pgid: 10, start: 'a' }]
    },
    grace: 0,
    clock,
  })
  await vi.advanceTimersByTimeAsync(300)
  await expect(stopping).resolves.toBe(true)
  expect(attempts).toContainEqual({ group: 10, signal: 'SIGTERM' })
})

it('does not accept a root row with another start time when the first scan missed it', async () => {
  vi.useFakeTimers()
  const dir = await temp()
  try {
    const attempts: Signal[] = []
    const alive = new Set([process.pid])
    vi.spyOn(process, 'kill').mockImplementation(
      recorder(alive, attempts, ({ group }) => setTimeout(() => alive.delete(group), 20)),
    )
    const pidFile = join(dir, 'pid')
    await writeFile(pidFile, `${process.pid}\n`)
    await writeFile(`${pidFile}.start`, `${identify(process.pid)}\n`)
    let scans = 0
    const reused = { pid: process.pid, ppid: 1, pgid: process.pid, start: 'reused' }
    const stopping = stopTree(process.pid, {
      pidFile,
      grace: 50,
      clock,
      table: () => {
        scans++
        return scans === 1 ? [] : [reused]
      },
    })
    await vi.advanceTimersByTimeAsync(200)
    await expect(stopping).resolves.toBe(false)
    expect(attempts).toEqual([])
    expect(alive.has(process.pid)).toBe(true)
  } finally {
    await removeTemp(dir)
  }
})

it('stops a descendant that started its own session while its parent is in the tree', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10 },
    { pid: 11, ppid: 10, pgid: 11, sid: 11 },
  ]
  const alive = new Set([10, 11])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group }) => setTimeout(() => alive.delete(group), 20)),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 1000,
    clock,
  })
  await vi.advanceTimersByTimeAsync(200)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.map((item) => item.group).toSorted((a, b) => a - b)).toEqual([10, 11])
  expect(alive.size).toBe(0)
})

it('does not signal a reused pid whose start time differs, without sessions', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, start: 'a' },
    { pid: 11, ppid: 10, pgid: 11, start: 'b' },
  ]
  const alive = new Set([10, 11])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (signal === 'SIGTERM' && group === 10) {
        alive.delete(10)
        rows.splice(
          rows.findIndex((row) => row.pid === 10),
          1,
        )
      }
      if (signal === 'SIGTERM' && group === 11) {
        // The old process 11 ended; another process took its pid and group, with its own start time.
        rows.splice(
          rows.findIndex((row) => row.pid === 11),
          1,
          {
            pid: 11,
            ppid: 1,
            pgid: 11,
            start: 'c',
          },
        )
      }
      if (signal === 'SIGKILL' && group === 11) setTimeout(() => alive.delete(11), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 50,
    clock,
  })
  await vi.advanceTimersByTimeAsync(1000)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.map((item) => item.signal)).toEqual(['SIGTERM', 'SIGTERM'])
  expect(alive.has(11)).toBe(true)
})

it('does not accept a reused root pid with another start time', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, start: 'a' },
    { pid: 11, ppid: 10, pgid: 11, start: 'b' },
  ]
  const alive = new Set([10, 11])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        // The wrapper ended; another process took its pid and group, with another start time.
        rows.splice(
          rows.findIndex((row) => row.pid === 10),
          1,
          {
            pid: 10,
            ppid: 1,
            pgid: 10,
            start: 'c',
          },
        )
      }
      if (group === 11 && signal === 'SIGTERM') {
        alive.delete(11)
        rows.splice(
          rows.findIndex((row) => row.pid === 11),
          1,
        )
      }
      if (signal === 'SIGKILL') setTimeout(() => alive.delete(group), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 50,
    clock,
  })
  await vi.advanceTimersByTimeAsync(1000)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.map((item) => item.group).toSorted((a, b) => a - b)).toEqual([10, 11])
  expect(attempts.every((item) => item.signal === 'SIGTERM')).toBe(true)
  expect(alive.has(10)).toBe(true)
})

it('keeps a known descendant after its parent exits while its start time matches', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [
    { pid: 11, ppid: 10, pgid: 11, start: 'b' },
    { pid: 10, ppid: 1, pgid: 10, start: 'a' },
  ]
  const alive = new Set([10, 11])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        alive.delete(10)
        rows.splice(
          rows.findIndex((row) => row.pid === 10),
          1,
        )
      }
      if (group === 11 && signal === 'SIGKILL') setTimeout(() => alive.delete(11), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 50,
    clock,
  })
  await vi.advanceTimersByTimeAsync(500)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.filter((item) => item.signal === 'SIGKILL')).toEqual([
    { group: 11, signal: 'SIGKILL' },
  ])
  expect(alive.has(11)).toBe(false)
})

it('keeps a descendant in another session after its parent exits and it ignores SIGTERM', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10, start: '10' },
    { pid: 11, ppid: 10, pgid: 11, sid: 11, start: '11' },
  ]
  const alive = new Set([10, 11])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        alive.delete(10)
        rows.splice(
          rows.findIndex((row) => row.pid === 10),
          1,
        )
      }
      if (group === 11 && signal === 'SIGKILL') setTimeout(() => alive.delete(11), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 50,
    clock,
  })
  await vi.advanceTimersByTimeAsync(500)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.filter((item) => item.signal === 'SIGKILL')).toEqual([
    { group: 11, signal: 'SIGKILL' },
  ])
  expect(alive.has(11)).toBe(false)
})

it('escalates to SIGKILL at the exact TERM deadline', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [{ pid: 10, ppid: 1, pgid: 10, sid: 10 }]
  const alive = new Set([10])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      // The command ignores TERM and ends by itself during the poll after the deadline.
      if (signal === 'SIGTERM') setTimeout(() => alive.delete(group), 50)
      if (signal === 'SIGKILL') setTimeout(() => alive.delete(group), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 40,
    clock,
  })
  await vi.advanceTimersByTimeAsync(300)
  await expect(stopping).resolves.toBe(true)
  expect(attempts).toContainEqual({ group: 10, signal: 'SIGKILL' })
})

it('sends no SIGTERM to a worker announced after the TERM deadline', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [{ pid: 10, ppid: 1, pgid: 10, sid: 10 }]
  const alive = new Set([10])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 10 && signal === 'SIGTERM') {
        // A handler adds a worker while the tree is still alive, after the deadline reached by grace 0.
        rows.push({ pid: 11, ppid: 1, pgid: 11, sid: 10 })
        alive.add(11)
      }
      if (signal === 'SIGKILL') setTimeout(() => alive.delete(group), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 0,
    clock,
  })
  await vi.advanceTimersByTimeAsync(300)
  await expect(stopping).resolves.toBe(true)
  expect(attempts.some((item) => item.group === 11 && item.signal === 'SIGTERM')).toBe(false)
  expect(attempts).toContainEqual({ group: 11, signal: 'SIGKILL' })
})

it('keeps the root pid when the table gives its start time only on a later scan', async () => {
  vi.useFakeTimers()
  const rows: ProcessRow[] = [{ pid: 10, ppid: 1, pgid: 10 }]
  const alive = new Set([10])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (signal === 'SIGTERM')
        rows.splice(0, rows.length, { pid: 10, ppid: 1, pgid: 10, start: 'a' })
      if (signal === 'SIGKILL') setTimeout(() => alive.delete(group), 20)
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 0,
    clock,
  })
  await vi.advanceTimersByTimeAsync(300)
  await expect(stopping).resolves.toBe(true)
  expect(attempts).toContainEqual({ group: 10, signal: 'SIGKILL' })
})

it('stops a descendant that changed parent between scans, through the session it kept', async () => {
  vi.useFakeTimers()
  // Handler 11 leads group 11. After it takes TERM it starts a worker that leads group 12 and exits; the worker is
  // reparented to 1 before the next scan, but keeps the wrapper's session 10.
  const rows: ProcessRow[] = [
    { pid: 10, ppid: 1, pgid: 10, sid: 10 },
    { pid: 11, ppid: 10, pgid: 11, sid: 10 },
  ]
  const alive = new Set([10, 11])
  const attempts: Signal[] = []
  vi.spyOn(process, 'kill').mockImplementation(
    recorder(alive, attempts, ({ group, signal }) => {
      if (group === 11 && signal === 'SIGTERM') {
        setTimeout(() => {
          alive.delete(11)
          rows.splice(
            rows.findIndex((row) => row.pid === 11),
            1,
          )
          rows.push({ pid: 12, ppid: 1, pgid: 12, sid: 10 })
          alive.add(12)
        }, 10)
      } else if (signal === 'SIGTERM' || signal === 'SIGKILL') {
        setTimeout(() => alive.delete(group), 40)
      }
    }),
  )
  const stopping = stopTree(10, {
    leader: leaderOf(10, { exitCode: null, signalCode: null }),
    table: () => rows,
    grace: 1000,
    clock,
  })
  await vi.advanceTimersByTimeAsync(500)
  await stopping
  expect(attempts.some((item) => item.group === 12)).toBe(true)
  expect(alive.has(12)).toBe(false)
  expect(alive.has(10)).toBe(false)
  expect(alive.has(11)).toBe(false)
})
