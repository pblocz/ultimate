/** The rate condition: at most a number of fires in a window. One fire per window is a debounce. */
import { duration, durationWords } from '../schedule.ts'
import type { ConditionProvider, KindArgs } from '../types.ts'

function max(args: KindArgs) {
  const value = args.max
  if (!Number.isInteger(value) || (value as number) < 1)
    throw new Error('max must be a whole number of at least 1')
  return value as number
}

function per(args: KindArgs) {
  const value = args.per
  const ms = typeof value === 'number' ? value : typeof value === 'string' ? duration(value) : NaN
  if (!Number.isFinite(ms) || ms < 1000) throw new Error('per must be a window such as 1h')
  return ms
}

export function rateCondition(): ConditionProvider {
  return {
    label: 'Rate limit',
    help: 'A fire over the limit is recorded as skipped. One fire per window is a debounce.',
    fields: [
      { name: 'max', label: 'at most', control: 'number', required: true, placeholder: '6' },
      {
        name: 'per',
        label: 'fires per',
        control: 'text',
        inline: true,
        required: true,
        placeholder: '1h',
      },
    ],
    check(args) {
      return { max: max(args), per: per(args) }
    },
    describe: (args) =>
      `at most ${max(args)} ${max(args) === 1 ? 'fire' : 'fires'} per ${durationWords(per(args))}`,
    refuse({ args, automation, now }) {
      const window = per(args)
      // A skipped fire started nothing, so it does not use up the limit.
      const fires = automation.runs.filter(
        (run) => run.outcome !== 'skipped' && run.firedAt > now - window,
      ).length
      return fires >= max(args)
        ? `at most ${max(args)} fires per ${durationWords(window)}`
        : undefined
    },
  }
}
