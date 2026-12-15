import { execFileSync, spawn } from 'node:child_process'
import type { ChildProcess, ChildProcessByStdio, SpawnOptions } from 'node:child_process'
import {
  closeSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  writeFileSync,
} from 'node:fs'
import { mkdir, readdir, readFile, rm } from 'node:fs/promises'
import { constants as osConstants } from 'node:os'
import { dirname, join } from 'node:path'
import type { Readable, Writable } from 'node:stream'
import { setTimeout as sleep } from 'node:timers/promises'

/** The program cannot start until its pid is recorded; a parent that dies before go gives EOF instead. */
export const handshake = 'read -r _ || exit 1; exec "$0" "$@"'

export type GroupProcess = ChildProcessByStdio<Writable, Readable, Readable>
/**
 * A process group this process started: the leader's child process and the end of its group: `true`, or `false` when
 * a member survived KILL. `closed` resolves when its output pipes have closed.
 */
export type Group = { child: GroupProcess; ended: Promise<boolean>; closed: Promise<void> }
/**
 * What a started group gives its owner. A group whose output goes straight to files has no output pipes to read.
 * `ended` resolves once the leader has exited and nothing of its group is left: `true`, or `false` when a member
 * survived KILL. `closed` resolves when its output pipes, if any, have closed.
 */
export type StartedGroup = { child: ChildProcess; ended: Promise<boolean>; closed: Promise<void> }

/**
 * Signalling a group needs positive evidence that it is ours: its leader not yet reaped by this process, or a pid file
 * whose recorded start time is the leader's. While any member lives, the kernel never gives the group's id to
 * another process; once it is empty, reuse needs the pid counter to wrap. So a group verified once stays ours while
 * it is polled every few milliseconds, never across a gap.
 */

/**
 * The `process.kill` target for the whole group `pid` leads. Every group signal goes through here: only an integer above
 * 1 names a group of ours. `kill(-1)` signals every process of the user and `kill(-0)` the caller's own group, so a
 * wrong pid throws instead of reaching the kernel (#562356: a test's fake child with pid 1 ended a desktop session
 * through the Claude Code provider's own group kill).
 */
export function groupTarget(pid: number) {
  if (!Number.isSafeInteger(pid) || pid <= 1) throw new Error(`Not a process group: ${pid}`)
  return -pid
}

/** One process of the host's table: its pid, its parent, its process group, and its session and start time if known. */
export type ProcessRow = {
  pid: number
  ppid: number
  pgid: number
  sid?: number
  start?: string
  /** Set by `processTable(marker)` when the process holds fd 3 open on that marker file. */
  owner?: boolean
}

/**
 * Every process of this host: `/proc` on Linux, `ps` on Darwin. A process that ends while the table is read is left
 * out.
 */
export function processTable(marker?: string): ProcessRow[] {
  if (process.platform === 'darwin') {
    const output = execFileSync('ps', ['-A', '-o', 'pid=,ppid=,pgid=,lstart='], {
      encoding: 'utf8',
    })
    const rows: ProcessRow[] = []
    for (const line of output.split('\n')) {
      // The start time keeps its own spacing (a padded day such as `Dec  7`), as `identify` reads it.
      const match = /^\s*(\d+)\s+(\d+)\s+(\d+)(?:\s+(.*))?$/.exec(line)
      if (!match) continue
      const [pid, ppid, pgid] = [Number(match[1]), Number(match[2]), Number(match[3])]
      if (!pid || !Number.isFinite(ppid) || !Number.isFinite(pgid)) continue
      const start = match[4]?.trim()
      rows.push({ pid, ppid, pgid, ...(start ? { start } : {}) })
    }
    return rows
  }
  const rows: ProcessRow[] = []
  // The start time shares the format of `identify` (boot id and ticks), so a verified start time matches the table.
  const boot = readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim()
  for (const name of readdirSync('/proc')) {
    if (!/^\d+$/.test(name)) continue
    let stat: string
    try {
      stat = readFileSync(`/proc/${name}/stat`, 'utf8')
    } catch {
      // The process ended between the listing and the read.
      continue
    }
    // Field 2 is the name, in parentheses and possibly with spaces; fields 3 to 6 are the state, ppid, pgid and session,
    // and field 22 is the start time in ticks since boot.
    const rest = stat.slice(stat.lastIndexOf(')') + 2).split(' ')
    const ppid = Number(rest[1])
    const pgid = Number(rest[2])
    const sid = Number(rest[3])
    const start = rest[19]
    if (Number.isFinite(ppid) && Number.isFinite(pgid) && Number.isFinite(sid)) {
      const pid = Number(name)
      // An inherited marker file descriptor is an ownership proof that survives parent exit and pid reuse.
      let owner = false
      if (marker !== undefined) {
        try {
          owner = readlinkSync(`/proc/${pid}/fd/3`) === marker
        } catch {
          // The process has no fd 3, or ended while its descriptors were read.
        }
      }
      rows.push({
        pid,
        ppid,
        pgid,
        sid,
        ...(start ? { start: `${boot}:${start}` } : {}),
        ...(owner ? { owner } : {}),
      })
    }
  }
  return rows
}

