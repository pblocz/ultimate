/** Branch settings: the entries other extensions register, and their parse, record and event in a branch start. */
import type { Context } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import type { ConversationId, Tx } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { BranchSettingsDoc, BranchStarted } from './api.ts'
import type { BranchSetting, BranchSettingsService } from './api.ts'

/** The settings of a call or an action, by key. */
export type Settings = Record<string, JsonValue>

/** The registered entries, in a host resource: a reload of this extension keeps them. */
const entriesOf = (host: Pick<ExtensionHost, 'resource'>) =>
  host.resource('coding-workflow.branch-settings', () => new Map<string, BranchSetting>())

const unknown = (key: string) => new Error(`Unknown branch setting: ${key}`)

/**
 * The registration point. Releasing the harness empties the list: on reacquire, each extension's `onOpen` registers
 * again.
 */
export function settingsService(
  host: Pick<ExtensionHost, 'resource' | 'onRelease'>,
): BranchSettingsService {
  const entries = entriesOf(host)
  host.onRelease(async () => entries.clear())
  return {
    register(entry) {
      if (entries.has(entry.key))
        throw new Error(`Branch setting ${entry.key} is already registered`)
      entries.set(entry.key, entry)
      // Only this entry: after a release cleared the list, its key may belong to a newer registration.
      return () => {
        if (entries.get(entry.key) === entry) entries.delete(entry.key)
      }
    },
  }
}

/** The `settings` parameter's description: one `<key>: <text>` line for each registered entry. */
export function describeSettings(host: Pick<ExtensionHost, 'resource'>) {
  const entries = [...entriesOf(host).values()]
  if (!entries.length) return 'No branch settings are available.'
  return `Optional values that extensions record on the branch, by key:\n${entries.map((entry) => `${entry.key}: ${entry.text}`).join('\n')}`
}

/** Each value of `given` through its entry's `parse`, before the fork; a key that no extension registered fails. */
export async function parseSettings(
  host: Pick<ExtensionHost, 'resource'>,
  given: Settings,
  ctx: Context,
): Promise<Settings> {
  const entries = entriesOf(host)
  for (const key of Object.keys(given)) if (!entries.has(key)) throw unknown(key)
  const parsed: Settings = {}
  for (const [key, value] of Object.entries(given))
    parsed[key] = await entries.get(key)!.parse(value, ctx)
  return parsed
}

/**
 * In new branch `id`'s forking transaction: record `parsed`, call each entry's `apply`, and emit `BranchStarted`. An
 * entry removed since its `parse` fails the start, and the transaction rolls back.
 */
export async function recordSettings(
  host: Pick<ExtensionHost, 'resource' | 'emit'>,
  tx: Tx,
  id: ConversationId,
  parsed: Settings,
  ctx: Context,
) {
  const entries = entriesOf(host)
  const keys = Object.keys(parsed)
  for (const key of keys) if (!entries.has(key)) throw unknown(key)
  Object.assign(await tx.doc(BranchSettingsDoc, id), parsed)
  for (const key of keys) await entries.get(key)!.apply?.(tx, id, parsed[key], ctx)
  await host.emit(tx, BranchStarted, { branch: id, settings: parsed })
}

/** The settings of a start as its result names them: `<key> <raw input>`, a string as it is, other values as JSON. */
export const settingsText = (given: Settings) =>
  Object.entries(given)
    .map(([key, value]) => `${key} ${typeof value === 'string' ? value : JSON.stringify(value)}`)
    .join(', ')
