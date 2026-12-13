/** The wake action: sends the fire to conversations that already exist, through a durable delivery task. */
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { defineTask, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { MessagesApi } from '@ultimate/ext/messages/api.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { ActionProvider } from '../types.ts'
import { CONVERSATION, STANDING } from '../types.ts'

/** One fire's input to each target: stable ids, so a replay delivers once per conversation. */
type Delivery = {
  automationId: string
  name: string
  runId: string
  content: string
  text: string
  targets: string[]
}
/** The task kind of one wake fire. */
export const DELIVERY_TASK = 'ultimate.automation-delivery'
const owner = {
  ownership: { kind: 'conversation' as const },
  conversationId: ROOT_CONVERSATION_ID,
  background: true,
}
const terminal = {
  status: 'terminal' as const,
  outcome: { status: 'completed' as const, result: null },
}

/** The targets as stored: `#12` for one conversation, `@name` for a standing agent, resolved at each fire. */
export function targets(value: unknown): string[] {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []
  const found = list.map((item) => (typeof item === 'number' ? `#${item}` : String(item).trim()))
  if (!found.length) throw new Error('Wake at least one conversation')
  return found.map((target) => {
    if (CONVERSATION.test(target)) return `#${Number(target.replace('#', ''))}`
    if (STANDING.test(target)) return target
    throw new Error(`Wake a conversation by #id or @name, not ${target}`)
  })
}

export function wakeAction(host: ExtensionHost) {
  const Deliver = defineTask<Delivery, { phase: 'deliver' }, null>({
    name: DELIVERY_TASK,
    version: 2,
    initial: () => ({ phase: 'deliver' }),
    phases: {
      deliver: async (task, runtime, ctx) => {
        const { automationId, name, runId, content, text, targets: list } = task.input
        const messages = host.need(MessagesApi)
        const subagents = host.need(SubagentsApi)
        for (const target of list) {
          const id = STANDING.test(target)
            ? await subagents.standing(target.slice(1), ctx)
            : Number(target.slice(1))
          const conversation = await runtime.conversation(id as ConversationId, ctx)
          if (!conversation) continue
          await messages.notify(
            conversation,
            {
              text: content,
              requestId: `automations:${automationId}:run:${runId}:${target}`,
              entry: {
                kind: 'automations.fired',
                data: { id: automationId, name, text },
              },
            },
            ctx,
          )
        }
        await runtime.commit(() => terminal, ctx)
      },
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
  const provider: ActionProvider = {
    label: 'Wake a conversation',
    help: 'Sends the fire to conversations that already exist. Starting a conversation begins fresh work instead.',
    fields: [
      {
        name: 'to',
        label: 'Wake',
        control: 'text',
        required: true,
        placeholder: '@ultimate, #12',
        help: 'An @name follows the standing agent; #12 is one conversation. Comma to wake several.',
      },
      {
        name: 'text',
        label: 'Text',
        control: 'textarea',
        placeholder: 'Fired automatically; empty sends the event data',
      },
    ],
    check(args) {
      const to = targets(args.to)
      const text = typeof args.text === 'string' ? args.text.trim() : ''
      const stored: Record<string, string | string[]> = { to }
      if (text) stored.text = text
      return stored
    },
    describe(args) {
      const to = targets(args.to)
      return `wakes ${to.length === 1 ? to[0] : `${to.length} conversations`}`
    },
    async verify(args) {
      const subagents = host.need(SubagentsApi)
      for (const target of targets(args.to)) {
        if (STANDING.test(target)) {
          await subagents.standing(target.slice(1), BACKGROUND_CONTEXT).catch((error: unknown) => {
            throw new Error(`Unknown standing agent ${target}`, { cause: error })
          })
          continue
        }
        const id = Number(target.slice(1))
        if (!(await host.harness().conversation(id as ConversationId, BACKGROUND_CONTEXT)))
          throw new Error(`Unknown conversation ${target}`)
      }
    },
    async fire({ tx, automation, run, text }) {
      const list = targets(automation.action.to)
      const body =
        (typeof automation.action.text === 'string' ? automation.action.text : '') || text
      const content = `Automation ${automation.id} "${automation.name}" fired${body ? `: ${body}` : ''}`
      await tx.createTask(
        Deliver,
        {
          automationId: automation.id,
          name: automation.name,
          runId: run.id,
          content,
          text: body,
          targets: list,
        },
        owner,
      )
      return { outcome: 'done', ...(body ? { output: body } : {}) }
    },
  }
  return { provider, Deliver }
}
