/** The `branch` tool: start a lineage branch and send it its first message. */
import { realpath, stat } from 'node:fs/promises'
import { relative } from 'node:path'
import type { Context } from '@earendil-works/chord/context'
import type { ModelThinkingLevel } from '@earendil-works/pi-ai'
import { bool, obj, opt, str } from '@earendil-works/pi-schema'
import { AgentDoc, configure, defineTool, wrapTool } from '@earendil-works/pi-durable'
import type { ConversationId, Tx } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import {
  definitionAgent,
  definitionFamily,
  discoverAgents,
  hostDefault,
  onFamily,
} from '@ultimate/lib/agents.ts'
import { Family } from '@ultimate/ext/models/api.ts'
import { readFamilies } from '@ultimate/lib/families-settings.ts'
import { isWithin, readFolders, resolveFolder } from '@ultimate/lib/folders-settings.ts'
import { MessagesApi, Started } from '@ultimate/ext/messages/api.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { imagesParameter } from '@ultimate/lib/entries.ts'
import {
  checkPersonaRequirement,
  PersonaApplication,
  sharedFolderReason,
} from '@ultimate/shared/persona-application.ts'
import type { BranchImage, BranchMode } from './api.ts'
import { LineageApi } from './api.ts'
import { describeSettings, settingsText } from './settings.ts'
import type { Settings } from './settings.ts'

const workflowTools = ['conclude', 'agent_message', 'workspace']

/** A branch's first input: the prompt, with its images as blocks. */
export function promptContent(prompt: string, images: readonly BranchImage[] = []) {
  return images.length
    ? [
        { type: 'text' as const, text: prompt },
        ...images.map((image) => ({ type: 'image' as const, ...image })),
      ]
    : prompt
}

/**
 * A `branch` call's mode for its result and the card: `in a worktree [of <folder>]`, or
 * `in the shared folder [<folder>]: <reason>`.
 */
const modeText = (mode: BranchMode) =>
  mode.isolated
    ? `in a worktree${mode.folder === undefined ? '' : ` of ${mode.folder}`}`
    : `in the shared folder${mode.folder === undefined ? '' : ` ${mode.folder}`}${mode.reason === undefined ? '' : `: ${mode.reason}`}`

/**
 * The folder a branch works in: `path` resolved against the project root, else the project root. It must be a folder
 * inside the project root, or inside a folder the project's `folders` setting lists. `folder` names it for the mode.
 */
export async function branchFolder(
  host: Pick<ExtensionHost, 'projectRoot' | 'projectSettings'>,
  path: string | undefined,
): Promise<{ cwd: string; folder?: string }> {
  if (path === undefined) return { cwd: host.projectRoot }
  const cwd = await realpath(resolveFolder(host.projectRoot, path)).catch(
    // The reason below names the path as given.
    () => undefined,
  )
  if (!cwd) throw new Error(`No folder at ${path}`)
  if (!(await stat(cwd)).isDirectory()) throw new Error(`${path} is not a folder`)
  const root = await realpath(host.projectRoot)
  if (isWithin(root, cwd)) return cwd === root ? { cwd } : { cwd, folder: relative(root, cwd) }
  const folders = await readFolders(await host.projectSettings(), host.projectRoot)
  if (![...folders.keys()].some((listed) => isWithin(listed, cwd)))
    throw new Error(`${path} is outside the project; list it in the project's folders setting`)
  return { cwd, folder: cwd }
}

/**
 * The folders a branch can start in, as the composer's drop-down lists them: the project root first, then each key of
 * the project's `folders` setting that exists as a different folder, in the order of the setting. `name` is "Project
 * root" for the root, the relative path for a folder inside it, and the absolute path for a folder outside it.
 */
export async function branchFolders(host: Pick<ExtensionHost, 'projectRoot' | 'projectSettings'>) {
  const root = await realpath(host.projectRoot)
  const folders = await readFolders(await host.projectSettings(), host.projectRoot)
  const entries = [{ path: root, name: 'Project root' }]
  for (const path of folders.keys()) {
    if (path === root) continue
    const info = await stat(path).catch(
      // A folder can disappear after realpath. Leave it out of the list.
      () => undefined,
    )
    if (info?.isDirectory())
      entries.push({ path, name: isWithin(root, path) ? relative(root, path) : path })
  }
  return entries
}

/** The isolation a branch requires: the call's argument, then its coordinator's setting; else the provider's default. */
export function branchRequirement(
  isolated: boolean | undefined,
  definition: { isolate?: 'none' | 'worktree' },
) {
  return isolated === undefined ? definition.isolate : isolated ? 'worktree' : 'none'
}

/**
 * The entry a branch from `from` forks at: its newest entry, or the one before it while that is the assistant message
 * whose tool call starts the branch, so the branch does not store its own start. Undefined for an empty conversation.
 */
