/** The answers the user has seen, the unseen rule, and the overlay that records them. */
import { useEffect } from 'react'
import { ParkedRuns, Provided, useConversationSummary, useStore, useTasks, useUiState } from '@/sdk'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import { useOverview } from './feature.tsx'
import { useShownId } from './list.tsx'

const none: ReadonlySet<number> = new Set()

/** An ordinary chat did not fork from another conversation. `nextSeenAt` already ignores children. */
const isOrdinaryChat = (conversation: Pick<ConversationSummary, 'label' | 'branchOf'>) =>
  conversation.label === 'chat' && conversation.branchOf === undefined

/** The stored seen record, `ext.conversations.seen`: a conversation id to the time of the answer the user has seen. */
export const useSeenRecord = () => useUiState<Record<string, number>>('ext.conversations.seen', {})

/**
 * Whether a conversation has an answer newer than what the user has seen (`ext.conversations.seen`), while idle and
 * not currently shown.
 */
export function isUnseen(
  conversation: Pick<ConversationSummary, 'id' | 'busy' | 'answerAt'>,
  seen: Readonly<Record<string, number>>,
  shownId: number | undefined,
): boolean {
  if (conversation.busy || conversation.id === shownId) return false
  const recorded = seen[conversation.id]
  return recorded !== undefined && (conversation.answerAt ?? 0) > recorded
}

/**
 * The `answerAt` timestamp to record in `ext.conversations.seen` for the currently shown top-level conversation, or
 * `undefined` when nothing needs updating. While busy on the Agent surface, seeds `answerAt ?? 0` when not yet recorded
 * so switching away before a chat's first turn finishes still marks the reply unseen when it arrives.
 */
export function nextSeenAt(
  conversation: Pick<ConversationSummary, 'answerAt' | 'parentConversationId'> | undefined,
  recorded: number | undefined,
  onAgentSurface: boolean,
  busy: boolean,
): number | undefined {
  if (!conversation || conversation.parentConversationId !== undefined) return undefined
  const answerAt = conversation.answerAt ?? 0
  if (!busy) return recorded === answerAt ? undefined : answerAt
  if (!onAgentSurface) return undefined
  return recorded === undefined ? answerAt : undefined
}

/** The conversation the page has selected, also beside another surface (Memory), where no row is highlighted. */
const useRequestedId = () => useStore((state) => state.view?.conversation.id ?? state.requested)

/** Records the answer of the shown top-level conversation once it is idle, and seeds its first seen time while busy. */
function SeenRecorder({
  id,
  onAgentSurface,
  parked,
}: {
  id: number
  onAgentSurface: boolean
  parked: ReadonlySet<number>
}) {
  const summary = useConversationSummary(id)
  const overview = useOverview()
  const tasks = useTasks()
  const [seen, setSeen] = useSeenRecord()
  const foreground = new Set<number>(
    Object.values(tasks?.tasks ?? {})
      .filter((task) => !task.background)
      .map((task) => task.conversationId),
  )
  const liveBusy =
    !parked.has(id) &&
    (foreground.has(id) ||
      overview[id]?.runState === 'working' ||
      overview[id]?.runState === 'queued')
  const busy =
    summary !== undefined &&
    summary.busy &&
    (!onAgentSurface || !isOrdinaryChat(summary) || liveBusy)
  const update = nextSeenAt(summary, seen[id], onAgentSurface, busy)
  useEffect(() => {
    if (update === undefined) return
    setSeen((previous) => {
      const next = nextSeenAt(summary, previous[id], onAgentSurface, busy)
      return next === undefined ? previous : { ...previous, [id]: next }
    })
  }, [id, summary, onAgentSurface, busy, update, setSeen])
  return null
}

function SeenOverlay({ parked }: { parked: ReadonlySet<number> }) {
  const id = useRequestedId()
  const shownId = useShownId()
  return id === undefined ? null : (
    <SeenRecorder id={id} onAgentSurface={shownId === id} parked={parked} />
  )
}

/** Records the answer the user has seen: the shown top-level conversation's latest, once it is idle. */
export function Seen() {
  return (
    <Provided input={null} point={ParkedRuns}>
      {(parked) => <SeenOverlay parked={parked ?? none} />}
    </Provided>
  )
}
