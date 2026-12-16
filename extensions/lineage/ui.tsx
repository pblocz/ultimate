/**
 * Lineage for other extensions' browser code: the branch actions, the branch-row worktree point and the branch event.
 */
import type { ReactNode } from 'react'
import { definePoint } from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import type { KeptWork } from '@ultimate/ext/conversations/types.ts'

export { Branched } from './refs.ts'
// The branch actions and their types, for the browser code of the extensions that start a branch.
export { BranchDefaultsAction, BranchFoldersAction, StartBranchAction } from './refs.ts'
export type { BranchChoices, BranchDefaults, BranchFolder } from './refs.ts'

/** One conversation as the branch-row provider reads it: its facts, whether it works now and whether the tree lists it. */
export type BranchRowConversation = ConversationSummary & { working: boolean; listed: boolean }
/** The conversations whose worktree state the tree asks for. */
export type BranchRowInput = { conversations: readonly BranchRowConversation[] }
/**
 * What a branch row shows of its worktree, from `workspaces`: the isolate flag, a submission the lander holds, whether
 * the branch is open (In flight), its commits and edits line, its menu items and the pending-work check.
 */
export type BranchRowService = {
  /** The conversation has a worktree: its row shows the isolate badge and its menu its workspace items. */
  isolated(id: number): boolean
  /** `submitted` or `landing` while the lander holds a submission of the branch. */
  queued(id: number): 'submitted' | 'landing' | undefined
  /** Whether branch `id` is open (In flight): it works, queued, or landed before its latest input. */
  open(id: number): boolean
  /** The commits and edits line of an open branch, or undefined when it has no work. */
  work(id: number): ReactNode
  /** The row menu's worktree items: Workspace details, Review changes. */
  menu(id: number): ReactNode
  /** The uncommitted or unlanded work a Conclude keeps, for the warning before concluding; empty when none. */
  pending(id: number): Promise<KeptWork[]>
}
export const BranchRow = definePoint<BranchRowInput, BranchRowService>('lineage.branch-row')
