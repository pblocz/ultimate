/** Files in the browser: the action that checks a handle before a download. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

/**
 * `{ handle }` → `{ available }`: whether the file of `handle` still opens, user-only. It opens the file with
 * `Files.open` and closes it at once; a click on a file row checks before it follows the download link.
 */
export const CheckAction = actionRef<{ handle: string }, { available: boolean }>('files', 'check')
