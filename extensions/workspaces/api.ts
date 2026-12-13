/**
 * Workspaces: isolated Git worktrees for conversations and the lander that merges them into their target branch.
 * Other extensions create, look up, land and discard a conversation's worktree through this service, and register gates
 * that decide each submission before it lands.
 */
import type { Context } from '@earendil-works/chord/context'
import type { ConversationId, Tx } from '@earendil-works/pi-durable'
import { defineApi } from '@ultimate/shared/extension-api.ts'
import type { git } from 'ultimate-project-git-support/run'
import type { Workspaces, workspaces } from './workspaces.ts'

type Implementation = ReturnType<typeof workspaces>

/**
 * What a landing gate receives about one submission. A gate reads its own state and answers. It must not change the
 * submitted branch's worktree or the lander's documents. It may commit the target branch, as the Backlog record of an
 * audit does: the lander reads the target after the gates, so that commit is in the base it merges onto.
 */
export type LandingGateContext = {
  /** The submission's id in the lander's queue. */
  submissionId: string
  /** The submitting conversation, and its latest entry when it submitted, which other surfaces link to. */
  conversationId: number
  sourceEntry: number
  /** The checkout the branch is isolated in, and the branch it targets. */
  source: string
  target: string
  /** The submitted commit. */
  tip: string
  divergence: string
  /** The reason this submit gave for this gate in its `override`; absent when it gave none. */
  overrideReason?: string
  /** Aborted when the gate's deadline passes, or when the lander task is canceled. */
  signal: AbortSignal
}
/** A gate's decision: `passed` lets the landing go on; `blocked` stops it with `message` for the submitter. */
export type LandingGateVerdict = { result: 'passed' } | { result: 'blocked'; message: string }
/**
 * A pre-merge check that an extension registers: it runs on each submit queued after its registration and decides
 * whether that submission may land. A throw, or no verdict before its deadline, is a technical error, which stops the
 * landing and can be overridden as a block can.
 */
export type LandingGate = (context: LandingGateContext) => Promise<LandingGateVerdict>

export type WorkspaceService = {
  /** The worktree of conversation `id` (path, branch, target, state), or undefined when it has none. */
  get: Implementation['get']
  /** Inside `tx`: whether a submission still has a result to assign for `id`. */
  submitting: Implementation['submitting']
  /** Give conversation `id` a new worktree of `cwd`'s repository inside `tx`; throws when `cwd` cannot be isolated. */
  create: Implementation['create']
  /** Fast-forward the worktree of `id`'s owner to the worktree tip of subagent `id`; returns what landed. */
  land: Implementation['land']
  /** Remove the worktree of `id` without landing it. */
  discard: Implementation['discard']
  /** Free the worktrees of concluded conversations `ids` and their descendants; returns the ones kept (busy, unlanded). */
  release: Implementation['release']
  /** Run `git` with `args` in a directory; rejects with Git's message. Use it instead of spawning Git yourself. */
  git: typeof git
  /** The worktree index document (`ultimate.workspaces` on the root), for reads inside a transaction. */
  doc: typeof Workspaces
  /**
   * Register landing gate `id`, which decides each submit that enters the queue after now, until the returned remover
   * runs. Throws when `id` is taken. Call it in `host.onOpen` and the remover in `host.onClose`: a release empties the
   * list, and a gate that is missing when it must run is a technical error.
   */
  registerGate(id: string, gate: LandingGate): () => void
  /** Make the project folder a Git repository with a first commit, so worktrees and landing work. */
  setupGit(): Promise<void>
}
/** Worktrees and landing. Use `need` when required, `want` when optional. */
export const WorkspacesApi = defineApi<WorkspaceService>()('workspaces')

export { CheckRan, SubmissionFailed, SubmissionLanded } from './refs.ts'
export type { LandedData } from './refs.ts'
export type BranchesService = {
  /** The conversation that started branch `id`, which hears that its submission landed. */
  starter(id: ConversationId, ctx: Context): Promise<number | undefined>
  /** Inside `tx`: whether branch `id` has work of its own that will wake it. */
  working(tx: Tx, id: ConversationId): Promise<boolean>
  /** Inside `tx`: whether a submission is queued, landing or reporting for `id`. */
  submitting(tx: Tx, id: ConversationId): Promise<boolean>
}
/** What a landing asks about the branch it landed; messages provides it. `want` it. */
export const Branches = defineApi<BranchesService>()('workspaces.branches')
