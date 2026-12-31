import { join } from 'node:path'
import type { Context } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import {
  defineDoc,
  defineExtension,
  defineTask,
  GenerationTask,
  hook,
  ROOT_CONVERSATION_ID,
  section,
} from '@earendil-works/pi-durable'
import type { ConversationId, Cursor, TaskId, Tx } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { ConversationSubject } from './types.ts'
// oxlint-disable-next-line no-restricted-imports -- conversations publishes the core UI state document
import { UiState } from '@ultimate/server/ui-state.ts'
import {
  accountResponse,
  askSummaryModel,
  requestSummary,
  setAutomaticSummaries,
  Summaries,
  summaryBehavior,
  summaryHistory,
} from './summary.ts'
import { summaryModel, summaryModelSetting, summaryModelStatus } from './summary-model.ts'
import { parseSummaryModel } from './summary-model-ref.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import type { ActionInput } from '@ultimate/lib/actions.ts'
import { updateSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import { Overview, overviewBehavior } from './overview.ts'
import { activityBehavior } from './activity.ts'
import { compactionEvents } from './compactions.ts'
import { contextBehavior } from './context.ts'
import {
  CompactionBrief,
  ContextUsageDoc,
  ConversationsApi,
  Marks,
  OnConclude,
  Previews,
  Release,
  Resumed,
} from './api.ts'
import { selfCompaction } from './compaction.ts'
import {
  ConcludeAction,
  RenameAction,
  ResumeAction,
  SetSummaryModelAction,
  SummariesAction,
  SummaryModelAction,
} from './refs.ts'

/** Set on a standing agent's conversation (@ultimate, the lander, other residents) by the extension that keeps it. */
const Fixed = defineDoc<{ fixed?: true }>({
  kind: 'conversations.fixed',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})

export const docs = [Summaries, Overview, Fixed, ContextUsageDoc, Marks, Resumed]

/**
 * Whether the conversation stored its identity, with the context head it saw then. A fork starts without (`initial`):
 * it needs its own, after its parent's. A later head (compaction or reset) gets it from the request guard instead.
 */
const SeenIdentity = defineDoc<{ head?: number }>({
  kind: 'conversations.identity',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})

async function identityNote(tx: Tx, id: ConversationId) {
  const seen = await tx.doc(SeenIdentity, id)
  // Once: a copy stored after a compaction would land behind the guard's, which then stops, and every message after
  // the system prompt moves, so the whole conversation is written to the prompt cache again.
  if (seen.head !== undefined) return undefined
  seen.head = (await tx.latestHeadMarker(id))?.id ?? 0
  return {
    entries: [
      {
        kind: 'conversations.identity',
        model: [
          { role: 'user' as const, content: `You are conversation #${id}.`, timestamp: Date.now() },
        ],
      },
    ],
  }
}

const record = (host: Pick<ExtensionHost, 'harness'>, id: ConversationId, caller: Context) =>
  host.harness().commit((tx) => tx.conversation(id), caller)

/** The id of a top-level conversation: not owned by another conversation. */
async function topLevelId(host: ExtensionHost, args: ActionInput<{ id: number }>) {
  const id = args && typeof args === 'object' && !Array.isArray(args) ? args.id : undefined
  if (typeof id !== 'number' || !Number.isInteger(id)) throw new Error('Expected a conversation id')
  const found = await record(host, id as ConversationId, context)
  if (!found) throw new Error(`Unknown conversation ${id}`)
  if (found.owner) throw new Error(`Conversation ${id} is owned, not a top-level conversation`)
  return id as ConversationId
}

/**
 * Standing agents (@ultimate, the lander, other residents) are fixed parts of the project: refuse `verb` on them. They
 * carry the `Fixed` flag.
 */
async function fixedReason(tx: Tx, id: ConversationId, verb: string) {
  if ((await tx.doc(Fixed, id)).fixed)
    return `#${id} is a standing agent; standing agents cannot be ${verb}`
  return undefined
}

/** Mark conversation `id` a standing agent inside `tx`, or (`false`) an ordinary conversation again. */
export async function setStanding(tx: Tx, id: ConversationId, standing: boolean) {
  const state = await tx.doc(Fixed, id)
  if (standing) state.fixed = true
  else delete state.fixed
}

const projectFile = (host: ExtensionHost) => join(host.projectRoot, '.ultimate/settings.json')

async function effectiveSummaryModel(host: ExtensionHost) {
  const setting = await summaryModelSetting(host)
  return setting.source === 'project' ? { ...setting, path: projectFile(host) } : setting
}

// Render last: Durable appends a section that appears, and re-sends the whole prompt when that breaks the order.
export const order = 100

/** Called by the sidebar; each acts on a top-level conversation by id. */
export const actions = {
  // An agent's call names its conversation; the browser's names only the one it shows, never the caller.
  conclude: implementAction(ConcludeAction, async (args, { host, conversationId, device }) =>
    conclude(host, conversationIds(args), { from: device ? undefined : conversationId }, context),
  ),
  resume: implementAction(ResumeAction, async (args, { host }) => {
    const ids = conversationIds(args)
    const resumed = await resume(host, ids)
    return { resumed }
  }),
  /** `{id, title}`: a blank title removes it, so the first message names the conversation again. */
  rename: implementAction(RenameAction, async (args, { host }) => {
    const id = await topLevelId(host, args)
    const title = (args as { title?: JsonValue }).title
    if (typeof title !== 'string') throw new Error('Expected a title')
    const normalized = title.replace(/\s+/g, ' ').trim().slice(0, 160)
    await host.harness().commit(async (tx) => {
      const state = await tx.doc(Summaries, id)
      delete state.generatedTitle
      const metadata = await tx.doc(host.metadata, id)
      if (normalized) metadata.title = normalized
      else delete metadata.title
    }, context)
    return { ok: true }
  }),
  summaries: implementAction(SummariesAction, async (args, { host }) => {
    const id = await topLevelId(host, args)
    return host.harness().commit((tx) => summaryHistory(tx, id), context)
  }),
  /**
   * The effective `summaryModel` setting: `{ value, source: 'default' | 'user' | 'project', default, path? }`, with the
   * project file's `path` when the project's settings decide it.
   */
  summaryModel: implementAction(SummaryModelAction, async (_args, { host }) => {
    return effectiveSummaryModel(host)
  }),
  /**
   * `{value}`: sets `summaryModel` in the user's settings; `null` removes it, back to the default. The project's
   * tracked settings file is never written: while it sets the model, this refuses.
   */
  setSummaryModel: implementAction(SetSummaryModelAction, async (args, { host }) => {
    const value = args && typeof args === 'object' && !Array.isArray(args) ? args.value : undefined
    if (value !== null && (typeof value !== 'string' || !parseSummaryModel(value)))
      throw new Error('Expected value "provider/id[:thinking]" or null')
    if ((await summaryModelSetting(host)).source === 'project')
      throw new Error(
        `The summary model is set by project settings in ${projectFile(host)}; edit that file to change it`,
      )
    await updateSettings(userSettingsPath(host.userHome), (settings) => {
      if (value === null) delete settings.summaryModel
      else settings.summaryModel = value
    })
    return effectiveSummaryModel(host)
  }),
}

// A kept generation is still using the checkout until its tool returns and its turn ends.
function releaseAfterTurn(host: ExtensionHost) {
  return defineTask<
    { id: ConversationId; generation: TaskId },
    { phase: 'wait' | 'release' },
    null
  >({
    name: 'conversations.release-after-turn',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: async (task, runtime, ctx) => {
        await runtime.waitForTask(task.input.generation, ctx)
        await runtime.commit(() => ({ status: 'running', checkpoint: { phase: 'release' } }), ctx)
      },
      release: async (task, runtime, ctx) => {
        const { id } = task.input
        const concluded = await host.harness().commit(concludedIn, ctx)
        if (concluded.has(id)) await host.want(Release)?.release([id], ctx)
        await runtime.commit(
          () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
          ctx,
        )
      },
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
}

async function conclude(
  host: ExtensionHost,
  ids: ConversationId[],
  { keep, callerTool, from }: { keep?: TaskId; callerTool?: TaskId; from?: number },
  ctx: Context,
) {
  const harness = host.harness()
  const stop = await harness.commit(async (tx) => {
    const tree = await ownedTree(tx, ids)
    // Like the lander, stop only work that existed before this conclusion. An input can resume the branch meanwhile.
    const through = (await tx.scanTasks({ order: 'descending' }, 1)).items[0]?.id
    await concludeIn(host, tx, ids)
    if (keep !== undefined) await scheduleRelease(host, tx, ids, keep)
    return { tree, through }
  }, ctx)
  return finishConclusion(
    host,
    ids,
    stop.tree,
    { keep, callerTool, from, through: stop.through },
    ctx,
  )
}

async function finishConclusion(
  host: ExtensionHost,
  ids: ConversationId[],
  tree: Set<ConversationId>,
  {
    keep,
    callerTool,
    through,
    from,
  }: {
    keep?: TaskId
    callerTool?: TaskId
    through?: TaskId
    from?: number
  },
  ctx: Context,
) {
  const harness = host.harness()
  const inside = from !== undefined && tree.has(from as ConversationId)
  const stopped = inside
    ? []
    : await stopTree(harness, ids, tree, keep, callerTool, through, false, ctx)
  const previews = (await host.want(Previews)?.stop([...tree], ctx)) ?? []
  const kept = keep === undefined ? ((await host.want(Release)?.release(ids, ctx)) ?? []) : []
  return { concluded: ids, stopped, previews, kept }
}

async function scheduleRelease(host: ExtensionHost, tx: Tx, ids: ConversationId[], keep: TaskId) {
  if (!host.want(Release)) return
  for (const id of ids)
    await tx.createTask(
      releaseAfterTurn(host),
      { id, generation: keep },
      {
        conversationId: ROOT_CONVERSATION_ID,
        ownership: { kind: 'conversation' },
        background: true,
      },
    )
}

async function stopTree(
  harness: ReturnType<ExtensionHost['harness']>,
  ids: ConversationId[],
  tree: Set<ConversationId>,
  keep: TaskId | undefined,
  callerTool: TaskId | undefined,
  through: TaskId | undefined,
  withdrawTopLevel: boolean,
  ctx: Context,
) {
  const tasks = (await harness.inspect(ctx)).tasks
    .map(({ record: task }) => task)
    .filter(
      (task) =>
        (tree.has(task.conversationId) ||
          (task.kind === 'watchdog.failure' &&
            tree.has(
              (task.input as { conversation?: number } | undefined)?.conversation as ConversationId,
            ))) &&
        task.id !== keep &&
        task.id !== callerTool &&
        task.kind !== 'conversations.summary' &&
        (through === undefined || task.id <= through),
    )
  const abort = async (task: (typeof tasks)[number]) => {
    await harness.abortTask(task.id, ctx)
    await harness.waitForTask(task.id, ctx)
  }
  // Reporters and retry timers end first, so an aborted child cannot deliver a report or retry that starts the tree.
  const waiting = tasks.filter(
    (task) => task.kind === 'ultimate.subagent-reporter' || task.kind === 'watchdog.failure',
  )
  await Promise.all(waiting.map(abort))
  // Withdraw queued inputs before aborting their runs. A top-level input instead resumes its conversation unless asked.
  await Promise.all(
    [...tree]
      .filter((id) => withdrawTopLevel || !ids.includes(id))
      .map(async (id) => {
        // The explicit task list below stops background work but leaves summaries alone.
        await (await harness.conversation(id, ctx))?.abort(ctx)
      }),
  )
  await Promise.all(tasks.filter((task) => !waiting.includes(task)).map(abort))
  return [
    ...new Set(tasks.filter((task) => !task.background).map((task) => task.conversationId)),
  ].toSorted((a, b) => a - b)
}
/** `ids` and every conversation they own, transitively (subagents and theirs). */
async function ownedTree(tx: Tx, ids: ConversationId[]) {
  const tree = new Set(ids)
  const owners = new Map<ConversationId, ConversationId>()
  let cursor: Cursor | undefined
  do {
    const page = await tx.scanConversations({}, 256, cursor)
    for (const row of page.items) if (row.owner) owners.set(row.id, row.owner.conversationId)
    cursor = page.next
  } while (cursor !== undefined)
  for (const id of owners.keys()) {
    const chain: ConversationId[] = []
    for (let at: ConversationId | undefined = id; at !== undefined; at = owners.get(at)) {
      if (tree.has(at)) {
        for (const below of chain) tree.add(below)
        break
      }
      chain.push(at)
    }
  }
  return tree
}
/** Add top-level conversations `ids` to the concluded list inside `tx`; throws for unknown, owned or fixed ones. */
export async function concludeIn(
  host: Pick<ExtensionHost, 'doc' | 'want'>,
  tx: Tx,
  ids: ConversationId[],
  { beforeWrite }: { beforeWrite?: (concluded: boolean) => Promise<void> } = {},
) {
  for (const id of ids) {
    const found = await tx.conversation(id)
    if (!found) throw new Error(`Unknown conversation ${id}`)
    if (found.owner) throw new Error(`Conversation ${id} is owned, not a top-level conversation`)
    const reason = await fixedReason(tx, id, 'concluded')
    if (reason) {
      if (!beforeWrite) throw new Error(reason)
      await beforeWrite(false)
      return false
    }
  }
  const concluded = await concludedIn(tx)
  for (const id of ids) concluded.add(id)
  const close = await host.want(OnConclude)?.prepare(tx, ids, concluded)
  await beforeWrite?.(true)
  const ui = await tx.doc(UiState, ROOT_CONVERSATION_ID)
  ui['ext.conversations.concluded'] = [...concluded]
  // When each was last concluded, kept on resume: a report from before it stays settled (messages' open.tsx).
  const at = ui['ext.conversations.concludedAt']
  const now = Date.now()
  ui['ext.conversations.concludedAt'] = {
    ...(at && typeof at === 'object' && !Array.isArray(at) ? at : {}),
    ...Object.fromEntries(ids.map((id) => [id, now])),
  }
  await close?.()
  return true
}

function conversationIds(args: ActionInput<{ ids: number[] }>): ConversationId[] {
  const ids = args && typeof args === 'object' && !Array.isArray(args) ? args.ids : undefined
  if (
    !Array.isArray(ids) ||
    ids.some((id) => typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1)
  )
    throw new Error('Expected conversation ids')
  return [...new Set(ids)] as ConversationId[]
}

function resume(host: ExtensionHost, ids: ConversationId[]) {
  return host.harness().commit((tx) => resumeIn(tx, ids), context)
}

/** Removes `ids` and their ancestors from the concluded list inside `tx`; returns the ids it removed. */
async function resumeIn(tx: Tx, ids: ConversationId[]) {
  const ancestors = new Set<ConversationId>()
  for (const id of ids) {
    let current: ConversationId | undefined = id
    while (current !== undefined && !ancestors.has(current)) {
      ancestors.add(current)
      const found = await tx.conversation(current)
      if (!found) throw new Error(`Unknown conversation ${current}`)
      current = found.owner?.conversationId ?? found.parent?.conversationId
    }
  }
  const ui = await tx.doc(UiState, ROOT_CONVERSATION_ID)
  const previous = ui['ext.conversations.concluded']
  const removed = Array.isArray(previous)
    ? previous.filter(
        (id): id is number => typeof id === 'number' && ancestors.has(id as ConversationId),
      )
    : []
  if (removed.length) {
    ui['ext.conversations.concluded'] = (previous as JsonValue[]).filter(
      (id) => !ancestors.has(id as ConversationId),
    )
    // beforeInput can stage documents but not table writes (including event log entries).
    const resumed = await tx.doc(Resumed, ROOT_CONVERSATION_ID)
    const now = Date.now()
    for (const id of removed) resumed.at[id] = Math.max(now, (resumed.at[id] ?? 0) + 1)
  }
  return removed
}

export async function subject(
  host: Pick<ExtensionHost, 'harness' | 'metadata'>,
  id: ConversationId,
  caller: Context,
): Promise<ConversationSubject> {
  const [metadata, state] = await Promise.all([
    host.harness().snapshot(host.metadata, id, caller),
    host.harness().snapshot(Summaries, id, caller),
  ])
  return {
    ...(metadata?.title ? { title: metadata.title } : {}),
    ...(state?.summary ? { summary: state.summary } : {}),
    ...(state?.feature ? { feature: state.feature } : {}),
  }
}

/** Read the concluded set without leaving the caller's transaction. */
export async function concludedIn(tx: Tx): Promise<Set<ConversationId>> {
  const ids = (await tx.doc(UiState, ROOT_CONVERSATION_ID))['ext.conversations.concluded']
  return new Set(Array.isArray(ids) ? (ids as ConversationId[]) : [])
}

/** Tells each top-level conversation which other conversations work in this project. */
export default (host: ExtensionHost) => {
  // Extension points this extension declares, resolved where they are called; declared here for the catalogue.
  host.want(Release)
  host.want(Previews)
  host.want(OnConclude)
  host.want(CompactionBrief)
  host.implement(ConversationsApi, {
    subject: (id, caller) => subject(host, id, caller),
    conclude: (ids, options, ctx) => conclude(host, ids, options, ctx),
    concludeIn: (tx, ids, options) => concludeIn(host, tx, ids, options),
    stopConcluded: async (ids, options, ctx) => {
      const tree = await host.harness().commit((tx) => ownedTree(tx, ids), ctx)
      await finishConclusion(host, ids, tree, options, ctx)
      const { keep } = options
      if (keep !== undefined) {
        await host.harness().commit((tx) => scheduleRelease(host, tx, ids, keep), ctx)
        host.harness().resume()
      }
    },
    ownedTree: async (ids, caller) =>
      [...(await host.harness().commit((tx) => ownedTree(tx, ids), caller))].toSorted(
        (a, b) => a - b,
      ),
    stopTree: async (ids, options, ctx) => {
      const tree = await host.harness().commit((tx) => ownedTree(tx, ids), ctx)
      const stopped = await stopTree(
        host.harness(),
        ids,
        tree,
        options.keep,
        options.callerTool,
        options.through,
        options.withdrawTopLevel === true,
        ctx,
      )
      return {
        tree: [...tree].toSorted((a, b) => a - b),
        stopped,
      }
    },
    concludedIn,
    summaryModel: () => summaryModel(host),
    summaryModelStatus: () => summaryModelStatus(host),
    requestSummary: (tx, id, request, model) => requestSummary(tx, host, id, request, model),
    setAutomaticSummaries,
    setStanding,
    askSummaryModel,
    accountResponse,
    concluded: async (caller) => {
      const ids = (await host.uiState(caller))['ext.conversations.concluded']
      return new Set(Array.isArray(ids) ? (ids as ConversationId[]) : [])
    },
    // A rename or summary since the conversation was named chose the title; it stays.
    generatedTitle: async (tx, id, title) => {
      const state = await tx.doc(Summaries, id)
      if (state.generatedTitle === undefined && (await tx.doc(host.metadata, id)).title === title)
        state.generatedTitle = title
    },
  })
  activityBehavior(host)
  overviewBehavior(host)
  compactionEvents(host)
  contextBehavior(host)
  /** Whether each conversation is top-level, read once: `owner` and `parent` never change after creation. */
  const topLevel = new Map<ConversationId, boolean>()
  const summaries = summaryBehavior(host)
  const self = selfCompaction(host)
  return defineExtension({
    name: 'conversations',
    ...summaries,
    tasks: [...summaries.tasks, self.Woken, releaseAfterTurn(host)],
    hooks: [
      ...summaries.hooks,
      self.hook,
      // Pi upstream: @earendil-works/pi-durable@1.11.0 — patched transactional beforeInput hook. Drop when Pi ships input-placement hooks.
      // Any input that starts a run (typed, message or reply, report, automation) brings the conversation and its
      // concluded ancestors back, in the commit that places it. Writes (notes) start no run and never get here.
      hook(GenerationTask, {
        beforeInput: async (_input, api) => {
          await resumeIn(api.tx, [api.conversationId])
          // Also identify owned conversations; this note never changes the cached system prompt.
          return identityNote(api.tx, api.conversationId)
        },
        beforeRequest: (request, api) => {
          // After a compaction or reset the context has no identity: add it to every request, retries included, without
          // writing history. Right after the leading system message, not last: a fixed position keeps the cached prefix
          // valid from one request to the next, and the system message stays first, so providers with mid-conversation
          // system messages still take it as the initial prompt and tool set.
          const content = `You are conversation #${api.conversationId}.`
          const { messages } = request
          if (messages.some((message) => message.role === 'user' && message.content === content))
            return undefined
          const at = messages[0]?.role === 'system' ? 1 : 0
          return {
            messages: [
              ...messages.slice(0, at),
              { role: 'user', content, timestamp: 0 },
              ...messages.slice(at),
            ],
          }
        },
      }),
    ],
    sections: [
      section('conversations', async (input, caller) => {
        // Summaries can lag behind a new conversation, so its record decides; owned conversations get nothing.
        if (!topLevel.has(input.conversationId)) {
          const own = await record(host, input.conversationId, caller)
          if (!own) return undefined
          topLevel.set(input.conversationId, !own.owner)
        }
        if (!topLevel.get(input.conversationId)) return undefined
        // Fixed text: a changed system prompt costs the prompt cache, and the list of others changed nearly every turn.
        return [
          'Other conversations in this project are separate agents with their own context.',
          'In codemode, `ultimate.conversations()` lists them with title, cwd and whether they are busy or concluded; `ultimate.entries(id)` shows what one did; `ultimate.projects()` lists other projects.',
        ].join('\n')
      }),
    ],
  })
}
