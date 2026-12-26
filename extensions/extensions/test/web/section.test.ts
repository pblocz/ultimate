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
  /** The secret list the section reads, as the secrets action returns it. */
  secrets: [] as unknown[],
  setup: undefined as unknown,
  described: undefined as unknown,
  /** What the section asked of the shell, and the durable keys it read. */
  surfaces: [] as string[],
  emitted: [] as unknown[],
  uiKeys: [] as string[],
  /** The rows the durable state holds open. */
  open: undefined as string[] | undefined,
  /** The inputs the section asked other extensions' points for. */
  points: [] as unknown[],
  /** Every element the last render created, so a test can reach the control it clicks. */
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
    data:
      ref.name === 'setup'
        ? state.setup
        : ref.name === 'extensions'
          ? state.described
          : ref.name === 'list'
            ? state.secrets
            : [],
    refetch: async () => undefined,
  }),
  useEvent: () => undefined,
  useExtensionUiState: (key: string, initial: unknown) => {
    state.uiKeys.push(key)
    return [state.open ?? initial, () => undefined]
  },
  useExtensions: () => [],
  useSystem: () => state.system,
  useUltimate: () => ({ showSurface: (id: string) => state.surfaces.push(id) }),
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
    events: { emit: (name: string, data?: unknown) => state.emitted.push([name, data]) },
    provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
    shortenPath: (path: string) => path,
    Provided: ({ children, input }: { children: (part: unknown) => unknown; input: string }) => {
      state.points.push(input)
      // What `mcp` provides: the servers under its own row.
      return children(input === 'mcp' ? 'mcp server list' : undefined)
    },
    useAction: hooks.useAction,
    useCommands: hooks.useCommands,
    useEvent: () => undefined,
    useExtensionUiState: hooks.useExtensionUiState,
    useExtensions: hooks.useExtensions,
    useSystem: hooks.useSystem,
    useUltimate: hooks.useUltimate,
  }
})
vi.mock('@ultimate/ext/secrets/ui.tsx', () => ({
  ListAction: { name: 'list', extension: 'secrets' },
}))

const { ExtensionsSection } = await import('../../panel.tsx')
const { useExtensionsSection } = await import('../../web.tsx')

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}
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
  {
    name: 'activity',
    source: 'builtin',
    enabled: true,
    layer: 'default',
    readme: 'The activity tab.',
  },
  {
    name: 'agent',
    source: 'builtin',
    enabled: true,
    layer: 'default',
    readme: 'The agent surface.',
  },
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
    return createElement(
      'span',
      null,
      `${section.id} ${section.title} ${section.summary ?? 'none'}`,
    )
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

it("keeps its open rows under a key of its own, not the page's", () => {
  state.uiKeys.length = 0
  renderToStaticMarkup(createElement(ExtensionsSection))
  // The page keys its section rows under `open`; a section body is drawn in the page's context, so the section must
  // not read that one: closing a detail row would close the whole section.
  expect(state.uiKeys).toContain('openExtensions')
  expect(state.uiKeys).not.toContain('open')
})

it('emits secrets:open from the Secrets line and a row link, without switching surfaces', () => {
  state.surfaces.length = 0
  state.emitted.length = 0
  state.records.length = 0
  state.secrets = [
    { name: 'API_KEY', set: false, declaredBy: ['activity'] },
    { name: 'OTHER_KEY', set: true, declaredBy: ['activity'] },
  ]
  try {
    renderToStaticMarkup(createElement(ExtensionsSection))
    const control = (children: unknown) =>
      (Array.isArray(children) ? children : [children]).some(
        (child) =>
          child &&
          typeof child === 'object' &&
          String((child as { props?: { children?: unknown } }).props?.children).includes(
            'Secrets',
          ),
      )
    // The line is a button; its click asks for the Secrets section of the Settings page.
    const line = state.records.find((item) => item.type === 'button' && control(item.props.children))
    expect(line, 'no Secrets line').toBeDefined()
    ;(line!.props.onClick as () => void)()
    // A secret row's Add asks for that row.
    const text = (children: unknown): string => {
      if (typeof children === 'string') return children
      if (Array.isArray(children)) return children.map(text).join('')
      if (children && typeof children === 'object' && 'props' in children)
        return text((children as { props?: { children?: unknown } }).props?.children)
      return ''
    }
    const row = state.records.filter(
      (item) => item.type === 'button' && text(item.props.children).trim() === 'Add',
    )
    expect(row).toHaveLength(1)
    ;(row[0].props.onClick as () => void)()
    expect(state.emitted).toEqual([
      ['secrets:open', {}],
      ['secrets:open', { name: 'API_KEY' }],
    ])
    expect(state.surfaces).toEqual([])
  } finally {
    state.secrets = []
  }
})

it('ties each value to its own row', () => {
  const markup = renderToStaticMarkup(createElement(ExtensionsSection))
  // Each row sits in the group its state names: an enabled one under On, a disabled one under Available.
  const on = markup.slice(
    markup.indexOf('aria-label="On"'),
    markup.indexOf('aria-label="Available"'),
  )
  const available = markup.slice(markup.indexOf('aria-label="Available"'))
  expect(on).toContain('>activity<')
  expect(on).toContain('>agent<')
  expect(on).not.toContain('>cloud<')
  expect(available).toContain('>cloud<')
  expect(available).not.toContain('>activity<')
  // A row's switch names that row, and its layer sits in it.
  expect(markup).toContain('aria-label="activity everywhere"')
  const activity = markup.slice(markup.indexOf('>activity<'), markup.indexOf('>agent<'))
  expect(activity).toContain('built-in')
  expect(activity).toContain('default')
})

it('shows in an open row what that extension adds to it', () => {
  state.open = ['mcp']
  state.points.length = 0
  const system = state.system as { extensions: unknown[] }
  const before = system.extensions
  system.extensions = [...before, extension('mcp')]
  try {
    const markup = renderToStaticMarkup(createElement(ExtensionsSection))
    // The row asks the point for its own name, and renders what it gets back.
    expect(state.points).toContain('mcp')
    expect(markup).toContain('mcp server list')
  } finally {
    system.extensions = before
    state.open = undefined
  }
})
