/**
 * The records of the processes a conversation started. One folder per process: its command, its output, its pid, and
 * the exit code its own shell wrote, so what happened survives a crash of this server. Nothing here knows a host: the
 * operations take the launcher, the folder and the live groups, so a test runs them with a fake group.
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import type { Launcher, Running } from './api.ts'
import type { ProcessRecord } from './refs.ts'

/** A run a restart found unfinished: stopped, and recorded with this reason. */
export const RESTART_REASON = 'stopped when the server restarted'
/** A run the host closed: stopped, and recorded with this reason. */
export const CLOSED_REASON = 'stopped when the server closed'
/** A run its conversation concluded: stopped, and recorded with this reason. */
export const CONCLUDED_REASON = 'stopped when the conversation concluded'
/** A run the user killed: stopped, and recorded with this reason. */
export const KILLED_REASON = 'killed'
/** A run whose group went away without writing an exit code, such as a killed leader. */
const NO_EXIT = 'the command ended without an exit code'

/** A group this process holds, by record id. */
export type Live = {
  id: string
  folder: string
  running: Running
  /** Every chunk of output written to the log, in order. Nothing reads the log before it settles. */
  written: Promise<void>
  /** Resolves once the group ended and its output is on disk. */
  settled: Promise<void>
  /** The code the group ended with, once known: a read that overtakes the exit file's write still says how it ended. */
  code?: number | null
}

/** What a process needs: where its records live, the groups, and the groups this process holds. */
export type Deps = {
  launcher: Launcher
  root: string
  live: Map<string, Live>
  /** How long `run` waits for a command that ends at once before it reports the process running. */
  settleWait: number
  /** How long one `wait` blocks without a `timeout`, in milliseconds; 600 s on this host. */
  waitCap: number
}

/** What a process's own folder keeps about it, written once at its start. */
type Meta = {
  command: string
  /** The folder the command runs in. */
  cwd: string
  conversationId: number
  startedAt: number
  /** The tool call that started it: a replay of that call finds this record instead of starting a second process. */
  call?: string
}

/** `~/.ultimate/processes/<project>`: one home keeps one set of records. */
export const rootOf = (host: { userHome: string; home: string }) =>
  join(host.userHome, '.ultimate/processes', basename(host.home))

/** `p1`, `p2`: the record's id is its folder's name. */
const ID = /^p\d+$/
const file = (deps: Deps, id: string, name: string) => join(deps.root, id, name)

