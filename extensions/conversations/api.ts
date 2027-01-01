/**
 * Conversations: titles, summaries, the summary model and concluding conversations. Other extensions read what a
 * conversation is about and ask the summary model through this service.
 */
import type { Context } from '@earendil-works/chord/context'
import type { AssistantMessage } from '@earendil-works/pi-ai'
import { defineDoc } from '@earendil-works/pi-durable'
import type { ConversationId, TaskId, Tx } from '@earendil-works/pi-durable'
import { defineApi } from '@ultimate/shared/extension-api.ts'
import { ContextDoc, MarksDoc } from './refs.ts'
import type { AgentMarkStyle, ContextUsage } from './refs.ts'
import type { ConversationSubject, KeptWork } from './types.ts'
import type {
  accountResponse,
  askSummaryModel,
  setAutomaticSummaries,
  SummaryRequest,
} from './summary.ts'
import type { SummaryModel, SummaryModelStatus } from './summary-model.ts'

export type ConversationsService = {
  /** What conversation `id` is about now: its title, summary and feature, for a record that outlives a retitle. */
  subject: (id: ConversationId, caller: Context) => Promise<ConversationSubject>
  /** The conversations the user concluded; use it to leave their resources (worktrees) alone or free them. */
  concluded: (caller: Context) => Promise<Set<ConversationId>>
  /** Read concluded conversations inside an existing transaction, including its pending changes. */
  concludedIn(tx: Tx): Promise<Set<ConversationId>>
  /**
   * Conclude `ids`, stop their trees and previews, and release clean checkouts. `keep` and `callerTool` name
   * the generation and its calling tool to spare; release then waits for the generation in a background task.
   * The legacy action passes `from`; when it is inside the tree, no tasks are stopped. Queued inputs of
   * the top-level conversations are never withdrawn. Returns the stopped conversations, previews and kept work.
   * Rejects for invalid targets or a failed stop or release; the conclusion commit is not undone by a later failure.
   */
  conclude(
    ids: ConversationId[],
    options: { keep?: TaskId; callerTool?: TaskId; from?: number },
    ctx: Context,
  ): Promise<{
    concluded: ConversationId[]
    stopped: number[]
    previews: string[]
    kept: KeptWork[]
  }>
  /**
   * Conclude top-level conversations `ids` inside `tx`, as the Conclude action does before it frees their resources
   * through `Release`; throws for unknown and owned conversations. With `beforeWrite`, roots and standing
   * agents return false instead of throwing. The callback runs after validation and before conclusion writes.
   */
  concludeIn(
    tx: Tx,
    ids: ConversationId[],
    options?: { beforeWrite?: (concluded: boolean) => Promise<void> },
  ): Promise<boolean>
  /** Finish a committed conclusion. Do not stop work admitted after `through`, if supplied. */
  stopConcluded(
    ids: ConversationId[],
    options: { keep?: TaskId; callerTool?: TaskId; through?: TaskId },
    ctx: Context,
  ): Promise<void>
  /** `ids` and every conversation they own, transitively, sorted ascending. */
  ownedTree(ids: ConversationId[], caller: Context): Promise<ConversationId[]>
  /**
   * Stop the work in `ids` and every conversation they own, without concluding, releasing or stopping previews: withdraw
   * the queued inputs of the owned conversations and, with `withdrawTopLevel`, of `ids` too; abort every live task in
   * the tree except `keep`, `callerTool`, summaries and tasks after `through` (and any watchdog retry targeting it),
   * reporters and retries first, and wait for every task to end. Returns the tree and foreground conversations stopped.
   */
  stopTree(
    ids: ConversationId[],
    options: {
      keep?: TaskId
      callerTool?: TaskId
      through?: TaskId
      withdrawTopLevel?: boolean
    },
    ctx: Context,
  ): Promise<{ tree: ConversationId[]; stopped: number[] }>
  /** The summary model to ask now, from settings; undefined while none is valid and available. */
  summaryModel(): Promise<SummaryModel | undefined>
  /** The summary model with why: the configured one, a fallback for a default without a login, or why none runs. */
  summaryModelStatus(): Promise<SummaryModelStatus>
  /** Request a summary of `id` inside the trigger's transaction, with the model resolved before it. */
  requestSummary(
    tx: Tx,
    id: ConversationId,
    request: SummaryRequest,
    model: SummaryModel | undefined,
  ): Promise<void>
  /**
   * Inside `tx`, turn conversation `id`'s automatic summaries (intent, reply and spawn triggers) on or off; its title
   * then stays as set. Off for standing agents, landers and definitions with `summaries: false`.
   */
  setAutomaticSummaries: typeof setAutomaticSummaries
  /**
   * Inside `tx`, mark conversation `id` a standing agent, a fixed part of the project that is never concluded, or
   * (`false`) an ordinary conversation again. Subagents sets it on residents, workspaces on landers.
   */
  setStanding(tx: Tx, id: ConversationId, standing: boolean): Promise<void>
  /** Ask a summary model once with a system prompt and input, or return the response the receipt already holds. */
  askSummaryModel: typeof askSummaryModel
  /** Add a summary model response's usage to the conversation's `pi.usage` inside `tx`, after asking. */
  accountResponse: typeof accountResponse
  /**
   * Inside `tx`, mark `title` of a new conversation `id` (a branch or root named by its intent) as generated, so its
   * summary may replace it; a no-op once a rename or summary chose another title.
   */
  generatedTitle(tx: Tx, id: ConversationId, title: string): Promise<void>
}
/**
 * Prepare a conclusion listener's reads before the first table write. Its returned function stages changes
 * after conclusion in the same transaction. A rejection at either point rolls the transaction back.
 */
