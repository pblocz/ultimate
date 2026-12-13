import { useEffect } from 'react'
import { useExtensionUiState, useStore, useViewport } from '@/sdk'
import type { LandingMarkState } from '@/sdk'
import { useWorkspaceIndex } from '@ultimate/ext/workspaces/ui.tsx'
import type { WorkspaceIndex } from '@ultimate/ext/workspaces/types.ts'

/** When the newest landing the index keeps happened, in ms; 0 while it keeps none. */
export const newestLandedAt = (results: WorkspaceIndex['results']) =>
  Math.max(0, ...Object.values(results).map((result) => result.landedAt ?? 0))

/** The mark for the phone's Views button: a landing that runs now, one since `seen`, else none. */
export function landingMark(
  index: Pick<WorkspaceIndex, 'queue' | 'results'>,
  seen: number,
): LandingMarkState | undefined {
  if (index.queue.some((item) => item.state === 'landing')) return 'landing'
  return newestLandedAt(index.results) > seen ? 'landed' : undefined
}

/** The time the user last saw a landing: the newest one, while the phone's sidebar drawer is open. */
export const seenTime = (seen: number, newest: number, drawer: boolean) =>
  drawer && newest > seen ? newest : seen

/**
 * The landing mark of the phone's Views button. While the phone's sidebar drawer is open a landing counts as seen, so
 * the mark clears; a landing that arrives after it closes brings the fixed mark back.
 */
export function useLandingMark(): LandingMarkState | undefined {
  const index = useWorkspaceIndex()
  const phone = useViewport() === 'phone'
  const drawer = useStore((state) => phone && state.ui.open?.phone?.sidebar === true)
  const [seen, setSeen] = useExtensionUiState('landingSeen', 0)
  const newest = newestLandedAt(index.results)
  const seenNow = seenTime(seen, newest, drawer)
  useEffect(() => {
    if (seenNow !== seen) setSeen(seenNow)
  }, [seen, seenNow, setSeen])
  return landingMark(index, seenNow)
}
