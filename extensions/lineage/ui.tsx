/**
 * Lineage for other extensions' browser code: the project memory, the Memory surface with its header point, and the
 * branch event.
 */
import { BrainIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn, definePoint, useUiState, useUltimate } from '@/sdk'
import type { ConversationSummary } from '@/sdk'
import type { ConversationState } from '@ultimate/ext/messages/ui.tsx'
import type { KeptWork } from '@ultimate/ext/conversations/types.ts'

export { Branched, MemoryDoc } from './refs.ts'
export type { MemoryItem } from './refs.ts'
// The branch actions and their types, for the browser code of the extensions that start a branch.
export { BranchDefaultsAction, BranchFoldersAction, StartBranchAction } from './refs.ts'
export type { BranchChoices, BranchDefaults, BranchFolder } from './refs.ts'
// A standing row and its menu, for the extensions that provide a standing-agent row.
export { CompactMenu, StandingRow, standingStateOf } from './rows.tsx'
// A busy standing agent's working phase.
export { StandingPhase } from './phase.tsx'

/** The id of lineage's Memory surface: the project's memory, grouped by kind, in a reading column. */
export const MEMORY_SURFACE = 'memory'
/** The UI state key of the memory the Memory surface shows unfolded and scrolled into view. */
export const MEMORY_FOCUS = 'ext.lineage.memoryFocus'

/** A function that opens the Memory surface, on memory `slug` unfolded when given. */
export function useOpenMemory() {
  const { showSurface } = useUltimate()
  const [, setFocus] = useUiState<string | null>(MEMORY_FOCUS, null)
  return (slug?: string) => {
    if (slug) setFocus(slug)
    showSurface(MEMORY_SURFACE)
  }
}

/** A memory's slug as a small pill that opens it on the Memory surface. */
export function MemoryChip({
  slug,
  className,
  ...props
}: { slug: string } & Omit<ComponentProps<'button'>, 'onClick' | 'type'>) {
  const openMemory = useOpenMemory()
  return (
    <button
      className={cn(
        'inline-flex h-5 max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-full border border-border/70 bg-background px-1.5 font-mono text-[10px] text-muted-foreground outline-none hover:border-brand/50 hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring',
        className,
      )}
      onClick={() => openMemory(slug)}
      title={`Open ${slug} in Memory`}
      type="button"
      {...props}
    >
      <BrainIcon className="size-3 shrink-0 text-brand" />
      <span className="truncate">{slug}</span>
    </button>
  )
}

/** What the Memory surface shows above the memories (`dream` provides its Dream button). */
export const MemoryHeader = definePoint<null, ReactNode>('lineage.memory-header')

/**
 * The @ultimate row of the project tree: `supercoordinator` provides it. Its input is the row's facts from the tree;
 * without a provider the tree draws its own fallback or no row.
 */
export type UltimateRowInput = {
  /** @ultimate's conversation, missing until it is first opened. */
  conversation?: ConversationSummary
  /** It, or a subagent below it, works now. */
  busy: boolean
  /** A pause parked its run. */
  parked: boolean
  /** Its row is highlighted as the shown conversation. */
  shown: boolean
  now: number
}
export const UltimateRow = definePoint<UltimateRowInput, ReactNode>('lineage.ultimate-row')

/** What the tree asks of a lander's row: the conversation and the state it shows. Absent without a provider. */
export type LanderRowInput = {
  conversation: ConversationSummary
  /** Its state word, from `standingStateOf`. */
  state: ConversationState
  /** It, or a subagent of it, works now. */
  busy: boolean
  shown: boolean
  now: number
}
export const LanderRow = definePoint<LanderRowInput, ReactNode>('lineage.lander-row')

/** One conversation as the branch-row provider reads it: its facts, whether it works now and whether the tree lists it. */
export type BranchRowConversation = ConversationSummary & { working: boolean; listed: boolean }
/** The conversations whose worktree state the tree asks for. */
export type BranchRowInput = { conversations: readonly BranchRowConversation[] }
/**
 * What a branch row shows of its worktree, from `workspaces`: the isolate flag, a submission the lander holds, whether
 * the branch is open (In flight), its commits and edits line, its menu items and the pending-work check.
 */
export type BranchRowService = {
  /** The conversation has a worktree: its row shows the isolate badge and its menu its workspace items. */
  isolated(id: number): boolean
  /** `submitted` or `landing` while the lander holds a submission of the branch. */
  queued(id: number): 'submitted' | 'landing' | undefined
  /** Whether branch `id` is open (In flight): it works, queued, or landed before its latest input. */
  open(id: number): boolean
  /** The commits and edits line of an open branch, or undefined when it has no work. */
  work(id: number): ReactNode
  /** The row menu's worktree items: Workspace details, Review changes. */
  menu(id: number): ReactNode
  /** The uncommitted or unlanded work a Conclude keeps, for the warning before concluding; empty when none. */
  pending(id: number): Promise<KeptWork[]>
}
export const BranchRow = definePoint<BranchRowInput, BranchRowService>('lineage.branch-row')
