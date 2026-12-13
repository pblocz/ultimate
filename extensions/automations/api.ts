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
   * Register a trigger kind, such as a cron schedule. The registration lasts while the registering extension is
   * installed: call it from `onOpen`, and the returned function removes it early. A duplicate kind throws.
   */
  registerTrigger(kind: string, provider: TriggerProvider): () => void
  /** Register a condition kind, which decides whether a fire runs its action. */
  registerCondition(kind: string, provider: ConditionProvider): () => void
  /** Register an action kind, which does the work of a fire. */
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
