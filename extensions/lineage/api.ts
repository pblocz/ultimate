/**
 * Lineage: the project's branches, its memory and its notes. A branch forks a conversation for one feature or fix and
 * starts from its own prompt; notes carry news between conversations without waking them; the project memory is kept in
 * conversation 1 and outlives every branch.
 */
import type { Context } from '@earendil-works/chord/context'
import { defineDoc } from '@earendil-works/pi-durable'
import { defineApi } from '@ultimate/shared/extension-api.ts'
import type { MemoryItem } from './refs.ts'
import type { BranchInput, leaveNote, startBranch } from './server.ts'

/** A branch's source and prompt, written in its forking commit; absent on conversations made otherwise. */
export type BranchState = { from: number; at: number; intent: string }
/**
 * A branch's origin and prompt, written in its forking commit; absent on conversations made otherwise. Read it to tell
 * a lineage branch from other conversations, before its first run.
 */
export const Branch = defineDoc<{ branch?: BranchState }>({
  kind: 'lineage.branch',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})

export type LineageService = {
  /** Start a branch from conversation `input.from` with its prompt as first input; returns the new conversation id. */
  branch: (input: BranchInput, ctx: Context) => ReturnType<typeof startBranch>
  /** Leave `text` in conversation `to` for its next turn, without waking it. */
  leaveNote: (
    to: number,
    text: string,
    source?: Parameters<typeof leaveNote>[3],
  ) => ReturnType<typeof leaveNote>
  /** Apply memory `ops` to the project memory in one atomic batch, written at `now`; returns what changed. */
  remember: (ops: readonly unknown[], ctx: Context, now?: number) => Promise<string>
  /** The project's memories, kept in conversation 1. */
  memoriesOf: (ctx: Context) => Promise<Record<string, MemoryItem>>
}
export { Branched, Noted } from './refs.ts'

/** Branches and notes. Use `need` when required, `want` when optional. */
export const LineageApi = defineApi<LineageService>()('lineage')
