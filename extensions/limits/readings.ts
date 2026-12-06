import type { AssistantMessage } from '@earendil-works/pi-ai'
import type { Reading, UsageWindow } from './refs.ts'

const record = (value: unknown): Record<string, unknown> | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined

const positive = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined

function window(
  id: string,
  name: string,
  used: number,
  reset: unknown,
  limited: boolean,
): UsageWindow {
  const seconds = positive(reset)
  const resetsAt = seconds === undefined ? undefined : seconds * 1000
  // Scale by a hundred without binary noise: `0.14 * 100` is `14.000000000000002`.
  const percent = Math.round(used * 10) / 10
  return {
    id,
    name,
    used: Math.min(100, percent),
    ...(resetsAt !== undefined && resetsAt <= 8.64e15 && { resetsAt }),
    ...((limited || used >= 100) && { limited: true as const }),
  }
}

export function claudeReading(
  message: Pick<AssistantMessage, 'diagnostics'>,
  at: number,
  label?: string,
): Reading | undefined {
  // Same diagnostic as HazAT/ultimate extensions/limits/readings.ts. Some CLI responses lack unifiedWindows.
  const details = message.diagnostics?.find(
    (item) => item.type === 'claude-code.rate-limit',
  )?.details
  const unified = record(details?.unifiedWindows)
  if (!unified) return undefined
  const windows = Object.entries(unified).flatMap(([name, data]) => {
    const value = record(data)
    const utilization = positive(value?.utilization)
    return value && utilization !== undefined && /^[a-z][a-z0-9_]{0,39}$/.test(name)
      ? [window(name, name, utilization * 100, value.resetsAt, value.status === 'rejected')]
      : []
  })
  const plan = label?.match(/^Claude Code (Pro|Max|Team|Enterprise)$/i)?.[1]
  return windows.length ? { at, windows, ...(plan && { plan }) } : undefined
}

/**
 * Every Anthropic reply carries its plan limits as `anthropic-ratelimit-unified-*` headers, as a fraction and epoch
 * seconds. They are the same numbers the CLI reports, without a request of its own.
 */
export function claudeHeaderReading(
  headers: Record<string, string>,
  at: number,
  label?: string,
): Reading | undefined {
  const header = (name: string) => headers[`anthropic-ratelimit-unified-${name}`]
  const windows = ['five_hour', 'seven_day'].flatMap((id) => {
    const prefix = id === 'five_hour' ? '5h' : '7d'
    const raw = header(`${prefix}-utilization`)
    // `Number('')` is 0: a missing or empty header must not read as an empty window.
    const utilization = raw ? positive(Number(raw)) : undefined
    if (utilization === undefined) return []
    return [
      window(
        id,
        id,
        utilization * 100,
        positive(Number(header(`${prefix}-reset`))),
        header(`${prefix}-status`) === 'rejected',
      ),
    ]
  })
  const plan = label?.match(/^Claude Code (Pro|Max|Team|Enterprise)$/i)?.[1]
  return windows.length ? { at, windows, ...(plan && { plan }) } : undefined
}

// The known OAuth shape uses percent and ISO reset times, not the diagnostic's fraction and epoch seconds.
export function claudeApiReading(body: unknown, at: number): Reading | undefined {
  const data = record(body)
  const windows = ['five_hour', 'seven_day', 'seven_day_opus', 'seven_day_sonnet'].flatMap((id) => {
    const value = record(data?.[id])
    const used = positive(value?.utilization)
    if (used === undefined) return []
    const reset = value?.resets_at
    if (reset == null) return [window(id, id, used, undefined, false)]
    const resetsAt =
      typeof reset === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(reset) ? Date.parse(reset) : NaN
    return Number.isFinite(resetsAt) && resetsAt >= 0
      ? [window(id, id, used, resetsAt / 1000, false)]
      : []
  })
  return windows.length ? { at, windows } : undefined
}

function codexWindowName(seconds: number | undefined): string {
  if (seconds === 604_800) return 'seven_day'
  if (seconds === 18_000) return 'five_hour'
  if (!seconds) return 'window'
  if (seconds % 86_400 === 0) return `${seconds / 86_400}d`
  if (seconds % 3600 === 0) return `${seconds / 3600}h`
  return `${Math.ceil(seconds / 60)}m`
}

export function codexReading(body: unknown, at: number): Reading | undefined {
  const data = record(body)
  const rate = record(data?.rate_limit)
  if (!rate) return undefined
  const windows = ['primary_window', 'secondary_window'].flatMap((id) => {
    const value = record(rate[id])
    const used = positive(value?.used_percent)
    return value && used !== undefined
      ? [
          window(
            id,
            codexWindowName(positive(value.limit_window_seconds)),
            used,
            value.reset_at,
            false,
          ),
        ]
      : []
  })
  if (!windows.length) return undefined
  const plan = data?.plan_type
  return {
    at,
    windows,
    ...(typeof plan === 'string' && /^[a-zA-Z][a-zA-Z_ -]{0,39}$/.test(plan) && { plan }),
    ...(rate.limit_reached === true && { limited: true }),
  }
}
