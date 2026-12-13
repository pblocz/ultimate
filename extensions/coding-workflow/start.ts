/** Branches the user starts, as the `branch` tool starts them, without a turn of their starter. */
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ModelThinkingLevel } from '@earendil-works/pi-ai'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { actingAs } from '@ultimate/lib/acting-as.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { definitionFamily } from '@ultimate/lib/agents.ts'
import { LineageApi } from '@ultimate/ext/lineage/api.ts'
import { MessagesApi } from '@ultimate/ext/messages/api.ts'
import { BranchStarter } from './api.ts'
import {
  branchFolder,
  branchFolders,
  branchRequirement,
  configureCoordinator,
  coordinatorOf,
  givenSettings,
} from './branch.ts'
import { BranchDefaultsAction, BranchFoldersAction, StartBranchAction } from './refs.ts'
import type { BranchChoices } from './refs.ts'
import { parseSettings, recordSettings } from './settings.ts'
import type { Settings } from './settings.ts'

/** The choices in `args`, checked: each absent or a nonempty string. */
function choices(args: unknown) {
  const given = args && typeof args === 'object' ? (args as Record<string, unknown>) : {}
  const read = (name: keyof BranchChoices) => {
    const value = given[name]
    if (value === undefined || value === null) return undefined
    if (typeof value !== 'string' || !value) throw new Error(`Expected ${name} to be a name`)
    return value
  }
  const family = read('family')
  const thinkingLevel = read('thinkingLevel') as ModelThinkingLevel | undefined
  return { ...(family ? { family } : {}), ...(thinkingLevel ? { thinkingLevel } : {}) }
}

/**
 * The conversation `value` names as a branch's starter, checked: a top-level conversation that takes inputs. A side
 * chat gives its main conversation. A missing conversation and a subagent are refused. Undefined for none.
 */
async function starterFor(host: ExtensionHost, value: unknown) {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'number' || !Number.isInteger(value))
    throw new Error('Expected starter to be a conversation ID')
  if (!(await host.harness().conversation(value as ConversationId, context)))
    throw new Error(`No conversation #${value}`)
  const id = await actingAs(host, value as ConversationId, context)
  if ((await host.need(MessagesApi).parent(id, context)) !== undefined)
    throw new Error(`#${id} is a subagent and cannot start a branch`)
  return id
}

export const actions = {
  /** The folders a branch can start in. A bad `folders` setting fails here, and the install reports it as a notice. */
  branchFolders: implementAction(BranchFoldersAction, async (_args, { host }) =>
    branchFolders(host),
  ),
  // The call's conversation is not read: the browser sends one with every call, also from a page with none shown.
  branchDefaults: implementAction(BranchDefaultsAction, async (args, { host }) => {
    try {
      const resolved = await coordinatorOf(host, ROOT_CONVERSATION_ID, context, choices(args))
      const { model, thinkingLevel } = resolved.change
      return {
        family: definitionFamily(resolved.coordinator, resolved.change),
        ...(model ? { model: { provider: model.provider, modelId: model.modelId } } : {}),
        ...(thinkingLevel ? { thinkingLevel } : {}),
      }
    } catch (failure) {
      return { family: null, error: failure instanceof Error ? failure.message : String(failure) }
    }
  }),
  startBranch: implementAction(StartBranchAction, async (args, { host }) => {
    const given = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const text = typeof given.text === 'string' ? given.text.trim() : ''
    if (!text) throw new Error('Write what the branch should do')
    const settings = given.settings ?? undefined
    if (settings !== undefined && (typeof settings !== 'object' || Array.isArray(settings)))
      throw new Error('Expected settings to be an object')
    const path = given.path
    if (path != null && (typeof path !== 'string' || !path))
      throw new Error('Expected path to be a folder')
    const title = given.title ?? undefined
    if (title !== undefined && (typeof title !== 'string' || !title))
      throw new Error('Expected title to be a name')
    const isolated = given.isolated ?? undefined
    if (isolated !== undefined && typeof isolated !== 'boolean')
      throw new Error('Expected isolated to be true or false')
    const starter = await starterFor(host, given.starter)
    // A branch the user starts forks the conversation it names as its starter, else the project's keeper.
    const from = starter ?? ROOT_CONVERSATION_ID
    const resolved = await coordinatorOf(host, from, context, choices(args))
    const { model, thinkingLevel } = resolved.change
    // A folder that is missing or not allowed fails here, before the fork, with the `branch` tool's text.
    const { cwd } = await branchFolder(host, path ?? undefined)
    const requirement = branchRequirement(isolated, resolved.coordinator)
    const asked = givenSettings(settings as Settings | undefined)
    const parsed = asked && (await parseSettings(host, asked, context))
    // The forking commit makes it a coordinator, gives it its isolation through the persona point, and schedules its
    // first input. Without `starter`, the branch's starter is the one the optional point names in that commit.
    const { id } = await host.need(LineageApi).branch(
      {
        from,
        prompt: text,
        cwd,
        ...(title ? { title } : {}),
        ...(model ? { model } : {}),
        ...(thinkingLevel ? { thinkingLevel } : {}),
        setup: async (tx, forked) => {
          const by = starter ?? (await host.want(BranchStarter)?.starter(tx))
          await configureCoordinator(host, tx, forked, resolved, by, {
            requirement,
            cwd,
            ctx: context,
          })
          if (parsed) await recordSettings(host, tx, forked, parsed, context)
        },
      },
      context,
    )
    // Admit that input now, under the request id its delivery uses, so the branch opens with it first.
    try {
      await (await host.harness().conversation(id, context))!.submit(
        { type: 'input', content: text, requestId: 'lineage:prompt' },
        context,
      )
    } catch (failure) {
      // The branch exists and its delivery still runs: name it, so a retry does not start a second one.
      throw new Error(
        `Branch #${id} started, but its first input is not confirmed yet: open it from the sidebar instead of sending again`,
        { cause: failure },
      )
    }
    return { id }
  }),
}

/** Only the user starts a branch with this action; agents have the `branch` tool. */
export const userActions = ['startBranch']
