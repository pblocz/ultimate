import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { OverviewRow } from '@ultimate/ext/conversations/types.ts'

type Slot =
  | { value: unknown; set?: (next: unknown) => void }
  | { current: unknown }
  | { deps: unknown[] | undefined }

const h = vi.hoisted(() => ({
  cursor: 0,
  slots: [] as unknown[],
  pending: [] as { index: number; fn: () => void | (() => void); deps: unknown[] | undefined }[],
  cleanups: new Map<number, () => void>(),
  overview: undefined as { conversations: Record<number, OverviewRow> } | undefined,
  log: undefined as
    | { messages: { id: number; from: number | 'user'; to: number | 'user'; reply: boolean }[] }
    | undefined,
  landings: undefined as { id: number }[] | undefined,
  agent: 7 as number | undefined,
  connection: { status: 'open', since: 0 },
  ui: new Map<string, unknown>(),
  now: 1_000_000,
  played: [] as string[],
  volumes: [] as number[],
  listeners: new Map<string, Set<() => void>>(),
}))

const same = (a: unknown[] | undefined, b: unknown[] | undefined) =>
  !!a && !!b && a.length === b.length && a.every((value, index) => Object.is(value, b[index]))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const index = h.cursor++
    const slot = h.slots[index] as Slot | undefined
    if (!slot || !('value' in slot)) {
      const value = typeof initial === 'function' ? (initial as () => unknown)() : initial
      const created = {
        value,
        set: (next: unknown) => {
          const previous = created.value
          created.value =
            typeof next === 'function' ? (next as (value: unknown) => unknown)(previous) : next
        },
      }
      h.slots[index] = created
    }
    const current = h.slots[index] as { value: unknown }
    return [current.value, (h.slots[index] as { set: (next: unknown) => void }).set]
  },
  useRef: (initial: unknown) => {
    const index = h.cursor++
    if (!h.slots[index]) h.slots[index] = { current: initial } satisfies Slot
    return h.slots[index] as { current: unknown }
  },
  useEffect: (fn: () => void | (() => void), deps?: unknown[]) => {
    const index = h.cursor++
    const previous = h.slots[index] as { deps?: unknown[] } | undefined
    if (previous && same(previous.deps, deps)) return
    h.slots[index] = { deps }
    h.pending.push({ index, fn, deps })
  },
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
}))
vi.mock('@/sdk', () => ({
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  defineWebExtension: (facet: unknown) => facet,
  docRef: (kind: string) => ({ kind }),
  useConnection: () => h.connection,
  useDocOf: (_conversation: number, ref?: { kind?: string }) =>
    ref?.kind === 'overview' ? h.overview : h.log,
  useEvents: () => h.landings,
  useExtensionUiState: (key: string, initial: unknown) => {
    if (!h.ui.has(key)) h.ui.set(key, initial)
    return [
      h.ui.get(key),
      (next: unknown) => {
        h.ui.set(
          key,
          typeof next === 'function' ? (next as (value: unknown) => unknown)(h.ui.get(key)) : next,
        )
      },
    ]
  },
}))
vi.mock('@/components/ui/checkbox', () => ({ Checkbox: () => null }))
vi.mock('@/components/ui/popover', () => ({
  Popover: () => null,
  PopoverContent: () => null,
  PopoverTrigger: () => null,
}))
vi.mock('@/components/ui/switch', () => ({ Switch: () => null }))
vi.mock('@ultimate/ext/messages/ui.tsx', () => ({
  MessagesDoc: { kind: 'messages' },
  emptyMessages: { messages: [] },
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({ OverviewDoc: { kind: 'overview' } }))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  useDefaultConversation: () => ({ id: h.agent }),
}))
vi.mock('@ultimate/ext/workspaces/ui.tsx', () => ({ SubmissionLanded: { name: 'landed' } }))
vi.mock('../../tones.ts', () => ({
  setVolume: (value: number) => h.volumes.push(value),
  play: async (sound: string) => {
    h.played.push(sound)
  },
  playNotes: async () => undefined,
}))

type PlayerFacet = {
  slots: { overlay: ((props: unknown) => unknown)[] }
}

async function player() {
  const facet = (await import('../../web.tsx')).default as unknown as PlayerFacet
  return facet.slots.overlay[0]
}

function render(Component: (props: unknown) => unknown) {
  h.cursor = 0
  h.pending = []
  Component({})
  for (const effect of h.pending) {
    const previous = h.cleanups.get(effect.index)
    previous?.()
    const cleanup = effect.fn()
    if (typeof cleanup === 'function') h.cleanups.set(effect.index, cleanup)
    else h.cleanups.delete(effect.index)
  }
  h.cursor = 0
  h.pending = []
}

