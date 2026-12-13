/** The Git state chip: how far each tracked repository of this project is from its upstream branch. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** One tracked repository, as the chip and its popover show it. */
export type RepoReading = {
  /** The repository's name: its root folder. */
  name: string
  /** The repository root, or the tracked folder when no repository holds it. */
  path: string
  /** The checked-out branch; absent on a detached HEAD. */
  branch?: string
  /** `<remote>/<branch>` that the branch tracks; absent when it tracks nothing. */
  upstream?: string
  /** Commits on the branch that its upstream lacks; absent while there is no count. */
  ahead?: number
  /** Commits on the upstream that the branch lacks; absent while there is no count. */
  behind?: number
  /** When a fetch last brought this repository up to date, epoch ms: absent before the first and after a failure. */
  fetchedAt?: number
  /** Why the last fetch failed. Absent after a success. */
  error?: string
  /** Why the row has no count: `not a Git repository`, `detached`, `no upstream`, `tracks the local branch <name>`. */
  note?: string
}

/** Every tracked repository, in the order of the tracked set. */
export type UpstreamState = { repos: RepoReading[] }

/** No arguments → every tracked repository read from its refs; starts each due fetch and answers before they end. */
export const StateAction = actionRef<null, UpstreamState>('project-git', 'state')

/** No arguments → fetch every countable tracked repository now, then read them again. */
export const FetchAction = actionRef<null, UpstreamState>('project-git', 'fetch')

/** One commit of a page, as the Git panel's rows show it. */
export type Commit = {
  /** The full sha, which the marks and the lanes compare. */
  sha: string
  /** The abbreviated sha, as Git prints it. */
  short: string
  /** Every parent sha; a merge has two or more. */
  parents: string[]
  /** The author's name. */
  author: string
  /** The author's email: a wrong Git identity shows here. */
  email: string
  /** The author date, ISO 8601 with the author's own offset. */
  date: string
  /** The first line of the message. */
  subject: string
  /** The other side lacks this commit: violet on the Local side, amber on the Remote one. */
  unshared?: boolean
}

/** The side the panel lists: the commits of the branch, or those of its upstream. */
export type HistorySide = 'local' | 'remote'

/** One tracked repository, as the panel's repository row lists it. */
export type HistoryRepo = { name: string; path: string }

/** One side of one repository, read for the Git panel. */
export type History = {
  /** Every tracked repository, in the order of the tracked set. */
  repos: HistoryRepo[]
  /** The repository this answer read; absent while nothing is tracked. */
  path?: string
  /** The checked-out branch; absent on a detached HEAD. */
  branch?: string
  /** The branch's upstream, as the ref line names it. */
  upstream?: string
  /** Why no commit can be listed at all. */
  empty?: 'no-tracked' | 'not-a-repository' | 'no-commits'
  /** The ref this side lists; absent when this side has nothing to list. */
  ref?: string
  /** Why this side lists nothing although the other side does. */
  note?: string
  /** How many commits the branch has and the upstream lacks; absent on the Remote side and without an upstream. */
  ahead?: number
  /** How many commits the upstream has and the branch lacks; absent on the Local side and without an upstream. */
  behind?: number
  /** The newest commits of this side, newest first. */
  commits: Commit[]
  /** How many commits one page holds: Load more adds it to the count the panel asks for. */
  page: number
  /** The ref holds more commits than this answer lists. */
  more: boolean
}

/** `{ path, side, count }` → one side of one repository: its newest commits, and which of them only that side has. */
export const HistoryAction = actionRef<
  { path?: string | null; side?: HistorySide; count?: number },
  History
>('project-git', 'history')

export type SyncResult = { done?: string; reason?: string; ask?: boolean }

/** Fast-forward a tracked repository, then push if it is ahead. A failed pull can offer a merge. */
export const SyncAction = actionRef<{ path: string }, SyncResult>('project-git', 'sync')

/** What the dialog starts the merge branch with: its first input, the branch's title and the folder it works in. */
export type MergeOffer = { prompt: string; title: string; folder: string }

/**
 * `{ path }` → the merge of the failed pull in that repository: the prompt, the title and the folder to start a branch
 * with, or the reason it cannot run. It starts nothing, so the check and the start are the browser's two calls.
 */
export const MergeAction = actionRef<{ path: string }, MergeOffer>('project-git', 'merge')
