/**
 * Lineage for other extensions' browser code: the branch actions, the project tree's points and the branch event.
 */
import type { ReactNode } from 'react'
import { definePoint } from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import type { ConversationState } from '@ultimate/ext/messages/ui.tsx'
import type { KeptWork } from '@ultimate/ext/conversations/types.ts'

export { Branched } from './refs.ts'
// The branch actions and their types, for the browser code of the extensions that start a branch.
export { BranchDefaultsAction, BranchFoldersAction, StartBranchAction } from './refs.ts'
export type { BranchChoices, BranchDefaults, BranchFolder } from './refs.ts'
// A standing row and its menu, for the extensions that provide a standing-agent row.
export { CompactMenu, StandingRow, standingStateOf } from './rows.tsx'
// A busy standing agent's working phase.
export { StandingPhase } from './phase.tsx'

/**
 * The @ultimate row of the project tree: `supercoordinator` provides it. Its input is the row's facts from the tree;
 * without a provider the tree draws its own fallback or no row.
 */
export type UltimateRowInput = {
  /** @ultimate's conversation, missing until it is first opened. */
  conversation?: ConversationSummary
  /** It, or a subagent below it, works now. */
  busy: boolean
  /** A pause parked its run. */
  parked: boolean
  /** Its row is highlighted as the shown conversation. */
  shown: boolean
  now: number
}
export const UltimateRow = definePoint<UltimateRowInput, ReactNode>('lineage.ultimate-row')

/** What the tree asks of a lander's row: the conversation and the state it shows. Absent without a provider. */
export type LanderRowInput = {
  conversation: ConversationSummary
  /** Its state word, from `standingStateOf`. */
  state: ConversationState
  /** It, or a subagent of it, works now. */
  busy: boolean
  shown: boolean
  now: number
}
export const LanderRow = definePoint<LanderRowInput, ReactNode>('lineage.lander-row')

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
