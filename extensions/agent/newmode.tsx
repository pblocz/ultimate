/**
 * The New mode of a conversation's composer: Send clears the conversation and starts a fresh one, or with the pin
 * toggle on, creates an ordinary chat, pins it as the newest pin and sends the draft to it. With text or images, the
 * fresh conversation opens with them as its first message, submitting empty text for an image-only draft; with an
 * empty draft it opens empty in Normal. It shows where Clear conversation applies and shares that rule with the Clear
 * conversation command.
 */
import { PinIcon, PlusIcon, SquareCheckIcon, SquareIcon } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import {
  api,
  cn,
  getState,
  useComposerMode,
  useConversation,
  useConversations,
  useDocOf,
  useStore,
  useUltimate,
} from '@/sdk'
import type { ComposerMode, ConversationSummary } from '@/sdk'
import { refOf } from '@ultimate/lib/families.ts'
import { FamilyDoc, runsOn, thinkingOf, useFamilies } from '@ultimate/ext/models/ui.tsx'
import type { FamiliesView, ModelTarget } from '@ultimate/ext/models/ui.tsx'
import { usePins } from '@ultimate/ext/sidebar/ui.tsx'
import { ClearConversationAction, StandingDoc } from '@ultimate/ext/subagents/ui.tsx'

/** The New mode's id in the mode switch. */
const newMode = 'agent.new'

/** The state that decides where Clear conversation and New apply. */
export interface ClearScope {
  requested: number | undefined
  conversations: readonly ConversationSummary[]
  /** The standing agents' index on conversation 1; undefined until it streams, when the server decides. */
  standing: Readonly<Record<string, number>> | null | undefined
}

/**
 * Whether Clear conversation applies to `conversationId`: the shown ordinary chat, or the shown current conversation
 * of a standing agent. It never applies to a branch, a thread, conversation 1 or a standing agent's old conversation.
 */
export function clearAvailable(conversationId: number | undefined, scope: ClearScope): boolean {
  if (conversationId === undefined || conversationId === 1 || scope.requested !== conversationId)
    return false
  const summary = scope.conversations.find(({ id }) => id === conversationId)
  if (!summary || summary.parentConversationId !== undefined || summary.ownerTaskId !== undefined)
    return false
  if (summary.label === 'chat') return true
  // An `agent` label stays on a standing agent's old conversation after a clear: only the current one clears.
  // Until the standing index streams, the server decides.
  return (
    summary.label === 'agent' &&
    (scope.standing === undefined || Object.values(scope.standing ?? {}).includes(summary.id))
  )
}

/** The clear scope in the client state now, for the Clear conversation command outside React. */
export function clearScope(): ClearScope {
  const { requested, conversations, docsOf } = getState()
  const standing = docsOf[1]?.[StandingDoc.kind] as
    | Readonly<Record<string, number>>
    | null
    | undefined
  return { requested, conversations, standing }
}

type ThinkingLevel = NonNullable<ModelTarget['thinking']>

/** The New mode's pin toggle and the model choices for the next pinned chat, per conversation; this tab's own. */
interface PinState {
  on: boolean
  family?: string
  thinking?: ThinkingLevel
}
const offPin: PinState = { on: false }
const pinStates = new Map<number, PinState>()
const pinListeners = new Set<() => void>()

function usePinState(conversation: number | undefined) {
  return useSyncExternalStore(
    (listener) => {
      pinListeners.add(listener)
      return () => void pinListeners.delete(listener)
    },
    () => pinStates.get(conversation as number) ?? offPin,
  )
}

function updatePin(conversation: number, change: (state: PinState) => PinState) {
  const previous = pinStates.get(conversation) ?? offPin
  const next = change(previous)
  if (
    next.on === previous.on &&
    next.family === previous.family &&
    next.thinking === previous.thinking
  )
    return
  pinStates.set(conversation, next)
  for (const listener of pinListeners) listener()
}

/** What a pinned Send creates and what the model controls show: the chosen family, or the shown conversation's. */
function resolvePin(
  pin: PinState,
  agent: { model?: { provider: string; modelId: string }; thinkingLevel?: ThinkingLevel },
  recordedFamily: string | null | undefined,
  families: FamiliesView | undefined,
) {
  const thinking = pin.thinking ?? agent.thinkingLevel
  if (pin.family === undefined)
    return { family: recordedFamily ?? null, ref: agent.model, thinking }
  const family = families?.families.find((item) => item.name === pin.family)
  if (!family) return { family: pin.family, ref: agent.model, thinking }
  return {
    family: pin.family,
    ref: refOf(runsOn(family)) ?? agent.model,
    thinking: pin.thinking ?? thinkingOf(family) ?? thinking,
  }
}