async function forkPoint(host: ExtensionHost, from: number, ctx: Context) {
  return host.harness().commit(async (tx) => {
    const [newest, older] = (await tx.scanEntries({ conversationId: from as ConversationId }, 2))
      .items
    if (!newest) return undefined
    return newest.kind === 'pi.assistant' ? older?.id : newest.id
  }, ctx)
}

/**
 * The coordinator a branch started from `from` runs as, on `family`'s model and thinking instead of its own when given,
 * and on `thinkingLevel` when given, which its model must support.
 */
export async function coordinatorOf(
  host: ExtensionHost,
  from: number,
  ctx: Context,
  { family, thinkingLevel }: { family?: string; thinkingLevel?: ModelThinkingLevel } = {},
) {
  const { definitions } = await discoverAgents(host, host.modelRuntime)
  const definition = definitions.find((candidate) => candidate.name === 'coordinator')
  if (!definition) throw new Error('Missing coordinator definition')
  const coordinator =
    family === undefined
      ? definition
      : onFamily(
          definition,
          family,
          await readFamilies(host.userHome, host.projectRoot, undefined, host.projectAccess),
          host.modelRuntime.getAvailableSnapshot(),
        )
  // The model and thinking level the definition pins when its provider has a login here, thinking clamped to what the
  // model supports; without one, the current default model and thinking level, never what `from` last stored.
  const rootAgent = await (await host.harness().conversation(from as ConversationId, ctx))!.agent(
    ctx,
  )
  const change = definitionAgent(
    coordinator,
    { ...rootAgent, ...(await hostDefault(host)) },
    host.modelRuntime,
    thinkingLevel === undefined ? {} : { thinking: thinkingLevel },
  )
  if (thinkingLevel !== undefined && change.thinkingLevel !== thinkingLevel)
    throw new Error(
      `${change.model ? `${change.model.provider}/${change.model.modelId}` : 'The model'} does not support thinking level ${thinkingLevel}`,
    )
  return { coordinator, change }
}

/**
 * Apply a new branch's isolation through the persona point, in the caller's transaction: a checkout, or the shared
 * folder with the reason. An explicit `worktree` requirement throws rather than falling back; nothing is written yet.
 */
async function applyIsolation(
  host: ExtensionHost,
  tx: Tx,
  id: ConversationId,
  coordinator: Awaited<ReturnType<typeof coordinatorOf>>['coordinator'],
  requirement: string | undefined,
  cwd: string,
  ctx: Context,
): Promise<BranchMode> {
  const provider = host.want(PersonaApplication)
  checkPersonaRequirement(provider, requirement)
  // A branch the caller keeps shared needs no provider, and no provider can isolate one.
  if (requirement === 'none') return { isolated: false }
  if (!provider) return { isolated: false, reason: 'Worktree isolation is not available' }
  const note = await provider.apply(
    tx,
    id,
    {
      kind: 'branch-start',
      definition: coordinator,
      cwd,
      instructions: coordinator.instructions,
      requirement,
    },
    ctx,
  )
  const reason = sharedFolderReason(note)
  return reason === undefined ? { isolated: true } : { isolated: false, reason }
}

/**
 * Make new branch `id` a coordinator started by `by` (none when undefined), in the caller's transaction, before its
 * first input, and give it the isolation `requirement` asks for in its folder `cwd` (default: the project root).
 */
export async function configureCoordinator(
  host: ExtensionHost,
  tx: Tx,
  id: ConversationId,
  { coordinator, change }: Awaited<ReturnType<typeof coordinatorOf>>,
  by: number | undefined,
  {
    requirement,
    cwd = host.projectRoot,
    ctx,
  }: { requirement: string | undefined; cwd?: string; ctx: Context },
): Promise<BranchMode> {
  await configure(tx, id, {
    instructions: coordinator.instructions,
    modelTools: change.modelTools,
  })
  ;(await tx.doc(host.metadata, id)).label = 'coordinator'
  ;(await tx.doc(Family, id)).name = definitionFamily(coordinator, change)
  const agent = await tx.doc(AgentDoc, id)
  const filter = agent.modelTools
  // An exact list selects all offered tools. An add list only loads deferred tools.
  agent.modelTools = Array.isArray(filter)
    ? [...new Set([...filter, ...workflowTools])]
    : {
        remove: filter?.remove?.filter((name) => !workflowTools.includes(name)) ?? [],
        add: [...new Set([...(filter?.add ?? []), 'conclude'])],
      }
  if (by !== undefined) {
    const started = await tx.doc(Started, id)
    started.by = by
    started.at ??= Date.now()
  }
  // Last: the provider appends the checkout instructions to the definition's.
  return applyIsolation(host, tx, id, coordinator, requirement, cwd, ctx)
}

