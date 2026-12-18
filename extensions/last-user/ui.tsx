/**
 * The top strip's contract for other extensions' browser code: the point through which `workspaces` and `automations`
 * say what the strip shows for an input entry they own.
 */
import type { ReactNode } from 'react'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { definePoint } from '@/sdk'

/** What the strip shows for an input entry one extension owns. */
export type InputLine = {
  /** The one-line label before the text: the lander's word or an automation's name. */
  label: ReactNode
  /** The one-line text, cut with an ellipsis in the strip and kept whole in the button's title. */
  text: string
  /** The tint of the row, as its source card fills it. */
  fill: string
  /** The hairline edge of the row. */
  edge: string
  /** The colour of the label and the icon. */
  tone: string
  /** The icon or dot before the label. */
  icon: ReactNode
}

/**
 * What the top strip shows for an input entry an optional extension owns: `workspaces` the lander report and
 * `automations` an automation fire. Undefined, or no provider installed, keeps the neutral `system` row.
 */
export const InputSummary = definePoint<EntryRecord, InputLine | undefined>(
  'last-user.input-summary',
)
