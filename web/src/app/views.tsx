import { cn } from 'cn'
import { LayoutGridIcon } from 'lucide-react'
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { actions, layout, regionOpen } from '../sdk/actions.ts'
import { useExtensions, useStore, useSystem } from '../sdk/hooks.ts'
import { slotItems, surfaceItems } from '../sdk/registry.ts'
import { LandingMark, WaitingQuestions } from '../sdk/types.ts'
import type { LandingMarkState } from '../sdk/types.ts'
import { Provided, Slot } from './boundary.tsx'
import { blocked, decide, settle, speed } from './swipe.ts'
import type { Sample } from './swipe.ts'
import { WithProjectLabel, Wordmark } from './titlebar.tsx'

/** On a phone, content with no left drawer can use the same rightward gesture to open Views. */
function useViewsSwipe(content: RefObject<HTMLDivElement | null>, show: () => void) {
  const records = useExtensions()
  const touch = useRef<{ x: number; y: number; at: number; from?: number; samples: Sample[] }>(
    undefined,
  )
  const start = useEffectEvent((event: TouchEvent) => {
    touch.current = undefined
    const root = content.current
    const target = event.target
    if (
      event.touches.length !== 1 ||
      !root ||
      !(target instanceof Element) ||
      !root.contains(target) ||
      (layout.has('sidebar') && slotItems(records, 'sidebar').length > 0) ||
      (layout.has('panels') && regionOpen('panels')) ||
      blocked(target, root)
    )
      return
    const { clientX: x, clientY: y } = event.touches[0]
    touch.current = { x, y, at: event.timeStamp, samples: [] }
  })
  const move = useEffectEvent((event: TouchEvent) => {
    const swipe = touch.current
    if (!swipe) return
    if (event.touches.length !== 1) {
      touch.current = undefined
      return
    }
    const { clientX: x, clientY: y } = event.touches[0]
    if (swipe.from === undefined) {
      const decision = decide({ dx: x - swipe.x, dy: y - swipe.y, ms: event.timeStamp - swipe.at })
      if (decision === undefined) return
      if (decision !== 'swipe' || x <= swipe.x) {
        touch.current = undefined
        return
      }
      swipe.from = x
    }
    swipe.samples.push({ x, at: event.timeStamp })
    if (swipe.samples.length > 8) swipe.samples.shift()
  })
  const end = useEffectEvent((event: TouchEvent) => {
    const swipe = touch.current
    touch.current = undefined
    if (swipe?.from === undefined || event.type === 'touchcancel') return
    const x = event.changedTouches[0]?.clientX ?? swipe.samples.at(-1)?.x ?? swipe.from
    if (settle({ travel: x - swipe.from, velocity: speed(swipe.samples) })) show()
  })

  useEffect(() => {
    const options = { passive: true }
    document.addEventListener('touchstart', start, options)
    document.addEventListener('touchmove', move, options)
    document.addEventListener('touchend', end, options)
    document.addEventListener('touchcancel', end, options)
    return () => {
      document.removeEventListener('touchstart', start)
      document.removeEventListener('touchmove', move)
      document.removeEventListener('touchend', end)
      document.removeEventListener('touchcancel', end)
    }
  }, [])
}

/** The landing mark on the Views button: a green corner dot that blinks while a submission lands, else stays fixed. */
export function ViewsMark({ mark }: { mark?: LandingMarkState }) {
  if (!mark) return null
  return (
    <span
      className={cn(
        'absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-success ring-[1.5px] ring-sidebar',
        mark === 'landing' && 'animate-pulse-dot',
      )}
      data-landing-mark={mark}
    />
  )
}

function ViewsTrigger({ waiting = 0, mark }: { waiting?: number; mark?: LandingMarkState }) {
  const description = useId()
  return (
    <>
      <DropdownMenuTrigger asChild>
        <Button
          aria-describedby={description}
          aria-label="Views"
          className="h-full min-w-11 shrink-0 gap-2 px-2.5 text-muted-foreground hover:text-foreground focus-visible:ring-inset data-[state=open]:bg-accent"
          data-ui="phone-views"
          variant="ghost"
        >
          <span className="relative inline-flex" aria-hidden>
            <LayoutGridIcon className="size-4" />
            <ViewsMark mark={mark} />
            {waiting > 0 && (
              <span className="absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full bg-amber-400 ring-[1.5px] ring-sidebar" />
            )}
          </span>
          {waiting > 0 && (
            <span aria-hidden className="text-[11.5px] text-amber-700 dark:text-amber-300">
              {waiting}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <span className="sr-only" id={description} role="status">
        {waiting} {waiting === 1 ? 'question' : 'questions'} waiting
      </span>
    </>
  )
}

/** One menu for taps on the bottom row and swipes on surfaces without a left drawer. */
export function Views({ content }: { content: RefObject<HTMLDivElement | null> }) {
  const [open, setOpen] = useState(false)
  const surfaces = surfaceItems(useExtensions())
  const shown = useStore((state) => state.ui.surface?.id)
  const system = useSystem()
  useViewsSwipe(content, () => setOpen(true))
  return (
    <DropdownMenu modal={false} onOpenChange={setOpen} open={open}>
      <Provided input={null} point={WaitingQuestions}>
        {(waiting) => (
          <Provided input={null} point={LandingMark}>
            {(mark) => <ViewsTrigger waiting={waiting} mark={mark} />}
          </Provided>
        )}
      </Provided>
      <DropdownMenuContent
        align="start"
        className="w-fit max-w-[calc(100vw-16px)] p-1"
        side="top"
        sideOffset={8}
      >
        <DropdownMenuLabel className="flex w-0 min-w-full items-baseline gap-1.5 px-2 pt-2 pb-1 leading-[1.5]">
          <Wordmark />
          <span
            className="truncate text-[11px] font-normal text-muted-foreground"
            title={system?.project.root}
          >
            <WithProjectLabel system={system}>
              {(label) => (label ? `${label.name} ${label.suffix}` : system?.project.name)}
            </WithProjectLabel>
          </span>
        </DropdownMenuLabel>
        <div className="flex">
          <div className="grid w-[188px] shrink-0 grid-cols-2 content-start gap-0.5 px-0.5 pb-0.5">
            <DropdownMenuLabel className="col-span-2 px-2 pt-1 pb-1.5 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
              Views
            </DropdownMenuLabel>
            {surfaces.map(({ id, title, icon: Icon }) => (
              <DropdownMenuItem
                aria-current={id === shown ? 'page' : undefined}
                className={cn(
                  'h-11 gap-2 rounded-sm px-2 py-0 text-[13px] font-medium whitespace-nowrap',
                  id === shown && 'bg-accent text-brand focus:text-brand',
                )}
                data-surface={id}
                key={id}
                onSelect={() => actions.showSurface(id)}
              >
                <Icon
                  className={cn(
                    'size-4 shrink-0',
                    id === shown ? 'text-brand' : 'text-muted-foreground',
                  )}
                />
                {title}
              </DropdownMenuItem>
            ))}
          </div>
          <div className="ml-1 flex w-[172px] min-w-0 shrink flex-col border-l border-border pb-0.5 pl-1.5 pr-0.5 empty:hidden">
            <Slot name="views.menu" />
          </div>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
