/** The status line's points for other extensions' browser code. */
import { definePoint } from '@/sdk'

/** The shown conversation's workspace for the composer's `Cwd` item. */
export type StatusLineCwdValue = { path: string; branch: string; folder?: string }

/**
 * The priority map of the status line's contributions: contribution id → priority, lower first. A provider adds a new
 * id or overrides a built-in id; a later provider in discovery order wins an id. A contribution with no entry comes
 * after the mapped contributions of its section, in its own `order`.
 */
export const StatusLineLayout = definePoint<null, Readonly<Record<string, number>>>(
  'status-line.layout',
)

/**
 * The workspace of conversation `input` for the composer's `Cwd` item: its path, branch and another repository's
 * folder when known. Without a provider or a value, `Cwd` shows the conversation's cwd and Git branch.
 */
export const StatusLineCwd = definePoint<number, StatusLineCwdValue | undefined>('status-line.cwd')
