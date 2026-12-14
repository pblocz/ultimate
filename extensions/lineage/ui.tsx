/**
 * Lineage for other extensions' browser code: the project memory, the Memory surface with its header point, and the
 * branch event.
 */
import { BrainIcon } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn, definePoint, useUiState, useUltimate } from '@/sdk'

export { Branched, MemoryDoc } from './refs.ts'
export type { MemoryItem } from './refs.ts'
// The branch actions and their types, for the browser code of the extensions that start a branch.
export { BranchDefaultsAction, BranchFoldersAction, StartBranchAction } from './refs.ts'
export type { BranchChoices, BranchDefaults, BranchFolder } from './refs.ts'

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
