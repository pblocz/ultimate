/** Projects in the browser: this machine's running instances and the configured remote projects, for the rail and picker. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** One project the rail can open: a running instance on this machine, or a configured remote project. */
export type RunningProject = {
  name: string
  /** The project's URL: a loopback URL for a local project, or a remote project's configured origin. */
  url: string
  /** The instance this page shows; never set for a remote project. */
  current: boolean
  /** Set for a project configured in the user setting `remoteProjects`. */
  remote?: true
  /** Set for a remote project whose `status` read failed or did not answer. */
  offline?: true
  /** Conversations running a turn now; absent when its `status` did not answer. */
  busy?: number
  /** Questions waiting on the user's answer; absent when its `status` did not answer. */
  waiting?: number
}

/** Every running instance on this machine in the order of `host.projects()`, then each configured remote project in setting order. */
export const ListAction = actionRef<null, RunningProject[]>('projects', 'list')

/** `{ pinned? }` → whether the rail stays open, shared by every instance on this machine; `pinned` sets it first. */
export const PinAction = actionRef<{ pinned?: boolean }, { pinned: boolean }>('projects', 'pin')