/** Who process `pid` is, the same on every read while it lives (its start time), or undefined once it is gone. */
export function identify(pid: number): string | undefined {
  if (process.platform === 'darwin') {
    try {
      return execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8' }).trim()
    } catch {
      // ps exits 1 when the pid is gone.
      return undefined
    }
  }
  let stat: string
  try {
    stat = readFileSync(`/proc/${pid}/stat`, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
  // Field 22 is the start time in ticks since boot; the name before it may hold spaces. The boot id tells boots apart.
  const ticks = stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19]
  return `${readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim()}:${ticks}`
}

/** Darwin returns EPERM for zombie-only groups too; permission denial alone proves nothing. */
function darwinEnded(pid: number, denied: unknown) {
  if (process.platform !== 'darwin' || (denied as NodeJS.ErrnoException).code !== 'EPERM')
    return false
  try {
    const output = execFileSync('ps', ['-A', '-o', 'pgid=,stat='], { encoding: 'utf8' })
    let found = false
    for (const line of output.trim().split('\n')) {
      const row = /^(\d+)\s+([?IRSTUZ][+<>AELNSsVWX]*)$/.exec(line.trim())
      if (!row) return false
      if (Number(row[1]) !== pid) continue
      found = true
      if (!row[2].startsWith('Z')) return false
    }
    if (found) return true
    // A group may disappear during ps; an empty snapshot alone is not proof.
    try {
      process.kill(groupTarget(pid), 0)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ESRCH') return true
      throw error
    }
  } catch (cause) {
    // Failed inspection must retain the original permission failure, never report the group gone.
    Object.assign(denied as Error, { cause })
  }
  return false
}

/** Whether group `pid` still exists, excluding Darwin's zombie-only groups. */
export function groupAlive(pid?: number) {
  if (!pid) return false
  const target = groupTarget(pid)
  try {
    process.kill(target, 0)
    return true
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ESRCH' || darwinEnded(pid, error)) return false
    throw error
  }
}

/** Like `groupAlive`, but a member this process may not probe (EPERM) counts as alive. */
function probe(pid: number) {
  try {
    return groupAlive(pid)
  } catch (error) {
    // A member of another user survived, so the group is still there.
    if ((error as NodeJS.ErrnoException).code === 'EPERM') return true
    throw error
  }
}

function send(pid: number, name: NodeJS.Signals) {
  const target = groupTarget(pid)
  try {
    process.kill(target, name)
    return true
  } catch (error) {
    // The group may empty between the check and the signal.
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH' && !darwinEnded(pid, error)) throw error
    return false
  }
}

/** A wait on a clock: the real timer by default, a fake clock in tests. */
export type Clock = { sleep(ms: number, signal?: AbortSignal): Promise<void> }
/** The real clock: waits on a timer that an aborted signal cancels. */
export const realClock: Clock = {
  sleep: (ms, signal) => sleep(ms, undefined, { signal }),
}

/** `promise`'s value, or undefined when it takes longer than `ms`. */
function within<T>(promise: Promise<T>, ms: number, clock: Clock = realClock) {
  const timer = new AbortController()
  return Promise.race([
    promise,
    clock.sleep(ms, timer.signal).catch(
      // Aborted once `promise` settled first; the race already has its value.
      () => undefined,
    ),
  ]).finally(() => timer.abort())
}

/** Poll group `pid` until it is empty or `ms` passed; whether it is empty. */
async function gone(pid: number, ms: number) {
  const deadline = Date.now() + ms
  while (groupAlive(pid) && Date.now() < deadline) await sleep(20)
  return !groupAlive(pid)
}

/** Stop group `pid`, verified ours just now: TERM, KILL after `grace` ms; whether it emptied. */
async function drain(pid: number, grace: number) {
  send(pid, 'SIGTERM')
  if (await gone(pid, grace)) return true
  send(pid, 'SIGKILL')
  return gone(pid, 3000)
}

/**
 * Start `program` as the leader of its own process group, held behind the handshake until `pidFile` (when given)
 * records it. `exec` keeps the pid and group, and the program gets an empty stdin. When the leader exits, whatever it
 * left in its group is stopped too (TERM, KILL after `grace` ms): nothing of a group outlives its leader. A failed pid
 * write throws; the held process then reads EOF and exits without running.
 */
export function spawnGroup(
  program: string,
  args: string[],
  options: Omit<SpawnOptions, 'detached' | 'stdio'> & { pidFile?: string; grace?: number },
): Group {
  return startGroup(program, args, options, ['pipe', 'pipe', 'pipe']) as Group
}

/**
 * Like `spawnGroup`, with the child's stdout and stderr written straight to files. Nothing of its output passes
 * through a pipe to this process.
 */
export function spawnOutputGroup(
  program: string,
  args: string[],
  options: Omit<SpawnOptions, 'detached' | 'stdio'> & {
    pidFile?: string
    grace?: number
    output: { stdout: string; stderr: string }
    /** A file the child holds open as fd 3, inherited by its descendants as proof of ownership. */
    marker: string
  },
): StartedGroup {
  const { output, marker, ...rest } = options
  const files: number[] = []
  try {
    files.push(openSync(output.stdout, 'a'))
    files.push(openSync(output.stderr, 'a'))
    const markerFd = openSync(marker, 'a')
    files.push(markerFd)
    return startGroup(program, args, rest, ['pipe', files[0], files[1], markerFd])
  } finally {
    for (const fd of files) closeSync(fd)
  }
}

function startGroup(
  program: string,
  args: string[],
  options: Omit<SpawnOptions, 'detached' | 'stdio'> & { pidFile?: string; grace?: number },
  stdio: ['pipe', 'pipe', 'pipe'] | ['pipe', number, number] | ['pipe', number, number, number],
): StartedGroup {
  const { pidFile, grace = 3000, ...rest } = options
  const child = spawn('/bin/sh', ['-c', handshake, program, ...args], {
    ...rest,
    detached: true,
    stdio,
  }) as GroupProcess
  child.stdin.on('error', () => {
    // A process that exits before reading go closes the pipe; its exit reports what happened.
  })
  const left = new Promise<boolean>((resolve, reject) => {
    child.once('error', () => resolve(false))
    // Checked in the same tick as the leader's reaping, so a group still there is ours. A member this process may not
    // probe (EPERM) must not throw inside the listener.
    child.once('exit', () => {
      try {
        resolve(groupAlive(child.pid))
      } catch (error) {
        reject(error)
      }
    })
  })
  const ended = left
    .then((remains) => !remains || drain(child.pid!, grace))
    .catch(
      // A member this process may not signal survived; stopGroup reports that the group did not exit.
      () => false,
    )
  const closed = new Promise<void>((resolve) => child.once('close', () => resolve()))
  if (child.pid === undefined) return { child, ended, closed }
  try {
    if (pidFile) {
      writeFileSync(`${pidFile}.start`, `${identify(child.pid)}\n`)
      writeFileSync(pidFile, `${child.pid}\n`)
    }
  } catch (error) {
    child.stdin.end()
    throw error
  }
  child.stdin.end('\n')
  return { child, ended, closed }
}

/** A file's trimmed text, or undefined when there is none. */
async function text(path: string) {
  try {
    return (await readFile(path, 'utf8')).trim()
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

/** The pid a pid file names, or undefined when there is none. Its leader's start time sits next to it, in `.start`. */
export async function readPidFile(path: string) {
  const value = await text(path)
  if (value === undefined) return undefined
  const pid = Number(value)
  // 1 is init, never a group of ours; stopGroup would signal -1, every process of the user.
  if (!Number.isSafeInteger(pid) || pid <= 1) throw new Error(`Invalid pid file ${path}`)
  return pid
}

/**
 * Stop the whole group `pid` and wait until nothing of it is left; rejects when a member survives KILL.
 * - With `leader`, the group this process started: signalled only while its leader is unreaped; after that the
 *   leader's own exit stops the rest (`Group.ended`).
 * - Otherwise `pidFile` must name `pid` and record its leader's start time: a recycled pid, or a leader that is gone,
 *   is never signalled. A file without a start time (written by hand or by an older Ultimate) counts while its pid
 *   runs and leads its group.
 *
 * The pid file is removed once the group is gone, unless it names another process by then.
 */
export async function stopGroup(
  pid: number,
  options: { pidFile?: string; leader?: Group; grace?: number } = {},
) {
  const { pidFile, leader, grace = 3000 } = options
  const unreaped = () => leader!.child.exitCode === null && leader!.child.signalCode === null
  if (leader) {
    if (unreaped()) {
      send(pid, 'SIGTERM')
      if ((await within(leader.ended, grace)) === undefined && unreaped()) send(pid, 'SIGKILL')
    }
    // After a KILL the leader's exit drains the rest of the group, with its own grace. `ended` is settled once and
    // for all, so a group that reported a survivor is probed again: once empty, it exited after all.
    if (!(await within(leader.ended, grace + 3500)) && (unreaped() || probe(pid)))
      throw new Error(`Process group ${pid} did not exit`)
  } else {
    const recorded = pidFile && (await readPidFile(pidFile)) === pid
    const start = recorded ? await text(`${pidFile}.start`) : undefined
    const ours =
      recorded &&
      (start === undefined
        ? identify(pid) !== undefined && groupAlive(pid)
        : identify(pid) === start)
    if (ours && !(await drain(pid, grace))) throw new Error(`Process group ${pid} did not exit`)
  }
  if (pidFile && (await readPidFile(pidFile)) === pid) {
    await rm(`${pidFile}.start`, { force: true })
    await rm(pidFile, { force: true })
  }
}

/** How long `stopTree` waits between checks of the groups it is stopping. */
const STOP_POLL_MS = 20

/**
 * Stop the process tree `pid` leads: its own group and the group of every descendant, however deep. A descendant in its
 * own group, such as the command GNU `timeout` starts, is stopped with its tree. Groups unrelated to the tree are never
 * signalled. The call returns once every group of the tree is gone; it rejects when a group survives KILL. It returns
 * whether it signalled a group it verified as the tree's.
 *
 * The tree is `pid`'s, verified as `stopGroup` verifies it: a leader this process still holds unreaped, or a `pidFile`
 * that names `pid` and records its leader's start time. On Linux a descendant keeps the session the wrapper leads, so
 * it stays in the tree after its parent exits; a process table without sessions keeps known pids and their children.
 */
export async function stopTree(
  pid: number,
  options: {
    pidFile?: string
    leader?: StartedGroup
    grace?: number
    table?: () => ProcessRow[]
    /** The marker file a command's processes hold as fd 3; rows holding it are the tree's. */
    marker?: string
    /** Paces the checks: the real timer by default, a fake clock in tests. */
    clock?: Clock
  } = {},
): Promise<boolean> {
  const {
    pidFile,
    leader,
    grace = 3000,
    table = () => processTable(options.marker),
    marker,
    clock = realClock,
  } = options
  let rootStart: string | undefined
  let rootKnown = false
  if (leader) {
    // The group of a leader this process started is ours while that leader is unreaped; its exit drains its group.
    if (!(leader.child.exitCode === null && leader.child.signalCode === null)) {
      if (!(await within(leader.ended, grace + 3500, clock)) && probe(pid))
        throw new Error(`Process group ${pid} did not exit`)
      return false
    }
  } else {
    const recorded = pidFile !== undefined && (await readPidFile(pidFile)) === pid
    const start = recorded ? await text(`${pidFile}.start`) : undefined
    if (!recorded || start === undefined || identify(pid) !== start) return false
    rootStart = start
    rootKnown = true
  }
  // The groups the tree leads now: its own group and every group a descendant leads. Every scan derives membership
  // from the current table: descendants of a known member, and session members on Linux, with known start times
  // verifying a pid that left the tree's parent chain. A group with no live member drops out, so a reused group id is
  // never signalled.
  const members = new Map<number, string | undefined>()
  let groups = new Set<number>()
  let session = false
  const signalled = new Map<number, NodeJS.Signals>()
  let sent = false
  const scan = () => {
    const rows = table()
    if (!rootKnown) {
      const root = rows.find((row) => row.pid === pid)
      if (root?.start !== undefined) {
        rootStart = root.start
        rootKnown = true
      }
    }
    // A row that took the root pid and session with another start time ends any earlier session ownership.
    if (
      rows.some(
        (row) =>
          row.pid === pid &&
          row.sid === pid &&
          rootKnown &&
          row.start !== undefined &&
          row.start !== rootStart,
      )
    )
      session = false
    const current = new Map(rows.map((row) => [row.pid, row]))
    const anchored = (row: ProcessRow) => {
      if (marker !== undefined && row.owner === true) return true
      if (row.pid === pid) {
        if (row.sid !== undefined && row.sid !== pid) return false
        return !rootKnown || row.start === rootStart
      }
      const known = members.get(row.pid)
      return known !== undefined && row.start === known
    }
    const oursPids = new Set<number>()
    let grew = true
    while (grew) {
      grew = false
      for (const row of rows) {
        if (oursPids.has(row.pid)) continue
        const parent = current.get(row.ppid)
        const oursRow =
          anchored(row) ||
          (parent !== undefined && oursPids.has(parent.pid)) ||
          (session && row.sid === pid)
        if (!oursRow) continue
        oursPids.add(row.pid)
        members.set(row.pid, row.start)
        if (row.sid === pid) session = true
        grew = true
      }
    }
    if (!rows.some((row) => row.sid === pid)) session = false
    groups = new Set<number>()
    for (const row of rows) {
      if (!oursPids.has(row.pid) || row.pgid <= 1) continue
      groups.add(row.pgid)
    }
  }
  const emptied = () => [...groups].every((group) => !probe(group))
  const signal = (name: NodeJS.Signals) => {
    for (const group of groups) {
      if (signalled.get(group) === name) continue
      signalled.set(group, name)
      if (send(group, name)) sent = true
    }
  }
  const settleUntil = async (until: number, name: NodeJS.Signals) => {
    for (;;) {
      scan()
      signal(name)
      if (emptied()) {
        // A process that ended after its signal may have started a worker in the same session: scan again before
        // deciding the tree has emptied.
        scan()
        signal(name)
        if (emptied()) return true
      }
      if (Date.now() >= until) return false
      await clock.sleep(STOP_POLL_MS)
    }
  }
  const termsDone = await settleUntil(Date.now() + grace, 'SIGTERM')
  if (!termsDone && !(await settleUntil(Date.now() + 3000, 'SIGKILL'))) {
    throw new Error(`Process group ${pid} did not exit`)
  }
  if (pidFile && (await readPidFile(pidFile)) === pid) {
    await rm(`${pidFile}.start`, { force: true })
    await rm(pidFile, { force: true })
  }
  return sent
}

/**
 * Wait until `group`'s output pipes close. A process outside the group (`setsid`) can hold them open forever, so after
 * `ms` they are closed from this end.
 */
export async function closeOutput(group: Pick<Group, 'child' | 'closed'>, ms = 1000) {
  if (
    (await within(
      group.closed.then(() => true),
      ms,
    )) === undefined
  ) {
    group.child.stdout.destroy()
    group.child.stderr.destroy()
    await group.closed
  }
}

/**
 * Run `program` as a recorded process group to its end and resolve its exit code (128 + signal number when a signal
 * ended it). A `signal` aborted before the start runs nothing; an abort later stops the group. Nothing of the group
 * outlives the run, and the pid file goes with it.
 */
export async function runGroup(
  program: string,
  args: string[],
  options: {
    cwd: string
    pidFile: string
    env?: NodeJS.ProcessEnv
    signal?: AbortSignal
    grace?: number
    onOutput: (text: string) => void
  },
) {
  const { signal, grace, onOutput, ...spawnOptions } = options
  await mkdir(dirname(options.pidFile), { recursive: true })
  signal?.throwIfAborted()
  const group = spawnGroup(program, args, { ...spawnOptions, grace })
  const { child } = group
  const exited = new Promise<number>((resolve, reject) => {
    child.once('error', reject)
    child.once('exit', (code, name) =>
      resolve(code ?? (name ? 128 + (osConstants.signals[name] ?? 0) : 1)),
    )
  })
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8')
    stream.on('data', onOutput)
  }
  const stop = () =>
    child.pid === undefined
      ? Promise.resolve()
      : stopGroup(child.pid, { pidFile: options.pidFile, leader: group, grace })
  // A stop that fails while the leader still runs ends the run at once.
  const failure = Promise.withResolvers<never>()
  const halt = () => {
    stop().catch(failure.reject)
  }
  signal?.addEventListener('abort', halt, { once: true })
  try {
    const code = await Promise.race([exited, failure.promise])
    await stop()
    await closeOutput(group)
    return code
  } finally {
    signal?.removeEventListener('abort', halt)
  }
}

/** Stop every group a `*.pid` file in `directory` names, except files `keep` accepts: what a crash left behind. */
export async function sweepPidFiles(
  directory: string,
  keep: (name: string) => boolean = () => false,
) {
  let names: string[]
  try {
    names = await readdir(directory)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return
    throw error
  }
  for (const name of names.filter((file) => file.endsWith('.pid') && !keep(file))) {
    const pidFile = join(directory, name)
    const pid = await readPidFile(pidFile)
    if (pid) await stopGroup(pid, { pidFile })
  }
}
