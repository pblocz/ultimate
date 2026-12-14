/** Watchdog: the failed runs it reported, newest first, for other extensions to summarize. */
import { defineApi } from '@ultimate/shared/extension-api.ts'
import type { ReportedFailure } from './refs.ts'

export interface WatchdogService {
  /** The last 20 reported failures whose run failed at or after `since` (epoch ms), newest first. */
  failures(since: number): Promise<ReportedFailure[]>
}
/** Reported failures; `want` it, since watchdog is optional. */
export const WatchdogApi = defineApi<WatchdogService>()('watchdog')
export type { Failure, ReportedFailure } from './refs.ts'
export { RunFailed } from './refs.ts'
