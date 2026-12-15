/** The project memory button in the sidebar title row. */
import { BrainIcon } from 'lucide-react'
import { cn, useDocOf, useUltimate } from '@/sdk'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { MemoryDoc } from './refs.ts'
import { MEMORY_SURFACE, useOpenMemory } from './ui.tsx'

/**
 * The project memory button: the memory count, opening the Memory surface and marked as the current page while it
 * shows.
 */
export function MemoryButton() {
  const { surface } = useUltimate()
  const openMemory = useOpenMemory()
  const shown = surface === MEMORY_SURFACE
  const memories = useDocOf(ROOT_CONVERSATION_ID, MemoryDoc)?.memories ?? {}
  return (
    <button
      aria-current={shown ? 'page' : undefined}
      aria-label={`Open the project memory, ${Object.keys(memories).length} memories`}
      className={cn(
        'flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 font-mono text-[10px] text-muted-foreground outline-none hover:bg-sidebar-accent/50 hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring',
        shown &&
          'bg-sidebar-accent text-foreground hover:bg-sidebar-accent hover:text-foreground',
      )}
      data-project-memory={ROOT_CONVERSATION_ID}
      onClick={() => openMemory()}
      title="What every branch reads: the project's memory"
      type="button"
    >
      <BrainIcon className="size-3.5" />
      {Object.keys(memories).length}
    </button>
  )
}