async function text(path: string) {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

async function metaOf(deps: Deps, id: string): Promise<Meta> {
  if (!ID.test(id)) throw new Error(`Unknown process: ${id}`)
  const stored = await text(file(deps, id, 'meta.json'))
  if (stored === undefined) throw new Error(`Unknown process: ${id}`)
  return JSON.parse(stored) as Meta
}

/** The pid the record's pid file names; 1 is init, never a group of ours. */
async function pidOf(deps: Deps, id: string) {
  const stored = Number((await text(file(deps, id, 'pid')))?.trim())
  return Number.isSafeInteger(stored) && stored > 1 ? stored : undefined
}

/** Keep both bounds, even for one very long line. */
export function trimLog(output: string): string {
  const lines = output.split('\n').slice(-2001).join('\n')
  const bytes = Buffer.from(lines)
  return bytes.length > 256 * 1024 ? bytes.subarray(-256 * 1024).toString('utf8') : lines
}

/** The record's output as it stands, bounded: the last 2000 lines or 256 KiB. */
export async function outputOf(deps: Deps, id: string): Promise<string> {
  await metaOf(deps, id)
  await deps.live.get(id)?.written
  return trimLog((await text(file(deps, id, 'output.log'))) ?? '')
}

/** The last `lines` lines of it, exactly that many when it has them. */
export async function linesOf(deps: Deps, id: string, lines: number) {
  const output = await outputOf(deps, id)
  if (!output) return ''
  return output.replace(/\n$/, '').split('\n').slice(-Math.max(lines, 0)).join('\n')
}

/** What the record's own files say about it now. */
export async function read(deps: Deps, id: string): Promise<ProcessRecord> {
  const meta = await metaOf(deps, id)
  await deps.live.get(id)?.written
  const base = {
    id,
    command: meta.command,
    cwd: meta.cwd,
    conversationId: meta.conversationId,
    startedAt: meta.startedAt,
    ...(meta.call === undefined ? {} : { call: meta.call }),
  }
  const pid = await pidOf(deps, id)
  const ended = Number((await text(file(deps, id, 'ended')))?.trim())
  const endedAt = Number.isFinite(ended) ? { endedAt: ended } : {}
  const stopped = (await text(file(deps, id, 'stop')))?.trim()
  if (stopped)
    return { ...base, ...endedAt, state: 'stopped', reason: stopped, ...(pid ? { pid } : {}) }
  const exit = (await text(file(deps, id, 'exit')))?.trim()
  if (exit !== undefined && Number.isFinite(Number(exit)))
    return { ...base, ...endedAt, state: 'done', exitCode: Number(exit), ...(pid ? { pid } : {}) }
  const live = deps.live.get(id)
  // The group just ended: its code is known here before its exit file lands.
  if (live?.code === null)
    return { ...base, ...endedAt, state: 'stopped', reason: NO_EXIT, ...(pid ? { pid } : {}) }
  if (live?.code !== undefined)
    return { ...base, ...endedAt, state: 'done', exitCode: live.code, ...(pid ? { pid } : {}) }
  if (live || (pid !== undefined && deps.launcher.alive(pid)))
    return { ...base, state: 'running', ...(pid ? { pid } : {}) }
  return { ...base, state: 'stopped', reason: NO_EXIT, ...(pid ? { pid } : {}) }
}

/** The id of the record the call `call` started, or undefined when it started none. */
async function byCall(deps: Deps, call: string) {
  for (const id of await ids(deps)) {
    const stored = await text(file(deps, id, 'meta.json'))
    if (stored !== undefined && (JSON.parse(stored) as Meta).call === call) return id
  }
  return undefined
}

async function ids(deps: Deps) {
  const names = await readdir(deps.root).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return []
    throw error
  })
  return names.filter((name) => ID.test(name)).toSorted()
}

