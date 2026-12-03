/**
 * The Branch mode of @ultimate's composer: Enter starts a coordinator branch with the draft as the user's first input
 * and opens it, without @ultimate's turn. While it is chosen, the composer's model and thinking controls show what the
 * branch would run on and change it for this draft only.
 */
import { GitBranchPlusIcon } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { api, getState, useAction, useComposerMode, useModels, useUltimate } from '@/sdk'
import type { ComposerMode } from '@/sdk'
import type { ModelTarget } from '@ultimate/ext/models/ui.tsx'
import { useCoordinator } from '@ultimate/ext/subagents/ui.tsx'
import { BranchDefaultsAction, StartBranchAction } from './refs.ts'
import type { BranchSettings } from './refs.ts'

export const branchMode = 'coding-workflow.branch'

/** The family and thinking level chosen for the next branch of each conversation's composer; this tab's own. */
const chosen = new Map<number, BranchSettings>()
const listeners = new Set<() => void>()
const none: BranchSettings = {}
function choose(conversation: number, settings: BranchSettings) {
  if (Object.keys(settings).length) chosen.set(conversation, settings)
  else chosen.delete(conversation)
  for (const listener of listeners) listener()
}
function useChosen(conversation: number | undefined) {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    () => (conversation === undefined ? none : (chosen.get(conversation) ?? none)),
  )
}

/** What a branch started now would run on, read while Branch is chosen. */
function useDefaults(conversation: number | undefined, on: boolean) {
  const settings = useChosen(conversation)
  return { settings, defaults: useAction(BranchDefaultsAction, settings, { enabled: on }) }
}

/** Branch, in @ultimate's own composer only. */
export function useBranchMode({
  conversation,
  dock,
}: {
  conversation: number | undefined
  dock: boolean
}): ComposerMode | undefined {
  const coordinator = useCoordinator()
  const on = useComposerMode(conversation) === branchMode
  const { settings, defaults } = useDefaults(conversation, on)
  const models = useModels()
  const { switchConversation } = useUltimate()
  if (conversation === undefined || conversation !== coordinator?.id || dock) return undefined
  const ref = defaults.data?.model
  const model = models?.models.find(
    (candidate) => candidate.provider === ref?.provider && candidate.id === ref.modelId,
  )
  const blocked = !on
    ? undefined
    : defaults.data?.error
      ? defaults.data.error
      : !defaults.data
        ? 'Reading the coordinator’s settings…'
        : !ref
          ? 'No model for the branch: pick a model family'
          : models && !model?.available
            ? `${ref.provider}/${ref.modelId} is not available. Log in to ${ref.provider}.`
            : undefined
  return {
    id: branchMode,
    label: 'Branch',
    icon: GitBranchPlusIcon,
    order: 20,
    placeholder: 'Describe the work: a new branch starts with it, in its own checkout…',
    hint: 'starts a branch',
    ownModel: true,
    ...(blocked ? { blocked } : {}),
    send: async (text) => {
      const { id } = await api.action(
        StartBranchAction,
        { text, ...settings },
        { conversationId: conversation },
      )
      choose(conversation, {})
      // Open it unless the user went to another conversation while it started.
      const state = getState()
      if ((state.view?.conversation.id ?? state.requested) === conversation) switchConversation(id)
    },
  }
}

/** While Branch is chosen, the composer's model and thinking controls show and change the branch's. */
export function useBranchTarget(conversation: number | undefined): ModelTarget | undefined {
  const on = useComposerMode(conversation) === branchMode
  const { settings, defaults } = useDefaults(conversation, on)
  if (!on || conversation === undefined) return undefined
  const data = defaults.data
  return {
    label: 'the new branch',
    defaultLabel: 'Coordinator default',
    ...(data?.model ? { ref: data.model } : {}),
    ...(data?.thinkingLevel ? { thinking: data.thinkingLevel as ModelTarget['thinking'] } : {}),
    family: data?.family ?? null,
    loading: !data,
    // Another family brings its own thinking level, which the user can change again.
    chooseFamily: (family) => choose(conversation, family ? { family } : {}),
    chooseThinking: (thinkingLevel) => choose(conversation, { ...settings, thinkingLevel }),
  }
}
