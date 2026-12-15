import type { JsonValue } from '@earendil-works/chord/json'
import { onCommit } from '@ultimate/lib/commits.ts'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { obj, opt, str, map } from '@earendil-works/pi-schema'
import { strEnum } from '@ultimate/lib/schema.ts'
import {
  configure,
  defineExtension,
  defineTool,
  GenerationTask,
  hook,
  ROOT_CONVERSATION_ID,
  section,
  ToolTask,
} from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import { hostDefault } from '@ultimate/lib/agents.ts'
import type { ActionInput } from '@ultimate/lib/actions.ts'
import { git } from 'ultimate-project-git-support/run'
import { empty, isolatable } from 'ultimate-project-git-support/checkout'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { ConversationsApi, Release } from '@ultimate/ext/conversations/api.ts'
import { BranchWork } from '@ultimate/ext/lineage/api.ts'
import { ChildOperations } from '@ultimate/ext/subagents/api.ts'
import { WorkspacesApi } from './api.ts'
import {
  DiskAction,
  GithubAction,
  InfoAction,
  IsolationAction,
  LandingsAction,
  PendingAction,
  ProgressAction,
  StatsAction,
  SubmissionLanded,
} from './refs.ts'
import { githubRepo } from 'ultimate-project-git-support/github'
import { GateRecord, gatesService } from './gates.ts'
import { landingNotes, readLandings } from './landings.ts'
import { sweepChecks } from './lander.ts'
import { LandingResult, parked, Submitted } from './parked.ts'
import type { SubmitPark } from './parked.ts'
import { Workspaces, workspaces } from './workspaces.ts'
import { workspaceChildOperations, workspaceNotReady, workspacePersona } from './subagents.ts'
import { PersonaApplication } from '@ultimate/shared/persona-application.ts'
export const order = -200
export const docs = [Workspaces, GateRecord]
const finish = (value: unknown) => ({
  output: [{ type: 'text' as const, text: JSON.stringify(value) }],
})
function workspaceId(args: ActionInput<{ id: number }>) {
  const id = args && typeof args === 'object' && !Array.isArray(args) ? args.id : undefined
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1)
    throw new Error('Expected a workspace conversation id')
  return id as ConversationId
}

