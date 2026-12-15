/**
 * The sidebar's Landed list reads the project's landings from `workspaces` and reads them again when a landing's note
 * arrives. Rendered without a commit phase, the hook's effects and refs run explicitly, as the other web tests do.
 */
import { createElement } from 'react'
import type { EffectCallback } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Landing } from '@ultimate/ext/workspaces/types.ts'
import type { ReadState } from '@/sdk/reads'
import { useLandings } from '../../landed.tsx'

const state = vi.hoisted(() => ({
  /** The id of the newest landing-note event: a new one is a landing the list must read again. */
  noted: 1 as number | undefined,
  /** What the read answers: the landings of the newest answer. */
  rows: [] as { entry: number; sha: string; commits: number; compare?: string }[],
  effects: [] as EffectCallback[],
  releases: [] as (() => void)[],
  refs: [] as { current: unknown }[],
  nextRef: 0,
  asked: [] as unknown[][],
  /** The events the list watches: `{ events, limit }`. */
  watched: [] as { events?: { name: string }[]; limit?: number }[],
  /** The answers the next refetches receive, oldest first: a read publishes them as it asks. */
  answers: [] as { entry: number; sha: string; commits: number; compare?: string }[][],
  refetches: 0,
}))
const read = {
  get: (): ReadState => ({ data: state.rows, loading: false, settled: true }),
  subscribe: () => () => {},
  use: () => () => {},
  refetch: async () => {
    state.refetches++
    const answer = state.answers.shift()
    if (answer) state.rows = answer
  },
  repoll: () => {},
}

// Server rendering has no commit phase: run the hook's effects explicitly and keep its refs across renders.
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
  useEffect: (effect: EffectCallback) => state.effects.push(effect),
  useRef: (initial: unknown) => (state.refs[state.nextRef++] ??= { current: initial }),
}))
vi.mock('@/sdk/client', () => ({
  reads: {
    get: (...args: unknown[]) => {
      state.asked.push(args)
      return read
    },
  },
}))
vi.mock('@/sdk', async () => ({
  ...(await import('@/sdk/format')),
  ...(await import('cn')),
  events: { emit: () => {} },
  definePoint: () => () => null,
  useEvents: (options?: { events?: { name: string }[]; limit?: number }) => {
    state.watched.push(options ?? {})
    return state.noted === undefined ? undefined : [{ id: state.noted }]
  },
  useUltimate: () => ({ showSurface: () => {}, switchConversation: () => {} }),
  useUiState: () => [undefined, () => {}],
  useDocOf: () => undefined,
  useConversations: () => [],
}))

/** One landing of the project, as `workspaces` `landings` lists it. */
const landing = (sha: string, compare: string): Landing => ({
  type: 'landed',
  entry: sha.length,
  at: 1_000,
  sha,
  commits: 1,
  compare,
})

/** Render `useLandings()` and run the effects it registers, as a mount or an update would. */
function landings() {
  const seen: Landing[][] = []
  function Probe() {
    seen.push(useLandings())
    return null
  }
  state.nextRef = 0
  for (const release of state.releases.splice(0)) release()
  renderToStaticMarkup(createElement(Probe))
  for (const effect of state.effects.splice(0)) {
    const release = effect()
    if (release) state.releases.push(release)
  }
  return seen.at(-1)!
}

beforeEach(() => {
  state.noted = 1
  state.rows = []
  state.asked = []
  state.watched = []
  state.answers = []
  state.refetches = 0
  state.refs = []
})

it('reads the workspaces landings, and reads them again when a landing note arrives', async () => {
  state.rows = [landing('aaaaaaa', 'https://diffshub.com/acme/widgets/compare/z0...aaaaaaa')]
  state.noted = undefined
  // Before a landing note reached the project, the list reads the landings and watches the noted event.
  expect(landings()).toEqual(state.rows)
  expect(state.watched[0]).toMatchObject({
    events: [expect.objectContaining({ name: 'workspaces.landing-noted' })],
    limit: 1,
  })

  state.noted = 1
  // The note of a landing arrives: the list reads the landings again, once for that event.
  expect(landings()).toEqual(state.rows)
  expect(state.refetches).toBe(1)
  expect(state.asked[0]).toEqual(['workspaces', 'landings', { limit: 20 }])
  // A mount shows the known landing with its compare link, read from the workspaces' landings action.
  expect(landings()).toEqual(state.rows)
  // The same event read again asks nothing.
  expect(state.refetches).toBe(1)

  // A second landing's note arrives: the list reads the landings again, and the read publishes the newer one first.
  state.answers = [
    [
      landing('bbbbbbb', 'https://diffshub.com/acme/widgets/compare/aaaaaaa...bbbbbbb'),
      landing('aaaaaaa', 'https://diffshub.com/acme/widgets/compare/z0...aaaaaaa'),
    ],
  ]
  state.noted = 2
  // The note arrives: the render asks the read again, and the next render shows what it published.
  landings()
  expect(state.refetches).toBe(2)
  expect(landings()).toHaveLength(2)
  expect(state.asked[0]).toEqual(['workspaces', 'landings', { limit: 20 }])
  expect(landings().map((row) => row.compare)).toEqual([
    'https://diffshub.com/acme/widgets/compare/aaaaaaa...bbbbbbb',
    'https://diffshub.com/acme/widgets/compare/z0...aaaaaaa',
  ])
})
