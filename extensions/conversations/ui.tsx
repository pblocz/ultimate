/**
 * Conversations for other extensions' browser code: references to conversations with their features, agent marks,
 * a row's summary history on hover, the primary agent, which conversations a conclusion hides, the overview document
 * and the conversation actions, and the point where an optional extension describes a conversation's working phase.
 */
import type { ReactNode } from 'react'
import { AllProvided, definePoint, useUiState } from '@/sdk'

/**
 * What a working conversation `id` is doing (`phase` provides it): `label` for a row's activity line, `word` in lower
 * case in place of "working", and whether it only `waiting` on its subagents. Undefined while not known.
 */
export const ConversationPhase = definePoint<
  number | undefined,
  { label: ReactNode; word: string; waiting: boolean } | undefined
>('conversations.phase')

export { ConversationRef, FeatureTag, useOverview, useStandingName } from './feature.tsx'
export { AgentMark, AgentTitle, useAgentTitle } from './marks.tsx'
export type { Presence } from './marks.tsx'
export { SummaryHistory } from './summaries.tsx'
export { hiddenConversationIds } from './visible.tsx'
export { byInput, topOf, useLiveConversations, useShownId, workingByTop } from './list.tsx'
export {
  conversationState,
  isSettledState,
  settledState,
  stateTone,
  stateWord,
} from '@ultimate/lib/message-state.ts'
export type { ConversationState, SettledState } from '@ultimate/lib/message-state.ts'
export { StateMark } from './state.tsx'
export { isUnseen, nextSeenAt, useSeenRecord } from './seen.tsx'

/**
 * Rows under a conversation's row (`threads` lists its open threads there); several extensions may provide it and their
 * rows show in discovery order. Input is the id of the conversation whose row they sit under.
 */
export const ConversationUnderRow = definePoint<number, ReactNode>('conversations.under-row')

/** The provided rows, leaving out the empty ones. */
export const underRows = (rows: readonly ReactNode[]) =>
  rows.filter((value) => value !== null && value !== undefined)

/**
 * Items another extension adds to the `…` menu of top-level conversation `id`: `top` renders before the first built-in
 * item, `items` between Compact context and Conclude (or Pin). `pause` fills `top` with `Resume` while paused and
 * `items` with `Stop all and pause` otherwise.
 */
export type RowMenuValue = { top?: ReactNode; items?: ReactNode }
/** Extra menu items for the `…` menu of top-level conversation `id`. */
export const ConversationRowMenu = definePoint<number, RowMenuValue>('conversations.row-menu')

/** The items another extension puts at the top of conversation `id`'s row menu. */
export function RowMenuTop({ id }: { id: number }) {
  return (
    <AllProvided input={id} point={ConversationRowMenu}>
      {(values) => values.flatMap((value) => (value?.top == null ? [] : [value.top]))}
    </AllProvided>
  )
}

/** The items another extension puts between Compact context and Conclude in conversation `id`'s row menu. */
export function RowMenuItems({ id }: { id: number }) {
  return (
    <AllProvided input={id} point={ConversationRowMenu}>
      {(values) => values.flatMap((value) => (value?.items == null ? [] : [value.items]))}
    </AllProvided>
  )
}

/** The rows another extension nests under conversation `id`'s own row; nothing while none provides them. */
export function UnderRow({ id }: { id: number }) {
  return (
    <AllProvided input={id} point={ConversationUnderRow}>
      {(rows) => underRows(rows)}
    </AllProvided>
  )
}

/**
 * The conversations each sidebar section lists as a row of its own; several extensions may provide it and their sets
 * combine. A list that shows every other top-level conversation leaves the claimed ones out.
 */
export const ConversationsListed = definePoint<null, ReadonlySet<number>>('conversations.listed')

/**
 * Since when each conversation counts as concluded: forever while it is, else when it was last concluded (kept when
 * it is resumed); undefined for one never concluded. What it said before then is settled.
 */
export function useConcludedSince(): (id: number) => number | undefined {
  const [concluded] = useUiState<number[]>('ext.conversations.concluded', [])
  const [at] = useUiState<Record<string, number>>('ext.conversations.concludedAt', {})
  return (id) => (concluded.includes(id) ? Infinity : at[id])
}
export {
  Compacted,
  ConcludeAction,
  ContextDoc,
  OverviewDoc,
  RenameAction,
  ResumeAction,
  SummariesAction,
} from './refs.ts'
