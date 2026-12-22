/**
 * The composer's modes: which one each conversation's composer has chosen, and the modes its providers offer now.
 * A choice is this tab's own and lasts until a send in that mode succeeds or the user chooses again.
 */
import type { ComposerMode } from '../sdk/types.ts'

/** What a composer key event carries for the mode switch. */
export interface ModeKey {
  key: string
  shiftKey: boolean
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  isComposing: boolean
  defaultPrevented: boolean
}

/**
 * Whether a key cycles the composer's mode: a bare Tab nothing else handled, while no autocomplete or mention popup
 * claims it. Shift+Tab stays the thinking level.
 */
export const cyclesMode = (event: ModeKey, popup: boolean) =>
  event.key === 'Tab' &&
  !event.shiftKey &&
  !event.altKey &&
  !event.ctrlKey &&
  !event.metaKey &&
  !event.isComposing &&
  !event.defaultPrevented &&
  !popup

/** The mode after `selected` in Normal, then `ids`, wrapping around; a choice no longer offered moves to Normal. */
export function nextMode(selected: string | undefined, ids: readonly string[]) {
  if (selected === undefined) return ids[0]
  const at = ids.indexOf(selected)
  return at === -1 ? undefined : ids[at + 1]
}

/** Whether a composer editor key event is the mode control's key: its physical key and exactly its modifiers. */
export function modeKeyMatches(
  event: {
    code: string
    altKey: boolean
    ctrlKey: boolean
    metaKey: boolean
    shiftKey: boolean
  },
  key: {
    code: string
    altKey?: boolean
    ctrlKey?: boolean
    metaKey?: boolean
    shiftKey?: boolean
  },
) {
  return (
    event.code === key.code &&
    event.altKey === !!key.altKey &&
    event.ctrlKey === !!key.ctrlKey &&
    event.metaKey === !!key.metaKey &&
    event.shiftKey === !!key.shiftKey
  )
}

/** What the editor reads: the chosen mode while offered, or the label of a chosen one that went away. */
interface ModeView {
  selected?: string
  /** The chosen mode, while a provider offers it. */
  mode?: ComposerMode
  /** The chosen mode's label when no provider offers it now: Send waits for a new choice. */
  missing?: string
  ids: readonly string[]
  sending: boolean
}

type State = {
  selected?: string
  label?: string
  modes: readonly ComposerMode[]
  sending: boolean
  view: ModeView
  key: string
  listeners: Set<() => void>
}

const states = new Map<number | undefined, State>()
const empty: ModeView = { ids: [], sending: false }

function state(conversation: number | undefined) {
  let found = states.get(conversation)
  if (!found) {
    found = { modes: [], sending: false, view: empty, key: '', listeners: new Set() }
    states.set(conversation, found)
  }
  return found
}

/** Recompute the view; listeners hear only of changes the editor shows, not of each provider render. */
function refresh(conversation: number | undefined) {
  const current = state(conversation)
  const mode = current.modes.find((candidate) => candidate.id === current.selected)
  const key = JSON.stringify([
    current.selected,
    current.sending,
    current.modes.map((candidate) => [
      candidate.id,
      candidate.placeholder,
      candidate.hint,
      candidate.blocked,
      candidate.files,
      candidate.ownModel,
      candidate.emptySend?.label,
      candidate.emptySend?.icon ? 1 : 0,
      candidate.control ? (candidate.control.key ?? {}) : null,
    ]),
  ])
  if (key === current.key) return
  current.key = key
  current.view = {
    ids: current.modes.map((candidate) => candidate.id),
    sending: current.sending,
    ...(current.selected === undefined ? {} : { selected: current.selected }),
    ...(mode ? { mode } : {}),
    ...(current.selected !== undefined && !mode
      ? { missing: current.label ?? current.selected }
      : {}),
  }
  for (const listener of current.listeners) listener()
}

export const composerModes = {
  subscribe: (conversation: number | undefined, listener: () => void) => {
    const current = state(conversation)
    current.listeners.add(listener)
    return () => void current.listeners.delete(listener)
  },
  view: (conversation: number | undefined) => states.get(conversation)?.view ?? empty,
  /** The chosen mode as offered now, with its latest `send`. */
  mode: (conversation: number | undefined) => {
    const current = states.get(conversation)
    return current?.modes.find((candidate) => candidate.id === current.selected)
  },
  /** The modes the providers offer now, in switch order. */
  offer: (conversation: number | undefined, modes: readonly ComposerMode[]) => {
    state(conversation).modes = modes.toSorted((a, b) => (a.order ?? 0) - (b.order ?? 0))
    refresh(conversation)
  },
  select: (conversation: number | undefined, id: string | undefined) => {
    const current = state(conversation)
    if (current.sending) return
    current.selected = id
    current.label = current.modes.find((candidate) => candidate.id === id)?.label
    refresh(conversation)
  },
  sending: (conversation: number | undefined, sending: boolean) => {
    state(conversation).sending = sending
    refresh(conversation)
  },
}
