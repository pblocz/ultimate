import type { Context } from '@earendil-works/chord/context'
import type { ModelThinkingLevel } from '@earendil-works/pi-ai'
import {
  AgentDoc,
  configure,
  defineDoc,
  defineExtension,
  defineTask,
  ROOT_CONVERSATION_ID,
  section,
} from '@earendil-works/pi-durable'
import type { ConversationId, EntryId, ModelRef, TaskId, Tx } from '@earendil-works/pi-durable'

import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { imageLimitMessage } from '@ultimate/lib/image-limits.ts'
import {
  Branch,
  BranchSettingsDoc,
  BranchSettings,
  BranchStarter,
  BranchWork,
  Branched,
  LineageApi,
} from './api.ts'
import type { BranchImage, BranchMode, BranchStart, BranchStartResult } from './api.ts'
import type { JsonValue } from '@earendil-works/chord/json'
import { ConversationsApi } from '@ultimate/ext/conversations/api.ts'
import { MessagesPosted } from '@ultimate/ext/messages/api.ts'
import { Started } from '@ultimate/ext/subagents/api.ts'
import { MemoryApi } from '@ultimate/ext/memory/api.ts'
import {
  branchFolder,
  branchFolders,
  branchRequirement,
  branchTool,
  configureCoordinator,
  coordinatorOf,
  givenSettings,
  promptContent,
  settingsWrap,
} from './branch.ts'
import { concludeTool } from './conclude.ts'
import { posted } from './posted.ts'
import { working } from './work.ts'
import { actions as branchActions, userActions as branchUserActions } from './start.ts'
import { parseSettings, recordSettings, settingsService } from './settings.ts'
import type { Settings } from './settings.ts'
import {
  checkPersonaRequirement,
  PersonaApplication,
} from '@ultimate/shared/persona-application.ts'

import { hasLogin, hostDefault } from '@ultimate/lib/agents.ts'

/** The `folders` setting arrives in this facet's install, so a settings save reinstalls it and drops its notices. */
export const reloadOnSettings = true

export const docs = [Branch, BranchSettingsDoc]
/** Starting a branch from the Branch pill and the dialogs: only the user decides that. */
export const userActions = [...branchUserActions]

