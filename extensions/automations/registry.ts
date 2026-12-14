/** The registry of trigger, condition and action kinds, and the lookup the engine does through it. */
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type {
  ActionProvider,
  ConditionProvider,
  Field,
  KindArgs,
  KindSummary,
  KindsSummary,
  TriggerProvider,
} from './types.ts'

export type Kinds = {
  triggers: Map<string, TriggerProvider>
  conditions: Map<string, ConditionProvider>
  actions: Map<string, ActionProvider>
  /**
   * Run after a registration or a removal. The engine arms stored records again, so a record whose kind arrived later
   * fires again.
   */
  changed?: () => void
}

/**
 * The registered kinds, in a host resource so a reload of this extension keeps the kinds that other extensions
 * registered. Each load registers its own kinds in `onOpen` and removes them in `onClose`. Releasing the harness
 * empties them: on reacquire, each extension's `onOpen` registers again, as the landing gates of `workspaces` do.
 */
export const kindsOf = (host: Pick<ExtensionHost, 'resource'>) =>
  host.resource<Kinds>('automations.kinds', () => ({
    triggers: new Map(),
    conditions: new Map(),
    actions: new Map(),
  }))

/** The registration point of the automations service. */
export function kindsService(host: Pick<ExtensionHost, 'resource' | 'onRelease'>) {
  const kinds = kindsOf(host)
  host.onRelease(async () => {
    kinds.triggers.clear()
    kinds.conditions.clear()
    kinds.actions.clear()
  })
  function add<T>(map: Map<string, T>, group: string, kind: string, provider: T) {
    if (!kind.trim()) throw new Error(`Expected a ${group} kind`)
    if (map.has(kind)) throw new Error(`${group} ${kind} is already registered`)
    map.set(kind, provider)
    kinds.changed?.()
    // Only this registration: after a release cleared the map, the kind may belong to a newer one.
    return () => {
      if (map.get(kind) !== provider) return
      map.delete(kind)
      kinds.changed?.()
    }
  }
  return {
    registerTrigger: (kind: string, provider: TriggerProvider) =>
      add(kinds.triggers, 'Trigger', kind, provider),
    registerCondition: (kind: string, provider: ConditionProvider) =>
      add(kinds.conditions, 'Condition', kind, provider),
    registerAction: (kind: string, provider: ActionProvider) =>
      add(kinds.actions, 'Action', kind, provider),
  }
}

export function triggerOf(kinds: Kinds, kind: string): TriggerProvider {
  const found = kinds.triggers.get(kind)
  if (!found) throw new Error(`Unknown trigger: ${kind}`)
  return found
}
export function conditionOf(kinds: Kinds, kind: string): ConditionProvider {
  const found = kinds.conditions.get(kind)
  if (!found) throw new Error(`Unknown condition: ${kind}`)
  return found
}
export function actionOf(kinds: Kinds, kind: string): ActionProvider {
  const found = kinds.actions.get(kind)
  if (!found) throw new Error(`Unknown action: ${kind}`)
  return found
}
/** Whether every kind of `automation` is registered: one that is not never fires. */
export function missingKind(
  kinds: Kinds,
  automation: { trigger: { kind: string }; condition?: { kind: string }; action: { kind: string } },
): string | undefined {
  if (!kinds.triggers.has(automation.trigger.kind)) return `trigger ${automation.trigger.kind}`
  if (automation.condition && !kinds.conditions.has(automation.condition.kind))
    return `condition ${automation.condition.kind}`
  if (!kinds.actions.has(automation.action.kind)) return `action ${automation.action.kind}`
  return undefined
}

/** The events the enabled extensions declare, as a selector offers them. */
export function declaredEvents(host: Pick<ExtensionHost, 'extensions'>) {
  return host
    .extensions()
    .filter((extension) => extension.enabled)
    .flatMap((extension) =>
      extension.events.map((name) => ({ value: name, label: name, from: extension.name })),
    )
    .toSorted((a, b) => a.value.localeCompare(b.value))
}

/** One line's words for a record whose kind is not registered: the kind itself. */
export function wordsFor(
  kinds: Kinds,
  automation: { trigger: { kind: string }; condition?: { kind: string }; action: { kind: string } },
): { trigger: string; condition?: string; action: string } {
  const words = (group: 'triggers' | 'conditions' | 'actions', spec: { kind: string }) => {
    const provider = kinds[group].get(spec.kind) as
      | { describe(args: Record<string, unknown>): string }
      | undefined
    return provider ? provider.describe(spec) : spec.kind
  }
  return {
    trigger: words('triggers', automation.trigger),
    ...(automation.condition ? { condition: words('conditions', automation.condition) } : {}),
    action: words('actions', automation.action),
  }
}

/** One kind's summary, with the options the engine fills in. */
function summary(
  kind: string,
  provider: {
    label: string
    help: string
    fields: Field[]
    presets?: { label: string; args: KindArgs }[]
  },
  fill: (fields: Field[]) => Field[],
  extra: Partial<KindSummary> = {},
): KindSummary {
  return {
    kind,
    label: provider.label,
    help: provider.help,
    fields: fill(provider.fields),
    ...(provider.presets ? { presets: provider.presets } : {}),
    ...extra,
  }
}

/** Every registered kind with its fields, with the engine's options filled in. */
export function summaries(host: Pick<ExtensionHost, 'extensions'>, kinds: Kinds): KindsSummary {
  const events = declaredEvents(host)
  const fill = (fields: Field[]) =>
    fields.map((field) => (field.source === 'events' ? { ...field, options: events } : field))
  return {
    triggers: [...kinds.triggers].map(([kind, provider]) =>
      summary(kind, provider, fill, { hasNext: !!provider.next }),
    ),
    conditions: [...kinds.conditions].map(([kind, provider]) => summary(kind, provider, fill)),
    actions: [...kinds.actions].map(([kind, provider]) => summary(kind, provider, fill)),
  }
}
