/**
 * Agents & model families, the section that shows each family with what runs on it: the family groups and the rows
 * under them, the pinned group last, and the two actions.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { FamiliesView } from '@ultimate/ext/models/ui.tsx'
import type { Section } from '@ultimate/ext/settings/ui.tsx'

const state = vi.hoisted(() => ({
  families: undefined as unknown,
  definitions: undefined as unknown,
  /** What the section's controls did: the definition a row opened, and the moves it recorded. */
  opened: [] as string[],
  moved: [] as [string, string][],
  /** Every element the last render created. */
  records: [] as { type: unknown; props: Record<string, unknown> }[],
}))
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
  return {
    ...real,
    jsxDEV: (type: unknown, props: unknown, key?: unknown, ...rest: unknown[]) => {
      record(type, props)
      return (real.jsxDEV as unknown as (...args: unknown[]) => unknown)(type, props, key, ...rest)
    },
  }
})
// The move menu, which draws its list only while it is open.
vi.mock('@/components/ui/dropdown-menu', async () => {
  const { createContext, useContext, useState } = await import('react')
  const Open = createContext<[boolean, (next: boolean) => void]>([false, () => {}])
  return {
    DropdownMenu: ({ children }: { children: unknown }) => {
      const open = useState(false)
      return h(Open.Provider, { value: open }, children as never)
    },
    DropdownMenuTrigger: ({ children }: { children: unknown }) => {
      const [open, setOpen] = useContext(Open)
      const trigger = children as { props: Record<string, unknown> }
      const props = {
        'aria-label': trigger.props['aria-label'],
        onClick: () => setOpen(!open),
        type: 'button',
      }
      // The list this draws is the menu itself: record the control so a test can open it.
      record('button', { ...props, children: 'move' })
      return h('button', props, 'move')
    },
    DropdownMenuContent: ({ children }: { children: unknown }) =>
      useContext(Open)[0] ? (children as never) : null,
    DropdownMenuItem: ({ children, onSelect }: { children: unknown; onSelect?: () => void }) => {
      const props = { onClick: onSelect, type: 'button' }
      record('button', { ...props, children })
      return h('button', props, children as never)
    },
    DropdownMenuLabel: ({ children }: { children: unknown }) => children,
  }
})
vi.mock('@/sdk/client.ts', () => ({ store: { notify: () => undefined } }))
vi.mock('@/sdk', () => ({
  api: { action: async () => null },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  errorMessage: (error: unknown) => String(error),
  shortenPath: (path: string) => path,
  useAction: () => ({ data: state.definitions, refetch: async () => undefined }),
  useDialog: () => [false, () => undefined],
  useSystem: () => undefined,
}))
// The families are the models extension's own: this check is what the section draws from them.
vi.mock('@ultimate/ext/models/ui.tsx', () => ({
  AddFamily: () => h('button', { type: 'button' }, 'Family'),
  FamilyDot: () => null,
  FamilyPopover: ({ children }: { children: unknown }) => children,
  moveFeature: async (_view: unknown, id: string, family: string) => {
    state.moved.push([id, family])
  },
  runsOn: (family: { model?: string }) => family.model,
  useFamilies: () => state.families,
}))
vi.mock('../../definitions.tsx', () => ({
  definitionDialog: 'subagents.definition',
  moveDefinition: async (name: string, family: string) => {
    state.moved.push([name, family])
    return ''
  },
  parseError: (error: string) => error,
  useOpenDefinition: () => (name: string) => state.opened.push(name),
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

const { AgentsOverview } = await import('../../overview.tsx')
const { useAgentsSection } = await import('../../section.tsx')

state.families = {
  families: [
    { name: 'default', color: 'sky', model: 'faux/faux-1', thinking: 'high', builtin: true },
    { name: 'review', color: 'violet', model: 'faux/faux-2', builtin: true },
  ],
  users: [
    {
      id: 'summaries',
      kind: 'feature',
      label: 'Summaries',
      description: 'Titles and summaries.',
      family: 'default',
      natural: 'tiny',
    },
    {
      id: 'preview',
      kind: 'feature',
      label: 'Preview',
      description: 'A pinned feature.',
      natural: 'default',
      pinned: 'faux/faux-3',
      pinnedIn: 'settings.json',
    },
  ],
  assign: {},
  from: 'builtin',
  errors: [],
} satisfies FamiliesView
state.definitions = {
  definitions: [
    {
      name: 'coordinator',
      description: 'Coordinates one delegated task for its starter',
      path: '/repo/agents/coordinator.md',
      source: 'builtin',
      runs: { family: 'default', thinking: 'high' },
    },
    {
      name: 'reviewer',
      description: 'Read-only review of a commit range',
      path: '/repo/agents/reviewer.md',
      source: 'builtin',
      runs: { family: 'review' },
    },
  ],
  errors: [],
}

it('shows each family with its model and thinking, the rows under it, and the pinned group last', () => {
  const markup = renderToStaticMarkup(h(AgentsOverview))
  const at = (text: string) => markup.indexOf(text)
  // The family line carries its model and thinking level.
  expect(at('Default')).toBeGreaterThan(-1)
  expect(markup).toContain('faux-1')
  expect(markup).toContain('high')
  // Each row sits under its own family, and the next family follows.
  expect(at('coordinator')).toBeGreaterThan(at('Default'))
  expect(at('Summaries')).toBeGreaterThan(at('Default'))
  expect(at('Review')).toBeGreaterThan(at('Summaries'))
  expect(at('reviewer')).toBeGreaterThan(at('Review'))
  // Each family's bounded section holds its own definition and no other family's.
  const defaultGroup = markup.slice(at('Default'), at('Review'))
  const reviewGroup = markup.slice(at('Review'), at('Own model'))
  expect(defaultGroup).toContain('coordinator')
  expect(defaultGroup).not.toContain('reviewer')
  expect(reviewGroup).toContain('reviewer')
  expect(reviewGroup).not.toContain('coordinator')
  // A feature that pins a model of its own comes last, under its own heading.
  expect(at('Preview')).toBeGreaterThan(at('Review'))
  expect(at('Own model')).toBeGreaterThan(at('Review'))
})

it('offers both actions: a new family and a new agent definition', () => {
  const markup = renderToStaticMarkup(h(AgentsOverview))
  expect(markup).toContain('Family')
  expect(markup).toContain('Agent')
})

it('reads its counts in the section row, before and after they load', () => {
  function Summary() {
    const section: Section = useAgentsSection()
    return h('span', null, `${section.id} ${section.title} ${section.summary ?? 'none'}`)
  }
  expect(renderToStaticMarkup(h(Summary))).toContain(
    'agents Agents &amp; model families 2 definitions · 2 families',
  )
  // Nothing has loaded yet: the row shows only its title.
  const loaded = state.definitions
  state.definitions = undefined
  try {
    expect(renderToStaticMarkup(h(Summary))).toContain('none')
  } finally {
    state.definitions = loaded
  }
})

function textOf(children: unknown): string {
  if (typeof children === 'string') return children
  if (typeof children === 'number') return String(children)
  if (Array.isArray(children)) return children.map(textOf).join('')
  const element = children as { props?: { children?: unknown } } | null | undefined
  return element?.props ? textOf(element.props.children) : ''
}

it('opens the definition its row names', () => {
  state.records.length = 0
  state.opened.length = 0
  renderToStaticMarkup(h(AgentsOverview))
  const row = state.records.find(
    (item) =>
      typeof item.props.onClick === 'function' &&
      textOf(item.props.children).includes('coordinator'),
  )
  expect(row, 'no coordinator row').toBeDefined()
  ;(row!.props.onClick as () => void)()
  expect(state.opened).toEqual(['coordinator'])
})

it('keeps a definition that pins its own model out of every family group', () => {
  const pinned = (state.definitions as { definitions: unknown[] }).definitions
  const before = state.definitions
  ;(state.definitions as { definitions: unknown[] }).definitions = [
    ...pinned,
    {
      name: 'designer',
      description: 'A designer that pins its own model',
      path: '/repo/agents/designer.md',
      source: 'builtin',
      model: { provider: 'faux', modelId: 'faux-9' },
    },
  ]
  try {
    const markup = renderToStaticMarkup(h(AgentsOverview))
    const at = (text: string) => markup.indexOf(text)
    // It sits after the pinned heading and inside no family's bounded section.
    expect(at('designer')).toBeGreaterThan(at('Own model'))
    expect(markup.slice(at('Default'), at('Review'))).not.toContain('designer')
    expect(markup.slice(at('Review'), at('Own model'))).not.toContain('designer')
  } finally {
    state.definitions = before
  }
})
