/**
 * The New mode of a conversation's composer: Send clears the conversation and starts a fresh one. With text or
 * images, the fresh conversation opens with them as its first message, submitting empty text for an image-only
 * draft; with an empty draft it opens empty in Normal. It shows where Clear conversation applies and shares that rule
 * with the Clear conversation command.
 */
import { PlusIcon } from 'lucide-react'
import { api, getState, useConversations, useStore, useUltimate } from '@/sdk'
import type { ComposerMode, ConversationSummary } from '@/sdk'
import { ClearConversationAction, StandingDoc } from '@ultimate/ext/subagents/ui.tsx'

/** The New mode's id in the mode switch. */
const newMode = 'agent.new'

/** The state that decides where Clear conversation and New apply. */
export interface ClearScope {
  requested: number | undefined
  conversations: readonly ConversationSummary[]
  /** The standing agents' index on conversation 1; undefined until it streams, when the server decides. */
  standing: Readonly<Record<string, number>> | null | undefined
}

/**
 * Whether Clear conversation applies to `conversationId`: the shown ordinary chat, or the shown current conversation
 * of a standing agent. It never applies to a branch, a thread, conversation 1 or a standing agent's old conversation.
 */
export function clearAvailable(conversationId: number | undefined, scope: ClearScope): boolean {
  if (conversationId === undefined || conversationId === 1 || scope.requested !== conversationId)
    return false
  const summary = scope.conversations.find(({ id }) => id === conversationId)
  if (!summary || summary.parentConversationId !== undefined || summary.ownerTaskId !== undefined)
    return false
  if (summary.label === 'chat') return true
  // An `agent` label stays on a standing agent's old conversation after a clear: only the current one clears.
  // Until the standing index streams, the server decides.
  return (
    summary.label === 'agent' &&
    (scope.standing === undefined || Object.values(scope.standing ?? {}).includes(summary.id))
  )
}

/** The clear scope in the client state now, for the Clear conversation command outside React. */
export function clearScope(): ClearScope {
  const { requested, conversations, docsOf } = getState()
  const standing = docsOf[1]?.[StandingDoc.kind] as
    | Readonly<Record<string, number>>
    | null
    | undefined
  return { requested, conversations, standing }
}

/** New: in a composer where Clear conversation applies, beside the other modes. */
export function useNewMode({
  conversation,
}: {
  conversation: number | undefined
  dock: boolean
}): ComposerMode | undefined {
  const requested = useStore((state) => state.requested)
  const conversations = useConversations()
  const standing = useStore(
    (state) =>
      state.docsOf[1]?.[StandingDoc.kind] as Readonly<Record<string, number>> | null | undefined,
  )
  const { switchConversation } = useUltimate()
  if (
    conversation === undefined ||
    !clearAvailable(conversation, { requested, conversations, standing })
  )
    return undefined
  return {
    id: newMode,
    label: 'New',
    icon: PlusIcon,
    order: 0,
    placeholder: 'Write a first message, or press ↵ to start empty…',
    hint: 'starts a new conversation',
    emptySend: { label: 'Start a new conversation', icon: PlusIcon },
    send: async (text, images) => {
      const fresh = await api.action(
        ClearConversationAction,
        { id: conversation },
        { conversationId: conversation },
      )
      if (images.length) await api.submit(text, undefined, fresh, images)
      else if (text) await api.submit(text, undefined, fresh)
      // Open it unless the user went to another conversation while it cleared.
      const state = getState()
      if ((state.view?.conversation.id ?? state.requested) === conversation)
        switchConversation(fresh)
    },
  }
}
