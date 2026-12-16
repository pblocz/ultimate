/** @ultimate's row in the sidebar header. */
import { formatAgo, ParkedRuns, Provided, useDocOf, useNow, useUltimate } from '@/sdk'
import {
  topOf,
  UnderRow,
  useLiveConversations,
  useShownId,
} from '@ultimate/ext/conversations/ui.tsx'
import { ConversationLogDoc, emptyConversationLog } from '@ultimate/lib/message-state.ts'
import {
  StandingRow,
  StandingState,
  standingPresence,
  standingStateOf,
  SubagentFold,
  talkToCoordinator,
  useCoordinator,
} from '@ultimate/ext/subagents/ui.tsx'

const none: ReadonlySet<number> = new Set()

/** The conversation this row claims. */
export function useUltimateListed(): ReadonlySet<number> {
  const id = useCoordinator()?.id
  return new Set(id === undefined ? [] : [id])
}

/** @ultimate's row in the sidebar header, with its subagent fold and the rows under it. */
export function UltimateSidebarRow() {
  return (
    <Provided input={null} point={ParkedRuns}>
      {(parked) => <UltimateRowBody parked={parked ?? none} />}
    </Provided>
  )
}

function UltimateRowBody({ parked }: { parked: ReadonlySet<number> }) {
  const coordinator = useCoordinator()
  const { conversations, overview, working } = useLiveConversations(parked)
  const log = useDocOf(1, ConversationLogDoc) ?? emptyConversationLog
  const actions = useUltimate()
  const now = useNow(60_000)
  const shownTop = topOf(useShownId(), conversations)
  if (!coordinator) return null
  const conversation =
    coordinator.id === undefined
      ? undefined
      : conversations.find((candidate) => candidate.id === coordinator.id)
  const busy = conversation !== undefined && working.has(conversation.id)
  const parkedSet: ReadonlySet<number> =
    conversation && parked.has(conversation.id) ? new Set([conversation.id]) : none
  const state = standingStateOf(coordinator.id, overview, parkedSet, log)(conversation, busy)
  const presence = standingPresence(state, busy)
  const latest = Math.max(conversation?.inputAt ?? 0, conversation?.answerAt ?? 0)
  const name = coordinator.name ?? 'ultimate'
  return (
    <>
      <StandingRow
        conversation={conversation}
        name={name}
        shown={conversation !== undefined && conversation.id === shownTop?.id}
        presence={presence}
        onOpen={() => void talkToCoordinator(actions)}
      >
        <StandingState id={conversation?.id} state={state} />
        {latest > 0 && (
          <span
            className="ml-auto shrink-0 text-muted-foreground/80"
            title={new Date(latest).toLocaleString()}
          >
            {formatAgo(latest, now)}
          </span>
        )}
      </StandingRow>
      {conversation && (
        <>
          <SubagentFold conversation={conversation.id} />
          <UnderRow id={conversation.id} />
        </>
      )}
    </>
  )
}
