/** Branches the user starts from @ultimate's composer, as the `branch` tool starts them, without @ultimate's turn. */
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ModelThinkingLevel } from '@earendil-works/pi-ai'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { definitionFamily } from '@ultimate/lib/agents.ts'
import { LineageApi } from '@ultimate/ext/lineage/api.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import {
  branchFolder,
  branchFolders,
  branchRequirement,
  branchRoot,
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

/** The root a branch of the standing coordinator `from` forks; only the standing coordinator starts one here. */
async function rootFor(host: ExtensionHost, from: number | undefined) {
  const coordinator = await host.need(SubagentsApi).coordinator(context)
  if (from === undefined || coordinator?.id === undefined || coordinator.id !== from)
    throw new Error(
      `Start a branch from ${coordinator ? `@${coordinator.name}` : 'the standing coordinator'}'s composer`,
    )
  return branchRoot(host, from, context)
}

export const actions = {
  /** The folders a branch can start in. A bad `folders` setting fails here, and the install reports it as a notice. */
  branchFolders: implementAction(BranchFoldersAction, async (_args, { host }) =>
    branchFolders(host),
  ),
  branchDefaults: implementAction(BranchDefaultsAction, async (args, { host, conversationId }) => {
    try {
      const resolved = await coordinatorOf(
        host,
        await rootFor(host, conversationId),
        context,
        choices(args),
      )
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
  startBranch: implementAction(StartBranchAction, async (args, { host, conversationId }) => {
    const given = args && typeof args === 'object' && !Array.isArray(args) ? args : {}
    const text = typeof given.text === 'string' ? given.text.trim() : ''
    if (!text) throw new Error('Write what the branch should do')
    const settings = given.settings ?? undefined
    if (settings !== undefined && (typeof settings !== 'object' || Array.isArray(settings)))
      throw new Error('Expected settings to be an object')
    const path = given.path
    if (path != null && (typeof path !== 'string' || !path))
      throw new Error('Expected path to be a folder')
    const root = await rootFor(host, conversationId)
    const from = conversationId!
    const resolved = await coordinatorOf(host, root, context, choices(args))
    const { model, thinkingLevel } = resolved.change
    // A folder that is missing or not allowed fails here, before the fork, with the `branch` tool's text.
    const { cwd } = await branchFolder(host, path ?? undefined)
    const asked = givenSettings(settings as Settings | undefined)
    const parsed = asked && (await parseSettings(host, asked, context))
    // The forking commit makes it a coordinator, gives it its isolation through the persona point, and schedules its
    // first input.
    const { id } = await host.need(LineageApi).branch(
      {
        from: root,
        prompt: text,
        by: from,
        cwd,
        ...(model ? { model } : {}),
        ...(thinkingLevel ? { thinkingLevel } : {}),
        setup: async (tx, forked) => {
          await configureCoordinator(host, tx, forked, resolved, from, {
            requirement: branchRequirement(undefined, resolved.coordinator),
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

/** Only the user starts a branch from the composer; agents have the `branch` tool. */
export const userActions = ['startBranch']
