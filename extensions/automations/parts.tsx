import {
  CalendarClockIcon,
  CheckIcon,
  LoaderCircleIcon,
  SkipForwardIcon,
  XIcon,
  ZapIcon,
} from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { api, cn, formatTime, useUltimate } from '@/sdk'
import { ListAction } from './refs.ts'
import type { Automation, AutomationListItem, Run, Words } from './refs.ts'

/** A one-time schedule whose time has passed cannot resume without a new time. */
export const spent = (automation: Automation, now: number) =>
  automation.trigger.kind === 'schedule' &&
  typeof automation.trigger.at === 'string' &&
  Date.parse(automation.trigger.at) <= now

/** `in 3s`, `in 12m`, `in 3h 12m`, or `in 2d 4h`. */
export function until(at: number, now: number) {
  return at <= now ? 'now' : `in ${since(now, at)}`
}

/** A short relative time for a previous fire. */
function ago(at: number, now: number) {
  return now - at < 2000 ? 'now' : `${since(at, now)} ago`
}

/** A clock time, with the date when it is not today: `09:00:03`, `Mon 6 Oct, 09:00`. */
export function clock(at: number, now: number) {
  const date = new Date(at)
  return date.toDateString() === new Date(now).toDateString()
    ? formatTime(date, true)
    : shortDate(at)
}

export const shortDate = (at: number) =>
  new Date(at).toLocaleString('en-GB', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })

export const full = (at: number) =>
  new Date(at).toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })

export const wordsLine = (words: Words) =>
  [words.trigger, words.condition, words.action].filter(Boolean).join(' · ')

const statuses = {
  running: [LoaderCircleIcon, 'animate-spin text-brand', 'working'],
  done: [CheckIcon, 'text-success', 'done'],
  failed: [XIcon, 'text-error', 'failed'],
  skipped: [SkipForwardIcon, 'text-muted-foreground', 'skipped'],
} as const

export const statusLabel = (outcome: Run['outcome']) => statuses[outcome][2]

export function RunIcon({ outcome }: { outcome: Run['outcome'] }) {
  const [Icon, tone, label] = statuses[outcome]
  return <Icon aria-label={label} className={cn('size-3 shrink-0', tone)} />
}

export function BusyDot() {
  return <span className="size-1.5 shrink-0 animate-pulse-dot rounded-full bg-brand" />
}

/** Red needs attention. Purple works. Green is armed. Grey rests. */
export type Look = 'failed' | 'working' | 'skipped' | 'scheduled' | 'watching' | 'paused' | 'done'
export const looks: Record<Look, { dot: string; text: string; word: string; rank: number }> = {
  failed: { dot: 'bg-error', text: 'text-error', word: 'failed', rank: 0 },
  working: { dot: 'bg-brand', text: 'text-brand', word: 'working', rank: 1 },
  skipped: { dot: 'bg-warning', text: 'text-warning', word: 'skipped', rank: 2 },
  scheduled: { dot: 'bg-success', text: 'text-success', word: 'scheduled', rank: 3 },
  watching: { dot: 'bg-success', text: 'text-success', word: 'watching', rank: 4 },
  paused: { dot: 'bg-muted-foreground/50', text: 'text-muted-foreground', word: 'paused', rank: 5 },
  done: { dot: 'bg-muted-foreground/50', text: 'text-muted-foreground', word: 'done', rank: 6 },
}

export const running = (automation: Automation) =>
  automation.runs.findLast((run) => run.outcome === 'running')

export function lookOf(automation: AutomationListItem, now: number): Look {
  if (automation.missing) return 'failed'
  const last = automation.runs.at(-1)
  if (last?.outcome === 'failed' && (automation.enabled || last.reason !== 'stopped'))
    return 'failed'
  if (running(automation)) return 'working'
  if (!automation.enabled) return spent(automation, now) ? 'done' : 'paused'
  if (last?.outcome === 'skipped') return 'skipped'
  if (automation.nextAt !== undefined) return 'scheduled'
  return 'watching'
}

export const attention = (look: Look) => look === 'failed'
/** What the sidebar and the chip count. */
export const active = (automation: AutomationListItem, now: number) =>
  looks[lookOf(automation, now)].rank < looks.paused.rank

/** Worst first, then newest. */
export const worstFirst = (list: readonly AutomationListItem[], now: number) =>
  list.toSorted(
    (a, b) => looks[lookOf(a, now)].rank - looks[lookOf(b, now)].rank || b.createdAt - a.createdAt,
  )

export function Dot({ look }: { look: Look }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block size-1.5 shrink-0 rounded-full',
        looks[look].dot,
        look === 'working' && 'animate-pulse-dot',
      )}
      data-status={
        look === 'skipped' || look === 'scheduled' || look === 'watching' ? 'idle' : look
      }
    />
  )
}

export function KindIcon({ clock: isClock, className }: { clock?: boolean; className?: string }) {
  const Icon = isClock ? CalendarClockIcon : ZapIcon
  return <Icon className={cn('size-3 shrink-0 text-muted-foreground/70', className)} />
}

