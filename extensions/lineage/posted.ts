import type { ConversationId } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { MessagesPostedService } from '@ultimate/ext/messages/api.ts'
import { Branch, BranchQuestionAsked, BranchQuestionResolved } from './api.ts'

/** Publish the facts with the message for every branch, with or without a starter, also with no coordinator. */
export async function posted(
  host: ExtensionHost,
  ...[tx, message, { answerId, dismiss }]: Parameters<MessagesPostedService['posted']>
) {
  const { from, to, id, reply } = message
  if (to === 'user' && reply && typeof from === 'number') {
    if ((await tx.doc(Branch, from as ConversationId)).branch)
      await host.emit(tx, BranchQuestionAsked, { branch: from, question: id })
  } else if (from === 'user' && answerId !== undefined && typeof to === 'number') {
    if ((await tx.doc(Branch, to as ConversationId)).branch)
      await host.emit(tx, BranchQuestionResolved, {
        branch: to,
        question: answerId,
        response: id,
        outcome: dismiss ? 'dismissed' : 'answered',
      })
  }
}
