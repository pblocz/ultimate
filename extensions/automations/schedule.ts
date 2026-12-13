/** Schedule arithmetic: the three schedule shapes, cron matching, and the words for a schedule. */
import type { KindArgs } from './types.ts'

export type Schedule =
  | { kind: 'cron'; expr: string; tz: string }
  | { kind: 'at'; time: string }
  | { kind: 'every'; ms: number }

/** `30m`, `2h`, `1d`, `45s`: an interval or a delay. */
export function duration(text: string) {
  const match = /^(\d+(?:\.\d+)?)\s*(s|m|h|d)$/.exec(text.trim())
  if (!match) throw new Error('Use a duration such as 30m, 2h, or 1d')
  const unit = match[2]
  const ms = unit === 's' ? 1000 : unit === 'm' ? 60_000 : unit === 'h' ? 3_600_000 : 86_400_000
  return Number(match[1]) * ms
}

function field(text: string, min: number, max: number) {
  const values = new Set<number>()
  for (const item of text.split(',')) {
    const match = /^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/.exec(item)
    if (!match) throw new Error(`Invalid cron field: ${text}`)
    const step = Number(match[2] ?? 1)
    const [start, end] =
      match[1] === '*'
        ? [min, max]
        : match[1].includes('-')
          ? match[1].split('-').map(Number)
          : [Number(match[1]), match[2] ? max : Number(match[1])]
    if (step < 1 || start < min || end > max || start > end)
      throw new Error(`Invalid cron field: ${text}`)
    for (let value = start; value <= end; value += step) values.add(value)
  }
  return values
}

function cron(expr: string, tz: string) {
  const parts = expr.trim().split(/\s+/)
  if (parts.length !== 5) throw new Error('Cron requires five fields')
  const fields = parts.map((part, i) => field(part, [0, 0, 1, 1, 0][i], [59, 23, 31, 12, 7][i]))
  if (fields[4].has(7)) fields[4].add(0)
  let formatter: Intl.DateTimeFormat
  try {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      minute: 'numeric',
      hour: 'numeric',
      day: 'numeric',
      month: 'numeric',
      weekday: 'short',
      year: 'numeric',
      hourCycle: 'h23',
    })
  } catch {
    throw new Error(`Unknown timezone: ${tz}`)
  }
  const local = (time: number) => {
    const p = Object.fromEntries(
      formatter.formatToParts(time).map((part) => [part.type, part.value]),
    )
    const dow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday)
    const day = fields[2].has(Number(p.day))
    const week = fields[4].has(dow)
    return {
      wall: Date.UTC(
        Number(p.year),
        Number(p.month) - 1,
        Number(p.day),
        Number(p.hour),
        Number(p.minute),
      ),
      minute: Number(p.minute),
      hour: Number(p.hour),
      dateMatches:
        fields[3].has(Number(p.month)) &&
        (parts[2].startsWith('*') || parts[4].startsWith('*') ? day && week : day || week),
    }
  }
  return { local, fields }
}

/**
 * The schedule the arguments name: exactly one of `cron` (with `tz`), `at` (an ISO time or `in 30m`) or `every` (an
 * interval such as `15m`).
 */
export function scheduleOf(args: KindArgs, now = Date.now()): Schedule {
  const given = (['cron', 'at', 'every'] as const).filter((key) => args[key] !== undefined)
  if (given.length !== 1) throw new Error('Use exactly one of cron, at or every')
  if (args.cron !== undefined) {
    if (typeof args.cron !== 'string' || !args.cron.trim()) throw new Error('Cron is empty')
    const tz =
      typeof args.tz === 'string' && args.tz
        ? args.tz
        : Intl.DateTimeFormat().resolvedOptions().timeZone
    cron(args.cron, tz)
    return { kind: 'cron', expr: args.cron.trim(), tz }
  }
  if (args.at !== undefined) {
    if (typeof args.at !== 'string' || !args.at.trim()) throw new Error('At is empty')
    const text = args.at.trim()
    const time = text.startsWith('in ')
      ? new Date(now + duration(text.slice(3))).toISOString()
      : text
    if (!/^\d{4}-\d\d-\d\dT/.test(time) || !Number.isFinite(Date.parse(time)))
      throw new Error('Use an ISO time such as 2026-12-01T09:00:00Z, or in 30m')
    return { kind: 'at', time: new Date(time).toISOString() }
  }
  const every = args.every
  const ms = typeof every === 'number' ? every : typeof every === 'string' ? duration(every) : NaN
  if (!Number.isFinite(ms) || ms < 1000) throw new Error('Intervals must be at least 1s')
  return { kind: 'every', ms }
}

