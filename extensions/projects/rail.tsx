import { PinIcon, PinOffIcon } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { MouseEvent } from 'react'
import { api, cn, useAction, useViewport } from '@/sdk'
import { shownAddress, target } from './links.ts'
import { ListAction, PinAction } from './refs.ts'
import type { RunningProject } from './refs.ts'

const LIST_POLL_MS = 4_000
const PIN_POLL_MS = 30_000
const HOVER_DELAY_MS = 150
const OPENING_EXPIRY_MS = 15_000
export const waitingRing =
  'shadow-[0_0_0_1.5px_var(--color-warning),0_0_10px_1px_color-mix(in_oklab,var(--color-warning)_55%,transparent)]'

/** A failed poll keeps the last answer on screen, and the next poll asks again; a notice every 4 s would only be noise. */
const quiet = () => {}

/**
 * A project's swatch colour, the sidebar header's rule (`projectSwatch` in `extensions/lineage/sidebar.tsx`, which
 * does not export it), so a project shows one colour in the sidebar and in the rail. Change both together.
 */
export function projectSwatch(name: string) {
  let hash = 0
  for (const character of name) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 360
  return `hsl(${190 + (hash % 90)} 55% 58%)`
}

let openingUrl: string | undefined
let expiry: ReturnType<typeof setTimeout> | undefined
const openingListeners = new Set<() => void>()
const subscribeOpening = (listener: () => void) => {
  openingListeners.add(listener)
  return () => openingListeners.delete(listener)
}

/** The project URL this page is going to, while the opening bar shows; undefined otherwise. */
export const opening = () => openingUrl

/**
 * Show the opening bar and the row's "opening…" for `url` until the new page paints or 15 s pass; undefined ends it.
 * The old page stays for seconds while the target builds its web bundle, and without this a click shows nothing.
 */
export function openProject(url: string | undefined) {
  clearTimeout(expiry)
  openingUrl = url
  // Stryker disable next-line ConditionalExpression: a timer that ends an ended state again changes nothing.
  if (url) expiry = setTimeout(() => openProject(undefined), OPENING_EXPIRY_MS)
  for (const listener of openingListeners) listener()
}
const useOpening = () => useSyncExternalStore(subscribeOpening, opening)

/** Clear the opening state when Back restores this page from the back-forward cache; returns the removal. */
export function watchRestore(page: EventTarget) {
  const restored = (event: Event) => {
    if ((event as PageTransitionEvent).persisted) openProject(undefined)
  }
  page.addEventListener('pageshow', restored)
  return () => page.removeEventListener('pageshow', restored)
}

/** The thin brand bar along the window's top while a project opens. */
export function OpeningBar() {
  const url = useOpening()
  useEffect(() => watchRestore(window), [])
  if (!url) return null
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 animate-sweep bg-brand/30 bg-size-[300%_100%] bg-no-repeat bg-[linear-gradient(90deg,transparent_30%,var(--color-brand)_50%,transparent_70%)]"
    />
  )
}

const subscribeVisibility = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}
export const usePageVisible = () =>
  useSyncExternalStore(subscribeVisibility, () => document.visibilityState === 'visible')

/**
 * A row's click: a plain left click opens the project in this tab, so it shows the opening state. A modified or
 * middle click opens a new tab and leaves this page as it is.
 */
export function openOnPlainClick(
  event: Pick<MouseEvent, 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>,
  url: string,
) {
  if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
    openProject(url)
}

/**
 * Save the pin for every instance: the rail shows `next` at once, then the shared value once it is read again. A failed
 * save is left uncaught, so it shows as a notice, and the rail returns to the shared value.
 */
export function pressPin(
  next: boolean,
  setPressed: (pressed: boolean | undefined) => void,
  refetch: () => Promise<unknown>,
) {
  setPressed(next)
  return api
    .action(PinAction, { pinned: next })
    .then(refetch)
    .finally(() => setPressed(undefined))
}

/** The projects rail at the window's left edge: shown while two or more projects run, never on a phone. */
export function Rail() {
  if (useViewport() === 'phone') return null
  return <ProjectsRail />
}

