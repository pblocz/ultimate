/**
 * Subagents for other extensions' browser code: opening the message that started an agent, the standing agents and
 * talking to the primary one, and the agent definitions.
 */
import { api, events, useAction, useConversations, useDocOf } from '@/sdk'
import type { UltimateActions } from '@/sdk'
import { DefaultDestinationAction, StandingAction, StandingDoc } from './refs.ts'

export {
  ClearConversationAction,
  CoordinatorDoc,
  DefaultDestinationAction,
  OpenCoordinatorAction,
  DefinitionAction,
  DefinitionsAction,
  ProfileDoc,
  StandingAction,
  StandingDoc,
} from './refs.ts'
export { Tag } from './parts.tsx'
export { ChildBadge, ChildIsolated, ChildResult } from './points.tsx'
export { useRun, RunName } from './run.tsx'
export { useCoordinator, talkToCoordinator } from './coordinator.tsx'
export {
  ChildRow,
  CompactMenu,
  StandingPhase,
  StandingRow,
  StandingState,
  standingPresence,
  standingStateOf,
  SubagentFold,
  SubagentLine,
  SubagentLines,
} from './rows.tsx'
export { StandingAgents, standingAgents, useStandingListed } from './standing.tsx'

/** The display name and existing ID of the default. A read never opens a standing agent. */
export function useDefaultConversation() {
  const { data } = useAction(DefaultDestinationAction, null, { onError: () => {} })
  const standing = useDocOf(1, StandingDoc)
  const conversations = useConversations()
  const address = data?.address
  const name = typeof address === 'string' ? address.slice(1) : undefined
  const id =
    typeof address === 'number'
      ? address
      : name && standing && Object.hasOwn(standing, name)
        ? standing[name]
        : undefined
  return {
    address,
    id,
    label:
      typeof address === 'string'
        ? address
        : (conversations.find((item) => item.id === id)?.title ??
          (id === undefined ? 'default conversation' : `#${id}`)),
  }
}

/** Open the configured conversation for a user action. Resolve a name only after the user requests it. */
export async function openDefaultConversation(
  actions: Pick<UltimateActions, 'switchConversation' | 'showSurface'>,
) {
  const { address } = await api.action(DefaultDestinationAction, null)
  if (address === undefined) return undefined
  const id =
    typeof address === 'number'
      ? address
      : await api.action(StandingAction, { name: address.slice(1) })
  actions.showSurface('agent')
  actions.switchConversation(id)
  return id
}

/** Show `source`, where an agent's message came from, with a way back to `receiver`, where it arrived. */
export function openAgentSource(
  switchConversation: (id: number) => void,
  source: { conversation: number; entry?: number },
  receiver: { conversation: number; entry?: number },
) {
  events.emit('subagents:source', { target: source, back: receiver })
  switchConversation(source.conversation)
}
