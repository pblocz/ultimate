import { defineExtension } from '@earendil-works/pi-durable'
import { BashInstrumentation } from '@ultimate/ext/coding-tools/api.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { trackBashCommits } from './bash.ts'
import { FetchAction, MergeAction, StateAction, SyncAction } from './refs.ts'
import { fetchNow, upstreamState } from './state.ts'
import { MergeRequests, mergeRepo, syncRepo } from './sync.ts'

export default function projectGit(host: ExtensionHost) {
  host.implement(BashInstrumentation, trackBashCommits(host))
  return defineExtension({ name: 'project-git' })
}

/** The status line polls `state` every 30 seconds: the trace counts its repeats instead of writing each. */
export const pollActions = ['state']
export const userActions = ['sync', 'merge']
export const docs = [MergeRequests]

function repositoryPath(args: unknown) {
  if (args && typeof args === 'object' && 'path' in args && typeof args.path === 'string')
    return args.path
  throw new Error('Choose a tracked repository')
}

export const actions = {
  state: implementAction(StateAction, (_args, { host }) => upstreamState(host)),
  fetch: implementAction(FetchAction, (_args, { host }) => fetchNow(host)),
  sync: implementAction(SyncAction, (args, { host }) => syncRepo(host, repositoryPath(args))),
  merge: implementAction(MergeAction, (args, { host }) => mergeRepo(host, repositoryPath(args))),
}
