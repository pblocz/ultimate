import type { JsonValue } from '@earendil-works/chord/json'
import type { Context } from '@earendil-works/chord/context'
import type { ConversationId, TaskId, Tx } from '@earendil-works/pi-durable'
import type { EventRecord } from '@ultimate/shared/events.ts'

/** The arguments of a trigger, a condition or an action: flat fields beside its `kind`. */
export type KindArgs = Record<string, JsonValue>
/** A kind and its arguments, as the record stores it and the tool takes it. */
export type Spec = KindArgs & { kind: string }

/** One fire of an automation. */
export type Run = {
  id: string
  firedAt: number
  finishedAt?: number
  outcome: 'running' | 'done' | 'failed' | 'skipped'
  /** Why the fire was skipped or failed, or what its action reported. */
  reason?: string
  /** The last lines of the work's output: a command's output, or a conversation run's answer. */
  output?: string
  /** A command's exit code; null when a signal ended it. */
  exitCode?: number | null
  /** The conversation this fire started, when its action starts one. */
  conversationId?: ConversationId
}

/** One durable automation: a trigger, an optional condition and an action, then the fires it made. */
export type Automation = {
  id: string
  name: string
  enabled: boolean
  createdAt: number
  updatedAt: number
  /** The caller's idempotency key: a create with a key that exists returns that automation instead. */
  key?: string
  trigger: Spec
  condition?: Spec
  action: Spec
  /** The newest event id when the trigger armed: an event before it never fires this automation. */
  sinceEvent?: number
  fires: number
  lastFireAt?: number
  nextAt?: number
  /** The task that waits for `nextAt`. */
  scheduler?: TaskId
  /** The last 50 fires, oldest first. */
  runs: Run[]
}
/** A record with the words its providers give it for the row, and the kind that is not registered, if any. */
export type AutomationListItem = Automation & { words: Words; missing?: string }
/** How an automation reads in one line: its trigger, its condition and its action, in words. */
export type Words = { trigger: string; condition?: string; action: string }

/**
 * One field the dialog draws for a kind. A provider names its arguments here, and the dialog renders the controls from
 * this list, so a provider from another extension needs no browser code.
 */
export type Field = {
  name: string
  label: string
  control: 'text' | 'number' | 'textarea' | 'select' | 'list' | 'where'
  /** `select`: the values to choose. */
  options?: { value: string; label: string }[]
  /** `select`: a list the engine fills, today the events that enabled extensions declare. */
  source?: 'events'
  placeholder?: string
  /** One line under the control. */
  help?: string
  /** The control shares its row with the field before it, as in `at most 6 fires per 1h`. */
  inline?: boolean
  required?: boolean
}
/** A registered kind as the dialog lists it: its words and the fields to fill. */
export type KindSummary = {
  kind: string
  label: string
  help: string
  fields: Field[]
  presets?: { label: string; args: KindArgs }[]
  /** A trigger that fires on a time: the dialog previews its next fires. */
  hasNext?: boolean
}
/** Every registered kind, by group. */
export type KindsSummary = {
  triggers: KindSummary[]
  conditions: KindSummary[]
  actions: KindSummary[]
}

/** What a trigger waits on and when it fires. The engine owns the record, the run and the timer. */
export type TriggerProvider = {
  /** How the dialog and the selector name it. */
  label: string
  /** One line of help for the dialog. */
  help: string
  /** The fields the dialog draws for it. */
  fields: Field[]
  /** Suggestions the dialog offers above the fields; a click fills these arguments. */
  presets?: { label: string; args: KindArgs }[]
  /** Check arguments from the tool or the dialog, and return what is stored; throw a readable message. */
  check(args: KindArgs): KindArgs
  /** The row's words, such as `every weekday at 09:00`. */
  describe(args: KindArgs): string
  /**
   * The next fire after `after` and `previous`, or undefined when it has no further fire. A trigger without `next`
   * waits for a source and is never armed on a clock.
   */
  next?(args: KindArgs, after: number, previous?: number): number | undefined
  /** Whether `event` is this trigger's fire. A provider of `matches` has its `sinceEvent` set when it arms. */
  matches?(args: KindArgs, event: EventRecord): boolean
  /** Checks that need no transaction, such as an event name an enabled extension declares; throw to refuse. */
  verify?(args: KindArgs): Promise<void>
}

/** What decides whether a fire runs its action. */
export type ConditionProvider = {
  label: string
  help: string
  fields: Field[]
  check(args: KindArgs): KindArgs
  describe(args: KindArgs): string
  /** Checks that need no transaction; throw to refuse. */
  verify?(args: KindArgs): Promise<void>
  /** The reason this fire is skipped; undefined runs it. */
  refuse?(context: { args: KindArgs; automation: Automation; now: number }): string | undefined
}

/** What a fire does. */
export type ActionProvider = {
  label: string
  help: string
  fields: Field[]
  check(args: KindArgs): KindArgs
  describe(args: KindArgs): string
  /** Checks that need no transaction, such as a conversation that exists; throw to refuse. */
  verify?(args: KindArgs): Promise<void>
  /** Do one fire's work. A patch settles the run now; `settle` settles it when the work ends later. */
  fire(context: FireContext): Promise<RunPatch | undefined>
  /** Stop a run still going, whether this server started it or adopted it; pause and delete call it. Absent leaves the work alone. */
  stop?(context: Work): Promise<void>
  /**
   * Adopt or settle a run a restart left. Return a patch to settle it now, or undefined to leave it running and settle
   * it later when its work ends. Called once at open.
   */
  recover?(context: Work): Promise<RunPatch | undefined>
}

/** A provider's view of one run: the arguments of its kind, the record and the run. */
export type Work = { args: KindArgs; automation: Automation; run: Run }

/** What a finished or interrupted run records. */
export type RunPatch = Partial<
  Pick<Run, 'outcome' | 'reason' | 'output' | 'exitCode' | 'conversationId'>
>

/** One fire, as its action sees it. */
export type FireContext = Work & {
  tx: Tx
  /** The context of the work that fires: a tool call, a task or a reactor. */
  ctx: Context
  /** The text of the fire: an event's summary, or empty. */
  text: string
  /** Settle the run when its work ends later; it commits on its own. */
  settle: (patch: RunPatch) => Promise<void>
  /** Run an outside effect once the fire commits; nothing runs when it rolls back. */
  after: (work: () => Promise<void>) => void
}

/** What the tool and the service take to create an automation; `condition: null` removes one on update. */
export type CreateArgs = {
  name: string
  trigger: Spec
  condition?: Spec | null
  action: Spec
  key?: string
}
/** One tool call: the operation, and the fields the operation takes. */
export type Args = Partial<CreateArgs> & { operation: string; id?: string }
/** A stored argument as text: a string as it is, a number or boolean as its JSON form, else ''. */
export function text(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}
/** A standing agent's name as a wake target: `@ultimate`. */
export const STANDING = /^@[a-zA-Z0-9_-]+$/
/** A conversation as a wake target: `#12` or `12`. */
export const CONVERSATION = /^#?[1-9]\d*$/
/** The label of the conversations an automation starts. */
export const RunLabel = 'automation'
/** How many fires one automation keeps. */
export const KEPT_RUNS = 50
