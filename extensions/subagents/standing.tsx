/** The standing agents group of the sidebar header, and the conversations it claims. */
import { useMemo } from 'react'
import {
  cn,
  formatAgo,
  ParkedRuns,
  Provided,
  useConversations,
  useDocOf,
  useNow,
} from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import {
  stateTone,
  stateWord,
  topOf,
  UnderRow,
  useLiveConversations,
  useShownId,
} from '@ultimate/ext/conversations/ui.tsx'
import type { Presence } from '@ultimate/ext/conversations/ui.tsx'
import {
  ConversationLogDoc,
  emptyConversationLog,
} from '@ultimate/lib/message-state.ts'
import type { ConversationState } from '@ultimate/lib/message-state.ts'
import { useCoordinator } from './coordinator.tsx'
import { StandingDoc } from './refs.ts'
import { StandingPhase, StandingRow, standingStateOf, useRowShell } from './rows.tsx'
import { SubagentFold } from './rows.tsx'

const none: ReadonlySet<number> = new Set()

/** A standing row's generic mark: pulsing brand while it works or is busy while it waits on you, amber while it waits. */
const standingPresence = (state: ConversationState, busy: boolean): Presence =>
  state === 'working' || (busy && state === 'waits')
    ? 'working'
    : state === 'waits'
      ? 'waiting'
      : 'idle'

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
        {state === 'working' ? (
          <StandingPhase id={conversation.id} />
        ) : (
          // No count: the Inbox row under it carries how many wait on the user.
          <span className={cn('shrink-0', stateTone[state])}>{stateWord(state)}</span>
        )}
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