function lineage(host: ExtensionHost) {
  /**
   * Delivers a new branch's prompt as its first input; created with the branch, so a crash cannot leave it without
   * one. It is no background task, so waiting for the branch to go idle waits for its prompt and the run it starts.
   */
  const Prompt = defineTask<
    { id: ConversationId; prompt: string; images?: BranchImage[] },
    { phase: 'deliver' },
    null
  >({
    name: 'lineage.prompt',
    version: 1,
    initial: () => ({ phase: 'deliver' }),
    phases: {
      deliver: async (task, runtime, ctx) => {
        const { id, prompt, images } = task.input
        // The stable request id makes a rerun after a crash find the input it already submitted.
        await (await host.harness().conversation(id, ctx))!.submit(
          { type: 'input', content: promptContent(prompt, images), requestId: 'lineage:prompt' },
          ctx,
        )
        await runtime.commit(
          () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
          ctx,
        )
      },
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
  return { Prompt }
}

type PromptInput = {
  prompt: string
  /** One short line naming the branch until its summary renames it; without it, the prompt's first 80 characters. */
  title?: string
  images?: BranchImage[]
  model?: ModelRef
  thinkingLevel?: ModelThinkingLevel
}
export type BranchInput = PromptInput & {
  /** The conversation the branch forks. */
  from: number
  /** The entry to fork at; without it, `from`'s latest entry. */
  at?: number
  deliver?: false
  receipt?: { taskId: TaskId; callId: string }
  /** The folder the branch works in; without it, the project root. */
  cwd?: string
  /** Configures the new branch in its forking commit, before its first input: the caller's agent, say. */
  setup?: (tx: Tx, id: ConversationId) => Promise<void>
}

export const BranchReceipts = defineDoc<{ branches: Record<string, number> }>({
  kind: 'lineage.branch-receipts',
  checkpointWhen: () => false,
  version: 1,
  scope: 'task',
  initial: () => ({ branches: {} }),
})

/** `text` on one line of at most `max` characters, whitespace collapsed. */
function oneLine(text: string, max: number) {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

/**
 * A branch's intent in one line: its title until its summary names it. The title its starter gave (at most 60
 * characters), else the prompt's first 80.
 */
function intentLine(prompt: string, title?: string) {
  const given = title === undefined ? '' : oneLine(title, 60)
  return given || oneLine(prompt, 80)
}

/**
 * Fork `from` at `at` (default: its latest entry) into a branch whose first input is the prompt. The branch starts its
 * model context at that prompt: the entries it forked stay in storage, readable, and none of them reaches the model.
 */
export async function forkBranch(host: ExtensionHost, input: BranchInput, ctx: Context) {
  if (!input.prompt.trim()) throw new Error('A branch needs a prompt')
  const from = input.from as ConversationId
  // A first branch needs a stored entry to fork from.
  if (input.at === undefined)
    await host.harness().commit(async (tx) => {
      if (!(await tx.conversation(from))) throw new Error(`No conversation #${from}`)
      if ((await tx.scanEntries({ conversationId: from }, 1)).items.length) return
      await tx.appendEntry(from, { kind: 'pi.reset', head: 'self' })
    }, ctx)
  const id = await host.harness().commit((tx) => forkIn(host, tx, input), ctx)
  host.harness().resume()
  return { id }
}

/** `forkBranch` inside the caller's transaction, before its first table write. */
async function forkIn(host: ExtensionHost, tx: Tx, input: BranchInput) {
  const receipts = input.receipt ? await tx.doc(BranchReceipts, input.receipt.taskId) : undefined
  if (input.receipt && receipts?.branches[input.receipt.callId] !== undefined)
    return receipts.branches[input.receipt.callId] as ConversationId
  const prompt = input.prompt.trim()
  const from = input.from as ConversationId
  const { Prompt } = lineage(host)
  if (!(await tx.conversation(from))) throw new Error(`No conversation #${from}`)
  let at = input.at as EntryId | undefined
  if (at === undefined) {
    at = (await tx.scanEntries({ conversationId: from }, 1)).items[0]?.id
    if (at === undefined) throw new Error(`Conversation #${from} has no entries to branch from`)
  } else if (
    !(await tx.scanEntries({ conversationId: from, maxEntryId: at, minEntryId: at }, 1)).items
      .length
  )
    throw new Error(`Entry ${at} is not in conversation #${from}`)
  const fork = await tx.forkConversation(from, at, { ownership: { kind: 'ownerless' } })
  // Without a model given, the fork keeps its source's as of `at` while that has a login here, else the default.
  const source = (await tx.doc(AgentDoc, fork.id)).model
  const model =
    input.model ??
    (hasLogin(host.modelRuntime.getAvailableSnapshot(), source)
      ? undefined
      : (await hostDefault(host)).model)
  await configure(tx, fork.id, {
    cwd: input.cwd ?? host.projectRoot,
    ...(model ? { model } : {}),
    ...(input.thinkingLevel ? { thinkingLevel: input.thinkingLevel } : {}),
  })
  // A branch gets ordinary tools whatever its source ran with.
  const agent = await tx.doc(AgentDoc, fork.id)
  delete agent.tools
  delete agent.modelTools
  ;(await tx.doc(Branch, fork.id)).branch = { from, at, intent: prompt }
  await input.setup?.(tx, fork.id)
  const branchModel = (await tx.doc(AgentDoc, fork.id)).model
  const refusal = imageLimitMessage(
    branchModel,
    branchModel
      ? host.modelRuntime.getModel(branchModel.provider, branchModel.modelId)?.inputLimits
      : undefined,
    input.images,
  )
  if (refusal) throw new Error(refusal)
  // A plain reset: the branch's model context starts at its prompt, and nothing it forked reaches the model.
  await tx.appendEntry(fork.id, { kind: 'pi.reset', head: 'self' })
  // Until the summary names it, a branch is called by the title its starter gave, else its intent, not by the first
  // message it inherited.
  const intent = intentLine(prompt, input.title)
  const metadata = await tx.doc(host.metadata, fork.id)
  metadata.title = intent
  // The prompt is its first input, placed right after this commit: it sorts as asked for now.
  metadata.inputAt = Date.now()
  await host.emit(tx, Branched, {
    id: fork.id,
    from,
    at,
    intent: prompt,
    ...(input.title ? { title: input.title } : {}),
  })
  await host.emit(tx, Started, {
    id: fork.id,
    agent: 'branch',
    kind: 'branch',
    parent: from,
    ...(agent.model ? { model: `${agent.model.provider}/${agent.model.modelId}` } : {}),
    ...(agent.thinkingLevel ? { thinking: agent.thinkingLevel } : {}),
  })
  const images = input.images?.length ?? 0
  // The source keeps a display-only marker; its model never sees it, and the branch does not store its own start.
  await tx.appendEntry(from, {
    kind: 'lineage.branched',
    data: { branch: fork.id, at, intent, ...(images ? { images } : {}) },
  })
  if (input.deliver !== false)
    await tx.createTask(
      Prompt,
      { id: fork.id, prompt, ...(images ? { images: input.images } : {}) },
      { conversationId: fork.id, ownership: { kind: 'conversation' }, background: false },
    )
  if (receipts && input.receipt) receipts.branches[input.receipt.callId] = fork.id
  return fork.id
}

/**
 * The one start behind the `branch` tool and `startBranch`: a coordinator branch for `input.text`, in the folder, on
 * the model and with the settings it asks for. A call that already made a branch finds it again, with the isolation
 * outcome its document records: the checkout is never asked twice.
 */
export async function startBranch(
  host: ExtensionHost,
  input: BranchStart,
  ctx: Context,
): Promise<BranchStartResult> {
  const text = input.text.trim()
  if (!text) throw new Error('A branch needs a prompt')
  const from = input.from as ConversationId
  if (input.receipt) {
    const receipts = await host.harness().snapshot(BranchReceipts, input.receipt.taskId, ctx)
    const made = receipts?.branches[input.receipt.callId] as ConversationId | undefined
    if (made !== undefined) return { id: made, ...(await modeOf(host, made, ctx)) }
  }
  const resolved = await coordinatorOf(host, from, ctx, {
    ...(input.family === undefined ? {} : { family: input.family }),
    ...(input.thinkingLevel === undefined ? {} : { thinkingLevel: input.thinkingLevel }),
  })
  const { model, thinkingLevel } = resolved.change
  // A folder that is missing or not allowed fails here, before the fork.
  const { cwd, folder } = await branchFolder(host, input.path)
  const requirement = branchRequirement(input.isolated, resolved.coordinator)
  // An explicit worktree requirement fails here, before the fork; the definition's own, and an omitted argument's, are
  // applied below, inside the forking transaction.
  checkPersonaRequirement(host.want(PersonaApplication), requirement)
  // Parsed once for each call, before the fork: a refused value writes nothing.
  const parsed = await parsedSettings(host, input.settings, ctx, input.memo)
  const { id } = await forkBranch(
    host,
    {
      from,
      prompt: text,
      ...(input.at === undefined ? {} : { at: input.at }),
      ...(input.title ? { title: input.title } : {}),
      ...(model ? { model } : {}),
      ...(thinkingLevel ? { thinkingLevel } : {}),
      ...(input.deliver === false ? { deliver: false as const } : {}),
      ...(input.receipt ? { receipt: input.receipt } : {}),
      ...(input.images?.length ? { images: input.images } : {}),
      cwd,
      // The forking commit makes it a coordinator, gives it its isolation through the persona point, and records its
      // settings. Without `starter`, the branch's starter is the one the optional point names in that commit.
      setup: async (tx, forked) => {
        const by = input.starter ?? (await host.want(BranchStarter)?.starter(tx))
        const mode = await configureCoordinator(host, tx, forked, resolved, by, {
          requirement,
          cwd,
          ctx,
        })
        if (parsed) await recordSettings(host, tx, forked, parsed, ctx)
        const state = (await tx.doc(Branch, forked)).branch
        if (state) state.mode = { ...mode, ...(folder === undefined ? {} : { folder }) }
      },
    },
    ctx,
  )
  return { id, ...(await modeOf(host, id, ctx)) }
}

/** Where branch `id` started, as its document records it: a branch made before lineage recorded one has no mode. */
async function modeOf(host: Pick<ExtensionHost, 'harness'>, id: ConversationId, ctx: Context) {
  const mode: BranchMode | undefined = (await host.harness().snapshot(Branch, id, ctx))?.branch
    ?.mode
  return mode === undefined ? {} : { mode }
}

/**
 * The branch settings of a call, each parsed by its registered entry before the fork; a key nobody registered fails. A
 * caller that keeps the values it parsed gives them back here, so a rerun parses no key twice.
 */
async function parsedSettings(
  host: ExtensionHost,
  given: JsonValue | undefined,
  ctx: Context,
  memo: BranchStart['memo'],
) {
  if (given === undefined) return undefined
  if (given === null || typeof given !== 'object' || Array.isArray(given))
    throw new Error('Expected settings to be an object')
  const settings = givenSettings(given)
  if (!settings) return undefined
  const kept = await memo?.read()
  if (kept) return kept as Settings
  const parsed = await parseSettings(host, settings, ctx)
  await memo?.write(parsed)
  return parsed
}

const ZOOM =
  'Zoom out when you need to: read any conversation with codemode `ultimate.entries(id)` and `ultimate.search(text)`.'

/** Whether each conversation is owned (a subagent, a lander), read once: ownership never changes after creation. */
const owned = new Map<ConversationId, boolean>()

/** The lineage section for one conversation; undefined for owned conversations, which report to their owner. */
export async function lineageSection(
  host: Pick<ExtensionHost, 'harness' | 'want'>,
  id: ConversationId,
  ctx: Context,
) {
  if (!owned.has(id)) {
    const record = await host.harness().commit((tx) => tx.conversation(id), ctx)
    if (!record) return undefined
    owned.set(id, !!record.owner)
  }
  if (owned.get(id)) return undefined
  const state = (await host.harness().snapshot(Branch, id, ctx))?.branch
  if (!state) return ZOOM
  // Only while memory is enabled does a branch learn where the project memory is kept.
  const memory = host.want(MemoryApi)
    ? `Your project's memory is kept in #${ROOT_CONVERSATION_ID}: \`memory\` reads its index, and \`memory {read: slug}\` one memory in full.\n`
    : ''
  return `Branched from #${state.from} at entry ${state.at} for: ${state.intent}\n${memory}${ZOOM}`
}

export const actions = {
  ...branchActions,
}

export default function lineageExtension(host: ExtensionHost) {
  const conversations = host.need(ConversationsApi)
  // Optional: the project memory's manager supplies the branch line.
  host.want(MemoryApi)
  host.implement(BranchSettings, settingsService(host))
  // Optional: a branch started without a starter has none unless supercoordinator names one.
  host.want(BranchStarter)
  // Optional: a submission the lander holds comes from workspaces.
  host.want(BranchWork)
  // The facts about each posted message: a branch's question, and the user's answer or dismissal.
  host.implement(MessagesPosted, { posted: (...args) => posted(host, ...args) })
  // The composer's folder list is empty when the project's `folders` setting is bad: report the text here, because the
  // drop-down reads `branchFolders` with `onError` and shows it in place instead of a notice. A fixed setting reinstalls
  // this facet, which drops the notice; a failed call raises none.
  host.onReady(async () => {
    await branchFolders(host).catch((failure: unknown) => {
      host.notice(failure instanceof Error ? failure.message : String(failure))
    })
  })
  host.implement(LineageApi, {
    branch: (input, ctx) => forkBranch(host, input, ctx),
    start: (input, ctx) => startBranch(host, input, ctx),
    // A live run, queued input, a pending reporter, a busy subagent, or a submission the lander holds.
    working: async (tx, id) =>
      (await working(tx, id)) || ((await host.want(BranchWork)?.submitting(tx, id)) ?? false),
    queued: async (tx) => (await host.want(BranchWork)?.queued(tx)) ?? [],
  })
  // A new branch is called by its given title or its intent until its summary names it: lineage titled it so, and
  // marking that title generated lets the summary replace it.
  host.react('named', [Branched], async (tx, { data }) => {
    const id = data.id as ConversationId
    if (!(await tx.conversation(id))) return
    await conversations.generatedTitle(tx, id, intentLine(data.intent, data.title))
  })
  const { Prompt } = lineage(host)
  return defineExtension({
    name: 'lineage',
    tasks: [Prompt],
    sections: [section('lineage', (input, ctx) => lineageSection(host, input.conversationId, ctx))],
    tools: [branchTool(host), concludeTool(host)],
    // The `branch` tool's settings text lists what other extensions registered.
    wraps: [settingsWrap(host)],
  })
}
