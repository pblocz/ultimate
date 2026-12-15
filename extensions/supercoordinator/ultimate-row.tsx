import type { ReactNode } from 'react'
import { cn, formatAgo, useDocOf, useUltimate } from '@/sdk'
import { useOverview } from '@ultimate/ext/conversations/ui.tsx'
import type { Presence } from '@ultimate/ext/conversations/ui.tsx'
import { StandingPhase, StandingRow, standingStateOf } from '@ultimate/ext/lineage/ui.tsx'
import type { UltimateRowInput } from '@ultimate/ext/lineage/ui.tsx'
import { MessagesDoc, emptyMessages, stateTone, stateWord } from '@ultimate/ext/messages/ui.tsx'
import { talkToCoordinator, useCoordinator } from '@ultimate/ext/subagents/ui.tsx'

/**
 * @ultimate's row in the project tree: its mark, name and word, the working phase while it works, and the age of its
 * latest message. A row with no conversation yet idles, and only its own open card makes it wait on the user.
 */
export function useUltimateRow(input: UltimateRowInput): ReactNode {
  const coordinator = useCoordinator()
  const overview = useOverview()
  const log = useDocOf(1, MessagesDoc) ?? emptyMessages
  const actions = useUltimate()
  const parked =
    input.parked && input.conversation ? new Set([input.conversation.id]) : new Set<number>()
  const state = standingStateOf(
    coordinator?.id,
    overview,
    parked,
    log,
  )(input.conversation, input.busy)
  const name = coordinator?.name ?? 'ultimate'
  const presence: Presence =
    state === 'working' || (input.busy && state === 'waits')
      ? 'working'
      : state === 'waits'
        ? 'waiting'
        : 'idle'
  const latest = Math.max(input.conversation?.inputAt ?? 0, input.conversation?.answerAt ?? 0)
  return (
    <StandingRow
      conversation={input.conversation}
      name={name}
      shown={input.shown}
      presence={presence}
      onOpen={() => void talkToCoordinator(actions)}
    >
      {state === 'working' && input.conversation ? (
        <StandingPhase id={input.conversation.id} />
      ) : (
        // No count: the Inbox row under it carries how many wait on the user.
        <span className={cn('shrink-0', stateTone[state])}>{stateWord(state)}</span>
      )}
      {latest > 0 && (
        <span
          className="ml-auto shrink-0 text-muted-foreground/80"
          title={new Date(latest).toLocaleString()}
        >
          {formatAgo(latest, input.now)}
        </span>
      )}
    </StandingRow>
  )
}
