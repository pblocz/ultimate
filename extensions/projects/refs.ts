/** Projects in the browser: the Ultimate instances running on this machine, for the rail and the picker. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** One running instance: its project's folder name, its loopback URL, and its live state when its `status` answered. */
export type RunningProject = {
  name: string
  url: string
  /** The instance this page shows. */
  current: boolean
  /** Conversations running a turn now; absent when its `status` did not answer. */
  busy?: number
  /** Questions waiting on the user's answer; absent when its `status` did not answer. */
  waiting?: number
}

/** Every running instance on this machine, this one included, in the order of `host.projects()`. */
export const ListAction = actionRef<null, RunningProject[]>('projects', 'list')

/** `{ pinned? }` → whether the rail stays open, shared by every instance on this machine; `pinned` sets it first. */
export const PinAction = actionRef<{ pinned?: boolean }, { pinned: boolean }>('projects', 'pin')
