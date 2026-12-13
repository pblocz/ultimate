/** Processes in the browser: the record the card shows, and the actions behind its output and its Kill button. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** One record, as its own files say it. */
export type ProcessRecord = {
  /** `p1`, `p2`: its folder, and what `status`, `output` and `kill` take. */
  id: string
  command: string
  /** The folder the command runs in. */
  cwd: string
  /** The conversation that started it. */
  conversationId: number
  /** When it started, in wall-clock milliseconds. */
  startedAt: number
  state: 'running' | 'done' | 'stopped'
  /** The group's leader, while it runs. */
  pid?: number
  /** The command's own exit code, when it ended by itself. */
  exitCode?: number
  /** Why it stopped, when it did not end by itself. */
  reason?: string
  /** When it ended, so a card shows how long it ran; absent for one a previous server ended. */
  endedAt?: number
}

/** `{ id }` → the record, with the last 200 lines of its output. An unknown id fails with `Unknown process: <id>`. */
export const StatusAction = actionRef<{ id: string }, ProcessRecord & { output: string }>(
  'processes',
  'status',
)

/** `{ id, lines }` → the last `lines` lines of its output; 200 lines without it. */
export const OutputAction = actionRef<{ id: string; lines?: number }, string>(
  'processes',
  'output',
)

/** → the processes the calling conversation started, newest first. */
export const ListAction = actionRef<null, ProcessRecord[]>('processes', 'list')

/** `{ id }` → the record, stopped: `killed` as its reason. */
export const KillAction = actionRef<{ id: string }, ProcessRecord>('processes', 'kill')
