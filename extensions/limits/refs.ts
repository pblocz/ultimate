/** The latest subscription readings for the status line. Browser-safe. */
import { actionRef, docRef } from '@ultimate/shared/extension-api.ts'

export type UsageWindow = {
  id: string
  name: string
  used: number
  resetsAt?: number
  limited?: true
}

export type Reading = {
  at: number
  plan?: string
  windows: UsageWindow[]
  limited?: true
}

export type CodexError =
  | 'Login unavailable'
  | 'Request failed'
  | 'Unexpected response'
  | `HTTP ${number}`

export type LimitsState = {
  claude?: Reading
  codex?: Reading
  codexLogin?: true
  codexError?: CodexError
  codexAskedAt?: number
  codexLoginVersion?: number
}

/** The latest subscription readings on the root conversation. Contains no credentials or account identifiers. */
export const LimitsDoc = docRef<LimitsState>('limits.state')

/** `null` → `null`: try the Claude usage API and save the reading if it is newer. */
export const RefreshClaudeAction = actionRef<null, null>('limits', 'refreshClaude')
