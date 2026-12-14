import type { SubmitWait } from './parked.ts'
import type { ConversationSubject } from '@ultimate/ext/conversations/types.ts'

/** The worktree attached to a conversation. */
export type Workspace = {
  path: string
  branch: string
  base: string
  source: string
  target: string
  state: 'preparing' | 'ready' | 'failed' | 'removed'
  error?: string
  landed?: string
  /** The folder that names its repository when that is not the project's (see the project's `folders` setting). */
  folder?: string
}
/** One `workspace submit`, waiting for or being processed by its source's lander. */
export type QueueEntry = {
  id: string
  conversationId: number
  source: string
  target: string
  /** The folder that names the source's repository when that is not the project's. */
  folder?: string
  tip: string
  /** Latest submitting conversation entry when submit was called. */
  at: number
  divergence: string
  wait?: SubmitWait
  state: 'queued' | 'landing'
  subject?: ConversationSubject
  step?: string
  /** What the lander did so far, as its conversation logs it. */
  steps: LanderStep[]
  /** The gate IDs registered when it entered the queue, in registration order; gates registered later skip it. */
  gates?: string[]
  /** The reasons its `override` named for failed gate IDs. */
  override?: Record<string, string>
  /** What its fast-forward landed: recorded with it, so any later lander task pushes and reports that. */
  landed?: Landed
  /** Git and checks are finished; the lander has not assigned the result yet. */
  report?: { text: string; outcome: LanderOutcome }
}
/** A submodule's landing: its `target` branch in the source moved from `base` to `sha`, as the superproject's target does. */
export type LandedSubmodule = { path: string; target: string; base: string; sha: string }
/** A submission's landing: the target moved from `base` to `sha`, which brought `commits` and `paths`. */
export type Landed = {
  sha: string
  base: string
  commits: string[]
  /** The superproject's changed paths, then each changed submodule's, prefixed with its path. */
  paths: string[]
  flaky: string[]
  weight?: Weight
  /** The submodules that moved with it; left out when none did. */
  submodules?: LandedSubmodule[]
  /**
   * The target commits that arrived during the checks and joined `sha` instead of a new attempt (`lander.queue` off);
   * left out when none did.
   */
  arrived?: number
}
/**
 * One landing of the project, read from its landing note in conversation 1: what it brought and, when its repository is on
 * GitHub, the compare link of its range.
 */
export type Landing = {
  type: 'landed'
  /** The entry of conversation 1 the landing note is. */
  entry: number
  at?: number
  /** The target's new tip and the tip it moved from, which a landing from before notes recorded it lacks. */
  sha: string
  base?: string
  /** How many commits it brought, merges included. */
  commits: number
  feature?: string
  title?: string
  /** The submitting conversation, and the lander conversation that landed it. */
  from?: number
  lander?: number
  /** The repository it landed in when that is not the project's: its folder and GitHub name. */
  repository?: { folder: string; github: string | null }
  /** `https://diffshub.com/<owner>/<repo>/compare/<base>...<sha>`, when its repository is on GitHub. */
  compare?: string
}
/** Lines and estimated tokens a landing added and removed over the files `lib/token-weight.ts` counts. */
export type Weight = { added: number; removed: number; tokens: number }
/** A check's result; a passed or flaky one carries its last output line as `summary`. */
export type LanderCheck = {
  command: string
  result: 'passed' | 'failed' | 'flaky'
  summary?: string
}
/** One row of a submission's progress: a step, a check with its result, or a gate with its verdict. */
export type LanderStep = {
  step: string
  at: number
  /** The check command this step starts running; its `check` result row ends it. */
  runs?: string
  check?: LanderCheck
  /** The gate this step starts running; its `gate` result row ends it. */
  runsGate?: string
  gate?: LanderGate
}
/** One gate's row: the captured gate's ID and what it decided. */
export type LanderGate = {
  id: string
  /** A technical error is a throw, a missing gate, or a gate that reached its deadline. */
  result: 'passed' | 'blocked' | 'error'
  /** Why it blocked, or what failed technically. */
  message?: string
}
/** How a submission ended. A push that failed after landing locally is `landed` with a `reason`. */
export type LanderOutcome = {
  outcome: 'landed' | 'failed'
  divergence?: string
  sha?: string
  /** The target's tip the landing moved from: `base..sha` is what it brought. */
  base?: string
  commits?: string[]
  paths?: string[]
  flaky?: string[]
  weight?: Weight
  /** `<remote>/<target>` it was pushed to. */
  pushed?: string
  needsRestart?: boolean
  reason?: string
  /** Output tail behind the reason: conflicting paths, a check's output, git's error. */
  output?: string
  /** What the submitter does next, for a failure. */
  hint?: string
  /** The reasons the submit named for failed landing gates, by gate ID; absent without an override. */
  override?: Record<string, string>
  /**
   * When the lander recorded the landing, in ms: the time its cards show. Absent on a failed outcome and on a landing
   * recorded before it was kept.
   */
  landedAt?: number
}
/** One line of a lander conversation's log (entry kind `ultimate.lander`): a step, a check result, or the outcome. */
export type LanderEntry = {
  submission: string
  conversationId: number
  tip: string
  target: string
  at: number
  /** Submitting conversation breadcrumb, not the log timestamp. */
  sourceEntry?: number
  step?: string
  runs?: string
  check?: LanderCheck
  /** The gate this line starts running, and its verdict when it ends. */
  runsGate?: string
  gate?: LanderGate
  /** On the submission's first line and its outcome. */
  subject?: ConversationSubject
} & Partial<LanderOutcome>
export type WorkspaceIndex = {
  items: Record<string, Workspace>
  queue: QueueEntry[]
  /** Live lander task per source checkout. */
  landers: Record<string, number>
  /** The lander conversation per source checkout, where its task runs and logs. */
  landerConversations: Record<string, number>
  /** Outcomes of the latest submissions by id, with their target and lander conversation, for the submitter's cards. */
  results: Record<
    string,
    LanderOutcome & {
      target: string
      tip: string
      lander: number
      steps: LanderStep[]
      conversationId?: number
      subject?: ConversationSubject
      at: number
      divergence: string
    }
  >
}
export type WorkspaceInfo = Workspace & {
  ahead: number | null
  tip: string | null
  sourceTip: string | null
  currentBranch: string | null
  sourceBranch: string | null
}
/** Checkouts by record state; ready ones by their commits (fresh: none of their own) and uncommitted changes. */
export type WorkspaceStats = Record<Workspace['state'], number> & {
  total: number
  landed: number
  ahead: number
  fresh: number
  dirty: number
}
/** Disk the worktrees directory takes: every checkout's blocks, and on btrfs the blocks they share counted once. */
export type WorkspaceDisk = { bytes: number | null; real: number | null; at: number }
export type LandResult = {
  text: string
  landed?: string
  commits?: string[]
  paths?: string[]
  files?: { path: string; added: number; removed: number }[]
  needsRestart?: boolean
}
export type SubmitResult = { text: string; id: string; position: number; lander: number }
