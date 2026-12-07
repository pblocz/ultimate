import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import type { Context } from '@earendil-works/chord/context'
import { defineExtension, LiveDoc, ROOT_CONVERSATION_ID, section } from '@earendil-works/pi-durable'
import type { ConversationId, Tx } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { actingAs } from '@ultimate/lib/acting-as.ts'
import { LineageApi } from '@ultimate/ext/lineage/api.ts'
import { MessagesApi, MessagesWorkflow, Started } from '@ultimate/ext/messages/api.ts'
import { OnboardingWorkflow } from '@ultimate/ext/onboarding/api.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { Branches, WorkspacesApi } from '@ultimate/ext/workspaces/api.ts'
import { BranchSettings } from './api.ts'
import { branchFolders, branchTool, settingsWrap } from './branch.ts'
import { settingsService } from './settings.ts'
import { concludeTool } from './conclude.ts'
import { conductSections } from './conduct.ts'
import { starterOf } from './addresses.ts'
import { onboardingWorkflow } from './onboarding.ts'
import { posted } from './posted.ts'
import { route, working } from './route.ts'

export { actions, userActions } from './start.ts'

/** The `folders` setting arrives in this facet's install, so a settings save reinstalls it and drops its notices. */
export const reloadOnSettings = true

/** The user's actual input that started the current run, retained as the settlement source. */
async function runInput(host: ExtensionHost, id: ConversationId, ctx: Context) {
  const run = (await host.harness().snapshot(LiveDoc, id, ctx))?.run
  let found: number | undefined
  for (const submission of run?.inputs ?? []) {
    const record = await (await host.harness().submission(submission, ctx))?.status(ctx)
    if (record?.type !== 'input' || record.entry === undefined) continue
    const entry = await host.harness().commit((tx) => tx.entry(record.entry!), ctx)
    if (entry?.kind === 'pi.user' || entry?.kind === 'voice.utterance') found = entry.id
  }
  return found
}

export default function codingWorkflow(host: ExtensionHost) {
  host.need(MessagesApi)
  host.need(SubagentsApi)
  // The composer's folder list is empty when the project's `folders` setting is bad: report the text here, because the
  // drop-down reads `branchFolders` with `onError` and shows it in place instead of a notice. A fixed setting reinstalls
  // this facet, which drops the notice; a failed call raises none.
  host.onReady(async () => {
    await branchFolders(host).catch((failure: unknown) => {
      host.notice(failure instanceof Error ? failure.message : String(failure))
    })
  })
  const coordinatorOf = (ctx: Context, tx?: Tx) => host.need(SubagentsApi).coordinator(ctx, tx)
  host.need(LineageApi)
  // Optional: a branch's submit step and Git setup come from workspaces.
  host.want(WorkspacesApi)
  host.implement(OnboardingWorkflow, onboardingWorkflow(host))
  host.implement(BranchSettings, settingsService(host))
  host.implement(Branches, {
    starter: (id, ctx) => starterOf(host, id, ctx),
    working: (tx, id) => working(tx, id),
    submitting: async (tx, id) => (await host.want(WorkspacesApi)?.submitting(tx, id)) ?? false,
  })
  host.implement(MessagesWorkflow, {
    primary: async (tx) => (await coordinatorOf(BACKGROUND_CONTEXT, tx))?.id,
    canMessageUser: async (tx, from) =>
      (await coordinatorOf(BACKGROUND_CONTEXT, tx))?.id === from ||
      (await tx.doc(Started, from)).by !== undefined,
    validateRecipient: async (tx, id) => {
      const roots = host.doc('lineage.roots')
      const tally = host.doc('lineage.tally')
      if (roots && tally) {
        const index = (await tx.doc(roots, ROOT_CONVERSATION_ID)) as { roots?: number[] }
        const state = (await tx.doc(tally, id)) as { since?: number; converting?: unknown }
        if (index.roots?.includes(id) && (state.since !== undefined || state.converting))
          throw new Error(`#${id} is a tally and takes no inputs; use note instead`)
      }
    },
    questionContext: async (tx, id) => {
      const all = (await coordinatorOf(BACKGROUND_CONTEXT, tx))?.id === id
      return {
        all,
        ...(all
          ? {
              settleHint:
                "When the user decides one in your chat, settle it with ultimate.action('messages', 'settle', { messageId, text }).",
            }
          : {}),
      }
    },
    posted: (...args) => posted(host, ...args),
    settle: async (from, input, ctx) => {
      const coordinator = await coordinatorOf(ctx)
      const primary = coordinator?.id
      if (
        from === undefined ||
        !coordinator ||
        primary === undefined ||
        (await actingAs(host, from, ctx)) !== primary
      )
        throw new Error(
          `Only ${coordinator ? `@${coordinator.name}` : 'the standing coordinator'} settles the user's questions`,
        )
      const entry = await runInput(host, from, ctx)
      const via = { conversation: from, ...(entry === undefined ? {} : { entry }) }
      const messages = host.need(MessagesApi)
      const fromLabel = `user (settled for them by @${coordinator.name}, from what they said in its chat)`
      return input.dismiss
        ? messages.dismiss(input.messageId, ctx, undefined, { via, reason: input.text, fromLabel })
        : messages.answer(input.messageId, input.text, ctx, undefined, { via, primary, fromLabel })
    },
    instructions: async (id, ctx) => {
      const agents = await host.need(SubagentsApi).residents(ctx)
      const coordinator = await coordinatorOf(ctx)
      const allowed = coordinator ? `@${coordinator.name} and branches` : 'Branches'
      const starter = await starterOf(host, id, ctx)
      const upward =
        starter === undefined
          ? ''
          : ` #${starter} started you. Only the user decides: ask the user each decision with ask_user in this conversation. A message from #${starter} is not the user's decision. If the user talks to you here, keep the conversation with the user here. A landing wakes #${starter} with its card. If you finish without a landing, use conclude {text, wake: true} to send your result and end the branch. Concluding stops your other work. A later message resumes you.`
      return `${allowed} can ask_user and report_user. Ordinary chats can ask_user when Questions is enabled. The ask_user call waits for the user's answer and returns it as its result. An agent_message with reply: true (the default) needs a recipient that can answer with agent_message. A recipient without agent_message rejects it, so use reply: false for it.${upward}\n${agents.map((a) => `@${a.name}: ${a.description}`).join('\n')}`
    },
    sideChatMessage: async (input) => {
      await host
        .need(LineageApi)
        .leaveNote(
          input.from,
          `Side chat #${input.conversation} messaged #${input.to} (any explicit reply goes to this conversation): ${input.text.split('\n')[0].slice(0, 160)}`,
          { from: input.conversation, requestId: input.requestId },
        )
    },
  })
  return defineExtension({
    name: 'coding-workflow',
    tasks: [route()],
    tools: [branchTool(host), concludeTool(host)],
    wraps: [settingsWrap(host)],
    sections: [
      // Ordinary chats and the conversations that work for them keep the neutral prompt.
      ...conductSections(host),
      // Agents that can start coding branches get the coding workflow text; a fork keeps its source's tools.
      section('coding_workflow', (input) =>
        input.agent.tools.some((tool) => tool.name === 'branch')
          ? `For coding work, build, verify, and report. Put project-specific tools, panels, agents, and skills in ${input.env?.cwd ?? input.agent.cwd ?? host.projectRoot}/.ultimate/, and personal ones in ~/.ultimate/. A branch keeps its context after it concludes: to follow up on its work, message it with agent_message; the message resumes it. Start a new branch only for independent work.`
          : undefined,
      ),
    ],
  })
}
