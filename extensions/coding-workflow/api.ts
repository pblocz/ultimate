/**
 * Coding workflow: branch settings that other extensions register, the document that records them on a branch, the
 * event of a branch started with them, and the point that names the starter of a branch started without one.
 */
import type { Context } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import { defineDoc } from '@earendil-works/pi-durable'
import type { ConversationId, Tx } from '@earendil-works/pi-durable'
import { defineApi } from '@ultimate/shared/extension-api.ts'

/**
 * One optional branch setting: `branch {settings: {[key]: value}}` and `startBranch` take it. `parse` runs once for
 * each call, before the fork and outside its transaction: it returns the value to record, or throws and the call fails
 * with its message and writes nothing. `apply` runs in the forking transaction after the record; a throw rolls back
 * the whole start. `apply` runs after the fork's first table write, so it can only use documents and `emit`: a table
 * read throws. `parse` can read external state. Put writes to external state in a `host.react` reactor on
 * `BranchStarted`, after the fork commits. Do not make those writes in `parse` or `apply`.
 */
export type BranchSetting = {
  /** The key in `settings`, unique among the registered entries. */
  key: string
  /** What the value means, one line: the `settings` parameter of `branch` shows it as `<key>: <text>`. */
  text: string
  /** Check `value` from the call and return the value to record; throw to refuse it. */
  parse(value: JsonValue, ctx: Context): Promise<JsonValue>
  /** Write to new branch `id`'s documents in its forking transaction, after `parsed` is recorded. */
  apply?(tx: Tx, id: ConversationId, parsed: JsonValue, ctx: Context): Promise<void>
}

export type BranchSettingsService = {
  /**
   * Offer `entry` to every branch start until the returned remover runs. Call it in `host.onOpen` and the remover in
   * `host.onClose`. Throws when its key is already registered. A remover called after `coding-workflow` released its
   * list does nothing.
   */
  register(entry: BranchSetting): () => void
}
/** Register branch settings; `coding-workflow` provides it. `want` it: the extension is optional. */
export const BranchSettings = defineApi<BranchSettingsService>()('coding-workflow.branch-settings')

/** The settings a branch started with, by key, as each entry's `parse` returned them; empty without settings. */
export const BranchSettingsDoc = defineDoc<Record<string, JsonValue>>({
  kind: 'coding-workflow.settings',
  checkpointWhen: () => false,
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({}),
})

export type BranchStarterService = {
  /**
   * The conversation recorded as the starter of a branch that `startBranch` starts without `starter`, or undefined for
   * none. Runs in the forking transaction after its first table write: read only documents, and open no conversation.
   */
  starter(tx: Tx): Promise<number | undefined>
}
/** Name the starter of a branch started without one; `supercoordinator` provides it. `want` it: it is optional. */
export const BranchStarter = defineApi<BranchStarterService>()('coding-workflow.branch-starter')

export { BranchStarted } from './refs.ts'
