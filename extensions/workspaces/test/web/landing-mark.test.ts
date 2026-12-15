import { createElement } from 'react'
import type { EffectCallback, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { WorkspaceIndex } from '@ultimate/ext/workspaces/types.ts'
import { landingMark, newestLandedAt, seenTime, useLandingMark } from '../../landing-mark.tsx'

const state = vi.hoisted(() => ({
  viewport: 'desktop' as 'desktop' | 'phone',
  drawer: false,
  seen: undefined as number | undefined,
  keys: [] as string[],
  index: { queue: [], results: {} } as unknown,
  effects: [] as EffectCallback[],
}))

// The mark's rules are pure; the provider's hooks are read from the sdk state below, without a live store or server.
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: (effect: EffectCallback) => state.effects.push(effect),
}))
vi.mock('@/sdk/client', () => ({}))
vi.mock('@/sdk', async () => ({
  ...(await import('@/sdk/format')),
  ...(await import('cn')),
  api: { action: () => new Promise(() => {}) },
  definePoint: (name: string) => ({ name }),
  events: { emit: () => {} },
  Provided: ({ children }: { children: () => ReactNode }) => children(),
  useConversations: () => [],
  useDocOf: (_conversation: number, ref: { kind: string }) =>
    ref.kind === 'ultimate.workspaces' ? state.index : undefined,
  useExtensionUiState: (key: string, initial: number) => {
    state.keys.push(key)
    return [
      state.seen ?? initial,
      (value: number | ((previous: number) => number)) => {
        state.seen = typeof value === 'function' ? value(state.seen ?? initial) : value
      },
    ]
  },
  useStore: (select: (value: { ui: { open?: { phone?: { sidebar?: boolean } } } }) => unknown) =>
    select({ ui: { open: state.drawer ? { phone: { sidebar: true } } : undefined } }),
  useViewport: () => state.viewport,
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

/** The landing mark the workspaces provider returns, with its effects run as a mount would. */
function mark() {
  const read = vi.fn<(value: string | undefined) => void>()
  function Probe() {
    read(useLandingMark())
    return null
  }
  state.effects.length = 0
  renderToStaticMarkup(createElement(Probe))
  for (const effect of state.effects.splice(0)) effect()
  return read.mock.lastCall![0]
}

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

it('reads the workspaces provider: landing, landed, stored as seen while the phone drawer is open, then clear', () => {
  state.viewport = 'phone'
  state.drawer = false
  state.seen = 0
  state.keys = []
  state.index = { queue: [landingNow], results: results(7_200_000) }
  expect(mark()).toBe('landing')
  expect(state.keys).toContain('landingSeen')

  // The submission landed: a landing since the stored seen time shows the fixed mark.
  state.index = { queue: [], results: results(7_200_000) }
  expect(mark()).toBe('landed')

  // The drawer opened: the newest landing is stored as seen and the mark clears.
  state.drawer = true
  expect(mark()).toBeUndefined()
  expect(state.seen).toBe(7_200_000)

  // Closed again: the seen time is kept, so nothing shows.
  state.drawer = false
  expect(mark()).toBeUndefined()

  // A later landing brings the fixed mark back.
  state.index = { queue: [], results: results(7_200_000, 9_000_000) }
  expect(mark()).toBe('landed')
})
