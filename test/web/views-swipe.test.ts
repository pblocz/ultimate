import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DECIDE, LONG_PRESS, decideUp, opensViews } from '../../web/src/app/swipe.ts'
import type { TouchPoint, ViewsPlace } from '../../web/src/app/swipe.ts'

const hooks = vi.hoisted(() => ({
  cleanup: undefined as (() => void) | undefined,
}))

const shell = vi.hoisted(() => ({
  records: [] as unknown[],
  layout: { sidebar: false, panels: false },
  open: { sidebar: false, panels: false },
}))

vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>()
  return {
    ...actual,
    useRef: ((value: unknown) => ({ current: value })) as unknown as typeof actual.useRef,
    useEffectEvent: ((callback: unknown) => callback) as unknown as typeof actual.useEffectEvent,
    useEffect: ((effect: () => () => void) => {
      hooks.cleanup = effect()
    }) as unknown as typeof actual.useEffect,
  }
})

vi.mock('@/components/ui/dropdown-menu', async () => {
  const React = await import('react')
  const part = ({ children }: { children?: ReactNode }) =>
    React.createElement(React.Fragment, null, children)
  return {
    DropdownMenu: part,
    DropdownMenuTrigger: part,
    DropdownMenuContent: part,
    DropdownMenuItem: part,
    DropdownMenuLabel: part,
  }
})

vi.mock('../../web/src/sdk/actions.ts', () => ({
  actions: { showSurface: () => {} },
  layout: { has: (region: 'sidebar' | 'panels') => shell.layout[region] },
  regionOpen: (region: 'sidebar' | 'panels') => shell.open[region],
}))

vi.mock('../../web/src/sdk/hooks.ts', async () => {
  const React = await import('react')
  return {
    ExtensionNameContext: React.createContext<string | undefined>(undefined),
    useExtensions: () => shell.records,
    useStore: (select: (value: { ui: { surface?: { id: string } } }) => unknown) =>
      select({ ui: { surface: undefined } }),
    useSystem: () => ({ project: { root: '/project', name: 'workspace' } }),
  }
})

vi.mock('../../web/src/app/titlebar.tsx', async () => {
  const React = await import('react')
  return {
    Wordmark: () => React.createElement('span', null, 'ULTIMATE'),
    WithProjectLabel: ({ children }: { children: (label: undefined) => unknown }) =>
      children(undefined),
  }
})

vi.mock('../../web/src/sdk/client.ts', () => ({
  api: { action: async () => null },
  reads: {},
  registry: { getSnapshot: () => [], subscribe: () => () => {} },
  store: { getState: () => ({}), subscribe: () => () => {} },
  uiState: {},
}))

const { useViewsSwipe } = await import('../../web/src/app/views.tsx')

const rowPlace = (overrides: Partial<ViewsPlace> = {}): ViewsPlace => ({
  on: 'row',
  leftDrawer: false,
  blocked: false,
  drawer: false,
  ...overrides,
})

const contentPlace = (overrides: Partial<ViewsPlace> = {}): ViewsPlace =>
  rowPlace({ on: 'content', ...overrides })

/** Points of a straight drag from `start` by `dx`, `dy` over `ms`, and the point where the finger releases. */
function drag({
  x = 100,
  y = 800,
  at = 0,
  dx = 0,
  dy = 0,
  steps = 2,
  ms = 40,
}: {
  x?: number
  y?: number
  at?: number
  dx?: number
  dy?: number
  steps?: number
  ms?: number
}) {
  const start: TouchPoint = { x, y, at }
  const points: TouchPoint[] = []
  for (let step = 1; step <= steps; step++) {
    points.push({
      x: x + (dx * step) / steps,
      y: y + (dy * step) / steps,
      at: at + (ms * step) / steps,
    })
  }
  return { start, points, end: points.at(-1)! }
}

it('decides an upward swipe after the decide distance, only on a mostly vertical upward move', () => {
  expect(decideUp({ dx: 0, dy: -(DECIDE - 1), ms: 20 })).toBeUndefined()
  expect(decideUp({ dx: 0, dy: -DECIDE, ms: 20 })).toBe('swipe')
  expect(decideUp({ dx: 10, dy: -20, ms: 20 })).toBe('swipe')
  expect(decideUp({ dx: 10, dy: -19, ms: 20 })).toBe('scroll')
  expect(decideUp({ dx: -40, dy: -15, ms: 20 })).toBe('scroll')
  expect(decideUp({ dx: 0, dy: 40, ms: 20 })).toBe('scroll')
})

