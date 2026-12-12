import { useDocOf, useUltimate, Wordmark } from '@/sdk'
import { useAgentTitle } from '@ultimate/ext/conversations/ui.tsx'
import { MessagesDoc, emptyMessages, waitingOnUser } from '@ultimate/ext/messages/ui.tsx'
import { talkToCoordinator, useCoordinator } from '@ultimate/ext/subagents/ui.tsx'

/** The desktop title bar's wordmark opens the standing coordinator. */
export function UltimateWordmark() {
  const actions = useUltimate()
  const role = useCoordinator()
  const presentation = useAgentTitle(role?.name ?? '')
  if (!role) return null
  return (
    <Wordmark
      label={`Talk to ${presentation?.title ?? `@${role.name}`}`}
      onClick={() => void talkToCoordinator(actions)}
    />
  )
}

/** The same question count as the sidebar, for the Views badge on a phone. */
export function useWaitingQuestions() {
  return waitingOnUser(useDocOf(1, MessagesDoc) ?? emptyMessages)
}
