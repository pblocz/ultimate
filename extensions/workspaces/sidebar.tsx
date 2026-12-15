/** The lander rows in the sidebar header, and the conversations they claim. */
import { useMemo } from 'react'
import { ParkedRuns, Provided, useConversations, useDocOf, useNow } from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import {
  topOf,
  UnderRow,
  useLiveConversations,
  useShownId,
} from '@ultimate/ext/conversations/ui.tsx'
import { standingStateOf, useCoordinator } from '@ultimate/ext/subagents/ui.tsx'
import {
  ConversationLogDoc,
  emptyConversationLog,
} from '@ultimate/lib/message-state.ts'
import { useLanderRow } from './landed.tsx'
import type { LanderRowInput } from './landed.tsx'

const none: ReadonlySet<number> = new Set()

/** The top-level lander conversations, in id order. */
export const landerConversations = (conversations: readonly ConversationSummary[]) =>
  conversations
    .filter(
      (conversation) =>
        conversation.label === 'lander' &&
        conversation.parentConversationId === undefined &&
        conversation.ownerTaskId === undefined,
    )
    .toSorted((a, b) => a.id - b.id)

/** The conversations these rows claim. */
export function useLanderListed(): ReadonlySet<number> {
  const conversations = useConversations()
  return useMemo(
    () => new Set(landerConversations(conversations).map((row) => row.id)),
    [conversations],
  )
}

/** A lander's row and its Landed fold in the sidebar header, drawn only while a lander conversation exists. */
export function LanderSidebar() {
  return (
    <Provided input={null} point={ParkedRuns}>
      {(parked) => <LanderGroup parked={parked ?? none} />}
    </Provided>
  )
}

function LanderGroup({ parked }: { parked: ReadonlySet<number> }) {
  const { conversations, overview, working } = useLiveConversations(parked)
  const log = useDocOf(1, ConversationLogDoc) ?? emptyConversationLog
  const coordinator = useCoordinator()
  const landers = landerConversations(conversations)
  const shownTop = topOf(useShownId(), conversations)
  const now = useNow(60_000)
  if (!landers.length) return null
  const stateOf = standingStateOf(coordinator?.id, overview, parked, log)
  return (
    <>
      {landers.map((conversation) => (
        <LanderItem
          busy={working.has(conversation.id)}
          conversation={conversation}
          key={conversation.id}
          now={now}
          shown={conversation.id === shownTop?.id}
          state={stateOf(conversation, working.has(conversation.id))}
        />
      ))}
    </>
  )
}

function LanderItem({
  conversation,
  state,
  busy,
  shown,
  now,
}: {
  conversation: ConversationSummary
  state: LanderRowInput['state']
  busy: boolean
  shown: boolean
  now: number
}) {
  const input: LanderRowInput = { conversation, state, busy, shown, now }
  const row = useLanderRow(input)
  return (
    <div>
      {row}
      <UnderRow id={conversation.id} />
    </div>
  )
}