it('abandons a vertical swipe that rests longer than the long press', () => {
  expect(decideUp({ dx: 0, dy: 0, ms: LONG_PRESS })).toBeUndefined()
  expect(decideUp({ dx: 0, dy: 0, ms: LONG_PRESS + 1 })).toBe('abandon')
  expect(decideUp({ dx: 0, dy: -40, ms: LONG_PRESS + 1 })).toBe('abandon')
})

it('opens Views on an upward drag from the bottom row, with and without a left drawer', () => {
  const upward = drag({ dy: -70, steps: 10, ms: 80 })
  expect(opensViews({ place: rowPlace({ leftDrawer: true }), ...upward })).toBe(true)
  expect(opensViews({ place: rowPlace({ leftDrawer: false }), ...upward })).toBe(true)
})

it('opens Views on a fast upward flick past the decide distance, not on a short slow drag', () => {
  // 30 px in 40 ms: 15 px to decide, then 15 px at 0.75 px/ms. The touch starts well after the page loaded.
  expect(opensViews({ place: rowPlace(), ...drag({ at: 1_000, dy: -30, steps: 2, ms: 40 }) })).toBe(
    true,
  )
  // 40 px in 200 ms: 20 px to decide, then 20 px at 0.2 px/ms, under the commit distance.
  expect(opensViews({ place: rowPlace(), ...drag({ dy: -40, steps: 4, ms: 200 }) })).toBe(false)
})

it('opens nothing on a downward drag, a mostly sideways drag, or a long rest before moving', () => {
  expect(opensViews({ place: rowPlace(), ...drag({ dy: 70, steps: 2, ms: 40 }) })).toBe(false)
  expect(opensViews({ place: rowPlace(), ...drag({ dx: 140, dy: -70, steps: 2, ms: 40 }) })).toBe(
    false,
  )
  const start = { x: 100, y: 800, at: 0 }
  const rest = [
    { x: 100, y: 760, at: LONG_PRESS + 50 },
    { x: 100, y: 700, at: LONG_PRESS + 70 },
  ]
  expect(opensViews({ place: rowPlace(), start, points: rest, end: rest[1] })).toBe(false)
})

it('opens nothing from the content above the bottom row, or with an open menu, popover or drawer', () => {
  const upward = drag({ dy: -70, steps: 2, ms: 40 })
  expect(opensViews({ place: contentPlace(), ...upward })).toBe(false)
  expect(opensViews({ place: contentPlace({ leftDrawer: true }), ...upward })).toBe(false)
  // An open menu, an open popover or an input and a text selection block the gesture; the hook reports
  // them through `blocked`. An open drawer reports through `drawer`.
  expect(opensViews({ place: rowPlace({ blocked: true }), ...upward })).toBe(false)
  expect(opensViews({ place: rowPlace({ drawer: true }), ...upward })).toBe(false)
})

it('opens nothing when a touch on the bottom row does not move', () => {
  const start = { x: 100, y: 800, at: 0 }
  expect(opensViews({ place: rowPlace(), start, points: [], end: { ...start, at: 120 } })).toBe(
    false,
  )
  expect(opensViews({ place: rowPlace(), start, points: [] })).toBe(false)
})

it('measures the flick speed from where the touch decided to swipe, not before', () => {
  const start = { x: 100, y: 800, at: 0 }
  const points = [
    { x: 100, y: 789, at: 140 },
    { x: 100, y: 787, at: 160 },
    { x: 100, y: 774, at: 180 },
  ]
  expect(opensViews({ place: rowPlace(), start, points })).toBe(true)
})

it('releases where the last move point was when there is no release point', () => {
  const start = { x: 100, y: 800, at: 0 }
  const points = [
    { x: 100, y: 785, at: 20 },
    { x: 100, y: 784, at: 30 },
    { x: 100, y: 710, at: 40 },
  ]
  expect(opensViews({ place: rowPlace(), start, points })).toBe(true)
})

it('keeps the rightward Views swipe off Agent and on content with no left drawer', () => {
  const rightward = drag({ at: 1_000, dx: 160, steps: 2, ms: 40 })
  expect(opensViews({ place: contentPlace({ leftDrawer: false }), ...rightward })).toBe(true)
  expect(opensViews({ place: contentPlace({ leftDrawer: true }), ...rightward })).toBe(false)
  expect(opensViews({ place: rowPlace({ on: undefined }), ...rightward })).toBe(false)
  // A first clear move leftwards ends the swipe, even when the finger then comes back rightwards.
  const leftward = [
    { x: 80, y: 800, at: 20 },
    { x: 300, y: 800, at: 40 },
  ]
  expect(
    opensViews({
      place: contentPlace(),
      start: { x: 100, y: 800, at: 0 },
      points: leftward,
      end: leftward[1],
    }),
  ).toBe(false)
})

