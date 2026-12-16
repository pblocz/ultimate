/**
 * The memory web facet: the Memory surface (its groups, newest first, count, filter, trash control and header point),
 * the `memory` and `remember` tool cards, and the recall bubble with its `recall.memories` entry renderer.
 *
 * The suite has no DOM. It renders components to a string and records every element as it is created, so a click or
 * an input change reaches the control the user would use.
 */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { EntryRecord } from '@earendil-works/pi-durable'
import type { ToolCallView } from '@/sdk'

type Recorded = { type: unknown; props: Record<string, unknown> }

const state = vi.hoisted(() => ({
  records: [] as Recorded[],
  slots: new Map<string, unknown>(),
  refs: new Map<string, { current: unknown }>(),
  ui: new Map<string, unknown>(),
  memories: undefined as Record<string, unknown> | undefined,
  transcript: [] as EntryRecord[],
  recall: undefined as { pending?: number; last?: number } | undefined,
  shown: [] as string[],
  actions: [] as unknown[][],
  now: 1_700_000_000_000,
  header: null as ReactNode,
}))

function holder() {
  const frames = (new Error().stack ?? '')
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at ') && !line.includes('memory.test.ts'))
  return frames.slice(0, 2).join(' ')
}

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const key = holder()
    if (!state.slots.has(key))
      state.slots.set(key, typeof initial === 'function' ? (initial as () => unknown)() : initial)
    return [
      state.slots.get(key),
      (next: unknown) => {
        const previous = state.slots.get(key)
        state.slots.set(
          key,
          typeof next === 'function' ? (next as (value: unknown) => unknown)(previous) : next,
        )
      },
    ]
  },
  useRef: (initial: unknown) => {
    const key = holder()
    let ref = state.refs.get(key)
    if (!ref) {
      ref = { current: initial }
      state.refs.set(key, ref)
    }
    return ref
  },
  useEffect: () => {},
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
}))

function record(type: unknown, props: unknown) {
  if (typeof type === 'string')
    state.records.push({ type, props: (props ?? {}) as Record<string, unknown> })
}
vi.mock('react/jsx-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-runtime')>()
  const jsx = real.jsx as unknown as (...args: unknown[]) => unknown
  const jsxs = real.jsxs as unknown as (...args: unknown[]) => unknown
  return {
    ...real,
    jsx: (type: unknown, props: unknown, key?: unknown) => {
      record(type, props)
      return jsx(type, props, key)
    },
    jsxs: (type: unknown, props: unknown, key?: unknown) => {
      record(type, props)
      return jsxs(type, props, key)
    },
  }
})
vi.mock('react/jsx-dev-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-dev-runtime')>()
  const jsxDEV = real.jsxDEV as unknown as (...args: unknown[]) => unknown
  return {
    ...real,
    jsxDEV: (type: unknown, props: unknown, key: unknown, dev: unknown, ...rest: unknown[]) => {
      record(type, props)
      return jsxDEV(type, props, key, dev, ...rest)
    },
  }
})