/** The create request for the new pinned chat: the family as a preset, or the model when no family names it. */
function createRequest(choice: ReturnType<typeof resolvePin>) {
  return {
    ...(choice.family ? { preset: choice.family } : choice.ref ? { model: choice.ref } : {}),
    ...(choice.thinking ? { thinkingLevel: choice.thinking } : {}),
  }
}

/** The pin checkbox left of the mode switch while New is chosen. */
function PinToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const Icon = on ? SquareCheckIcon : SquareIcon
  return (
    <button
      aria-checked={on}
      aria-label="Start a pinned conversation"
      className={cn(
        'flex h-5 cursor-pointer items-center gap-1 rounded-md px-1.5 transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ring',
        on
          ? 'bg-background text-brand shadow-xs ring-1 ring-brand/40'
          : 'bg-muted/60 text-muted-foreground/70 hover:text-foreground',
      )}
      onClick={onToggle}
      role="checkbox"
      title="Start a pinned conversation (Alt+P)"
      type="button"
    >
      <Icon className="size-2.5" />
      <PinIcon className="size-2.5" />
    </button>
  )
}

/** New: in a composer where Clear conversation applies, beside the other modes. */
export function useNewMode({
  conversation,
}: {
  conversation: number | undefined
  dock: boolean
}): ComposerMode | undefined {
  const requested = useStore((state) => state.requested)
  const conversations = useConversations()
  const standing = useStore(
    (state) =>
      state.docsOf[1]?.[StandingDoc.kind] as Readonly<Record<string, number>> | null | undefined,
  )
  const { switchConversation } = useUltimate()
  const selected = useComposerMode(conversation)
  const pin = usePinState(conversation)
  const { agent } = useConversation()
  const recordedFamily = useDocOf(conversation, FamilyDoc)?.name
  const families = useFamilies()
  const [, setPins] = usePins()
  const active = selected === newMode
  useEffect(() => {
    if (!active && pin.on) updatePin(conversation!, () => offPin)
  })
  if (
    conversation === undefined ||
    !clearAvailable(conversation, { requested, conversations, standing })
  )
    return undefined
  const toggle = () => updatePin(conversation, (state) => (state.on ? offPin : { on: true }))
  return {
    id: newMode,
    label: 'New',
    icon: PlusIcon,
    order: 0,
    control: {
      content: <PinToggle on={pin.on} onToggle={toggle} />,
      key: { code: 'KeyP', altKey: true, toggle },
    },
    placeholder: pin.on
      ? 'Write a first message, or press ↵ to start an empty pinned conversation…'
      : 'Write a first message, or press ↵ to start empty…',
    hint: pin.on ? 'starts a pinned conversation' : 'starts a new conversation',
    emptySend: pin.on
      ? { label: 'Start a pinned conversation', icon: PinIcon }
      : { label: 'Start a new conversation', icon: PlusIcon },
    send: async (text, images) => {
      if (!pin.on) {
        const fresh = await api.action(
          ClearConversationAction,
          { id: conversation },
          { conversationId: conversation },
        )
        if (images.length) await api.submit(text, undefined, fresh, images)
        else if (text) await api.submit(text, undefined, fresh)
        // Open it unless the user went to another conversation while it cleared.
        const state = getState()
        if ((state.view?.conversation.id ?? state.requested) === conversation)
          switchConversation(fresh)
        return
      }
      const choice = resolvePin(pin, agent, recordedFamily, families)
      const { id: fresh } = await api.createConversation(createRequest(choice))
      setPins((previous) => (previous.includes(fresh) ? previous : [...previous, fresh]))
      if (images.length) await api.submit(text, undefined, fresh, images)
      else if (text) await api.submit(text, undefined, fresh)
      updatePin(conversation, () => offPin)
      // Open it unless the user went to another conversation while it was created.
      const state = getState()
      if ((state.view?.conversation.id ?? state.requested) === conversation)
        switchConversation(fresh)
    },
  }
}

/** While the pin toggle is on, the composer's model and thinking controls show and change the new pinned chat's. */
export function useNewTarget(conversation: number | undefined): ModelTarget | undefined {
  const selected = useComposerMode(conversation)
  const pin = usePinState(conversation)
  const { agent } = useConversation()
  const recordedFamily = useDocOf(conversation, FamilyDoc)?.name
  const families = useFamilies()
  if (selected !== newMode || !pin.on) return undefined
  const choice = resolvePin(pin, agent, recordedFamily, families)
  return {
    label: 'the new pinned chat',
    defaultLabel: 'This conversation’s model',
    ...(choice.ref ? { ref: choice.ref } : {}),
    ...(choice.thinking ? { thinking: choice.thinking } : {}),
    family: choice.family,
    chooseFamily: (name) =>
      updatePin(conversation!, (state) => ({ ...state, family: name, thinking: undefined })),
    chooseThinking: (level) =>
      updatePin(conversation!, (state) => ({ ...state, thinking: level })),
  }
}
