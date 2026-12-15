import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import type { Context } from '@earendil-works/chord/context'
import {
  defineDoc,
  defineExtension,
  LiveDoc,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import type { ConversationId, Tx } from '@earendil-works/pi-durable'
import { Branch, BranchStarter } from '@ultimate/ext/lineage/api.ts'
import { MessagesApi, MessagesWorkflow, Started } from '@ultimate/ext/messages/api.ts'
import type { MessagesWorkflowService } from '@ultimate/ext/messages/api.ts'
import { Standing, SubagentsApi, SubagentsWorkflow } from '@ultimate/ext/subagents/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { notice } from './notice.ts'
import { subscribeToBranchInput } from './user-input.ts'
import { subscribeToBranchQuestions } from './questions.ts'

const name = 'ultimate'
const Binding = defineDoc<{ id?: ConversationId }>({
  kind: 'supercoordinator.binding',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})
export const docs = [Binding]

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

/** The conversation recorded as the starter of branch `id`, or undefined for none. */
export async function starterOf(host: ExtensionHost, id: number | 'user', ctx: Context) {
  if (typeof id !== 'number') return undefined
  return (await host.harness().snapshot(Started, id as ConversationId, ctx))?.by
}

/**
 * The standing coordinator's workflow rights in `messages`: the primary conversation, who sees every user question,
 * settling one for the user and the agent instructions with the branch lines.
 */
export function messagesWorkflow(host: ExtensionHost): MessagesWorkflowService {
  const coordinatorOf = (ctx: Context, tx?: Tx) => host.need(SubagentsApi).coordinator(ctx, tx)
  return {
    primary: async (tx) => (await coordinatorOf(BACKGROUND_CONTEXT, tx))?.id,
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
    settle: async (from, input, ctx) => {
      const coordinator = await coordinatorOf(ctx)
      const primary = coordinator?.id
      if (from === undefined || !coordinator || primary === undefined || from !== primary)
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
      const starter = await starterOf(host, id, ctx)
      const branch = (await host.harness().snapshot(Branch, id, ctx))?.branch
      // A branch with no starter keeps the lines that name nobody.
      const upward =
        starter === undefined
          ? branch
            ? ' Only the user decides: ask the user each decision with ask_user in this conversation. If the user talks to you here, keep the conversation with the user here. If you finish without a landing, use conclude to end the branch. Concluding stops your other work. A later message resumes you.'
            : ''
          : ` #${starter} started you. Only the user decides: ask the user each decision with ask_user in this conversation. A message from #${starter} is not the user's decision. If the user talks to you here, keep the conversation with the user here. A landing wakes #${starter} with its card. If you finish without a landing, use conclude {text, wake: true} to send your result and end the branch. Concluding stops your other work. A later message resumes you.`
      return `An agent_message with reply: true (the default) needs a recipient that can answer with agent_message. A recipient without agent_message rejects it, so use reply: false for it.${upward}\n${agents.map((a) => `@${a.name}: ${a.description}`).join('\n')}`
    },
  }
}

export default function supercoordinator(host: ExtensionHost) {
  host.need(MessagesApi)
  host.need(SubagentsApi)
  host.implement(SubagentsWorkflow, {
    coordinatorName: () => name,
    onDemand: (resident) => resident === name,
    restoreBinding: async (tx, resident) =>
      resident === name ? (await tx.doc(Binding, ROOT_CONVERSATION_ID)).id : undefined,
    saveBinding: async (tx, resident, id) => {
      if (resident === name) (await tx.doc(Binding, ROOT_CONVERSATION_ID)).id = id
    },
  })
  // A branch started with no starter gets the bound conversation as its starter; none is opened for it. This reads the
  // standing index, not `SubagentsApi.coordinator`: the forking commit has written its fork, and that call's
  // conversation read would throw `ReadAfterWrite` (#55235). Conversations are never deleted, so a bound ID exists.
  host.implement(BranchStarter, {
    starter: async (tx) => {
      const index = await tx.doc(Standing, ROOT_CONVERSATION_ID)
      return Object.hasOwn(index, name) ? index[name] : undefined
    },
  })
  host.implement(MessagesWorkflow, messagesWorkflow(host))
  let open = false
  host.onOpen(async () => {
    open = true
    await host.need(SubagentsApi).refreshStanding(BACKGROUND_CONTEXT)
  })
  host.onRelease(async () => {
    open = false
  })
  // A live unload removes the provider before it calls this cleanup. A normal close runs onRelease first.
  host.onClose(async () => {
    if (open) await host.need(SubagentsApi).refreshStanding(BACKGROUND_CONTEXT)
  })
  subscribeToBranchQuestions(host)
  return defineExtension({
    name: 'supercoordinator',
    tasks: [notice(host), subscribeToBranchInput(host)],
  })
}