/** The settings a call or an action gave, or undefined for none: an absent or empty object starts without settings. */
export const givenSettings = (settings: Settings | undefined) =>
  settings && Object.keys(settings).length ? settings : undefined

/** An `@name` address of a standing agent, as the `starter` parameter of `branch` takes it. */
const standingAddress = /^@[A-Za-z0-9_-]+$/

/**
 * The conversation of the standing agent that `@name` addresses, as a branch's starter: it is opened when it is not
 * open yet. A value that is not an `@name` address is refused before any branch starts.
 */
async function standingStarter(host: ExtensionHost, value: string, ctx: Context) {
  if (!standingAddress.test(value))
    throw new Error(`Expected starter to be the @name of a standing agent, not ${value}`)
  return host.need(SubagentsApi).standing(value.slice(1), ctx)
}

/** The `branch` tool's parameters, with `settings` described by `settingsDescription`. */
const branchParameters = (settingsDescription: string) =>
  obj({
    prompt: str({ minLength: 1 }),
    title: opt(str({ minLength: 1, maxLength: 60 })),
    family: opt(str({ minLength: 1 })),
    path: opt(str({ minLength: 1 })),
    isolated: opt(bool()),
    starter: opt(str({ pattern: standingAddress.source })),
    images: opt(imagesParameter),
    settings: opt(obj({}, { open: true, description: settingsDescription })),
  })

export const branchTool = (host: ExtensionHost) =>
  defineTool({
    name: 'branch',
    deferred: true,
    description:
      "Start a lineage branch: a new conversation that forks this one, starts from your prompt and works until it concludes with a result. The branch asks the user its decisions in its own conversation. To follow up on a branch's work, also after it concluded, message it instead: a message resumes it with its context. Give it a title: one short line naming the work (at most 60 characters), shown in the sidebar until its summary renames it; without one, the prompt's first 80 characters name it. family names a model family the coordinator runs on instead of its own. path names the folder the branch works in, relative to the project root; isolation uses that folder's repository. isolated: omit it to isolate the branch when the folder can be isolated, as the coordinator definition asks; true requires a worktree and fails without one; false gives the shared folder. starter: the @name of a standing agent that becomes the branch's starter, which gets its questions, notes and landing report instead of you; without it, you are the starter. settings: optional values, by key, that extensions record on the branch; its description lists them.",
    parameters: branchParameters('No branch settings are available.'),
    // The start records the call that made the branch, and the message's own receipt deduplicates the first one.
    replay: 'safe',
    async execute(input, api, ctx) {
      const from = api.conversationId
      const given = givenSettings(input.settings as Settings | undefined)
      const starter =
        input.starter === undefined ? from : await standingStarter(host, input.starter, ctx)
      // The branch starts where the caller's history stands, less this message: it stores not its own start.
      const at = await forkPoint(host, from, ctx)
      const branch = await host.need(LineageApi).start(
        {
          from,
          text: input.prompt,
          // The caller is the branch's starter unless `starter` names a standing agent: it hears its questions and landing.
          starter,
          ...(input.title ? { title: input.title } : {}),
          ...(input.family ? { family: input.family } : {}),
          ...(input.path ? { path: input.path } : {}),
          ...(input.isolated === undefined ? {} : { isolated: input.isolated }),
          ...(at === undefined ? {} : { at }),
          ...(given ? { settings: given } : {}),
          // A rerun of this call keeps the values it parsed: a setting that reads a ledger is read once.
          memo: {
            read: () => api.memo<Settings>('branch-settings', ctx),
            write: async (parsed) => {
              await api.memo('branch-settings', parsed, ctx)
            },
          },
          deliver: false,
          receipt: { taskId: api.taskId, callId: api.callId },
        },
        ctx,
      )
      const message = await host.need(MessagesApi).dispatch(
        from,
        {
          to: `#${branch.id}`,
          text: input.prompt,
          reply: false,
          ...(input.images === undefined ? {} : { images: input.images }),
          imagesFrom: api.conversationId,
        },
        ctx,
        { taskId: api.taskId, callId: api.callId },
      )
      return {
        output: [
          {
            type: 'text',
            // A branch whose document records no isolation outcome names no mode.
            text: `Branch #${branch.id} started${branch.mode ? ` ${modeText(branch.mode)}` : ''}${given ? `; settings: ${settingsText(given)}` : ''}; message ${message} sent.`,
          },
        ],
      }
    },
  })

/** The `branch` tool with the registered settings in its `settings` description, written on each agent resolution. */
export function settingsWrap(host: ExtensionHost) {
  // One schema for each text: an unchanged list keeps the schema the tool was given before.
  let last: { text: string; parameters: ReturnType<typeof branchParameters> } | undefined
  return wrapTool(branchTool(host), (tool) => {
    const text = describeSettings(host)
    if (last?.text !== text) last = { text, parameters: branchParameters(text) }
    return { ...tool, parameters: last.parameters }
  })
}
