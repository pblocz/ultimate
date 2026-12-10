import { bool, obj, opt, str } from '@earendil-works/pi-schema'
import { defineTool, GenerationTask } from '@earendil-works/pi-durable'
import { ConversationsApi } from '@ultimate/ext/conversations/api.ts'
import { Branch, LineageApi } from '@ultimate/ext/lineage/api.ts'
import { MessagesApi, Started } from '@ultimate/ext/messages/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'

export function concludeTool(host: ExtensionHost) {
  const conversations = host.need(ConversationsApi)
  return defineTool({
    name: 'conclude',
    description:
      'Conclude this branch and stop its work in flight, including subagents, reporters, and previews. Optionally leave your starter a note, or wake it with a message using wake: true. A later message resumes this branch.',
    parameters: obj({ text: opt(str({ minLength: 1 })), wake: opt(bool()) }),
    deferred: true,
    // Both text paths use durable receipts. Repeated conclusion stops the same work and only closes open records.
    replay: 'safe',
    async execute({ text, wake }, api, ctx) {
      if (api.callId.includes('/'))
        throw new Error('Call conclude directly; a Codemode script cannot end the turn')
      const id = api.conversationId
      if (!(await host.harness().snapshot(Branch, id, ctx))?.branch)
        throw new Error('Only a branch can call conclude')
      const starter = (await host.harness().snapshot(Started, id, ctx))?.by
      const keep = (await api.getTask(api.taskId, ctx))?.owner
      if (
        keep === undefined ||
        (await api.getTask(keep, ctx))?.kind !== GenerationTask.definition.name
      )
        throw new Error('Cannot find the generation that called conclude')
      // A branch with no starter has nobody to tell: its text is only informative, and conclusion is the cleanup.
      if (text !== undefined && starter !== undefined) {
        if (wake)
          await host
            .need(MessagesApi)
            .dispatch(id, { to: `#${starter}`, text, reply: false }, ctx, {
              taskId: api.taskId,
              callId: api.callId,
            })
        else
          await host.need(LineageApi).leaveNote(starter, text, {
            from: id,
            requestId: `conclude:${api.taskId}:${api.callId}`,
          })
      }
      if (!(await api.memo<boolean>('concluded', ctx))) {
        await conversations.conclude([id], { keep, callerTool: api.taskId }, ctx)
        await api.memo('concluded', true, ctx)
      }
      return { output: [{ type: 'text', text: 'Branch concluded.' }], control: { terminate: true } }
    },
  })
}
