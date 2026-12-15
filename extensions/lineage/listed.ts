/**
 * The top-level conversations the sidebar lists as rows, roots or branches. `unlisted` are the ones another extension
 * shows elsewhere (the `sidebar.unlisted` point): a thread is a conversation forked at a message of another one, so it
 * never shows in In flight, Earlier or Concluded; the `threads` extension nests it under its source's row instead, and
 * shows the stored side chats of an earlier design nowhere. Browser-safe.
 */
export const topLevelRows = <T extends { id: number; parentConversationId?: number }>(
  conversations: readonly T[],
  unlisted: ReadonlySet<number>,
) =>
  conversations.filter(
    (conversation) =>
      conversation.parentConversationId === undefined && !unlisted.has(conversation.id),
  )
