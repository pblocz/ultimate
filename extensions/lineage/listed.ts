/**
 * The top-level conversations lineage's fallback lists can show: every top-level conversation no section claims
 * (`conversations.listed`), and never conversation 1, the project's keeper, whose bar stands for it. Browser-safe.
 */
export const topLevelRows = <T extends { id: number; parentConversationId?: number }>(
  conversations: readonly T[],
  claimed: ReadonlySet<number>,
) =>
  conversations.filter(
    (conversation) =>
      conversation.parentConversationId === undefined &&
      conversation.id !== 1 &&
      !claimed.has(conversation.id),
  )
