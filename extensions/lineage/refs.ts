/**
 * Lineage in the browser: the project memory and the actions behind it, the branch actions other extensions' browser
 * code calls, and the branch events. Browser-safe.
 */
import type { JsonValue } from '@earendil-works/chord/json'
import { actionRef, docRef } from '@ultimate/shared/extension-api.ts'
import { defineEvent } from '@ultimate/shared/events.ts'

/** One project memory: a durable decision, fact or lesson a future branch needs. */
export type MemoryItem = {
  kind: 'decision' | 'fact' | 'lesson'
  /** One line, at most 120 characters: what the index shows. */
  line: string
  /** The full memory, at most 2000 characters. */
  body: string
  /** Where it was learned, `#<conversation>/<entry>`. */
  source?: string
  /** When it was last written, epoch ms. */
  updated: number
}
/** `{ memories }` on conversation 1: the project memory by slug (`^[a-z0-9][a-z0-9-]{0,47}$`), at most 150. */
export const MemoryDoc = docRef<{ memories: Record<string, MemoryItem> }>('lineage.memory')
/** `{ slug }` → `{ summary }`: delete memory `slug` of the project. User-only. */
export const ForgetAction = actionRef<{ slug: string }, { summary: string }>('lineage', 'forget')

/**
 * A branch started: conversation `id` forked from `from` at entry `at`, its prompt `intent` and, when its starter gave
 * one, its `title`. Emitted in the forking commit, before the branch's first run; react to it to set up a new branch's
 * own state.
 */
export const Branched = defineEvent<{
  id: number
  from: number
  at: number
  intent: string
  title?: string
}>('lineage.branched')

/** A branch's model family and thinking level when the user chose them; absent ones are the coordinator's. */
export type BranchChoices = { family?: string; thinkingLevel?: string }
/** A folder a branch can start in: its real path, and the name the user picks it by. */
export type BranchFolder = { path: string; name: string }
/** What a new coordinator branch runs on with those choices, or why it cannot start. */
export type BranchDefaults = {
  family: string | null
  model?: { provider: string; modelId: string }
  thinkingLevel?: string
  error?: string
}

/** `{family?, thinkingLevel?}` → what a branch started now would run on. The call's conversation is not read. */
export const BranchDefaultsAction = actionRef<BranchChoices, BranchDefaults>(
  'lineage',
  'branchDefaults',
)
/**
 * No arguments → the folders a branch can start in: the project root first, named "Project root", then the other
 * existing folders from the project's `folders` setting, in the order of the setting. A folder inside the
 * project root is named by its path relative to the root, one outside it by its absolute path. A bad `folders` setting
 * fails with its text.
 */
export const BranchFoldersAction = actionRef<null, BranchFolder[]>('lineage', 'branchFolders')
/**
 * `{text, starter?, path?, title?, isolated?, family?, thinkingLevel?, settings?}` → `{id}`: start an isolated
 * coordinator branch with the text as the user's first input, resolved once that input is admitted. The call's
 * conversation is not read. `starter` names the conversation recorded as the branch's starter, which hears its questions
 * and landing: a top-level conversation, or a thread that names itself; a missing conversation, a root and a subagent
 * are refused. The branch forks the starter's tree root, else the project's only root. Without `starter`, the optional
 * `lineage.branch-starter` point names the starter in the forking commit, else the branch has none.
 * `path` names the folder the branch works in, as the `branch` tool takes it; without it the branch starts at the project
 * root. `title` names the branch until its summary renames it. `isolated` requires a worktree (`true`) or the shared
 * folder (`false`); without it the coordinator definition decides. `settings` are branch settings that extensions
 * registered, by key, as the `branch` tool takes them. User-only.
 */
export const StartBranchAction = actionRef<
  BranchChoices & {
    text: string
    starter?: number
    path?: string
    title?: string
    isolated?: boolean
    settings?: Record<string, JsonValue>
  },
  { id: number }
>('lineage', 'startBranch')

/**
 * A branch started with settings: `branch` is its id, `settings` the values the registered entries' `parse` returned,
 * by key, as its settings document holds them. Emitted in the forking commit, only for a start with settings. React to
 * it for Git, file and process work that a setting needs.
 */
export const BranchStarted = defineEvent<{ branch: number; settings: Record<string, JsonValue> }>(
  'coding-workflow.branch-started',
)

/**
 * A branch asked the user a question that expects a reply: `branch` is its conversation, `question` the message the
 * user answers there. A conversation that is no branch emits neither this event nor `BranchQuestionResolved`.
 */
export const BranchQuestionAsked = defineEvent<{ branch: number; question: number }>(
  'coding-workflow.branch-question-asked',
)

/** The user answered or dismissed a branch's question. Text stays in the bounded message log. */
export const BranchQuestionResolved = defineEvent<{
  branch: number
  question: number
  response: number
  outcome: 'answered' | 'dismissed'
}>('coding-workflow.branch-question-resolved')
