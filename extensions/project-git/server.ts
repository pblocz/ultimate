import { defineExtension } from '@earendil-works/pi-durable'
import { BashInstrumentation } from '@ultimate/ext/coding-tools/api.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { trackBashCommits } from './bash.ts'
import { readHistory } from './history.ts'
import type { HistoryArgs } from './history.ts'
import { FetchAction, HistoryAction, MergeAction, StateAction, SyncAction } from './refs.ts'
import type { HistorySide } from './refs.ts'
import { fetchNow, upstreamState } from './state.ts'
import { MergeRequests, mergeRepo, syncRepo } from './sync.ts'

export default function projectGit(host: ExtensionHost) {
  host.implement(BashInstrumentation, trackBashCommits(host))
  return defineExtension({ name: 'project-git' })
}

/** The status line polls `state` and the Git panel polls `history` every 30 seconds: the trace counts their repeats. */
export const pollActions = ['state', 'history']
export const userActions = ['sync', 'merge']
export const docs = [MergeRequests]

function repositoryPath(args: unknown) {
  if (args && typeof args === 'object' && 'path' in args && typeof args.path === 'string')
    return args.path
  throw new Error('Choose a tracked repository')
}

/** The Git panel's own arguments: an optional repository, a side, and how many commits to list. */
function historyArgs(args: unknown): HistoryArgs {
  const input = args && typeof args === 'object' ? (args as Record<string, unknown>) : {}
  const side: HistorySide = input.side === 'remote' ? 'remote' : 'local'
  const count = typeof input.count === 'number' ? input.count : undefined
  if (typeof input.path === 'string' && input.path !== '')
    return { path: input.path, side, ...(count === undefined ? {} : { count }) }
  return { side, ...(count === undefined ? {} : { count }) }
}

export const actions = {
  state: implementAction(StateAction, (_args, { host }) => upstreamState(host)),
  fetch: implementAction(FetchAction, (_args, { host }) => fetchNow(host)),
  sync: implementAction(SyncAction, (args, { host }) => syncRepo(host, repositoryPath(args))),
  merge: implementAction(MergeAction, (args, { host }) => mergeRepo(host, repositoryPath(args))),
  history: implementAction(HistoryAction, (args, { host }) => readHistory(host, historyArgs(args))),
}