/** A folder nobody holds yet: `p1`, `p2`, in order. */
async function reserve(deps: Deps) {
  await mkdir(deps.root, { recursive: true })
  const used = new Set(await ids(deps))
  for (let index = 1; ; index++) {
    const id = `p${index}`
    if (used.has(id)) continue
    try {
      await mkdir(join(deps.root, id), { recursive: false })
      return id
    } catch (error) {
      // Another `run` took the id between the listing and the folder; the next one is free.
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
  }
}

/** Whether the record says it stopped, so a stop keeps the reason it already has. */
async function alreadyStopped(deps: Deps, id: string) {
  return (await text(file(deps, id, 'stop'))) !== undefined
}

/**
 * Start `command` in `cwd`, in its own process group, and record it. Settles to the record: `running` when the command
 * is still there after `settleWait`, and `done` with its exit code and output when it ended before. A second call that
 * names the same `call` starts nothing and returns the process the first one started.
 */
export async function start(
  deps: Deps,
  input: { command: string; cwd: string; conversationId: number; call?: string },
): Promise<ProcessRecord> {
  if (input.call !== undefined) {
    const started = await byCall(deps, input.call)
    if (started !== undefined) return read(deps, started)
  }
  const id = await reserve(deps)
  const folder = join(deps.root, id)
  const meta: Meta = {
    command: input.command,
    cwd: input.cwd,
    conversationId: input.conversationId,
    startedAt: Date.now(),
    ...(input.call === undefined ? {} : { call: input.call }),
  }
  await writeFile(join(folder, 'meta.json'), JSON.stringify(meta))
  await writeFile(join(folder, 'output.log'), '')
  let written = Promise.resolve()
  const running = deps.launcher.start({
    command: input.command,
    cwd: input.cwd,
    env: process.env,
    pidFile: join(folder, 'pid'),
    exitFile: join(folder, 'exit'),
    onOutput: (chunk) => {
      written = written.then(() => writeFile(join(folder, 'output.log'), chunk, { flag: 'a' }))
    },
  })
  if (running.pid !== undefined && (await text(join(folder, 'pid'))) === undefined)
    await writeFile(join(folder, 'pid'), String(running.pid))
  const entry: Live = {
    id,
    folder,
    running,
    // The chunks handed to the log so far: a read waits for the ones written before it, not for later ones.
    get written() {
      return written
    },
    settled: Promise.resolve(),
  }
  deps.live.set(id, entry)
  entry.settled = (async () => {
    // A group that ended without a code reached this server is recorded as it is; nothing here decides its outcome.
    const code = await running.ended.catch(() => null)
    entry.code = code
    await entry.written
    // The shell wrote the exit code already; a group that ended without it still says how it ended.
    if (code !== null && (await text(join(folder, 'exit'))) === undefined)
      await writeFile(join(folder, 'exit'), String(code))
    await writeFile(join(folder, 'ended'), String(Date.now()))
    if (deps.live.get(id) === entry) deps.live.delete(id)
  })()
  await Promise.race([entry.settled, sleep(deps.settleWait)])
  return read(deps, id)
}

/** Write why a process stops, before the group is signalled, so a settle keeps the reason it was given. */
async function markStopped(deps: Deps, id: string, reason: string) {
  if (await alreadyStopped(deps, id)) return
  await writeFile(file(deps, id, 'stop'), reason)
  await writeFile(file(deps, id, 'ended'), String(Date.now()))
}

/** Stop the group of `id` and record `reason`; the record as it then stands. */
export async function stop(deps: Deps, id: string, reason: string): Promise<ProcessRecord> {
  const record = await read(deps, id)
  if (record.state !== 'running') return record
  await markStopped(deps, id, reason)
  const live = deps.live.get(id)
  if (live) await live.running.stop()
  else if (record.pid !== undefined)
    await deps.launcher.stop({ pid: record.pid, pidFile: file(deps, id, 'pid') })
  return read(deps, id)
}

/** Whether `signal` aborted, and never otherwise; `stop` ends the wait early, so no listener outlives it. */
function aborted(signal: AbortSignal | undefined) {
  let listener: (() => void) | undefined
  const done = new Promise<boolean>((resolve) => {
    if (signal === undefined) return
    if (signal.aborted) return resolve(true)
    listener = () => resolve(true)
    signal.addEventListener('abort', listener, { once: true })
  })
  return {
    done,
    stop: () => {
      if (listener !== undefined) signal?.removeEventListener('abort', listener)
    },
  }
}

/**
 * Where the process of `id` ends, as the record then says: the group this process holds, awaited; a group a previous
 * server started, stopped with the reason of a restart; or a record that already says how it ended. `signal` ends the
 * wait with nothing: the caller's own work is being stopped, and stopping the group is the abort's to do.
 */
export async function settle(
  deps: Deps,
  id: string,
  signal?: AbortSignal,
): Promise<ProcessRecord | undefined> {
  const live = deps.live.get(id)
  if (live) {
    const stopping = aborted(signal)
    await Promise.race([live.settled, stopping.done])
    stopping.stop()
    return signal?.aborted ? undefined : read(deps, id)
  }
  const record = await read(deps, id)
  return record.state === 'running' ? stop(deps, id, RESTART_REASON) : record
}

/** The processes `conversation` started, newest first. */
export async function list(deps: Deps, conversation: number): Promise<ProcessRecord[]> {
  const records: ProcessRecord[] = []
  for (const id of await ids(deps)) records.push(await read(deps, id))
  return records.filter((record) => record.conversationId === conversation).toReversed()
}

/** Stop every group this process holds, recording `reason` for each: a host that closes takes them with it. */
export async function stopAll(deps: Pick<Deps, 'live'>, reason: string) {
  await Promise.all(
    [...deps.live.values()].map(async (entry) => {
      const stopFile = join(entry.folder, 'stop')
      // A record that stopped already keeps its own reason.
      if ((await text(stopFile)) === undefined) {
        try {
          await writeFile(stopFile, reason)
        } catch {
          // A record's folder that is already gone has no state left to record.
        }
      }
      try {
        await entry.running.stop()
      } catch {
        // A group that will not stop is reported by its pid file and its next strike; the close goes on.
      }
    }),
  )
}
