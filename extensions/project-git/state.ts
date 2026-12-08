/** Read the tracked repositories from their refs and start a gated fetch per repository. */
import { stat } from 'node:fs/promises'
import { basename, isAbsolute, resolve } from 'node:path'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { RepoReading, SyncResult, UpstreamState } from './refs.ts'
import { trackedSet } from './settings.ts'
import type { Tracked } from './settings.ts'
import { git } from './support/run.ts'

/** A repository's reading, plus what a fetch needs and where FETCH_HEAD is. */
type Read = RepoReading & { remote?: string; fetchHead?: { mtimeMs: number; size: number } }

/** What this process remembers of one repository's last attempt and active writes. */
type Attempt = { at: number; error?: string; running?: Promise<void>; sync?: Promise<SyncResult> }

/** A fetch older than this is due; a failure also waits this long, so a broken remote is not retried on every poll. */
const GATE = 5 * 60_000

export const attempts = (host: Pick<ExtensionHost, 'resource'>) =>
  host.resource('project-git.upstream', () => new Map<string, Attempt>())

/** A short reason for a failed command: Git's own sentence, without the command line execFile puts first. */
export function reason(error: unknown) {
  const text = error instanceof Error ? error.message : String(error)
  const lines = text.split('\n')
  const index = lines.findIndex((line) => /^(?:fatal|error):/.test(line.trimStart()))
  const first = Math.max(index, 0)
  let end = first + 1
  while (end < lines.length && /^[ \t]+\S/.test(lines[end] ?? '')) end++
  return lines
    .slice(first, end)
    .join('\n')
    .trim()
    .replace(/^(?:fatal|error):\s*/, '')
    .slice(0, 200)
}

/**
 * Where this repository's FETCH_HEAD is and how old it is. A failed fetch empties the file and moves its mtime, so
 * only a file with content in it says that a fetch succeeded.
 */
async function fetchHead(cwd: string) {
  const output = await git(cwd, 'rev-parse', '--git-path', 'FETCH_HEAD').catch(() => '')
  if (!output) return undefined
  const info = await stat(isAbsolute(output) ? output : resolve(cwd, output)).catch(
    // No FETCH_HEAD yet: no fetch has run in this repository.
    () => undefined,
  )
  return info ? { mtimeMs: Math.round(info.mtimeMs), size: info.size } : undefined
}

/** Why a repository's branch cannot be compared with an upstream. */
export type RefReason = 'detached' | 'no-upstream' | 'local-upstream'

/** What a repository's refs say: a branch with the upstream it tracks, or the reason there is no comparison. */
export type Refs =
  | { reason: RefReason; branch?: string; upstream?: string }
  | { reason?: undefined; branch: string; upstream: string; remote: string }

/** Read a repository's branch and upstream: the one place the chip's rows and the history panel agree on them. */
export async function readRefs(path: string): Promise<Refs> {
  const branch = await git(path, 'symbolic-ref', '-q', '--short', 'HEAD').catch(() => '')
  if (!branch) return { reason: 'detached' }
  const upstream = await git(
    path,
    'rev-parse',
    '--abbrev-ref',
    '--symbolic-full-name',
    '@{upstream}',
  ).catch(() => '')
  if (!upstream) return { branch, reason: 'no-upstream' }
  // `.` is the branch itself: a local upstream cannot be fetched, and a count against it needs no fetch.
  const remote = await git(path, 'config', '--get', `branch.${branch}.remote`).catch(() => '')
  if (remote === '.' || !remote) return { branch, upstream, reason: 'local-upstream' }
  return { branch, upstream, remote }
}

/** The chip's word for why a repository has no count. */
export function noteOf(refs: Refs) {
  if (refs.reason === 'detached') return 'detached'
  if (refs.reason === 'no-upstream') return 'no upstream'
  if (refs.reason === 'local-upstream') return `tracks the local branch ${refs.upstream}`
  return undefined
}

