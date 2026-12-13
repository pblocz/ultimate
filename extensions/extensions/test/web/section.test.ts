/**
 * The Extensions section as it draws from system info: the project decision with its own setup, the secrets line, the
 * scope the switches write to, and every extension grouped by state with its source, layer and switch.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  /** The rows of the section, and the values its actions read, as the shell reports them. */
  system: undefined as unknown,
  setup: undefined as unknown,
  described: undefined as unknown,
}))
vi.mock('@/sdk/client.ts', () => ({
  api: { action: async () => ({ ok: true }) },
  reads: {},
  registry: { getSnapshot: () => [], subscribe: () => () => {} },
  store: { getState: () => ({}), notify: () => undefined, subscribe: () => () => {} },
  uiState: { get: () => undefined, set: () => undefined, subscribe: () => () => {} },
}))
vi.mock('@/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
vi.mock('@/sdk/hooks.ts', async (original) => ({
  ...(await original<typeof import('@/sdk/hooks.ts')>()),
  useAction: (ref: { name: string }) => ({
    data: ref.name === 'setup' ? state.setup : ref.name === 'extensions' ? state.described : [],
    refetch: async () => undefined,
  }),
  useEvent: () => undefined,
  useExtensionUiState: (_key: string, initial: unknown) => [initial, () => undefined],
  useExtensions: () => [],
  useSystem: () => state.system,
}))
vi.mock('@/sdk', async () => {
  const hooks = await import('@/sdk/hooks.ts')
  return {
    api: { action: async () => ({ ok: true }) },
    cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
    definePoint: (point: string) => ({ point }),
    defineWebExtension: (facet: unknown) => facet,
    elidePath: (path: string) => path,
    errorMessage: (error: unknown) => String(error),
    events: { emit: () => undefined },
    provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
    shortenPath: (path: string) => path,
    Provided: () => null,
    useAction: hooks.useAction,
    useEvent: () => undefined,
    useExtensionUiState: hooks.useExtensionUiState,
    useExtensions: hooks.useExtensions,
    useSystem: hooks.useSystem,
  }
})
vi.mock('@ultimate/ext/secrets/ui.tsx', () => ({ ListAction: { name: 'list', extension: 'secrets' } }))

const { ExtensionsSection } = await import('../../panel.tsx')
const { useExtensionsSection } = await import('../../web.tsx')
const extension = (name: string, overrides: Record<string, unknown> = {}) => ({
  name,
  enabled: true,
  source: 'builtin',
  layer: 'default',
  path: `/repo/extensions/${name}`,
  actions: [],
  events: [],
  facets: { server: true, web: true },
  ...overrides,
})
state.system = {
  project: {
    name: 'workspace',
    root: '/repo',
    config: true,
    decision: true,
    readme: 'The project setup.\n',
    settings: { extensions: { disable: ['automations'] } },
  },
  machine: { home: '/home/node' },
  build: { id: 'b1', generation: 1 },
  extensionDiagnostics: [],
  extensions: [
    extension('activity'),
    extension('agent', { core: true }),
    extension('cloud', { enabled: false }),
  ],
}
state.setup = {
  project: { config: true, decision: true },
  adds: { agents: ['y'], skills: [], extensions: [], replaces: [], enable: [], disable: [] },
}
state.described = [
  { name: 'activity', source: 'builtin', enabled: true, layer: 'default', readme: 'The activity tab.' },
  { name: 'agent', source: 'builtin', enabled: true, layer: 'default', readme: 'The agent surface.' },
  { name: 'cloud', source: 'builtin', enabled: false, layer: 'default', readme: 'Backups.' },
]

it('shows the project decision, the secrets line and the scope the switches write to', () => {
  const markup = renderToStaticMarkup(createElement(ExtensionsSection))
  expect(markup).toContain('Project')
  expect(markup).toContain('workspace')
  expect(markup).toContain('About this setup')
  expect(markup).toContain('Secrets')
  expect(markup).toContain('none needed')
  expect(markup).toContain('Changes apply')
  expect(markup).toContain('this project')
  expect(markup).toContain('everywhere')
  expect(markup).toContain('saved in')
})

it('groups every extension by state, with its source, its layer and its switch', () => {
  const markup = renderToStaticMarkup(createElement(ExtensionsSection))
  expect(markup).toContain('>On<')
  expect(markup).toContain('>Available<')
  // Each row names the extension, where it comes from, and the layer that decided it.
  expect(markup).toContain('activity')
  expect(markup).toContain('built-in')
  expect(markup).toContain('default')
  expect(markup).toContain('cloud')
  // A core-tier row says so, and its switch is on and disabled.
  expect(markup).toContain('core')
  const agentRow = markup.slice(markup.indexOf('agent'), markup.indexOf('cloud'))
  expect(agentRow).toContain('aria-checked="true"')
  expect(agentRow).toContain('disabled')
  // A switch that a person may turn: the cloud row, off and enabled.
  const cloudRow = markup.slice(markup.indexOf('cloud'))
  expect(cloudRow).toContain('aria-checked="false"')
})

it('reads how many are on in the section row, before and after system info', () => {
  function Summary() {
    const section = useExtensionsSection()
    return createElement('span', null, `${section.id} ${section.title} ${section.summary ?? 'none'}`)
  }
  expect(renderToStaticMarkup(createElement(Summary))).toContain(
    'extensions Extensions 2 on · 1 available',
  )
  // Nothing has loaded yet: the row shows only its title.
  const system = state.system
  state.system = undefined
  try {
    expect(renderToStaticMarkup(createElement(Summary))).toContain('none')
  } finally {
    state.system = system
  }
})
