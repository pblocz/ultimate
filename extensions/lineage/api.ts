/**
 * Lineage: the project's branches, its memory and its notes. A branch forks a conversation for one feature or fix and
 * starts from its own prompt; notes carry news between conversations without waking them; the project memory is kept in
 * conversation 1 and outlives every branch.
 */
import type { Context } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import { defineDoc } from '@earendil-works/pi-durable'
import type { ConversationId, TaskId, Tx } from '@earendil-works/pi-durable'
import type { ModelThinkingLevel } from '@earendil-works/pi-ai'
import { defineApi } from '@ultimate/shared/extension-api.ts'
import type { MemoryItem } from './refs.ts'
import type { BranchInput, forkBranch, leaveNote, startBranch } from './server.ts'

/**
 * Where a branch runs: its own checkout, or the shared folder and the reason it has none. `folder` names the folder it
 * works in when that is not the project root: relative to the project root, absolute outside it.
 */
export type BranchMode = ({ isolated: true } | { isolated: false; reason?: string }) & {
  folder?: string
}

/**
 * A branch's source and prompt, written in its forking commit; absent on conversations made otherwise. `mode` is where
 * it started, recorded in the same commit: a retried start reads it instead of asking the checkout it runs in.
 */
export type BranchState = { from: number; at: number; intent: string; mode?: BranchMode }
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

/** One landing to distill the project memory from: the key of its one update, and what the distiller reads. */
export type LandingMemory = {
  /** The landing's id in the lander's queue: a second update for it is no second update. */
  submission: string
  /** The submitting conversation and the entry it submitted at, which the memory records as its source. */
  from: number
  at: number
  /** The landing note's text, which the distiller reads in place of the abstract it lost. */
  note: string
}
export type LineageService = {
  /** Start a branch from conversation `input.from` with its prompt as first input; returns the new conversation id. */
  branch: (input: BranchInput, ctx: Context) => ReturnType<typeof forkBranch>
  /**
   * The one start behind the `branch` tool and `startBranch`: a new coordinator branch with `text` as its prompt, in the
   * folder, on the model and with the settings that `input` asks for. Returns its id and where it runs.
   */
  start: (input: BranchStart, ctx: Context) => ReturnType<typeof startBranch>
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
  /**
   * Distill the project memory from landing `input` inside the caller's transaction `tx`: one background task that picks
   * the summary model, created once per `submission` however many calls name it.
   */
  landingMemory: (input: LandingMemory, tx: Tx) => Promise<void>
  /**
   * Inside `tx`: whether conversation `id` works: a live run, queued input, a pending subagent reporter, a waking
   * `notify` task, a busy subagent, or a submission the lander holds (`lineage.branch-work`).
   */
  working: (tx: Tx, id: ConversationId) => Promise<boolean>
  /** Inside `tx`: the conversations with a submission in the lander queue; empty without a provider of `BranchWork`. */
  queued: (tx: Tx) => Promise<number[]>
}
export { BranchStarted, Branched, BranchQuestionAsked, BranchQuestionResolved } from './refs.ts'

/** A start's inputs, from the `branch` tool or the `startBranch` action; each is checked before the fork. */
export type BranchStart = {
  /** The conversation the branch forks, and the one recorded as its starter unless `starter` names another. */
  from: number
  /** What the branch should do: its prompt, its intent, and the fallback for its title. */
  text: string
  /** One short line naming the branch until its summary renames it; without it, the prompt's first 80 characters. */
  title?: string
  /** A model family the coordinator runs on instead of its own. */
  family?: string
  /** The thinking level the branch runs on; its coordinator's model must support it. */
  thinkingLevel?: ModelThinkingLevel
  /** The folder the branch works in, as `branch` takes it: relative to the project root, else absolute. */
  path?: string
  /** A worktree (`true`) or the shared folder (`false`); without it the coordinator definition decides. */
  isolated?: boolean
  /** The conversation recorded as the branch's starter; without it, the `branch-starter` point names one. */
  starter?: number
  /** The entry to fork at; without it, `from`'s newest entry. */
  at?: number
  /** Branch settings, by key, as the call gave them: each registered entry parses its value before the fork. */
  settings?: JsonValue
  /**
   * The values this call already parsed, when the caller can keep them: a rerun of an interrupted call parses no key
   * twice, so a `parse` that reads external state keeps the value it read, and a refusal is not asked again.
   */
  memo?: {
    read(): Promise<Record<string, JsonValue> | undefined>
    write(parsed: Record<string, JsonValue>): Promise<void>
  }
  /** `false`: no prompt task for the branch, because the caller sends the prompt as its own first input. */
  deliver?: false
  /** The call that asks, so a second run of it finds the branch the first made. */
  receipt?: { taskId: TaskId; callId: string }
}

