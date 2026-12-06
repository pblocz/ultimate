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

export type SyncResult = { done?: string; reason?: string; ask?: boolean }

/** Fast-forward a tracked repository, then push if it is ahead. A failed pull can offer a merge. */
export const SyncAction = actionRef<{ path: string }, SyncResult>('project-git', 'sync')

/** Start or open the conversation for the failed pull. */
export const MergeAction = actionRef<{ path: string }, { id: number }>('project-git', 'merge')
