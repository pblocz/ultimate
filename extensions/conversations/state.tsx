/** A conversation row's state mark; the state comes from `@ultimate/lib/message-state.ts`. */
import { CircleCheckIcon, CircleHelpIcon, CircleXIcon, PauseIcon } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/sdk'
import { isSettledState, settledState, stateTone } from '@ultimate/lib/message-state.ts'
import type { ConversationState } from '@ultimate/lib/message-state.ts'

/**
 * A row's leading mark: working (pulsing), a settled state's icon, an unseen answer (solid), or an empty slot that
 * keeps titles aligned. `unseenTone` colours that answer: a branch's rows keep the brand default, ordinary chats pass
 * amber.
 */
export function StateMark({
  working,
  unseen,
  state,
  unseenTone = 'brand',
}: {
  working?: 'self' | 'subagents'
  unseen: boolean
  state?: ConversationState
  unseenTone?: 'amber' | 'brand'
}) {
  const shown = !working && state && isSettledState(state) ? state : undefined
  const label = working
    ? working === 'self'
      ? 'Working'
      : 'Subagents working'
    : shown
      ? settledState[shown].label
      : 'New answer'
  return (
    <span className="flex size-3 shrink-0 items-center justify-center">
      {(working || unseen || shown) && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span
              aria-label={label}
              role="img"
              className={cn(
                'flex items-center justify-center',
                shown ? stateTone[shown] : 'text-muted-foreground',
              )}
            >
              {shown === 'done' ? (
                <CircleCheckIcon className="size-3.5" />
              ) : shown === 'awaiting' || shown === 'waits' ? (
                <CircleHelpIcon className="size-3.5" />
              ) : shown === 'failed' ? (
                <CircleXIcon className="size-3.5" />
              ) : shown === 'paused' ? (
                <PauseIcon className="size-3" />
              ) : (
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    !working && unseenTone === 'amber' ? 'bg-amber-400' : 'bg-brand',
                    working && 'animate-pulse-dot',
                  )}
                  data-status={working ? 'working' : unseenTone === 'amber' ? 'waiting' : 'idle'}
                />
              )}
            </span>
          </TooltipTrigger>
          <TooltipContent side="right">{label}</TooltipContent>
        </Tooltip>
      )}
    </span>
  )
}