/** Where a start put the branch: its id, and where it runs when its document records an isolation outcome. */
export type BranchStartResult = { id: ConversationId; mode?: BranchMode }

/**
 * One optional branch setting: `branch {settings: {[key]: value}}` and `startBranch` take it. `parse` runs once for
 * each call, before the fork and outside its transaction: it returns the value to record, or throws and the call fails
 * with its message and writes nothing. `apply` runs in the forking transaction after the record; a throw rolls back
 * the whole start. `apply` runs after the fork's first table write, so it can only use documents and `emit`: a table
 * read throws. `parse` can read external state. Put writes to external state in a `host.react` reactor on
 * `BranchStarted`, after the fork commits. Do not make those writes in `parse` or `apply`.
 */
export type BranchSetting = {
  /** The key in `settings`, unique among the registered entries. */
  key: string
  /** What the value means, one line: the `settings` parameter of `branch` shows it as `<key>: <text>`. */
  text: string
  /** Check `value` from the call and return the value to record; throw to refuse it. */
  parse(value: JsonValue, ctx: Context): Promise<JsonValue>
  /** Write to new branch `id`'s documents in its forking transaction, after `parsed` is recorded. */
  apply?(tx: Tx, id: ConversationId, parsed: JsonValue, ctx: Context): Promise<void>
}

export type BranchSettingsService = {
  /**
   * Offer `entry` to every branch start until the returned remover runs. Call it in `host.onOpen` and the remover in
   * `host.onClose`. Throws when its key is already registered. A remover called after `lineage` released its list does
   * nothing.
   */
  register(entry: BranchSetting): () => void
}
/** Register branch settings; `lineage` provides it. `want` it: the extension is optional. */
export const BranchSettings = defineApi<BranchSettingsService>()('lineage.branch-settings')

/** The settings a branch started with, by key, as each entry's `parse` returned them; empty without settings. */
export const BranchSettingsDoc = defineDoc<Record<string, JsonValue>>({
  kind: 'coding-workflow.settings',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})

export type BranchStarterService = {
  /**
   * The conversation recorded as the starter of a branch that `startBranch` starts without `starter`, or undefined for
   * none. Runs in the forking transaction after its first table write: read only documents, and open no conversation.
   */
  starter(tx: Tx): Promise<number | undefined>
}
/** Name the starter of a branch started without one; `supercoordinator` provides it. `want` it: it is optional. */
export const BranchStarter = defineApi<BranchStarterService>()('lineage.branch-starter')

export type BranchWorkService = {
  /** Inside `tx`: whether conversation `id` has a submission that is queued, landing or reporting. */
  submitting(tx: Tx, id: ConversationId): Promise<boolean>
  /** Inside `tx`: the conversations with a submission in the lander queue, in queue order. */
  queued(tx: Tx): Promise<number[]>
}
/**
 * What a branch's checkout adds to its facts: a submission the lander holds. `workspaces` provides it. `want` it: it is
 * optional.
 */
export const BranchWork = defineApi<BranchWorkService>()('lineage.branch-work')

/** Branches, their starts and notes. Use `need` when required, `want` when optional. */
export const LineageApi = defineApi<LineageService>()('lineage')
