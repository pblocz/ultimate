import type { WorkspaceIndex } from './types.ts'

/**
 * The one name a lander goes by: its conversation title without the `@`, so `lander` for the project's own repository
 * and `lander <folder>` for another one. Undefined for a conversation the index does not name as a lander, and for no
 * conversation at all. A lander whose title has not loaded yet keeps the plain name.
 */
export function landerName(
  index: Pick<WorkspaceIndex, 'landerConversations'>,
  conversation: { id: number; title?: string } | undefined,
): string | undefined {
  if (conversation === undefined) return undefined
  if (!Object.values(index.landerConversations).includes(conversation.id)) return undefined
  return (conversation.title ?? '@lander').replace(/^@/, '')
}
