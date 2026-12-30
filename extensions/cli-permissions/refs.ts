/**
 * CLI permissions in the browser: the allowances document on conversation 1 and the actions that list the rules and
 * end an allowance. Browser-safe.
 */
import { actionRef, docRef } from '@ultimate/shared/extension-api.ts'

/** A level of a CLI permission rule: allow runs the command, soft needs the user's request, hard needs the user's permission. */
export type CliPermissionLevel = 'allow' | 'soft' | 'hard'

/** One permission-card allowance: a conversation, its pattern or exact command, and when it ends. */
export type Allowance = {
  /** The conversation that asked for it; another conversation is not covered. */
  conversation: number
  /** `once` covers one exact command until it is used or the hour ends; `pattern` covers matching commands for an hour. */
  kind: 'once' | 'pattern'
  /** The normalized exact command for `once`, or the pattern for `pattern`. */
  value: string
  /** When the allowance ends, in milliseconds since the epoch. */
  endsAt: number
  /** For `once`: the call id that used it first; a replay of that call id passes again. */
  usedBy?: string
}

/** The allowances stored in the project-level document on conversation 1. */
export type AllowancesDoc = { allowances: Allowance[] }

/** The allowances document on conversation 1, read live by the Settings section. */
export const AllowancesRef = docRef<AllowancesDoc>('cli-permissions.allowances')

/** One rule row of the Settings section. */
export type ListedRule = {
  pattern: string
  level: CliPermissionLevel
  message?: string
  /** The extension that registered the rule; only the Extensions group sets it. */
  extension?: string
}

/** Which layer the active banned patterns come from. */
export type BannedSource = 'defaults' | 'user' | 'project'

/** What `list` returns: the rules of each source, the banned patterns with their source, the paths and trust. */
export type CliPermissionsList = {
  projectPath: string
  userPath: string
  trusted: boolean
  project: ListedRule[]
  user: ListedRule[]
  extensions: ListedRule[]
  builtIn: ListedRule[]
  banned: { patterns: string[]; source: BannedSource }
}

/** `null` -> the rules of each source, the banned patterns with their source, the file paths and the trust flag. */
export const ListAction = actionRef<null, CliPermissionsList>('cli-permissions', 'list')

/** `{ conversation, value }` -> removes the 1-hour allowance of that conversation and pattern. */
export const EndAction = actionRef<{ conversation: number; value: string }, { ended: boolean }>(
  'cli-permissions',
  'end',
)
