/** Read one side of one repository's log for the Git panel: its newest commits, and which of them only that side has. */
import { basename } from 'node:path'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { Commit, History, HistorySide } from './refs.ts'
import { trackedSet } from './settings.ts'
import type { Tracked } from './settings.ts'
import { readRefs, reason } from './state.ts'
import type { Refs } from './state.ts'
import { git } from './support/run.ts'

/** The commits a first read of the panel lists; its Load more adds this many. */
export const PAGE = 50

/** The most commits one read lists, whatever the browser asks for. */
const MOST = 2_000

/** The fields of one `git log` record, in this order, separated by the ASCII unit separator. */
const FORMAT = '%H%x1f%h%x1f%P%x1f%an%x1f%ae%x1f%aI%x1f%s'

/** A log of 2000 commits of a large repository is well under this; the marks of a long divergence can be larger. */
const BUFFER = 8 * 1024 * 1024

type Host = Pick<ExtensionHost, 'projectRoot' | 'projectSettings' | 'notice' | 'resource'>

/** The arguments of one read: a repository path as the panel knows it, a side, and how many commits to list. */
export type HistoryArgs = { path?: string; side?: HistorySide; count?: number }

/** What one side of the panel lists: its own ref, and the other side's ref when the two can be compared. */
type Side = { ref: string; gitRef: string; other?: string }

/** The repository the panel names, or the first tracked one; undefined while nothing is tracked. */
function choose(tracked: readonly Tracked[], path: string | undefined) {
  const wanted = path === undefined ? undefined : tracked.find((one) => pathOf(one) === path)
  return wanted ?? tracked[0]
}

/** The path the panel knows one tracked folder by: the repository root when Git holds it. */
export const pathOf = (entry: Tracked) => entry.root ?? entry.path

/** The shas that `ref` has and `other` lacks: the commits of one side that the other side does not have yet. */
async function unshared(root: string, ref: string, other: string) {
  const output = await git({ cwd: root, maxBuffer: BUFFER }, 'rev-list', ref, '--not', other)
  return new Set(output.split('\n').filter(Boolean))
}

/** One page of `ref`, newest first, each commit with its parents, author and date. */
async function readLog(root: string, ref: string, count: number): Promise<Commit[]> {
  const output = await git(
    { cwd: root, maxBuffer: BUFFER },
    'log',
    `--max-count=${count}`,
    // A parent never comes before its children, so a lane of the drawing always runs the way the rows read.
    '--topo-order',
    `--format=${FORMAT}`,
    ref,
  )
  return output
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const fields = line.split('\u001f')
      const [sha = '', short = '', parents = '', author = '', email = '', date = ''] = fields
      // A subject that carries the separator splits into more fields: it is everything after the date.
      const subject = fields.slice(6).join('\u001f')
      return {
        sha,
        short,
        parents: parents ? parents.split(' ') : [],
        author,
        email,
        date,
        subject,
      }
    })
}

/** Why this side lists nothing although the other side does, in the words of the panel. */
function noteOf(refs: Refs) {
  if (refs.reason === 'detached')
    return 'HEAD is detached, so there is no upstream branch to compare.'
  if (refs.reason === 'no-upstream')
    return `The branch ${refs.branch ?? 'HEAD'} tracks no upstream branch, so there is nothing to compare.`
  return `The branch ${refs.branch ?? 'HEAD'} tracks the local branch ${refs.upstream}, so there is no remote to compare.`
}

/**
 * One side of one repository: the newest `count` commits of the branch or of its upstream, each of the side's own
 * commits marked, and the reason of an empty answer. It reads refs and the log only: no fetch and no write.
 */
export async function readHistory(host: Host, args: HistoryArgs): Promise<History> {
  const count = Math.min(Math.max(Math.round(args.count ?? PAGE), PAGE), MOST)
  const tracked = await trackedSet(host)
  const repos = tracked.map((one) => ({ name: basename(pathOf(one)), path: pathOf(one) }))
  const entry = choose(tracked, args.path)
  if (!entry) return { repos, page: PAGE, empty: 'no-tracked', commits: [], more: false }
  const path = pathOf(entry)
  if (!entry.root)
    return { repos, path, page: PAGE, empty: 'not-a-repository', commits: [], more: false }
  const root = entry.root
  // A repository whose HEAD names no commit has nothing to list on either side, and no branch to compare.
  const head = await git(root, 'rev-parse', '--verify', '--quiet', 'HEAD').catch(() => '')
  if (!head) return { repos, path, page: PAGE, empty: 'no-commits', commits: [], more: false }
  const refs = await readRefs(root)
  const remote = args.side === 'remote'
  const base = { repos, path, page: PAGE, branch: refs.branch, upstream: refs.upstream }
  /** One side's rows: its own ref, and the other side's ref when Git can compare the two. */
  const list = async (side: Side): Promise<History> => {
    let marks: Set<string> | undefined
    if (side.other !== undefined)
      try {
        marks = await unshared(root, side.gitRef, side.other)
      } catch {
        // Git cannot compare these two refs: the rows stay unmarked rather than the whole read failing.
      }
    let logged: Commit[]
    try {
      logged = await readLog(root, side.gitRef, count)
    } catch (error) {
      // Git cannot read this ref, for example an upstream branch that a fetch removed: this side says why.
      return { ...base, ref: side.ref, note: reason(error), commits: [], more: false }
    }
    const commits = logged.map((commit) =>
      marks ? { ...commit, unshared: marks.has(commit.sha) } : commit,
    )
    return {
      ...base,
      ref: side.ref,
      ...(marks ? (remote ? { behind: marks.size } : { ahead: marks.size }) : {}),
      commits,
      more: commits.length === count && count < MOST,
    }
  }
  if (refs.reason) {
    // Only the Remote side can be the one with nothing to list: the Local side always lists the checked-out branch.
    if (remote) return { ...base, note: noteOf(refs), commits: [], more: false }
    return list({ ref: refs.branch ?? 'HEAD', gitRef: 'HEAD' })
  }
  // Local lists the branch, or HEAD when it is detached; Remote lists the upstream branch. `@{upstream}` names that
  // ref without the ambiguity of the short name, which a local branch could also carry.
  return remote
    ? list({ ref: refs.upstream, gitRef: '@{upstream}', other: 'HEAD' })
    : list({ ref: refs.branch, gitRef: 'HEAD', other: '@{upstream}' })
}
