/** The event trigger: an event name an enabled extension declares, with an optional filter on its data. */
import type { EventRecord } from '@ultimate/shared/events.ts'
import type { KindArgs, TriggerProvider } from '../types.ts'
import { text as textOf } from '../types.ts'

/** The filter as the arguments hold it: one level of string, number or boolean values. */
function where(value: unknown): Record<string, string | number | boolean> {
  if (value === undefined) return {}
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('where must be a filter of field: value pairs')
  const filter: Record<string, string | number | boolean> = {}
  for (const [key, item] of Object.entries(value)) {
    if (!['string', 'number', 'boolean'].includes(typeof item))
      throw new Error('where values must be strings, numbers or booleans')
    filter[key] = item as string | number | boolean
  }
  return filter
}

export function eventWords(args: KindArgs) {
  const filter = Object.entries(where(args.where))
  return `on ${textOf(args.name)}${filter.length ? ` where ${filter.map(([key, value]) => `${key}=${value}`).join(', ')}` : ''}`
}

export function eventTrigger(): TriggerProvider {
  return {
    label: 'When an event happens',
    help: 'Every event an enabled extension declares. Add a filter below to match the data.',
    fields: [
      {
        name: 'name',
        label: 'Event',
        control: 'select',
        source: 'events',
        required: true,
        placeholder: 'Pick an event',
      },
      {
        name: 'where',
        label: 'Filter',
        control: 'where',
        help: 'optional: fires only when each field of the event data has this value',
      },
    ],
    check(args) {
      if (typeof args.name !== 'string' || !args.name.trim())
        throw new Error('An event name is required')
      const filter = where(args.where)
      const stored: KindArgs = { name: args.name.trim() }
      if (Object.keys(filter).length) stored.where = filter
      return stored
    },
    describe: (args) => eventWords(args),
    // An event trigger waits for its source, so it has no next time on a clock.
    matches(args, event: EventRecord) {
      if (event.name !== args.name) return false
      const filter = where(args.where)
      return Object.entries(filter).every(
        ([key, value]) => (event.data as Record<string, unknown>)[key] === value,
      )
    },
  }
}
