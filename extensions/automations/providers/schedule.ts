/** The schedule trigger: a cron expression, one time, or an interval. */
import { describeSchedule, nextAt, scheduleOf } from '../schedule.ts'
import type { KindArgs, TriggerProvider } from '../types.ts'

export function scheduleTrigger(): TriggerProvider {
  return {
    label: 'On a schedule',
    help: 'A cron expression, one time, or an interval. Overdue fires run once after a restart.',
    fields: [
      {
        name: 'cron',
        label: 'Cron',
        control: 'text',
        placeholder: '0 9 * * 1-5',
        help: 'minute hour day month weekday · Sunday is 0 or 7',
      },
      {
        name: 'tz',
        label: 'Timezone',
        control: 'text',
        inline: true,
        placeholder: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      {
        name: 'at',
        label: 'At',
        control: 'text',
        placeholder: 'in 30m',
        help: 'once: an ISO time with its offset, or a delay such as in 30m',
      },
      {
        name: 'every',
        label: 'Every',
        control: 'text',
        placeholder: '15m',
        help: 'an interval: 30s, 15m, 2h, 1d · at least 1s',
      },
    ],
    // The suggestions above: a click fills the arguments a schedule it names would have.
    presets: [
      { label: 'Every weekday at 9', args: { cron: '0 9 * * 1-5' } },
      { label: 'Every hour', args: { every: '1h' } },
      { label: 'In 30 minutes', args: { at: 'in 30m' } },
    ],
    check(args) {
      const schedule = scheduleOf(args)
      const stored: KindArgs =
        schedule.kind === 'cron'
          ? { cron: schedule.expr, tz: schedule.tz }
          : schedule.kind === 'at'
            ? { at: schedule.time }
            : { every: schedule.ms }
      return stored
    },
    describe: (args) => describeSchedule(scheduleOf(args)),
    next(args, after, previous) {
      const schedule = scheduleOf(args)
      if (schedule.kind === 'at') {
        const time = Date.parse(schedule.time)
        return time > after ? time : undefined
      }
      // A stored interval is milliseconds; reading it back as `every` accepts the number.
      return nextAt(schedule, after, previous)
    },
  }
}