vi.mock('@/sdk', () => ({
  api: {
    action: (...args: unknown[]) => {
      state.actions.push(args)
      return Promise.resolve({})
    },
  },
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  column: () => '',
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: (error: unknown) => String(error),
  formatAgo: (at: number, now: number) => `${Math.round((now - at) / 60_000)}m ago`,
  Header: ({ children }: { children?: ReactNode }) => h('header', null, children),
  Provided: ({
    point,
    children,
  }: {
    point?: { point?: string }
    input?: unknown
    children: (value: unknown) => ReactNode
  }) => children(point?.point === 'memory.header' ? state.header : undefined),
  Sidebar: () => null,
  StatusLine: () => null,
  useDoc: (ref?: { kind?: string }) => (ref?.kind === 'recall.state' ? state.recall : undefined),
  useDocOf: (_conversation: number, ref?: { kind?: string }) =>
    ref?.kind === 'lineage.memory'
      ? state.memories === undefined
        ? undefined
        : { memories: state.memories }
      : undefined,
  useNow: () => state.now,
  useToolDuration: () => undefined,
  useTranscript: () => state.transcript,
  useUiState: (key: string, initial: unknown) => {
    if (!state.ui.has(key)) state.ui.set(key, initial)
    return [
      state.ui.get(key),
      (next: unknown) => {
        state.ui.set(
          key,
          typeof next === 'function'
            ? (next as (value: unknown) => unknown)(state.ui.get(key))
            : next,
        )
      },
    ]
  },
  useUltimate: () => ({
    showSurface: (surface: string) => state.shown.push(surface),
    switchConversation: () => {},
  }),
}))
vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('@/components/ai/message', () => ({
  MessageResponse: ({ children }: { children?: ReactNode }) => h('div', null, children),
}))
vi.mock('@/components/ai/tool', () => ({
  Tool: ({ children }: { children?: ReactNode }) => h('div', { 'data-ui': 'tool' }, children),
  ToolContent: ({ children }: { children?: ReactNode }) => h('div', null, children),
  ToolHeader: ({ action, title }: { action?: ReactNode; title?: ReactNode }) =>
    h('header', null, action, title),
  ToolOutput: ({ output }: { output?: string }) => h('pre', null, output),
  ToolSection: ({ children }: { children?: ReactNode }) => h('section', null, children),
  ToolStatusIcon: () => null,
}))
vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: ({ children }: { children?: ReactNode }) => children ?? null,
  ToolContent: () => null,
  TooltipContent: ({ children }: { children?: ReactNode }) => children ?? null,
  TooltipTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  ConversationRef: ({ id }: { id: number }) => h('span', null, `#${id}`),
}))

import memoryFacet from '../../web.tsx'
import { MemoryChip, useOpenMemory } from '../../ui.tsx'
import { MemoryCall, RememberCall } from '../../calls.tsx'

type Facet = {
  slots?: Record<string, { id?: string; component: unknown }[]>
  provides?: { point: string }[]
  surfaces: { id: string; title: string; component: (props: unknown) => ReactNode }[]
  tools?: Record<string, (props: { call: ToolCallView; core: ReactNode }) => ReactNode>
  userBubble?: ((props: { entry: EntryRecord }) => ReactNode)[]
  entries?: Record<string, (props: { entry: EntryRecord; core: ReactNode }) => ReactNode>
}

const facet = memoryFacet as unknown as Facet
const Surface = facet.surfaces.find((surface) => surface.id === 'memory')!.component

const memory = (kind: string, line: string, updated: number, body = `${line}, in full.`) => ({
  kind,
  line,
  body,
  updated,
})

const html = (node: ReactNode) => {
  state.records.length = 0
  return renderToStaticMarkup(node)
}

beforeEach(() => {
  state.records = []
  state.slots.clear()
  state.refs.clear()
  state.ui.clear()
  state.memories = {}
  state.transcript = []
  state.recall = undefined
  state.shown = []
  state.actions = []
  state.header = null
})