function ProjectsRail() {
  const visible = usePageVisible()
  // Polls only while the tab is visible, and reads again at once when it shows again.
  const list = useAction(ListAction, null, {
    every: visible ? LIST_POLL_MS : undefined,
    on: visible,
    onError: quiet,
  })
  const shared = useAction(
    PinAction,
    {},
    { every: visible ? PIN_POLL_MS : undefined, on: visible, onError: quiet },
  )
  const [pressed, setPressed] = useState<boolean>()
  const pinned = pressed ?? shared.data?.pinned ?? false
  const [hover, setHover] = useState(false)
  const delay = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(delay.current), [])
  const pending = useOpening()

  const projects = list.data
  if (!projects || projects.length < 2) return null
  const wide = hover || pinned
  const waiting = projects.reduce((sum, project) => sum + (project.waiting ?? 0), 0)
  const working = projects.filter((project) => (project.busy ?? 0) > 0).length
  const press = (next: boolean) => {
    // oxlint-disable-next-line typescript/no-floating-promises -- a failed save is left uncaught on purpose, so it shows as a notice.
    void pressPin(next, setPressed, shared.refetch)
  }
  const leave = () => {
    clearTimeout(delay.current)
    setHover(false)
  }

  return (
    <div
      className={cn('relative shrink-0', pinned ? 'w-68' : 'w-14')}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) leave()
      }}
      onFocus={() => setHover(true)}
      onMouseEnter={() => {
        clearTimeout(delay.current)
        delay.current = setTimeout(() => setHover(true), HOVER_DELAY_MS)
      }}
      onMouseLeave={leave}
    >
      <nav
        aria-label="Projects"
        className={cn(
          'absolute inset-y-0 left-0 z-40 flex flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width,box-shadow] duration-150 ease-out',
          wide ? 'w-68' : 'w-14',
          hover && !pinned && 'shadow-2xl shadow-black/40',
        )}
        data-wide={wide ? '' : undefined}
      >
        <div className="flex h-9 shrink-0 items-center border-b border-border/70">
          <span className="flex w-14 shrink-0 justify-center font-mono text-[9px] tracking-[0.2em] text-brand">
            U
          </span>
          {wide && (
            <>
              <span className="section-label">Projects</span>
              <span className="ml-1.5 font-mono text-[11px] text-muted-foreground/60 tabular-nums">
                {projects.length}
              </span>
              <button
                aria-label={pinned ? 'Unpin the projects rail' : 'Pin the projects rail open'}
                aria-pressed={pinned}
                className="mr-2 ml-auto flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground/70 outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
                onClick={() => press(!pinned)}
                title={pinned ? 'Unpin: open on hover' : 'Pin: keep open beside the app'}
                type="button"
              >
                {pinned ? <PinOffIcon className="size-3.5" /> : <PinIcon className="size-3.5" />}
              </button>
            </>
          )}
        </div>
        <div className="flex min-h-0 flex-1 animate-fade-in flex-col gap-2 overflow-x-hidden overflow-y-auto py-2 [scrollbar-width:none]">
          {projects.map((project) => (
            <Row
              key={project.url}
              pending={pending === project.url}
              project={project}
              wide={wide}
            />
          ))}
        </div>
        <div className="flex h-7 shrink-0 items-center border-t border-border/70 font-mono text-[10px] text-muted-foreground/70 md:pointer-coarse:box-content md:pointer-coarse:pb-3">
          <span className="flex w-14 shrink-0 justify-center">
            {waiting > 0 && (
              <span className="size-1.5 rounded-full bg-amber-400" data-waiting-dot />
            )}
          </span>
          {wide && (
            <span className="truncate">
              <span className={cn(waiting > 0 && 'text-amber-700 dark:text-amber-300')}>
                {waiting} for you
              </span>
              {` · ${working} working`}
            </span>
          )}
        </div>
      </nav>
    </div>
  )
}

function Row({
  project,
  wide,
  pending,
}: {
  project: RunningProject
  wide: boolean
  pending: boolean
}) {
  const here = project.current
  const offline = project.offline === true
  const href = target(project, location)
  const waiting = project.waiting ?? 0
  // Waiting outranks working: the two never show together.
  const state = waiting > 0 ? 'waiting' : (project.busy ?? 0) > 0 ? 'working' : undefined
  const title = [
    project.name,
    shownAddress(project),
    waiting > 0 && `${waiting} for you`,
    state === 'working' && 'working',
    here && 'this tab',
    pending && 'opening',
  ]
    .filter(Boolean)
    .join(' · ')
  const className = cn(
    'group relative mx-1.5 flex h-10 shrink-0 items-center rounded-lg text-left outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset',
    wide && (here ? 'bg-sidebar-accent' : 'hover:bg-sidebar-accent/50'),
  )
  const body = (
    <>
      <span
        className={cn(
          'absolute -left-1.5 w-[3px] rounded-r-full transition-all duration-150',
          here || pending ? 'h-6 bg-brand' : 'h-0 bg-muted-foreground/60 group-hover:h-3',
          pending && 'animate-pulse-dot',
        )}
      />
      <span className="flex h-full w-11 shrink-0 justify-center">
        <span
          className={cn(
            'relative h-full rounded-md transition-[width,opacity,box-shadow] duration-150',
            here || pending ? 'w-5' : 'w-3 opacity-70 group-hover:w-4 group-hover:opacity-100',
            here && 'outline-1 outline-offset-2 outline-foreground/45',
            offline && 'border border-dashed border-muted-foreground/40 bg-transparent',
            state && 'opacity-100',
            state === 'waiting' && waitingRing,
            pending && 'animate-pulse-dot',
          )}
          data-swatch
          style={{ backgroundColor: offline ? 'transparent' : projectSwatch(project.name) }}
        >
          {state === 'working' && (
            <span
              aria-hidden
              className="absolute -inset-0.5 animate-pulse rounded-md blur-[5px]"
              data-glow
              style={{ backgroundColor: projectSwatch(project.name) }}
            />
          )}
        </span>
      </span>
      {wide && (
        <span className="flex min-w-0 flex-1 items-center gap-2 pr-2.5 pl-1.5">
          <span className="flex min-w-0 flex-1 flex-col">
            <span
              className={cn(
                'truncate text-[13px] leading-5',
                here ? 'font-semibold text-foreground' : 'text-foreground/85',
              )}
            >
              {project.name}
            </span>
            <span className="truncate font-mono text-[10px] leading-4 text-muted-foreground/60">
              {pending ? <span className="text-brand">opening…</span> : shownAddress(project)}
            </span>
          </span>
          {waiting > 0 && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/15 px-1.5 font-mono text-[10px] font-semibold text-amber-700 tabular-nums ring-1 ring-amber-500/30 ring-inset dark:text-amber-300">
              {waiting}
            </span>
          )}
        </span>
      )}
    </>
  )
  if (!href)
    return (
      <div
        aria-current={here ? 'page' : undefined}
        className={className}
        data-project={project.name}
        data-state={state}
        title={title}
      >
        {body}
      </div>
    )
  return (
    <a
      aria-label={title}
      className={className}
      data-project={project.name}
      data-state={state}
      href={href}
      onClick={(event) => openOnPlainClick(event, project.url)}
      title={title}
    >
      {body}
    </a>
  )
}
