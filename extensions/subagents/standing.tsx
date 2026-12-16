/** The standing agents group of the sidebar header, and the conversations it claims. */
import { useMemo } from 'react'
import { formatAgo, ParkedRuns, Provided, useConversations, useDocOf, useNow } from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import {
  topOf,
  UnderRow,
  useLiveConversations,
  useShownId,
} from '@ultimate/ext/conversations/ui.tsx'
import { ConversationLogDoc, emptyConversationLog } from '@ultimate/lib/message-state.ts'
import { useCoordinator } from './coordinator.tsx'
import { StandingDoc } from './refs.ts'
import {
  StandingRow,
  StandingState,
  standingPresence,
  standingStateOf,
  useRowShell,
} from './rows.tsx'
import { SubagentFold } from './rows.tsx'

const none: ReadonlySet<number> = new Set()

/** The standing agents the sidebar lists: top-level agents in the standing index, without the coordinator. */
export function standingAgents(
  conversations: readonly ConversationSummary[],
  standing: Readonly<Record<string, number>> | null | undefined,
  ultimateId: number | undefined,
) {
  const ids = standing == null ? undefined : new Set(Object.values(standing))
  return conversations
    .filter(
      (conversation) =>
        conversation.label === 'agent' &&
        conversation.parentConversationId === undefined &&
        conversation.ownerTaskId === undefined &&
        conversation.id !== ultimateId &&
        (ids === undefined || ids.has(conversation.id)),
    )
    .toSorted((a, b) => a.id - b.id)
}

/** The conversations this group claims for its rows. */
export function useStandingListed(): ReadonlySet<number> {
  const conversations = useConversations()
  const standing = useDocOf(1, StandingDoc)
  const ultimateId = useCoordinator()?.id
  return useMemo(
    () => new Set(standingAgents(conversations, standing, ultimateId).map((row) => row.id)),
    [conversations, standing, ultimateId],
  )
}

/** The standing agents group of the sidebar header, drawn only while a standing agent exists. */
export function StandingAgents() {
  return (
    <Provided input={null} point={ParkedRuns}>
      {(parked) => <StandingAgentsGroup parked={parked ?? none} />}
    </Provided>
  )
}

function StandingAgentsGroup({ parked }: { parked: ReadonlySet<number> }) {
  const { conversations, working, overview } = useLiveConversations(parked)
  const log = useDocOf(1, ConversationLogDoc) ?? emptyConversationLog
  const standing = useDocOf(1, StandingDoc)
  const coordinator = useCoordinator()
  const agents = standingAgents(conversations, standing, coordinator?.id)
  const shownTop = topOf(useShownId(), conversations)
  const now = useNow(60_000)
  if (!agents.length) return null
  const stateOf = standingStateOf(coordinator?.id, overview, parked, log)
  return (
    <div
      aria-label="Agents"
      className="mb-[5px] flex flex-col gap-px border-b border-border/60 pb-1"
      role="group"
    >
      {agents.map((conversation) => (
        <StandingAgentItem
          conversation={conversation}
          key={conversation.id}
          now={now}
          shown={conversation.id === shownTop?.id}
          standing={standing}
          stateOf={stateOf}
          working={working.has(conversation.id)}
        />
      ))}
    </div>
  )
}

function StandingAgentItem({
  conversation,
  standing,
  shown,
  working,
  now,
  stateOf,
}: {
  conversation: ConversationSummary
  standing: Readonly<Record<string, number>> | null | undefined
  shown: boolean
  working: boolean
  now: number
  stateOf: ReturnType<typeof standingStateOf>
}) {
  const actions = useRowShell()
  const coordinator = useCoordinator()
  const state = stateOf(conversation, working)
  const latest = Math.max(conversation.inputAt ?? 0, conversation.answerAt ?? 0)
  const name =
    Object.entries(standing ?? {}).find(([, id]) => id === conversation.id)?.[0] ??
    conversation.title?.replace(/^@/, '') ??
    coordinator?.name ??
    ''
  return (
    <div>
      <StandingRow
        conversation={conversation}
        name={name}
        onOpen={() => actions.switchConversation(conversation.id)}
        presence={standingPresence(state, working)}
        shown={shown}
      >
        <StandingState id={conversation.id} state={state} />
        {latest > 0 && (
          <span
            className="ml-auto shrink-0 text-muted-foreground/80"
            title={new Date(latest).toLocaleString()}
          >
            {formatAgo(latest, now)}
          </span>
        )}
      </StandingRow>
      <SubagentFold conversation={conversation.id} />
      <UnderRow id={conversation.id} />
    </div>
  )
}
