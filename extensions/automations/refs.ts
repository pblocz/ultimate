/** Automations in the browser: the list and the dialog's actions, and the two change events. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'
import { defineEvent } from '@ultimate/shared/events.ts'
import type {
  Automation,
  AutomationListItem,
  CreateArgs,
  KindsSummary,
  Run,
  Spec,
} from './types.ts'
export type {
  Automation,
  AutomationListItem,
  CreateArgs,
  Field,
  KindsSummary,
  KindSummary,
  Run,
  Spec,
  Words,
} from './types.ts'

type Id = { id: string }
/** Every automation, with the words its providers give it for the row. */
export const ListAction = actionRef<null, AutomationListItem[]>('automations', 'list')
/** The registered trigger, condition and action kinds, with the fields the dialog draws. */
export const KindsAction = actionRef<null, KindsSummary>('automations', 'kinds')
/** A trigger's arguments → its words and its next fire times, for the dialog's preview. */
export const DescribeAction = actionRef<{ trigger: Spec }, { description: string; next: number[] }>(
  'automations',
  'describe',
)
/** A whole new automation. */
export const CreateAction = actionRef<CreateArgs, Automation>('automations', 'create')
/** Replace the fields it names; a kind that is not given stays. */
export const UpdateAction = actionRef<Id & Partial<CreateArgs>, Automation>('automations', 'update')
/** Stop a trigger and the work of its running commands. */
export const PauseAction = actionRef<Id, Automation>('automations', 'pause')
/** Arm a trigger again. */
export const ResumeAction = actionRef<Id, Automation>('automations', 'resume')
/** Fire now, and return the fire. */
export const RunAction = actionRef<Id, Run>('automations', 'run')
/** Remove the record; its run folders and conversations remain. */
export const DeleteAction = actionRef<Id, Id>('automations', 'delete')
/** The fires kept for an automation, oldest first. */
export const RunsAction = actionRef<Id, Run[]>('automations', 'runs')
/** `{ id, run }` → the tail of the run's `output.log`; empty text while the log is missing. */
export const OutputAction = actionRef<{ id: string; run: string }, string>('automations', 'output')

/** A new automation was recorded. `caller` is the actual conversation, before attribution. */
export const Created = defineEvent<{ id: string; caller?: number }>('automations.created')
/** A trigger fired; `fire` is its count for this automation. */
export const Fired = defineEvent<{ id: string; text: string; fire: number }>('automations.fired')