/** `12s`, `5m`, `3h 12m`, `2d 4h`: how long since `at`, in whole units. */
export function since(at: number, now: number) {
  const seconds = Math.max(0, Math.floor((now - at) / 1000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h${minutes % 60 ? ` ${minutes % 60}m` : ''}`
  const days = Math.floor(hours / 24)
  return `${days}d${hours % 24 ? ` ${hours % 24}h` : ''}`
}

export function runDetail(run: Run) {
  if (run.exitCode !== undefined)
    return run.exitCode === null ? (run.reason ?? 'no exit code') : `exit ${run.exitCode}`
  return run.reason
}

/** One detail after the state word. */
export function stateLine(automation: AutomationListItem, now: number): string {
  if (automation.missing) return `Kind not registered: ${automation.missing}`
  const last = automation.runs.at(-1)
  switch (lookOf(automation, now)) {
    case 'failed':
      return last
        ? [runDetail(last), ago(last.finishedAt ?? last.firedAt, now)].filter(Boolean).join(' · ')
        : ''
    case 'working':
      return since(running(automation)!.firedAt, now)
    case 'skipped':
      return last?.reason ?? ''
    case 'scheduled':
      return `next ${until(automation.nextAt!, now)}`
    case 'watching': {
      const start = new Date(now).setHours(0, 0, 0, 0)
      const fires = automation.runs.filter(
        (run) => run.outcome !== 'skipped' && run.firedAt >= start,
      ).length
      return `${fires} ${fires === 1 ? 'fire' : 'fires'} today`
    }
    default:
      return ''
  }
}

/** The last action result, when the run reports enough to describe it. */
export function lastFire(automation: AutomationListItem) {
  const last = automation.runs.findLast((run) => run.outcome !== 'skipped')
  if (!last) return undefined
  if (
    automation.action.kind === 'script' &&
    (last.exitCode !== undefined || last.outcome === 'running')
  )
    return `waits for the command${last.output ? ' · output kept' : ''}`
  if (last.conversationId !== undefined) return 'starts a conversation'
  if (last.reason) return last.reason
  if (automation.action.kind === 'wake' && last.output) {
    if (Array.isArray(automation.action.to) && automation.action.to.length === 1)
      return 'wakes 1 conversation'
    return 'wakes conversations'
  }
  return last.outcome === 'done' ? automation.words.action : undefined
}

type Polled = { data?: AutomationListItem[]; error?: unknown }
/** One list poll for the page, at the fastest rate any of its readers asks for. */
const poll = {
  state: {} as Polled,
  listeners: new Set<() => void>(),
  rates: new Map<symbol, number>(),
  timer: undefined as ReturnType<typeof setInterval> | undefined,
  rate: 0,
  loading: undefined as Promise<void> | undefined,
}
function publish(state: Polled) {
  poll.state = state
  for (const listener of poll.listeners) listener()
}
/** Fetch the list now; a fetch in flight is reused. Call it after an action changes an automation. */
export function refreshAutomations() {
  poll.loading ??= api
    .action(ListAction)
    .then((data) => publish({ data }))
    .catch((error: unknown) => publish({ ...poll.state, error }))
    .finally(() => (poll.loading = undefined))
  return poll.loading
}
function reschedule() {
  const rate = Math.min(...poll.rates.values())
  if (rate === poll.rate) return
  clearInterval(poll.timer)
  poll.rate = rate
  poll.timer = Number.isFinite(rate)
    ? setInterval(() => void refreshAutomations(), rate)
    : undefined
}
const listen = (listener: () => void) => {
  poll.listeners.add(listener)
  return () => void poll.listeners.delete(listener)
}

/** The automations, fetched again every `ms` while this component is mounted (`false`: once). */
export function useAutomations(ms: number | false): Polled {
  useEffect(() => {
    const key = Symbol()
    poll.rates.set(key, ms === false ? Infinity : ms)
    reschedule()
    // oxlint-disable-next-line typescript/no-floating-promises -- refreshAutomations publishes failures in poll.state.error.
    void refreshAutomations()
    return () => {
      poll.rates.delete(key)
      reschedule()
    }
  }, [ms])
  return useSyncExternalStore(
    listen,
    () => poll.state,
    () => poll.state,
  )
}

/** Opens the Automations panel on the Agent surface. */
export function openAutomationsPanel(shell: {
  showSurface: (id: string) => void
  openPanel: (id?: string) => void
}) {
  shell.showSurface('agent')
  shell.openPanel('automations')
}

export function useOpenAutomation() {
  const shell = useUltimate()
  return (id: string) => {
    if (!poll.state.data?.some((automation) => automation.id === id)) {
      // oxlint-disable-next-line typescript/no-floating-promises -- refreshAutomations publishes failures in poll.state.error.
      void refreshAutomations()
    }
    openAutomationsPanel(shell)
  }
}

/** A small section heading with a meta value on the right. */
export function Heading({
  children,
  meta,
  className,
}: {
  children: ReactNode
  meta?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-center gap-2 section-label', className)}>
      {children}
      {meta !== undefined && (
        <span className="ml-auto truncate pl-2 text-muted-foreground/70">{meta}</span>
      )}
    </div>
  )
}
