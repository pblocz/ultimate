/**
 * Conversations for other extensions' browser code: references to conversations with their features, agent marks,
 * a row's summary history on hover, the primary agent, which conversations a conclusion hides, the overview document
 * and the conversation actions, and the point where an optional extension describes a conversation's working phase.
 */
import type { ReactNode } from 'react'
import { definePoint, useUiState } from '@/sdk'

/**
 * What a working conversation `id` is doing (`phase` provides it): `label` for a row's activity line, `word` in lower
 * case in place of "working", and whether it only `waiting` on its subagents. Undefined while not known.
 */
export const ConversationPhase = definePoint<
  number | undefined,
  { label: ReactNode; word: string; waiting: boolean } | undefined
>('conversations.phase')
/** Whether conversation `id` gets no summaries, so its transcript hides older summary lines (lineage: a root). */
export const Unsummarized = definePoint<number, boolean>('conversations.unsummarized')

export { ConversationRef, FeatureTag, useOverview, useStandingName } from './feature.tsx'
export { AgentMark, AgentTitle, useAgentTitle } from './marks.tsx'
export type { Presence } from './marks.tsx'
export { SummaryHistory } from './summaries.tsx'
export { hiddenConversationIds } from './visible.tsx'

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
