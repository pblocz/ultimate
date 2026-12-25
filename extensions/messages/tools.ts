import type { Context } from '@earendil-works/chord/context'
import { bool, int, obj, opt, str } from '@earendil-works/pi-schema'
import { defineTool, ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ToolExecutionApi } from '@earendil-works/pi-durable'
import { imagesParameter } from '@ultimate/lib/entries.ts'
import { isOwed } from '@ultimate/lib/message-state.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { askUserTool } from './ask-user.ts'
import { Messages, Started } from './api.ts'
import { filesParameter } from './file-paths.ts'
import { noteTo } from './notes.ts'
import { send } from './send.ts'
import type { SentMessage } from './send.ts'

const common = () => ({ text: str({ minLength: 1 }), images: opt(imagesParameter) })

async function deliver(
  host: ExtensionHost,
  input: Parameters<typeof send>[2] & { wake?: boolean },
  api: ToolExecutionApi,
  ctx: Context,
) {
  const from = api.conversationId
  if (input.wake === false) {
    // A note expects no reply, has nothing to steer, is not a reply, is text, and the user is reached through report_user.
    if (input.reply === true)
      throw new Error('wake: false leaves a note: it cannot take reply: true')
    if (input.steer === true)
      throw new Error('wake: false leaves a note: it cannot take steer: true')
    if (input.re !== undefined) throw new Error('wake: false leaves a note: it cannot take `re`')
    if (input.images !== undefined)
      throw new Error('wake: false leaves a note: it cannot take `images`')
    if (input.to === 'user')
      throw new Error(
        "wake: false leaves a note for a conversation: it cannot take to: 'user'; use report_user",
      )
    const target =
      (await api.memo<number>('note-target', ctx)) ??
      (await api.memo(
        'note-target',
        await noteTo(host, from, input.to, input.text, api.taskId, api.callId, ctx),
        ctx,
      ))
    return { output: [{ type: 'text' as const, text: `Left a note in #${target}.` }] }
  }
  const cached = await api.memo<number | SentMessage>('message-id', ctx)
  const sentResult: SentMessage =
    cached === undefined
      ? await api.memo<SentMessage>(
          'message-id',
          await send(host, from, { ...input, imagesFrom: api.conversationId }, ctx, {
            taskId: api.taskId,
            callId: api.callId,
          }),
          ctx,
        )
      : typeof cached === 'number'
        ? { id: cached }
        : cached
  const id = sentResult.id
  const files = sentResult.files?.length ? sentResult.files : undefined
  const output = [
    {
      type: 'text' as const,
      text: files
        ? `Message ${id} sent with ${files.length} ${files.length === 1 ? 'file' : 'files'}.`
        : `Message ${id} sent.`,
    },
  ]
  if (input.to !== 'user') {
    const sent = (
      await host.harness().snapshot(Messages, ROOT_CONVERSATION_ID, ctx)
    )?.messages.find((message) => message.id === id)
    if (sent?.re !== undefined)
      return {
        output: [{ type: 'text' as const, text: `Sent as your answer to message ${sent.re}.` }],
      }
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
  return {
    output,
    ...(files ? { details: { files } } : {}),
    ...(owed ? {} : { control: { terminate: true as const } }),
  }
}

/** The `agent_message` tool: also wrapped by `memory` to add its advice while memory is enabled. */
function agentMessageTool(host: ExtensionHost) {
  return defineTool({
    name: 'agent_message',
    description:
      'Send to #id or @name. When you answer an open message from the recipient, set re to its ID. A busy recipient gets a follow-up unless steer: true. A new message expects a reply by default, except to your own child. Set reply: false when no answer is needed or the recipient cannot use agent_message. Set wake: false to leave a note in the recipient instead: it reads the note with its next input, starts no run, and expects no reply (it takes no reply, steer, re, images or user address). Forward only images from this conversation. Your final answer stays local.',
    parameters: obj({
      ...common(),
      to: str({ pattern: '^(#[0-9]+|@[^\\s]+)$' }),
      reply: opt(bool()),
      re: opt(int({ minimum: 1 })),
      steer: opt(bool()),
      wake: opt(bool()),
    }),
    // The call receipt commits with the board record or the note's request id.
    replay: 'safe',
    execute: (input, api, ctx) => deliver(host, input, api, ctx),
  })
}

/** The registration of the `agent_message` tool, for another extension's `wrapTool` type. */
export type AgentMessageTool = ReturnType<typeof agentMessageTool>

export function messageTools(host: ExtensionHost) {
  return [
    agentMessageTool(host),
    defineTool({
      name: 'report_user',
      description:
        'When you need a separate update, write it to the user in this conversation. It ends your turn. Do not ask a question or repeat the update in your final answer. Use a normal final answer for a normal reply. Attach local files with files (paths); the user can view or download each.',
      parameters: obj({ ...common(), files: filesParameter }),
      // The call receipt commits with the report.
      replay: 'safe',
      execute: (input, api, ctx) => deliver(host, { ...input, to: 'user', reply: false }, api, ctx),
    }),
    askUserTool(host),
  ]
}