export const OnConclude = defineApi<{
  prepare(
    tx: Tx,
    ids: readonly ConversationId[],
    concluded: ReadonlySet<ConversationId>,
  ): Promise<() => Promise<void>>
}>()('conversations.on-conclude')

export type CompactionBriefService = {
  /**
   * The brief that ends compaction summary `id`'s prompt and stored summary: `instruction` for the prompt, `text` for
   * the end of the stored summary. Undefined for no brief.
   */
  brief(
    id: ConversationId,
    caller: Context,
  ): Promise<{ instruction: string; text: string } | undefined>
}
/**
 * The brief ending a compaction summary; `memory` fills it for @ultimate. `conversations` declares and wants it, so the
 * core holds without `memory`.
 */
export const CompactionBrief = defineApi<CompactionBriefService>()('conversations.compaction-brief')

export type ReleaseService = {
  /** Free what concluded conversations `ids` and their owned descendants hold; returns the work kept, and why. */
  release(ids: number[], caller: Context): Promise<KeptWork[]>
}
/** The extension point concluding frees resources through; workspaces provides it (worktrees). */
export const Release = defineApi<ReleaseService>()('conversations.release')
export type PreviewsService = {
  /** Stop the previews conversations `ids` started (each listed, descendants included); returns their instance ids. */
  stop(ids: number[], caller: Context): Promise<string[]>
}
/** The extension point the Conclude action stops previews through; instance provides it. */
export const Previews = defineApi<PreviewsService>()('conversations.previews')

export type SummaryExchange = {
  conversationId: ConversationId
  provider: string
  model: string
  api: string
  startedAt: number
  endedAt: number
  request?: unknown
  message?: AssistantMessage
  failure?: string
}
/** Wire observes automatic summaries. Pass a function so trace does not store the payload or provider message. */
export const SummaryExchanges = defineApi<{ record(read: () => SummaryExchange): void }>()(
  'conversations.summary-exchanges',
)
/**
 * How full a conversation's context is, on that conversation: the one measure the status line and other extensions
 * read. The conversations extension keeps it; a fork starts empty until its first answer.
 */
export const ContextUsageDoc = defineDoc<ContextUsage>({
  kind: ContextDoc.kind,
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ at: 0 }),
})
export type { ContextUsage } from './refs.ts'
/** How each standing agent's mark looks, on conversation 1; subagents writes it from the definitions. */
export const Marks = defineDoc<Record<string, AgentMarkStyle>>({
  kind: MarksDoc.kind,
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})
/** On the root: when each conversation last left Concluded. Written with the transition, never on ordinary input. */
export const Resumed = defineDoc<{ at: Record<string, number> }>({
  kind: 'conversations.resumed',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ at: {} }),
})
/** Conversation subjects and the summary model; core, so `need` it. */
export const ConversationsApi = defineApi<ConversationsService>()('conversations')
export const tier = 'core'
