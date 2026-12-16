/**
 * The top-level conversations lineage's fallback lists can show: every top-level conversation no section claims
 * (`conversations.listed`), and never conversation 1, the project's keeper, whose title row stands for it. Browser-safe.
 */
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'

export const topLevelRows = <T extends { id: number; parentConversationId?: number }>(
  conversations: readonly T[],
  claimed: ReadonlySet<number>,
) =>
  conversations.filter(
    (conversation) =>
      conversation.parentConversationId === undefined &&
      conversation.id !== ROOT_CONVERSATION_ID &&
      !claimed.has(conversation.id),
  )
