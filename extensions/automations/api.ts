/** Automations: a durable trigger, an optional condition and an action, extended with kinds by any extension. */
import type { Tx } from '@earendil-works/pi-durable'
import { defineApi } from '@ultimate/shared/extension-api.ts'
import type {
  ActionProvider,
  Automation,
  AutomationListItem,
  ConditionProvider,
  CreateArgs,
  TriggerProvider,
} from './types.ts'
export type AutomationsService = {
  /** Create an automation as the tool's create does. Commits. */
  create(args: CreateArgs): Promise<Automation>
  /** Delete a record, retiring its scheduler and stopping its running commands. Commits. */
  delete(id: string): Promise<void>
  /** Resume a trigger from its current settings and arguments. Commits; call outside transactions. */
  resume(id: string): Promise<AutomationListItem>
  /** Pause a trigger, retiring its scheduler and stopping its running commands. Commits. */
  pause(id: string): Promise<AutomationListItem>
  /** Fire now. Commits. */
  run(id: string): Promise<AutomationListItem>
  /** The record with its row words. */
  status(id: string): Promise<AutomationListItem>
  /**
   * Register a trigger kind, such as a cron schedule. Call it in `onOpen`, and call the returned function in
   * `onClose`: the registry outlives a reload of this extension, so the cleanup permits the next load to register the
   * kind again with the new provider. Without cleanup the old provider stays registered, and the next registration
   * throws. A harness release empties the registry, and each extension registers its kinds again in `onOpen`. A
   * duplicate kind throws. The built-in names `schedule`, `event`, `rate`, `wake`, `conversation`, `codemode` and
   * `script` are reserved for this extension in their groups: its open replaces any provider of the same group under
   * them.
   */
  registerTrigger(kind: string, provider: TriggerProvider): () => void
  /** Register a condition kind, which decides whether a fire runs its action. It has the lifetime of a trigger kind. */
  registerCondition(kind: string, provider: ConditionProvider): () => void
  /** Register an action kind, which does the work of a fire. It has the lifetime of a trigger kind. */
  registerAction(kind: string, provider: ActionProvider): () => void
  /**
   * The record of `id` as `tx` sees it, a plain copy, or undefined once deleted: for a check (enabled) that must hold
   * in the same transaction as the effect it allows.
   */
  read(tx: Tx, id: string): Promise<Automation | undefined>
}
/** Optional automation service. */
export const AutomationsApi = defineApi<AutomationsService>()('automations')
export { Created, Fired } from './refs.ts'
