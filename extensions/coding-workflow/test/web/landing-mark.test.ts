import { expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { WorkspaceIndex } from '@ultimate/ext/workspaces/types.ts'
import { landingMark, newestLandedAt, seenTime } from '../../landing-mark.tsx'

// The mark's rules are pure; only the modules they are imported beside reach a server or a store.
vi.mock('@/sdk/client', () => ({}))
vi.mock('@/sdk', async () => ({
  ...(await import('@/sdk/format')),
  ...(await import('cn')),
  api: { action: () => new Promise(() => {}) },
  definePoint: (name: string) => ({ name }),
  events: { emit: () => {} },
  Provided: ({ children }: { children: () => ReactNode }) => children(),
  useConversations: () => [],
  useDocOf: () => ({}),
  useExtensionUiState: () => [0, () => {}],
  useStore: () => undefined,
  useViewport: () => 'phone',
  useUltimate: () => ({ showSurface: () => {}, switchConversation: () => {} }),
}))

/** A submission landing now for `/repo/src`, whose lander is conversation 9. */
const landingNow = {
  id: 'submission',
  source: '/repo/src',
  state: 'landing',
  steps: [],
} as never
/** Outcomes the index keeps, by submission id. */
const results = (...landedAt: number[]) =>
  Object.fromEntries(
    landedAt.map((at, index) => [
      `landed-${index}`,
      { lander: 9, sha: 'abc1234', outcome: 'landed', landedAt: at, steps: [] },
    ]),
  ) as unknown as WorkspaceIndex['results']

it('marks a landing that runs, a landing since the seen time, else nothing', () => {
  const outcomes = results(7_200_000)
  expect(landingMark({ queue: [landingNow], results: outcomes }, 7_200_000)).toBe('landing')
  expect(landingMark({ queue: [], results: outcomes }, 7_199_999)).toBe('landed')
  expect(landingMark({ queue: [], results: outcomes }, 7_200_000)).toBeUndefined()
})

it('counts a landing as seen while the phone drawer is open, and brings the mark back for one after it closes', () => {
  const first = results(7_200_000)
  // Closed: the first landing waits unseen.
  let seen = seenTime(0, newestLandedAt(first), false)
  expect(seen).toBe(0)
  expect(landingMark({ queue: [], results: first }, seen)).toBe('landed')
  // Open: the newest landing is the seen time, so the mark clears.
  seen = seenTime(seen, newestLandedAt(first), true)
  expect(seen).toBe(7_200_000)
  expect(landingMark({ queue: [], results: first }, seen)).toBeUndefined()
  // Closed again, and nothing new arrived since.
  seen = seenTime(seen, newestLandedAt(first), false)
  expect(landingMark({ queue: [], results: first }, seen)).toBeUndefined()
  // A second landing after the drawer closed brings the fixed mark back.
  const second = results(7_200_000, 9_000_000)
  seen = seenTime(seen, newestLandedAt(second), false)
  expect(landingMark({ queue: [], results: second }, seen)).toBe('landed')
})