/**
 * The next fire after `after`. Cron follows cron's rules: a restricted day of month and weekday match either (OR), a
 * local minute that the spring daylight-saving gap skips never fires (it is not shifted), and a wall-clock minute that
 * the autumn hour repeats fires once (`previous`'s wall time). The search stops at eight years, which covers leap-day
 * schedules.
 */
export function nextAt(schedule: Schedule, after: number, previous = after): number {
  if (schedule.kind === 'at') return Date.parse(schedule.time)
  if (schedule.kind === 'every') return after + schedule.ms
  const { local, fields } = cron(schedule.expr, schedule.tz)
  const previousWall = local(previous).wall
  const start = Math.floor(after / 60000) * 60000 + 60000
  let time = start
  while (time <= start + 8 * 366 * 86400000) {
    const p = local(time)
    if (!p.dateMatches) {
      const minutes = 1440 - p.hour * 60 - p.minute
      const target = p.wall + minutes * 60000
      const candidate = time + minutes * 60000
      // Correct the midnight jump for an offset change, without crossing a matching day.
      time = Math.max(time + 60000, candidate + target - local(candidate).wall)
    } else if (!fields[1].has(p.hour)) {
      time += (60 - p.minute) * 60000
    } else if (fields[0].has(p.minute) && p.wall !== previousWall) return time
    else time += 60000
  }
  throw new Error('Cron has no fire within 8 years')
}

export function describeSchedule(schedule: Schedule): string {
  if (schedule.kind === 'at') return `once at ${schedule.time}`
  if (schedule.kind === 'cron') {
    const [minute, hour, day, month, weekday] = schedule.expr.trim().split(/\s+/)
    const clock =
      /^\d+$/.test(minute) && /^\d+$/.test(hour)
        ? `at ${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`
        : minute === '*' && hour === '*'
          ? 'every minute'
          : `at minutes ${minute} of hours ${hour}`
    const days =
      weekday === '1-5'
        ? ' on weekdays'
        : weekday === '*'
          ? ''
          : ` on weekdays ${weekday} (Sunday=0)`
    const dates = day === '*' ? '' : ` on month days ${day}`
    const months = month === '*' ? '' : ` in months ${month}`
    return `${clock}${dates}${dates && days ? ' or' : ''}${days}${months} (${schedule.tz})`
  }
  for (const [unit, ms] of [
    ['day', 86400000],
    ['hour', 3600000],
    ['minute', 60000],
    ['second', 1000],
  ] as const)
    if (schedule.ms % ms === 0) {
      const n = schedule.ms / ms
      return `every ${n} ${unit}${n === 1 ? '' : 's'}`
    }
  return `every ${schedule.ms / 1000} seconds`
}

/** A duration as people say it: `90m`, `2h`, `1d`, `45s`. */
export function durationWords(ms: number) {
  if (ms >= 86_400_000) {
    const days = ms / 86_400_000
    return Number.isInteger(days) ? `${days}d` : `${Math.round(ms / 3_600_000)}h`
  }
  if (ms >= 3_600_000) {
    const hours = ms / 3_600_000
    return Number.isInteger(hours) ? `${hours}h` : `${Math.round(ms / 60_000)}m`
  }
  if (ms >= 60_000) {
    const minutes = ms / 60_000
    return Number.isInteger(minutes) ? `${minutes}m` : `${Math.round(ms / 1000)}s`
  }
  return `${Math.round(ms / 1000)}s`
}

export function describeNext(at: number, now: number): string {
  const seconds = Math.max(0, Math.floor((at - now) / 1000))
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  const relative =
    seconds < 60
      ? `${seconds}s`
      : hours < 1
        ? `${minutes}m`
        : days < 1
          ? `${hours}h${minutes % 60 ? ` ${minutes % 60}m` : ''}`
          : `${days}d${hours % 24 ? ` ${hours % 24}h` : ''}`
  return `next: ${new Date(at).toISOString().slice(0, 19)}Z, in ${relative}`
}
