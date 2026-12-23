import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { api, cn, defineWebExtension, formatAgo, formatTime, useDocOf, useNow } from '@/sdk'
import { LimitsDoc, RefreshClaudeAction } from './refs.ts'
import type { CodexError, LimitsState, Reading, UsageWindow } from './refs.ts'

const STALE = 6 * 60 * 60_000
const LABELS: Record<string, string> = {
  seven_day: 'Weekly',
  five_hour: '5 hours',
  seven_day_opus: 'Weekly · Opus',
  seven_day_sonnet: 'Weekly · Sonnet',
}
const windowOrder = (name: string) => (name.startsWith('seven_day') ? 0 : 1)
const resetPassed = (window: UsageWindow, now: number) =>
  window.resetsAt !== undefined && window.resetsAt <= now
const stale = (reading: Reading, now: number) => reading.at + STALE <= now

export function usageLevel(used: number, limited?: boolean) {
  if (limited || used >= 95) return 'error'
  if (used >= 80) return 'warning'
  return 'normal'
}

const tone = { error: 'text-error', warning: 'text-warning', normal: undefined }

export function currentUsage(state: Pick<LimitsState, 'claude' | 'codex'>, now: number) {
  let top: { used: number; limited: boolean; level: ReturnType<typeof usageLevel> } | undefined
  for (const reading of [state.claude, state.codex]) {
    if (!reading || stale(reading, now)) continue
    for (const window of reading.windows) {
      if (resetPassed(window, now)) continue
      const used = Math.max(top?.used ?? 0, window.used)
      const limited = top?.limited === true || window.limited === true || reading.limited === true
      top = { used, limited, level: usageLevel(used, limited) }
    }
  }
  return top
}

function Bar({ used, className }: { used: number; className?: string }) {
  return (
    <span className={cn('block h-1.5 overflow-hidden rounded-full bg-muted', className)}>
      <span
        className="block h-full rounded-full bg-current opacity-70"
        style={{ width: `${used}%` }}
      />
    </span>
  )
}

function resetTime(at: number, now: number) {
  const date = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
  const minutes = Math.ceil((at - now) / 60_000)
  const left =
    minutes < 60
      ? `${minutes}m`
      : minutes < 1440
        ? `${Math.floor(minutes / 60)}h`
        : `${Math.floor(minutes / 1440)}d`
  return `${date.format(at)}, ${formatTime(at)} · in ${left}`
}

function Detail({ window, now, old }: { window: UsageWindow; now: number; old: boolean }) {
  const expired = resetPassed(window, now)
  const color = !expired && !old ? tone[usageLevel(window.used, window.limited)] : undefined
  const name = Object.hasOwn(LABELS, window.name)
    ? LABELS[window.name]
    : window.name.replaceAll('_', ' ')
  return (
    <li className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 break-words">{name}</span>
        {!expired && (
          <span className={cn('shrink-0 tabular-nums', color)}>
            {window.limited && !old ? 'Limit · ' : ''}
            {Math.floor(window.used)}%
          </span>
        )}
      </div>
      {expired ? (
        <div className="text-muted-foreground">Reset passed. No new reading.</div>
      ) : (
        <>
          <Bar
            used={window.used}
            className={cn('w-full', color ?? 'text-foreground/60', old && 'opacity-50')}
          />
          {window.resetsAt !== undefined && (
            <div className="text-muted-foreground">Resets {resetTime(window.resetsAt, now)}</div>
          )}
        </>
      )}
    </li>
  )
}

function Subscription({
  name,
  reading,
  empty,
  now,
  error,
}: {
  name: string
  reading?: Reading
  empty?: string
  now: number
  error?: CodexError
}) {
  const old = reading !== undefined && stale(reading, now)
  return (
    <section aria-label={name} className="space-y-2 px-3 py-2.5">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <h3 className="text-xs font-medium text-foreground">{name}</h3>
        {reading?.plan && <span className="capitalize text-muted-foreground">{reading.plan}</span>}
        {reading && (
          <span className="ml-auto text-muted-foreground">
            {old ? 'Stale · ' : ''}
            {formatAgo(reading.at, now, { ago: true })}
          </span>
        )}
      </div>
      {reading?.limited && !old && reading.windows.some((window) => !resetPassed(window, now)) && (
        <p className="text-error">Limit reached.</p>
      )}
      {reading ? (
        <ul className="space-y-2">
          {reading.windows
            .toSorted((a, b) => windowOrder(a.name) - windowOrder(b.name) || b.used - a.used)
            .map((window) => (
              <Detail key={window.id} window={window} now={now} old={old} />
            ))}
        </ul>
      ) : !error ? (
        <p className="text-muted-foreground">{empty}</p>
      ) : null}
      {error && (
        <p className="text-muted-foreground">
          {reading ? 'Refresh failed' : 'Usage unavailable'}: {error}
        </p>
      )}
    </section>
  )
}

function RefreshClaude() {
  const [pending, setPending] = useState(false)
  return (
    <div className="flex justify-end px-3 py-1">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-7 text-[11px] text-muted-foreground"
        disabled={pending}
        onClick={async () => {
          setPending(true)
          try {
            await api.action(RefreshClaudeAction)
          } catch {
            // A failed refresh leaves the last reading in place and does not show a notice.
          } finally {
            setPending(false)
          }
        }}
      >
        Refresh Claude usage
      </Button>
    </div>
  )
}

function Chip() {
  const state = useDocOf(1, LimitsDoc)
  const visible = Boolean(state && (state.claude || state.codex || state.codexLogin))
  const now = useNow(60_000, visible)
  if (!state || !visible) return null

  const top = currentUsage(state, now)
  const old = state.claude || state.codex
  const summary = top
    ? `${Math.floor(top.used)}%`
    : old
      ? 'last read'
      : state.codexError
        ? 'unavailable'
        : 'no reading'
  const label = top?.limited ? ' · limit' : ''
  const color = top ? tone[top.level] : 'text-muted-foreground/70'
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label={`Subscription usage: ${summary}${label}`}
          className={cn(
            '-mx-1 flex cursor-pointer items-center gap-1.5 rounded-sm px-1 tabular-nums transition-colors hover:bg-accent data-[state=open]:bg-accent',
            color,
          )}
          data-usage-level={top?.level ?? 'unknown'}
          type="button"
        >
          {top && <Bar used={top.used} className="w-5" />}
          <span>{top ? `${summary}${label}` : `usage · ${summary}`}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label="Subscription usage"
        className="max-h-[var(--radix-popover-content-available-height)] w-72 max-w-[calc(100vw-2rem)] divide-y divide-border/70 overflow-y-auto p-0 font-mono text-[11px]"
        side="top"
      >
        {state.claude && <Subscription name="Claude Code" reading={state.claude} now={now} />}
        <Subscription
          name="Codex"
          reading={state.codex}
          now={now}
          empty={state.codexLogin ? 'No usage reported yet.' : 'Sign in to Codex in Models.'}
          error={state.codexError}
        />
        <RefreshClaude />
      </PopoverContent>
    </Popover>
  )
}

export default defineWebExtension({
  slots: { 'statusline.right': [{ id: 'limits.chip', component: Chip }] },
})
