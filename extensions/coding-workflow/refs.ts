/** Coding workflow actions the browser calls: starting a branch from @ultimate's composer. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** A branch's model family and thinking level when the user chose them; absent ones are the coordinator's. */
export type BranchSettings = { family?: string; thinkingLevel?: string }
/** What a new coordinator branch runs on with those choices, or why it cannot start. */
export type BranchDefaults = {
  family: string | null
  model?: { provider: string; modelId: string }
  thinkingLevel?: string
  error?: string
}

/** `{family?, thinkingLevel?}` on @ultimate → what a branch started now would run on. */
export const BranchDefaultsAction = actionRef<BranchSettings, BranchDefaults>(
  'coding-workflow',
  'branchDefaults',
)
/**
 * `{text, family?, thinkingLevel?}` on @ultimate → `{id}`: start an isolated coordinator branch with the text as the
 * user's first input, resolved once that input is admitted. User-only.
 */
export const StartBranchAction = actionRef<BranchSettings & { text: string }, { id: number }>(
  'coding-workflow',
  'startBranch',
)
