/** The composer's Send state: whether Send shows and runs, and the label, title and icon it carries. */
import type { ComponentType } from 'react'
import type { ComposerMode } from '../sdk/types.ts'

/** What the composer knows when it draws or runs Send. */
export interface ComposerSendInput {
  /** The chosen mode; undefined in Normal or where a ComposerRedirect owns the composer. */
  mode?: ComposerMode
  /** Whether a redirect or a mode takes the text instead of the conversation. */
  target: boolean
  /** The draft has no text, images or files. */
  empty: boolean
  loading: boolean
  busy: boolean
  /** Why the conversation has no usable model; it blocks only where the draft needs one. */
  modelBlocked?: string
  /** A chosen mode that no provider offers any more. */
  missing?: string
  uploading?: boolean
  sending?: boolean
  reading?: boolean
}

export interface ComposerSendState {
  /** Whether Send shows: an empty Normal draft while a run is busy leaves Stop alone. */
  shown: boolean
  /** Whether pressing Send runs. */
  enabled: boolean
  /** Whether the draft has something to send, with text, images, files or the mode's empty Send. */
  canSend: boolean
  /** Why Send is off, to show beside the composer. */
  blocked?: string
  /** The Send button's accessible label. */
  label: string
  /** The Send button's title. */
  title: string
  /** The Send button's icon; undefined keeps the core arrow. */
  icon?: ComponentType<{ className?: string }>
}

export function composerSend(input: ComposerSendInput): ComposerSendState {
  const { mode, target, empty, loading, busy, modelBlocked, missing, uploading, sending, reading } =
    input
  const blocked = loading
    ? undefined
    : missing
      ? `${missing} is not available here: choose where to send`
      : (mode?.blocked ?? (mode?.ownModel || (empty && mode?.emptySend) ? undefined : modelBlocked))
  const emptySend = empty ? mode?.emptySend : undefined
  const canSend = !empty || emptySend !== undefined
  const label = loading ? 'Loading conversation' : emptySend ? emptySend.label : 'Send'
  const title = loading
    ? 'Loading conversation'
    : uploading
      ? 'Uploading files…'
      : emptySend
        ? emptySend.label
        : busy && !target
          ? 'Steer (Enter)'
          : 'Send (Enter)'
  return {
    shown: !busy || canSend,
    enabled: !loading && canSend && !blocked && !sending && !reading && !uploading,
    canSend,
    ...(blocked ? { blocked } : {}),
    label,
    title,
    ...(emptySend?.icon ? { icon: emptySend.icon } : {}),
  }
}
