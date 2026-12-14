/** Watchdog failure cards: the failed conversation, error, last step and retry outcome, and the event that reports one. */
import { defineEvent } from '@ultimate/shared/events.ts'

export type Failure = {
  conversation: number
  title: string
  error: string
  step: string
  hint?: string
  retried: boolean
  /** How many automatic continuations ran before this report, when more than one. */
  retries?: number
}

/** A reported failure and when its run failed (epoch ms). */
export type ReportedFailure = Failure & { at: number }

/**
 * A run watchdog reported as failed. Every report emits one in the commit that records it, also when no conversation was
 * told, so the Inbox lists the failed run itself.
 */
export const RunFailed = defineEvent<ReportedFailure>('watchdog.run-failed')
