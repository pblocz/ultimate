import { ChevronRightIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/sdk'
import { useSidebarState } from './state.tsx'

/**
 * A folding sidebar section: a quiet mono heading with a count bubble, as automations'
 * Scheduled sections draw theirs, and its rows. `rule` closes it with the hairline the sidebar's groups end with. The fold state is kept per `id`.
 */
export function Section({
  id,
  label,
  count,
  rule,
  defaultOpen = true,
  indicator,
  children,
}: {
  id: string
  label: string
  count: number
  rule?: boolean
  defaultOpen?: boolean
  indicator?: 'working' | 'unseen'
  children: ReactNode
}) {
  const [closed, setClosed] = useSidebarState<string[]>('closedSections', [])
  const [opened, setOpened] = useSidebarState<string[]>('openSections', [])
  const open = defaultOpen ? !closed.includes(id) : opened.includes(id)
  return (
    <Collapsible
      aria-label={label}
      className={cn('flex flex-col gap-px', rule && 'mb-1 border-b border-border/60 pb-1')}
      data-sidebar-section={id}
      onOpenChange={(next) => {
        if (defaultOpen)
          setClosed((previous) => [...previous.filter((key) => key !== id), ...(next ? [] : [id])])
        else
          setOpened((previous) => [...previous.filter((key) => key !== id), ...(next ? [id] : [])])
      }}
      open={open}
    >
      <CollapsibleTrigger
        className="group/section mx-2 flex h-6 cursor-pointer items-center gap-1 rounded-md px-1 section-label outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
        data-ui="sidebar-section-header"
      >
        <ChevronRightIcon className="size-3 transition-transform group-data-[state=open]/section:rotate-90" />
        {label}
        <span className="text-muted-foreground/60 tabular-nums">{count}</span>
        {!open && indicator && (
          <span
            aria-label={indicator === 'working' ? 'Working' : 'New answer'}
            className={cn(
              'ml-0.5 size-1.5 shrink-0 rounded-full',
              indicator === 'working' ? 'animate-pulse-dot bg-brand' : 'bg-amber-400',
            )}
            data-status={indicator === 'working' ? 'working' : 'waiting'}
            role="img"
            title={indicator === 'working' ? 'Working' : 'New answer'}
          />
        )}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-px">{children}</CollapsibleContent>
    </Collapsible>
  )
}

/** The `+N more` / `fewer` toggle at a section's end, aligned with its rows' titles. */
export function More({
  hidden,
  all,
  onToggle,
}: {
  hidden: number
  all: boolean
  onToggle: () => void
}) {
  return (
    <button
      className="mx-2 h-5 cursor-pointer rounded-md pl-[26px] text-left font-mono text-[10px] text-muted-foreground/70 outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
      onClick={onToggle}
      type="button"
    >
      {all ? 'fewer' : `+${hidden} more`}
    </button>
  )
}
