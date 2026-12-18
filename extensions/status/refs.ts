/** Status: one compact read-only summary of this Ultimate, for dashboards that poll it. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

export type Status = {
  /** When this answer was made, epoch ms. */
  at: number
  /** Failed runs Watchdog reported since `since`, newest first, at most 20. Absent while Watchdog is off. */
  failures?: { conversation: number; title: string; at: number; error: string; retried: boolean }[]
  /** Messages waiting on the user's answer; `first` is the oldest. */
  questions: { count: number; first?: { text: string; conversation: number; message: number } }
  /** Conversations running a turn now. */
  busy: number
  /** Every discovered extension; `error` is why its server facet failed to load. */
  extensions: {
    name: string
    source: 'builtin' | 'user' | 'project'
    enabled: boolean
    error?: string
  }[]
}

/** `{ since? }` (epoch ms, default 24 hours ago) → this Ultimate's status. Read-only. */
export const StatusAction = actionRef<{ since?: number }, Status>('status', 'status')