/** One repository: its root, branch, upstream and counts, or the reason it has none. */
export async function readRepo(entry: Tracked): Promise<Read> {
  const path = entry.root ?? entry.path
  const name = basename(path)
  if (!entry.root) return { name, path, note: 'not a Git repository' }
  const refs = await readRefs(path)
  if (refs.reason)
    return { name, path, branch: refs.branch, upstream: refs.upstream, note: noteOf(refs) }
  const { branch, upstream, remote } = refs
  const counts = await git(path, 'rev-list', '--left-right', '--count', 'HEAD...@{upstream}').catch(
    () => '',
  )
  const [ahead, behind] = counts.split(/\s+/).map(Number)
  const head = await fetchHead(path)
  return {
    name,
    path,
    branch,
    upstream,
    remote,
    ahead: Number.isFinite(ahead) ? ahead : 0,
    behind: Number.isFinite(behind) ? behind : 0,
    ...(head && head.size > 0 ? { fetchedAt: head.mtimeMs } : {}),
    ...(head ? { fetchHead: head } : {}),
  }
}

/** A readable error, from an attempt that a fetch by another tool has not made stale. */
function failure(attempt: Attempt | undefined, read: Read) {
  if (!attempt?.error) return undefined
  const head = read.fetchHead
  // Another tool fetched after the failure: its new refs are newer than the reason.
  if (head && head.size > 0 && head.mtimeMs > attempt.at) return undefined
  return attempt.error
}

/** Every tracked repository, with the remembered failure of its last fetch, and no age for a failed one. */
async function reads(
  host: Pick<ExtensionHost, 'projectRoot' | 'projectSettings' | 'notice' | 'resource'>,
) {
  const tracked = await trackedSet(host)
  const readings = await Promise.all(tracked.map(readRepo))
  const record = attempts(host)
  for (const reading of readings) {
    const error = failure(record.get(reading.path), reading)
    if (!error) continue
    reading.error = error
    delete reading.fetchedAt
  }
  return readings
}

/** The fields the browser gets; a fetch needs the remote and the gate needs FETCH_HEAD. */
function toReading({ remote: _remote, fetchHead: _head, ...rest }: Read): RepoReading {
  return rest
}

/**
 * Fetch one repository when its gate is old enough, or always when `forced`: from the later of FETCH_HEAD's mtime and
 * this process's last attempt, one fetch per repository at a time, joined by a second caller. Never rejects; the row
 * carries the reason.
 */
function start(host: Pick<ExtensionHost, 'resource'>, repo: Read, forced = false) {
  const remote = repo.remote
  if (!remote || repo.ahead === undefined) return undefined
  const record = attempts(host)
  const attempt = record.get(repo.path) ?? { at: 0 }
  if (attempt.sync) return attempt.sync
  if (attempt.running) return attempt.running
  const gate = Math.max(attempt.at, repo.fetchedAt ?? 0)
  if (!forced && Date.now() - gate < GATE) return undefined
  const running = (async () => {
    const at = Date.now()
    try {
      await git(
        {
          cwd: repo.path,
          timeout: 60_000,
          env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        },
        'fetch',
        '--quiet',
        remote,
      )
      delete attempt.error
    } catch (error) {
      attempt.error = reason(error)
    } finally {
      attempt.at = at
      delete attempt.running
    }
  })()
  attempt.running = running
  record.set(repo.path, attempt)
  return running
}

/** The counts as the refs hold them now; each due fetch starts and is not waited for, so the next poll shows it. */
export async function upstreamState(
  host: Pick<ExtensionHost, 'projectRoot' | 'projectSettings' | 'notice' | 'resource'>,
): Promise<UpstreamState> {
  const readings = await reads(host)
  for (const one of readings) {
    // oxlint-disable-next-line typescript/no-floating-promises -- start catches every failure and records it on the row.
    void start(host, one)
  }
  return { repos: readings.map(toReading) }
}

/** Fetch every countable repository now, whatever its gate says, then read them again. */
export async function fetchNow(
  host: Pick<ExtensionHost, 'projectRoot' | 'projectSettings' | 'notice' | 'resource'>,
): Promise<UpstreamState> {
  const before = await reads(host)
  const running = before.map((one) => start(host, one, true)).filter((one) => one !== undefined)
  await Promise.all(running)
  return { repos: (await reads(host)).map(toReading) }
}