async function settle() {
  for (let index = 0; index < 6; index++) await Promise.resolve()
}

/** The page becomes visible again now, which starts a new catch-up window. */
function showTab() {
  for (const listener of h.listeners.get('visibilitychange') ?? []) listener()
}

beforeEach(() => {
  vi.stubGlobal('navigator', {
    userActivation: { hasBeenActive: true },
    locks: {
      request: async (_key: string, callback: () => unknown) => callback(),
    },
  })
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
  })
  vi.stubGlobal('document', {
    hidden: false,
    addEventListener: (type: string, listener: () => void) => {
      const set = h.listeners.get(type) ?? new Set()
      set.add(listener)
      h.listeners.set(type, set)
    },
    removeEventListener: (type: string, listener: () => void) => {
      h.listeners.get(type)?.delete(listener)
    },
  })
  vi.spyOn(Date, 'now').mockImplementation(() => h.now)
  h.cursor = 0
  h.slots = []
  h.pending = []
  h.cleanups.clear()
  h.overview = { conversations: {} }
  h.log = { messages: [] }
  h.landings = []
  h.agent = 7
  h.connection = { status: 'open', since: 0 }
  h.ui = new Map()
  h.now = 1_000_000
  h.played = []
  h.volumes = []
  h.listeners.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('sounds new failures, follows mute and the per-cue switches, and sets the volume', async () => {
  const Player = await player()
  h.overview = { conversations: { 7: { runState: 'answered', inputId: 9, answerId: 10 } } }
  render(Player)
  await settle()
  expect(h.played).toEqual([])

  h.overview = { conversations: { 7: { runState: 'error', inputId: 20 } } }
  render(Player)
  await settle()
  expect(h.played).toEqual(['failed'])
  expect(h.volumes.at(-1)).toBe(0.8)

  h.ui.set('muted', true)
  h.overview = { conversations: { 7: { runState: 'error', inputId: 21 } } }
  render(Player)
  await settle()
  expect(h.played).toEqual(['failed'])
  expect(h.volumes.at(-1)).toBe(0)

  h.ui.set('muted', false)
  h.ui.set('off', ['failed'])
  h.overview = { conversations: { 7: { runState: 'error', inputId: 22 } } }
  render(Player)
  await settle()
  expect(h.played).toEqual(['failed'])
})

it('sounds a new landing outside the catch-up window and keeps new landings quiet inside it', async () => {
  const Player = await player()
  h.landings = [{ id: 1 }]
  render(Player)
  await settle()
  expect(h.played).toEqual([])

  // Past the 3 s settle window: a new landing sounds once, with its id kept.
  h.now = 1_004_000
  h.landings = [{ id: 2 }, { id: 1 }]
  render(Player)
  await settle()
  expect(h.played).toEqual(['landed'])

  // At the exact boundary the window has ended; a new landing sounds.
  h.now = 2_000_000
  showTab()
  h.landings = [{ id: 10 }]
  render(Player)
  await settle()
  h.now = 2_003_000
  h.landings = [{ id: 11 }, { id: 10 }]
  render(Player)
  await settle()
  expect(h.played).toEqual(['landed', 'landed'])

  // One millisecond earlier, and while the stream is catching up from a later connection time, it stays quiet.
  h.now = 3_000_000
  showTab()
  h.landings = [{ id: 20 }, { id: 11 }, { id: 10 }]
  render(Player)
  await settle()
  h.now = 3_002_999
  h.landings = [{ id: 21 }, { id: 20 }, { id: 11 }, { id: 10 }]
  render(Player)
  await settle()
  expect(h.played).toEqual(['landed', 'landed'])
  h.now = 3_006_000
  h.connection = { status: 'open', since: 3_005_000 }
  h.landings = [{ id: 22 }, { id: 21 }, { id: 20 }, { id: 11 }, { id: 10 }]
  render(Player)
  await settle()
  expect(h.played).toEqual(['landed', 'landed'])
})

it('sounds nothing until the overview, the event feed and the agent have arrived', async () => {
  const Player = await player()
  h.overview = undefined
  h.landings = [{ id: 1 }]
  expect(() => render(Player)).not.toThrow()
  await settle()
  expect(h.played).toEqual([])

  h.overview = { conversations: {} }
  h.landings = undefined
  expect(() => render(Player)).not.toThrow()
  await settle()
  expect(h.played).toEqual([])

  // A missing agent is not recorded as heard: once the agent arrives its current news stays quiet.
  h.agent = undefined
  h.landings = []
  h.overview = { conversations: { 7: { runState: 'error', inputId: 30 } } }
  expect(() => render(Player)).not.toThrow()
  await settle()
  h.agent = 7
  render(Player)
  await settle()
  expect(h.played).toEqual([])
})
