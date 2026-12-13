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
}))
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
  moveFeature: async () => undefined,
  runsOn: (family: { model?: string }) => family.model,
  useFamilies: () => state.families,
}))
vi.mock('../../definitions.tsx', () => ({
  definitionDialog: 'subagents.definition',
  moveDefinition: async () => '',
  parseError: (error: string) => error,
  useOpenDefinition: () => () => undefined,
}))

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
  // Its own rows sit under it, before the next family.
  expect(at('coordinator')).toBeGreaterThan(at('Default'))
  expect(at('Summaries')).toBeGreaterThan(at('Default'))
  expect(at('Review')).toBeGreaterThan(at('Summaries'))
  expect(markup).toContain('nothing runs on it')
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
    'agents Agents &amp; model families 1 definition · 2 families',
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
