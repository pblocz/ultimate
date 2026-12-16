/** The standing coordinator's conversation, and opening it. */
import { api, useDocOf } from '@/sdk'
import type { UltimateActions } from '@/sdk'
import { CoordinatorDoc, OpenCoordinatorAction, StandingDoc } from './refs.ts'

/** The active role and its current conversation, if it has been opened. */
export function useCoordinator() {
  const name = useDocOf(1, CoordinatorDoc)?.name
  const standing = useDocOf(1, StandingDoc)
  return name ? { name, id: standing?.[name] } : undefined
}

/** Explicitly open the active coordinator's standing conversation. */
export async function talkToCoordinator(
  actions: Pick<UltimateActions, 'switchConversation' | 'showSurface'>,
) {
  const id = await api.action(OpenCoordinatorAction, null)
  actions.switchConversation(id)
  actions.showSurface('agent')
}
