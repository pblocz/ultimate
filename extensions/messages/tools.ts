import type { Context } from '@earendil-works/chord/context'
import { bool, int, obj, opt, str } from '@earendil-works/pi-schema'
import { defineTool, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ToolExecutionApi } from '@earendil-works/pi-durable'
import { actingAs } from '@ultimate/lib/acting-as.ts'
import { imagesParameter } from '@ultimate/lib/entries.ts'
import { isOwed } from '@ultimate/lib/message-state.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { askUserTool } from './ask-user.ts'
import { Messages, MessagesWorkflow, Started } from './api.ts'
import { send } from './send.ts'

export function messageTools(host: ExtensionHost) {
  const common = { text: str({ minLength: 1 }), images: opt(imagesParameter) }
  async function deliver(input: Parameters<typeof send>[2], api: ToolExecutionApi, ctx: Context) {
    // Credit a side chat's main conversation only for agent traffic: the user sees the side chat itself.
    const from =
      input.to === 'user' ? api.conversationId : await actingAs(host, api.conversationId, ctx)
    const id =
      (await api.memo<number>('message-id', ctx)) ??
      (await api.memo(
        'message-id',
        await send(host, from, { ...input, imagesFrom: api.conversationId }, ctx, {
          taskId: api.taskId,
          callId: api.callId,
        }),
        ctx,
      ))
    const output = [{ type: 'text' as const, text: `Message ${id} sent.` }]
    if (input.to !== 'user') {
      const sent = (
        await host.harness().snapshot(Messages, ROOT_CONVERSATION_ID, ctx)
      )?.messages.find((message) => message.id === id)
      if (sent?.re !== undefined)
        return {
          output: [{ type: 'text' as const, text: `Sent as your answer to message ${sent.re}.` }],
        }
      if (from !== api.conversationId && input.reply !== false && sent)
        await host.want(MessagesWorkflow)?.sideChatMessage({
          from,
          conversation: api.conversationId,
          to: sent.to,
          text: input.text,
          requestId: `sidechat:message:${api.taskId}:${api.callId}`,
        })
      // Only the user decides (ULT-43): a branch that writes to its starter is told to ask the user instead.
      const starter = (await host.harness().snapshot(Started, api.conversationId, ctx))?.by
      if (sent && starter !== undefined && sent.to === starter)
        output.push({
          type: 'text' as const,
          text: 'If this asks for a decision, ask the user with ask_user instead.',
        })
      return { output }
    }
    const owed = await host
      .harness()
      .commit(
        async (tx) =>
          (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.some(
            (m) => m.to === api.conversationId && isOwed(m),
          ),
        ctx,
      )
    return { output, ...(owed ? {} : { control: { terminate: true as const } }) }
  }
  return [
    defineTool({
      name: 'agent_message',
      description:
        'Send to #id or @name. When you answer an open message from the recipient, set re to its ID. A busy recipient gets a follow-up unless steer: true. A new message expects a reply by default, except to your own child. Set reply: false when no answer is needed or the recipient cannot use agent_message. Forward only images from this conversation. Your final answer stays local.',
      parameters: obj({
        ...common,
        to: str({ pattern: '^(#[0-9]+|@[^\\s]+)$' }),
        reply: opt(bool()),
        re: opt(int({ minimum: 1 })),
        steer: opt(bool()),
      }),
      // The call receipt commits with the board record.
      replay: 'safe',
      execute: deliver,
    }),
    defineTool({
      name: 'report_user',
      description:
        'When you need a separate update, write it to the user in this conversation. It ends your turn. Do not ask a question or repeat the update in your final answer. Use a normal final answer for a normal reply.',
      parameters: obj(common),
      // The call receipt commits with the report.
      replay: 'safe',
      execute: (input, api, ctx) => deliver({ ...input, to: 'user', reply: false }, api, ctx),
    }),
    askUserTool(host),
  ]
}