class FakeElement {
  parentElement: FakeElement | null = null
  scrollWidth = 0
  clientWidth = 0
  match?: (selector: string) => FakeElement | null
  contains(element: FakeElement) {
    for (let node: FakeElement | null = element; node; node = node.parentElement)
      if (node === this) return true
    return false
  }
  closest(selector: string): FakeElement | null {
    return this.match?.(selector) ?? this.parentElement?.closest(selector) ?? null
  }
}

let listeners: Map<string, (event: unknown) => void>
let popper: boolean
let selection: { isCollapsed: boolean }
let overflow: Map<FakeElement, string>

function rowElement() {
  const row = new FakeElement()
  row.match = (selector) => (selector === '[data-ui="status-line"]' ? row : null)
  return row
}

function mount(records: unknown[] = []) {
  hooks.cleanup?.()
  listeners = new Map()
  shell.records = records
  const show = vi.fn<() => void>()
  const root = new FakeElement()
  useViewsSwipe({ current: root } as unknown as { current: HTMLDivElement | null }, show)
  return { show, root }
}

function fire(
  type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel',
  {
    target,
    touches = [],
    changed = [],
    at = 0,
  }: {
    target?: unknown
    touches?: { clientX: number; clientY: number }[]
    changed?: { clientX: number; clientY: number }[]
    at?: number
  },
) {
  listeners.get(type)?.({
    type,
    target,
    touches,
    changedTouches: changed,
    timeStamp: at,
  })
}

/** A touch that starts at `x`, `y`, drags by `dx`, `dy` in `steps` moves, and releases. */
function touchDrag(
  target: unknown,
  {
    x = 200,
    y = 800,
    dx = 0,
    dy = -70,
    steps = 2,
    ms = 40,
    end = 'touchend',
    changed = true,
  }: {
    x?: number
    y?: number
    dx?: number
    dy?: number
    steps?: number
    ms?: number
    end?: 'touchend' | 'touchcancel' | false
    changed?: boolean
  } = {},
) {
  const point = (step: number) => ({
    clientX: x + (dx * step) / steps,
    clientY: y + (dy * step) / steps,
  })
  fire('touchstart', { target, touches: [point(0)], changed: [point(0)], at: 0 })
  for (let step = 1; step <= steps; step++)
    fire('touchmove', {
      target,
      touches: [point(step)],
      changed: [point(step)],
      at: (ms * step) / steps,
    })
  if (end)
    fire(end, {
      target,
      touches: [],
      changed: changed ? [point(steps)] : [],
      at: ms,
    })
}

const agentRecords = [
  {
    name: 'agent',
    version: 1,
    loading: false,
    extension: { slots: { sidebar: [{ component: () => null }] } },
  },
]

beforeEach(() => {
  hooks.cleanup = undefined
  listeners = new Map()
  popper = false
  selection = { isCollapsed: true }
  overflow = new Map()
  shell.records = []
  shell.layout = { sidebar: false, panels: false }
  shell.open = { sidebar: false, panels: false }
  vi.stubGlobal('Element', FakeElement)
  vi.stubGlobal('getSelection', () => selection)
  vi.stubGlobal('getComputedStyle', (element: FakeElement) => ({
    overflowX: overflow.get(element) ?? 'visible',
  }))
  vi.stubGlobal('document', {
    querySelector: (selector: string) =>
      selector === '[data-radix-popper-content-wrapper]' && popper ? {} : null,
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      listeners.set(type, listener)
    },
    removeEventListener: (type: string, listener: (event: unknown) => void) => {
      if (listeners.get(type) === listener) listeners.delete(type)
    },
  })
})

afterEach(() => {
  hooks.cleanup?.()
  hooks.cleanup = undefined
  vi.unstubAllGlobals()
})

it('opens Views with fake touches on the bottom row, with and without a left drawer', () => {
  const agent = mount(agentRecords)
  shell.layout.sidebar = true
  touchDrag(rowElement(), { dy: -70 })
  expect(agent.show).toHaveBeenCalledOnce()

  const surface = mount()
  shell.layout.sidebar = false
  touchDrag(rowElement(), { dy: -70 })
  expect(surface.show).toHaveBeenCalledOnce()
})

it('opens nothing from content above the bottom row or with an open menu, popover or drawer', () => {
  const { show, root } = mount()
  const content = new FakeElement()
  content.parentElement = root
  touchDrag(content, { dy: -70 })
  expect(show).not.toHaveBeenCalled()

  // An open menu blocks the gesture.
  popper = true
  touchDrag(rowElement(), { dy: -70 })
  expect(show).not.toHaveBeenCalled()

  // An open popover blocks it too: Radix puts both in a popper wrapper.
  touchDrag(rowElement(), { dy: -70 })
  expect(show).not.toHaveBeenCalled()
  popper = false

  // An open left drawer.
  shell.layout.sidebar = true
  shell.open.sidebar = true
  touchDrag(rowElement(), { dy: -70 })
  expect(show).not.toHaveBeenCalled()
  shell.open.sidebar = false
  shell.layout.sidebar = false

  // An open right drawer.
  shell.layout.panels = true
  shell.open.panels = true
  touchDrag(rowElement(), { dy: -70 })
  expect(show).not.toHaveBeenCalled()
  shell.open.panels = false
  touchDrag(rowElement(), { dy: -70 })
  expect(show).toHaveBeenCalledOnce()
})

