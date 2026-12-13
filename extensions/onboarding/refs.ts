/**
 * Onboarding in the browser: the first run. Browser-safe.
 */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/** What the first run reads. */
export type OnboardingStatus = {
  /** True until the user finished or skipped the first run. */
  firstRun: boolean
  /** `"onboarding": false` in `~/.ultimate/settings.json`: no first run. */
  off: boolean
}

/** No arguments → the first-run flag, read from the settings and the marker file. */
export const StatusAction = actionRef<null, OnboardingStatus>('onboarding', 'status')
/** No arguments → `{ firstRun: false }`: record that the user finished or skipped the first run. */
export const FirstRunDoneAction = actionRef<null, { firstRun: boolean }>(
  'onboarding',
  'firstRunDone',
)
