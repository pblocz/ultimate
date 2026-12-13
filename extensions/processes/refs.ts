/** Processes in the browser: the record the card shows, and the actions behind its output and its Kill button. */
import { actionRef, docRef } from '@ultimate/shared/extension-api.ts'

/** Per conversation: the `process` waits the user cancelled and are still running, by call id → when (ms). */
export const CancelledDoc = docRef<{ calls: Record<string, number> }>('processes.cancelled')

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
  /** The tool call that started it, so a card links back to that call. */
  call?: string
}

/** How a process ended, for the card the watching task leaves in its conversation: the record and the last lines. */
export type ProcessEnd = ProcessRecord & { output: string }

/** `{ id }` → the record, with the last 200 lines of its output. An unknown id fails with `Unknown process: <id>`. */
export const StatusAction = actionRef<{ id: string }, ProcessRecord & { output: string }>(
  'processes',
  'status',
)

/** `{ id, lines }` → the last `lines` lines of its output; 200 lines without it. */
export const OutputAction = actionRef<{ id: string; lines?: number }, string>('processes', 'output')

/** → the processes the calling conversation started, newest first. */
export const ListAction = actionRef<null, ProcessRecord[]>('processes', 'list')

/** `{ id }` → the record, stopped: `killed` as its reason. */
export const KillAction = actionRef<{ id: string }, ProcessRecord>('processes', 'kill')

/**
 * User-only: cancel the running wait `callId` of the shown conversation. The wait ends and the process keeps running;
 * a call that is not running fails.
 */
export const CancelAction = actionRef<{ callId: string }, null>('processes', 'cancel')