it('opens nothing when a touch on the bottom row does not move', () => {
  const { show } = mount()
  const point = { clientX: 200, clientY: 800 }
  fire('touchstart', { target: rowElement(), touches: [point], changed: [point], at: 0 })
  fire('touchend', { target: rowElement(), touches: [], changed: [point], at: 120 })
  expect(show).not.toHaveBeenCalled()
})

it('keeps the rightward swipe for content with no left drawer', () => {
  const surface = mount()
  const content = new FakeElement()
  content.parentElement = surface.root
  touchDrag(content, { dx: 160, dy: 0 })
  expect(surface.show).toHaveBeenCalledOnce()

  const agent = mount(agentRecords)
  shell.layout.sidebar = true
  const agentContent = new FakeElement()
  agentContent.parentElement = agent.root
  touchDrag(agentContent, { dx: 160, dy: 0 })
  expect(agent.show).not.toHaveBeenCalled()

  // A layout entry whose sidebar slot is empty does not own the rightward swipe.
  const empty = mount([{ name: 'empty', version: 1, loading: false, extension: { slots: {} } }])
  const emptyContent = new FakeElement()
  emptyContent.parentElement = empty.root
  touchDrag(emptyContent, { dx: 160, dy: 0 })
  expect(empty.show).toHaveBeenCalledOnce()
})

it('cancels a swipe on a touchcancel or a second finger, and when the touch is not on a surface', () => {
  const { show } = mount()
  touchDrag(rowElement(), { dy: -70, end: 'touchcancel' })
  expect(show).not.toHaveBeenCalled()

  // A second finger moving cancels the gesture.
  const row = rowElement()
  fire('touchstart', {
    target: row,
    touches: [{ clientX: 200, clientY: 800 }],
    changed: [{ clientX: 200, clientY: 800 }],
  })
  fire('touchmove', {
    target: row,
    touches: [
      { clientX: 200, clientY: 760 },
      { clientX: 300, clientY: 700 },
    ],
    changed: [{ clientX: 200, clientY: 760 }],
    at: 20,
  })
  fire('touchend', {
    target: row,
    touches: [],
    changed: [{ clientX: 200, clientY: 700 }],
    at: 40,
  })
  expect(show).not.toHaveBeenCalled()

  // Two fingers at the start do not begin a swipe, even when one then moves.
  fire('touchstart', {
    target: row,
    touches: [
      { clientX: 200, clientY: 800 },
      { clientX: 300, clientY: 800 },
    ],
    changed: [{ clientX: 200, clientY: 800 }],
  })
  fire('touchmove', {
    target: row,
    touches: [{ clientX: 200, clientY: 765 }],
    changed: [{ clientX: 200, clientY: 765 }],
    at: 20,
  })
  fire('touchmove', {
    target: row,
    touches: [{ clientX: 200, clientY: 730 }],
    changed: [{ clientX: 200, clientY: 730 }],
    at: 40,
  })
  fire('touchend', {
    target: row,
    touches: [],
    changed: [{ clientX: 200, clientY: 700 }],
    at: 60,
  })
  expect(show).not.toHaveBeenCalled()

  // A release without changed touches uses the last move point; a touch outside the surface opens nothing.
  touchDrag(rowElement(), { dy: -70, changed: false })
  expect(show).toHaveBeenCalledOnce()
  touchDrag(new FakeElement(), { dy: -70 })
  expect(show).toHaveBeenCalledTimes(1)

  // No content root: nothing starts.
  hooks.cleanup?.()
  listeners = new Map()
  const detached = vi.fn<() => void>()
  useViewsSwipe({ current: null }, detached)
  touchDrag(rowElement(), { dy: -70 })
  expect(detached).not.toHaveBeenCalled()
})

it('does not count an element above the bottom row when it scrolls sideways', () => {
  const { show } = mount()
  const row = rowElement()
  const scroller = new FakeElement()
  scroller.scrollWidth = 200
  scroller.clientWidth = 100
  overflow.set(scroller, 'auto')
  row.parentElement = scroller
  const thumb = new FakeElement()
  thumb.parentElement = row
  touchDrag(thumb, { dy: -70 })
  expect(show).toHaveBeenCalledOnce()
})