it('lists the stored memories grouped by kind, newest first, with the count and the filter', () => {
  state.memories = {
    old: memory('decision', 'An older decision', 1_000),
    new: memory('decision', 'A newer decision', 2_000),
    sameB: memory('decision', 'Same day B', 1_000),
    sameA: memory('decision', 'Same day A', 1_000),
    note: memory('fact', 'One fact', 1_500),
    learned: memory('lesson', 'One lesson', 1_800),
  }
  const shown = html(h(Surface, {}))
  expect(shown).toContain('Memory')
  expect(shown).toContain('6 memories')
  expect(shown).not.toContain('No memory mentions')
  expect((shown.match(/data-memory="/g) ?? []).length).toBe(6)
  expect(shown).toContain('break-words')
  expect(shown).toContain('pt-4 pb-10')
  expect(shown).toContain('bg-brand')
  expect(shown.indexOf('A newer decision')).toBeLessThan(shown.indexOf('An older decision'))
  // Memories of the same date keep a stable alphabetical order.
  expect(shown.indexOf('Same day A')).toBeLessThan(shown.indexOf('Same day B'))
  expect(shown).toContain('Decisions')
  expect(shown).toContain('Facts')
  expect(shown).toContain('Lessons')
  expect(shown).toContain('One lesson')

  // The filter narrows every group to the memories that mention its text.
  const filter = state.records.find((item) => item.props['aria-label'] === 'Filter memories')!
  ;(filter.props as { onChange: (event: { target: { value: string } }) => void }).onChange({
    target: { value: ' OLDER ' },
  })
  const filtered = html(h(Surface, {}))
  expect(filtered).toContain('1 of 6')
  expect(filtered).toContain('An older decision')
  expect(filtered).not.toContain('A newer decision')
  expect(filtered).not.toContain('One fact')
  expect(filtered).not.toContain('One lesson')
  // A filter that matches nothing says so and counts none.
  ;(filter.props as { onChange: (event: { target: { value: string } }) => void }).onChange({
    target: { value: ' nothing-matches ' },
  })
  const none = html(h(Surface, {}))
  expect(none).toContain('0 of 6')
  expect(none).toContain('No memory mentions “nothing-matches”.')
  expect(none).not.toContain('Decisions')
  // Escape clears the filter.
  const field = state.records.find((item) => item.props['aria-label'] === 'Filter memories')!
  ;(field.props as { onKeyDown: (event: { key: string }) => void }).onKeyDown({ key: 'Escape' })
  expect(html(h(Surface, {}))).toContain('6 memories')
})

it('calls the memory forget action with the slug of a row’s trash control', async () => {
  state.memories = { old: memory('decision', 'An older decision', 1_000) }
  html(h(Surface, {}))
  const trash = state.records.find(
    (item) => item.type === 'button' && item.props['aria-label'] === 'Forget old',
  )!
  expect(trash.props.disabled).toBe(false)
  ;(trash.props as { onClick: () => void }).onClick()
  expect(state.actions).toEqual([[{ extension: 'memory', name: 'forget' }, { slug: 'old' }]])
  html(h(Surface, {}))
  expect(
    state.records.find((item) => item.props['aria-label'] === 'Forget old')?.props.disabled,
  ).toBe(true)
  await Promise.resolve()
})

it('shows an empty state when the project has no memory document', () => {
  state.memories = undefined
  const shown = html(h(Surface, {}))
  expect(shown).toContain('No memories yet.')
})

it('unfolds a memory row to its body and source', () => {
  state.memories = {
    old: {
      kind: 'decision',
      line: 'An older decision',
      body: 'The whole decision.',
      source: '#9/4',
      updated: 1_000,
    },
  }
  const closed = html(h(Surface, {}))
  expect(closed).not.toContain('The whole decision.')
  expect(closed).toContain('line-clamp-2')
  const toggle = state.records.find(
    (item) => item.type === 'button' && item.props.title === 'Show the memory',
  )!
  ;(toggle.props as { onClick: () => void }).onClick()
  const open = html(h(Surface, {}))
  expect(open).toContain('The whole decision.')
  expect(open).toContain('data-memory-source="#9/4"')
  expect(open).toContain('title="Open #9/4"')
  expect(open).toContain('<span>#9</span>')
  expect(open).toContain('>/4<')
  expect(open).not.toContain('line-clamp-2')
  expect(open).toContain('Show less')
})

it('shows the source conversation when a memory source has no entry', () => {
  state.memories = {
    old: {
      kind: 'fact',
      line: 'One fact',
      body: 'One fact, in full.',
      source: '#9',
      updated: 1_000,
    },
  }
  html(h(Surface, {}))
  const toggle = state.records.find(
    (item) => item.type === 'button' && item.props.title === 'Show the memory',
  )!
  ;(toggle.props as { onClick: () => void }).onClick()
  const open = html(h(Surface, {}))
  expect(open).toContain('data-memory-source="#9"')
  expect(open).toContain('title="Open #9"')
  expect(open).toContain('<span>#9</span>')
  expect(open).not.toContain('>/')
})

it('opens the Memory surface with the memory to focus only when one is given', () => {
  const read = vi.fn<(opener: (slug?: string) => void) => void>()
  function Capture() {
    read(useOpenMemory())
    return null
  }
  renderToStaticMarkup(h(Capture))
  const open = read.mock.lastCall![0]
  open()
  expect(state.shown).toEqual(['memory'])
  expect(state.ui.get('ext.lineage.memoryFocus')).toBeNull()
  open('pnpm')
  expect(state.shown).toEqual(['memory', 'memory'])
  expect(state.ui.get('ext.lineage.memoryFocus')).toBe('pnpm')
})

it('renders the memory.header point above the memories', () => {
  state.memories = { old: memory('decision', 'An older decision', 1_000) }
  state.header = h('button', { 'data-header': 'dream' }, 'Dream now')
  const shown = html(h(Surface, {}))
  expect(shown).toContain('Dream now')
  expect(shown.indexOf('Dream now')).toBeLessThan(shown.indexOf('An older decision'))
})

it('registers the memory and remember cards under their tool names and renders their texts', () => {
  expect(facet.tools?.memory).toBe(MemoryCall)
  expect(facet.tools?.remember).toBe(RememberCall)
  const call = (args: Record<string, unknown>, output = ''): ToolCallView =>
    ({
      name: 'remember',
      args,
      output,
      status: 'done',
    }) as unknown as ToolCallView
  const remembered = html(
    facet.tools!.remember({
      call: call({
        ops: [{ op: 'add', slug: 'pnpm', kind: 'fact', line: 'Use pnpm', body: 'Never npm.' }],
      }),
      core: null,
    }),
  )
  expect(remembered).toContain('Memory')
  expect(remembered).toContain(' · added')
  expect(remembered).toContain('title="Open pnpm in Memory"')
  expect(remembered).toContain('Use pnpm')
  expect(remembered).toContain('Never npm.')

  const read = html(
    facet.tools!.memory({
      call: call({ read: 'pnpm' }, 'pnpm [fact] — Use pnpm\n\nNever npm.'),
      core: null,
    }),
  )
  expect(read).toContain('Read memory')
  expect(read).toContain('Never npm.')
})

it('opens the Memory surface on a memory from its chip', () => {
  const shown = html(h(MemoryChip, { slug: 'pnpm' }))
  expect(shown).toContain('inline-flex h-5')
  expect(state.records.some((item) => item.type === 'button')).toBe(true)
  const chip = state.records.find(
    (item) => item.type === 'button' && item.props.title === 'Open pnpm in Memory',
  )!
  ;(chip.props as { onClick: () => void }).onClick()
  expect(state.shown).toEqual(['memory'])
  expect(state.ui.get('ext.lineage.memoryFocus')).toBe('pnpm')
})

it('shows the chips of a stored recall entry on the input bubble and opens the memory from one', () => {
  expect(facet.userBubble).toEqual([expect.any(Function)])
  expect(facet.entries?.['recall.memories']).toEqual(expect.any(Function))
  const recall = {
    id: 8,
    conversationId: 7,
    kind: 'recall.memories',
    data: { input: 7, memories: [{ slug: 'pnpm', line: 'Use pnpm', confidence: 0.84 }] },
  } as unknown as EntryRecord
  // The entry carries the memories for the model; the bubble shows them.
  expect(
    renderToStaticMarkup(facet.entries!['recall.memories']({ entry: recall, core: null })),
  ).toBe('')
  state.transcript = [recall]
  state.recall = { last: 7 }
  const input = { id: 7, conversationId: 7, kind: 'pi.user' } as unknown as EntryRecord
  const shown = html(h(facet.userBubble![0], { entry: input }))
  expect(shown).toContain('data-recall="7"')
  expect(shown).toContain('data-recall-memory="pnpm"')
  expect(shown).toContain('title="Recalled from memory: Use pnpm"')
  const chip = state.records.find(
    (item) => item.type === 'button' && item.props['data-recall-memory'] === 'pnpm',
  )!
  ;(chip.props as { onClick: () => void }).onClick()
  expect(state.shown).toEqual(['memory'])
  expect(state.ui.get('ext.lineage.memoryFocus')).toBe('pnpm')
  // A bubble with no recall entry shows no chips.
  state.transcript = []
  const plain = html(h(facet.userBubble![0], { entry: input }))
  expect(plain).not.toContain('data-recall=')
})

it('contributes memory.button to sidebar.title.actions and registers no removed sidebar point', () => {
  expect(facet.slots?.['sidebar.title.actions']).toEqual([
    { id: 'memory.button', component: expect.any(Function) },
  ])
  const removed = [
    'sidebar.top',
    'sidebar.unlisted',
    'sidebar.under-source',
    'sidebar.under-ultimate',
    'lineage.ultimate-row',
    'lineage.lander-row',
  ]
  for (const name of removed) {
    expect(Object.keys(facet.slots ?? {})).not.toContain(name)
    expect((facet.provides ?? []).map((item) => item.point)).not.toContain(name)
  }
})