export const actions = {
  /** `github.com/<owner>/<repo>` of the project's `origin`, or null off GitHub: landing cards link ranges. */
  github: implementAction(
    GithubAction,
    async (_args, { host }) => (await githubRepo(host.projectRoot)) ?? null,
  ),
  progress: implementAction(ProgressAction, (args, { host }) => {
    const ids = args && typeof args === 'object' && !Array.isArray(args) ? args.ids : undefined
    if (
      !Array.isArray(ids) ||
      ids.length > 100 ||
      ids.some((id) => typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1)
    )
      throw new Error('Expected at most 100 conversation ids')
    return workspaces(host).progress(ids as number[], context)
  }),
  pending: implementAction(PendingAction, (args, { host }) => {
    const ids = args && typeof args === 'object' && !Array.isArray(args) ? args.ids : undefined
    if (
      !Array.isArray(ids) ||
      ids.some((id) => typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1)
    )
      throw new Error('Expected workspace conversation ids')
    return workspaces(host).pending(ids as number[], context)
  }),
  async create(args: JsonValue, { host }: ActionContext) {
    const input = (args ?? {}) as { cwd?: string; title?: string }
    if (input.cwd !== undefined && typeof input.cwd !== 'string')
      throw new Error('cwd must be a string')
    if (input.title !== undefined && typeof input.title !== 'string')
      throw new Error('title must be a string')
    const agent = await hostDefault(host)
    const id = await host.harness().commit(async (tx) => {
      const conversation = await tx.createConversation({ ownership: { kind: 'ownerless' } })
      await configure(tx, conversation.id, agent)
      if (input.title) (await tx.doc(host.metadata, conversation.id)).title = input.title
      await workspaces(host).create(tx, conversation.id, input.cwd ?? host.projectRoot)
      return conversation.id
    }, context)
    host.harness().resume()
    return { id }
  },
  /**
   * Why the project cannot start isolated conversations, if it cannot, and whether its folder is still empty. Once it
   * can, the project's lander is stood if it has none yet, so a first commit made in a conversation brings the lander
   * without a restart.
   */
  isolation: implementAction(IsolationAction, async (_args, { host }) => {
    const checkout = await isolatable(host.projectRoot)
    if ('reason' in checkout)
      return { reason: checkout.reason, empty: await empty(host.projectRoot) }
    const index = await host.harness().snapshot(Workspaces, ROOT_CONVERSATION_ID, context)
    if (index?.landerConversations[checkout.source] === undefined)
      await workspaces(host).standLander(context)
    return {}
  }),
  info: implementAction(InfoAction, (args, { host }) =>
    workspaces(host).info(workspaceId(args), context),
  ),
  discard(args: JsonValue, { host }: ActionContext) {
    return workspaces(host).discard(workspaceId(args), context)
  },
  stats: implementAction(StatsAction, (_args, { host }) => workspaces(host).stats(context)),
  disk: implementAction(DiskAction, (_args, { host }) => workspaces(host).disk()),
  /**
   * `{limit?}`: the project's landings, newest first (default 3), each on a GitHub repository with its compare link.
   */
  landings: implementAction(LandingsAction, (args, { host }) => {
    const requested =
      args && typeof args === 'object' && !Array.isArray(args)
        ? (args as { limit?: unknown }).limit
        : undefined
    return readLandings(host, requested, context)
  }),
}
export default function workspaceExtension(host: ExtensionHost) {
  const conversations = host.need(ConversationsApi)
  const service = workspaces(host)
  // The submission state a branch's facts read through `lineage.branch-work`.
  host.implement(BranchWork, {
    submitting: (tx, id) => service.submitting(tx, id),
    queued: async (tx) =>
      (await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).queue.map((item) => item.conversationId),
  })
  host.implement(WorkspacesApi, {
    ...service,
    // A gate decides each submission that enters the queue after its registration.
    ...gatesService(host),
    git,
    doc: Workspaces,
  })
  host.implement(ChildOperations, workspaceChildOperations(service))
  host.implement(PersonaApplication, workspacePersona(service, host))
  // Concluding conversations frees their worktrees, through conversations' extension point.
  host.implement(Release, { release: (ids, caller) => service.release(ids, caller) })
  const resume = () =>
    service.resume(context).catch((error: unknown) => {
      host.notice(`Lander resume failed: ${String(error)}`)
    })
  // Every landing leaves its note in conversation 1 once, through a delivery task of it: the keeper may be running a
  // turn, and a landing it submits itself gets none. A fresh install starts at the newest event: landings before it are
  // history, which the old owner of these notes already noted.
  const landings = landingNotes(host)
  host.react('landings', [SubmissionLanded], (tx, { data }) => landings.note(tx, data), {
    from: 'now',
  })
  let unsubscribe: (() => void) | undefined
  let releasing: Promise<unknown> | undefined
  let releaseController: AbortController | undefined
  // A lander task that faults leaves its queue behind. One run by older code, as on a reload of this code that changed
  // the Workspaces document, is replaced at once; a fault of this code's own task would only repeat, so it waits for
  // the next submit or open. Opening (and each reload while open) picks up any such queue. An aborted task stays
  // stopped until then too.
  const stand = () =>
    service.standLander(context).catch((error: unknown) => {
      host.notice(`Lander setup failed: ${String(error)}`)
    })
  host.onOpen(async () => {
    releaseController = new AbortController()
    const { signal } = releaseController
    releasing = conversations
      .concluded(context)
      .then((ids) => service.release([...ids], context, signal))
      // Checkouts an earlier run made: no record here knows them, so the concluded list never frees them.
      .then(() => service.sweep(context, signal))
      .catch((error: unknown) => {
        host.notice(`Workspace release failed: ${String(error)}`)
      })
    unsubscribe?.()
    // Not a reactor: a lander task's fault is a Pi task record, not a domain event.
    unsubscribe = onCommit(host.harness(), (publication) => {
      for (const change of publication.changes) {
        if (
          change.type !== 'task' ||
          change.value.kind !== service.Lander.definition.name ||
          change.value.state.status !== 'terminal' ||
          change.value.state.outcome.status !== 'faulted'
        )
          continue
        if (service.started.has(change.value.id))
          host.notice(
            `Lander task ${change.value.id} faulted: ${change.value.state.outcome.error.message}; its queue resumes on the next submit or restart`,
          )
        // oxlint-disable-next-line typescript/no-floating-promises -- resume catches failures and reports them through host.notice.
        else void resume()
      }
    })
    await stand()
    // Checks a crashed host left running would compete with the resumed lander's own run of them.
    await sweepChecks(host.home).catch((error: unknown) => {
      host.notice(`Lander check sweep failed: ${String(error)}`)
    })
    await resume()
  })
  host.onClose(async () => {
    releaseController?.abort()
    await releasing
    unsubscribe?.()
    unsubscribe = undefined
  })
  return defineExtension({
    name: 'workspaces',
    tasks: [service.Preparation, service.Lander, landings.LandingNote],
    hooks: [
      hook(ToolTask, {
        beforeTool: async (call, api, caller) => {
          // These tools do not need the checkout and can report that it is gone.
          if (['agent_message', 'ask_user', 'report_user'].includes(call.name)) return undefined
          const reason = await service.unavailable(api.conversationId, caller)
          return reason
            ? { block: `${reason}. You can still use \`agent_message\` to report it.` }
            : undefined
        },
      }),
      // The lander conversation is its log: no model runs there.
      hook(GenerationTask, {
        beforeInput: async (_input, api) => {
          const index = await api.tx.doc(Workspaces, ROOT_CONVERSATION_ID)
          if (Object.values(index.landerConversations).includes(api.conversationId))
            throw new Error('The lander runs no model; its conversation is the landing log')
          // Native inputs can bypass ChannelHost. Check state here, but never wait for a task inside this transaction.
          const own = index.items[String(api.conversationId)]
          if (
            own &&
            own.state !== 'ready' &&
            (await api.tx.doc(host.metadata, api.conversationId)).label === 'chat'
          )
            throw new Error(workspaceNotReady(own))
          return undefined
        },
      }),
    ],
    tools: [
      defineTool({
        name: 'workspace',
        description:
          'Inspect your workspace and source tips, or submit your clean, verified tip (requires divergence from the original request). Submit when your work is done. The call waits for the landing. A landing concludes you and stops your work in flight: subagents, reporters, and previews. A failure returns here.',
        parameters: obj({
          action: strEnum(['status', 'submit']),
          divergence: opt(
            str({
              description:
                "Required for submit. How the delivered result differs from what was originally asked: new agreements, a different approach or library, changed scope. Say 'None' when it matches.",
            }),
          ),
          override: opt(
            map(str(), {
              description:
                'For a retry after landing gates blocked a normal submit of this tip: give a nonblank reason for each failed gate ID you name, as `{ "<gate id>": "<reason>" }`. Submit normally first. Each gate makes a new decision. This tip gets at most three override attempts.',
            }),
          ),
        }),
        // Status only reads; submit commits a receipt with its queue entry and resumes from the same park.
        replay: 'safe',
        async execute({ action, divergence, override }, api, caller) {
          if (action === 'status')
            return finish({
              conversationId: api.conversationId,
              workspace: await service.info(api.conversationId, caller),
            })
          if (api.callId.includes('/'))
            throw new Error(
              'Call workspace submit directly; a Codemode script cannot wait for the landing',
            )
          const checkpoint = api.checkpoint as SubmitPark | undefined
          if (checkpoint) {
            const { wait, submitted } = checkpoint
            const state = await api.readSignal(LandingResult, wait.key, caller)
            if (state === undefined) return parked(checkpoint)
            if (state.kind === 'expired')
              return {
                output: [
                  { type: 'text' as const, text: 'Still landing; the result arrives as input.' },
                ],
                details: submitted,
                control: { terminate: true },
              }
            const result = state.value
            const text = result.sha
              ? `Landed \`${result.sha}\`.${result.concluded ? ' You are concluded.' : ''}`
              : result.text
            return {
              output: [{ type: 'text' as const, text }],
              details: submitted,
              ...(result.concluded ? { control: { terminate: true } } : {}),
            }
          }
          const receipt = await host.harness().snapshot(Submitted, api.taskId, caller)
          if (receipt?.park) {
            await api.details(receipt.park.submitted, caller)
            return parked(receipt.park)
          }
          const wait = {
            task: api.taskId,
            key: `${api.taskId}:${api.callId}`,
            until: api.now() + 30 * 60_000,
          }
          const submitted = await service.submit(
            api.conversationId,
            divergence ?? '',
            caller,
            wait,
            override,
          )
          await api.details(submitted, caller)
          return parked({ wait, submitted })
        },
      }),
    ],
    sections: [
      section('workspace_workflow', async (input, caller) => {
        await service.ready(input.conversationId, caller)
        const own = await service.get(input.conversationId, caller)
        if (!own) return undefined
        const head = `Workspace: ${own.path} (branch ${own.branch}).\nSource: ${own.source}, target: ${own.target}.\n\`workspace status\` shows both tips.`
        // Ownership never changes, so each conversation keeps one fixed text.
        const row = await host
          .harness()
          .commit((tx) => tx.conversation(input.conversationId), caller)
        if (row?.owner)
          return `${head} You are a subagent: commit your verified work in this worktree and report the commit to your owner, who lands it. Only a top-level conversation can \`workspace submit\`.`
        return `${head} Commit and verify your work before workspace submit. The lander merges into ${own.target}, runs the checks, and pushes when configured. Do not merge ${own.target} yourself first. The call waits up to 30 minutes. If it fails, fix the cause and submit again. A landing concludes you and stops your other work. If you have a starter, the landing card wakes it.`
      }),
    ],
  })
}
