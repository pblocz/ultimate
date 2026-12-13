import { useSyncExternalStore } from 'react'
import {
  api,
  definePoint,
  getConversation,
  useConversation,
  useDocOf,
  useModels,
  useStore,
} from '@/sdk'
import type { ModelsResponse, UltimateActions } from '@/sdk'
import { FamilyDoc } from './refs.ts'

export type ModelInfo = ModelsResponse['models'][number]
export type ProviderInfo = ModelsResponse['providers'][number]
export type ThinkingLevel = ModelInfo['thinkingLevels'][number]

/** Dialog ids this extension's overlays read with `useDialog`. */
export const dialogs = {
  picker: 'models.picker',
  login: 'models.login',
} as const
/** The thinking popover of conversation `id`'s toolbar: a thread's has its own, apart from its source's. */
export const thinkingDialog = (id: number | undefined) => `models.thinking.${id}`

/**
 * Settings the model and thinking controls of a conversation's composer show and change instead of the conversation's
 * own, such as those of a branch the composer is about to start. They offer families, not single models.
 */
export interface ModelTarget {
  /** Whose settings they are, for titles: `the new branch`. */
  label: string
  /** The picker's choice that clears the target's choices: `Coordinator default`. */
  defaultLabel: string
  ref?: { provider: string; modelId: string }
  thinking?: ThinkingLevel
  family?: string | null
  loading?: boolean
  /** A family by name, or undefined for the default one. */
  chooseFamily: (name: string | undefined) => void
  chooseThinking: (level: ThinkingLevel) => void
}
/** The target of conversation `id`'s controls while another extension provides one (`coding-workflow`: Branch). */
export const ModelTargetPoint = definePoint<number | undefined, ModelTarget | undefined>(
  'models.target',
)

/** Each conversation's current target, as its toolbar's provider last returned it. */
const targets = new Map<number | undefined, { target: ModelTarget; key: string }>()
const overrideListeners = new Set<() => void>()
export const targetOf = (id: number | undefined) => targets.get(id)?.target
/** Keep `target` for conversation `id`; listeners hear only of changes they show, not of each provider render. */
export function setTarget(id: number | undefined, target: ModelTarget | undefined) {
  const key = JSON.stringify(target ?? null)
  const changed = (targets.get(id)?.key ?? 'null') !== key
  if (target) targets.set(id, { target, key })
  else targets.delete(id)
  if (changed) for (const listener of overrideListeners) listener()
}
function useTargetOf(id: number | undefined) {
  return useSyncExternalStore(
    (listener) => {
      overrideListeners.add(listener)
      return () => void overrideListeners.delete(listener)
    },
    () => targets.get(id)?.key,
  )
    ? targetOf(id)
    : undefined
}

/**
 * The scoped (or shown) conversation's model, thinking and recorded family, or those of `target`, and its id to
 * configure; while another extension targets its controls elsewhere, that target's (`override`).
 */
export function useCurrentModel(target?: number) {
  const own = useConversation()
  const other = useStore(() => (target === undefined ? undefined : getConversation(target)))
  const { id, agent, loading } = other ?? own
  const models = useModels()
  const recorded = useDocOf(id, FamilyDoc)?.name
  const override = useTargetOf(id)
  const ref = override ? override.ref : agent.model
  const model = models?.models.find(
    (candidate) => candidate.provider === ref?.provider && candidate.id === ref.modelId,
  )
  return {
    id,
    ref,
    model,
    thinking: override ? override.thinking : agent.thinkingLevel,
    family: override ? override.family : recorded,
    models,
    loading: loading || !!override?.loading,
    override,
  }
}

/** Run conversation `id` on `model`, picked by id: the same request records it as no preset. */
export async function selectModel(model: ModelInfo, id: number | undefined) {
  await api.configure({ model: { provider: model.provider, modelId: model.id } }, id)
  notePick()
}

/**
 * How many models or families were picked in the picker on this page. Get ready tells the user's pick from its own
 * suggestion by it: picking the model the conversation already runs changes nothing else.
 */
let picks = 0
const pickListeners = new Set<() => void>()
export function notePick() {
  picks++
  for (const listener of pickListeners) listener()
}
export function usePicks() {
  return useSyncExternalStore(
    (listener) => {
      pickListeners.add(listener)
      return () => {
        pickListeners.delete(listener)
      }
    },
    () => picks,
  )
}

/**
 * The conversation the picker configures: the one whose toolbar or shortcut opened it, which is a scoped conversation
 * (a thread in the right panel) rather than the shown one when opened inside its scope. Undefined targets the shown
 * conversation.
 */
let pickerTarget: number | undefined
const targetListeners = new Set<() => void>()
export function usePickerTarget() {
  return useSyncExternalStore(
    (listener) => {
      targetListeners.add(listener)
      return () => {
        targetListeners.delete(listener)
      }
    },
    () => pickerTarget,
  )
}

function setPickerTarget(target: number | undefined) {
  pickerTarget = target
  for (const listener of targetListeners) listener()
}
export function openPicker(actions: Pick<UltimateActions, 'open'> & { conversationId?: number }) {
  setPickerTarget(actions.conversationId)
  actions.open(dialogs.picker)
}
/** Back to the picker after a login, still configuring the conversation the login started from. */
export function reopenPicker(actions: Pick<UltimateActions, 'open'>) {
  actions.open(dialogs.picker)
}

/** The supported level after `current` in Pi's order, wrapping around, as Pi's Shift+Tab does. */
export function nextThinking(current: ThinkingLevel | undefined, model: ModelInfo) {
  const levels = model.thinkingLevels
  return levels[(levels.indexOf(current ?? 'off') + 1) % levels.length]
}

export type LoginSearch = { query: string; exact: boolean }

/** The initial search for the next login dialog. */
let loginSearch: LoginSearch = { query: '', exact: false }
const listeners = new Set<() => void>()
/** The picker supplies search text. Manage alone asks for an exact provider ID. */
export function openLogin(
  actions: Pick<UltimateActions, 'open' | 'close'> & { conversationId?: number },
  query = '',
  { exact = false } = {},
) {
  setPickerTarget(actions.conversationId)
  loginSearch = { query, exact }
  for (const listener of listeners) listener()
  actions.close(dialogs.picker)
  actions.open(dialogs.login)
}
export function useLoginSearch() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => loginSearch,
  )
}

/** 128k, 1M: a context window. */
export function formatWindow(tokens: number) {
  if (tokens >= 1_000_000) return `${+(tokens / 1_000_000).toFixed(1)}M`
  return `${Math.round(tokens / 1000)}k`
}

/** Dollars per million tokens, compact: 0.1, 2, 12.5. */
export const price = (value: number) => (value === 0 ? '0' : String(+value.toFixed(3)))

/** How a provider is configured, for labels: `stored`, `env`, … */
export function authLabel(provider: ProviderInfo | undefined) {
  if (!provider?.status.configured) return undefined
  const { source, label } = provider.status
  if (label) return label
  if (source === 'environment') return 'env'
  if (source === 'models_json_key' || source === 'models_json_command') return 'models.json'
  return source ?? 'configured'
}
