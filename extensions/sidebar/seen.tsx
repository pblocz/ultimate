/** Records the answer the user has seen, for the sidebar's unread dots. */
import { useEffect } from 'react'
import { useConversationSummary, useStore } from '@/sdk'
import { useSidebarState } from './state.tsx'

/** The shown conversation id, also while its snapshot is still on the way. */
const useShownId = () => useStore((state) => state.view?.conversation.id ?? state.requested)

/** Records the answer the user has seen: the shown top-level conversation's latest, once it is idle. */
export function Seen() {
  const id = useShownId()
  const summary = useConversationSummary(id)
  const [seen, setSeen] = useSidebarState<Record<string, number>>('seen', {})
  const answerAt =
    summary && summary.parentConversationId === undefined && !summary.busy
      ? (summary.answerAt ?? 0)
      : undefined
  useEffect(() => {
    if (id === undefined || answerAt === undefined || seen[id] === answerAt) return
    setSeen((previous) => ({ ...previous, [id]: answerAt }))
  }, [id, answerAt, seen, setSeen])
  return null
}
