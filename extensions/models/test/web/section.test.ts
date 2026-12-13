/**
 * Models & logins, the section that shows which providers have a login and opens the login dialog: the provider rows,
 * its count, and the two ways into the dialog.
 *
 * The suite has no DOM: it renders the section to a string, and records every element so a test can call the click a
 * person gives a control.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  records: [] as { type: unknown; props: Record<string, unknown> }[],
  /** What the shell did: the dialogs it opened and closed. */
  dialogs: [] as string[],
  providers: [] as unknown[],
  /** Whether the model list has loaded yet. */
  loaded: true,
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
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
vi.mock('@/sdk/client.ts', () => ({ uiState: { get: () => undefined, set: () => undefined } }))
vi.mock('@/sdk', () => ({
  api: { action: async () => null, configure: async () => null },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  getConversation: () => ({}),
  useConversation: () => ({ id: 1 }),
  useDocOf: () => undefined,
  useModels: () =>
    state.loaded ? { providers: state.providers, models: [] } : undefined,
  useStore: () => undefined,
  useUltimate: () => ({
    open: (id: string) => state.dialogs.push(`open ${id}`),
    close: (id: string) => state.dialogs.push(`close ${id}`),
  }),
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

const { Logins, useLoginsSection } = await import('../../section.tsx')
const { dialogs, useLoginProvider } = await import('../../state.tsx')
const { SettingsSection } = await import('@ultimate/ext/settings/ui.tsx')

const provider = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  name: id,
  status: { configured: true, source: 'stored' },
  authTypes: [{ type: 'api_key', name: `${id} API key` }],
  ...overrides,
})
state.providers = [
  provider('anthropic', { name: 'Anthropic' }),
  provider('opencode-go', {
    name: 'OpenCode Go',
    status: { configured: true, source: 'environment' },
  }),
  provider('openai', { name: 'OpenAI', status: { configured: false } }),
]

/** The summary the row shows, from a render: the hook runs inside a component, as the page runs it. */
function Summary() {
  return h('span', { 'data-summary': true }, useLoginsSection().summary ?? 'none')
}
/** What the login dialog would open on. */
function LoginTarget() {
  return h('span', { 'data-target': true }, useLoginProvider() ?? 'none')
}
const render = (component: () => unknown) => {
  state.records.length = 0
  return renderToStaticMarkup(h(component as () => null))
}
/** The one control with this `aria-label`, or reading this text among its own children, as a click reaches it. */
function control(match: { label?: string; text?: string }) {
  const children = (props: Record<string, unknown>) =>
    (Array.isArray(props.children) ? props.children : [props.children]).filter(
      (child): child is string => typeof child === 'string',
    )
  const found = state.records.filter(
    (item) =>
      typeof item.type === 'string' &&
      (match.label === undefined
        ? children(item.props).some((child) => child.includes(match.text ?? ''))
        : item.props['aria-label'] === match.label),
  )
  expect(found, `no single control reading ${match.label ?? match.text}`).toHaveLength(1)
  return found[0].props as { onClick: () => void }
}

it('lists each provider with a login, with how it is configured, and leaves out one without', () => {
  const markup = render(Logins)
  // The file the logins live in, which pi shares.
  expect(markup).toContain('~/.pi/agent/auth.json')
  expect(markup).toContain('Anthropic')
  expect(markup).toContain('anthropic')
  expect(markup).toContain('stored')
  expect(markup).toContain('OpenCode Go')
  expect(markup).toContain('env')
  // Each label sits in its own row: a stored login is not the environment one.
  const anthropic = markup.slice(markup.indexOf('>Anthropic<'), markup.indexOf('>OpenCode Go<'))
  const opencode = markup.slice(markup.indexOf('>OpenCode Go<'))
  expect(anthropic).toContain('stored')
  expect(anthropic).toContain('Manage Anthropic')
  expect(opencode).toContain('env')
  expect(opencode).toContain('Manage OpenCode Go')
  // No login: no row, and nothing about it in the section.
  expect(markup).not.toContain('OpenAI')
  // Its closed row reads the count.
  expect(render(Summary)).toContain('2 logins')
})

it('opens the login dialog on a provider from Manage, and on none from the button', () => {
  render(Logins)
  control({ label: 'Manage Anthropic' }).onClick()
  expect(state.dialogs).toEqual([`close ${dialogs.picker}`, `open ${dialogs.login}`])
  expect(render(LoginTarget)).toContain('anthropic')
  // The section's own button opens the dialog on the provider list.
  state.dialogs.length = 0
  render(Logins)
  control({ text: 'Log in to a provider' }).onClick()
  expect(state.dialogs).toEqual([`close ${dialogs.picker}`, `open ${dialogs.login}`])
  expect(render(LoginTarget)).toContain('none')
})

it('shows no row and no count before the model list has loaded', () => {
  state.loaded = false
  try {
    const markup = render(Logins)
    expect(markup).toContain('~/.pi/agent/auth.json')
    expect(markup).not.toContain('Manage')
    // Without a count there is no summary: the row shows only its title.
    expect(render(Summary)).toContain('none')
  } finally {
    state.loaded = true
  }
})

it('reads one login in the singular', () => {
  const [first] = state.providers
  state.providers = [first]
  try {
    expect(render(Summary)).toContain('1 login')
  } finally {
    state.providers = [first, ...state.providers.slice(1)]
  }
})

it("supplies the section under the page's id and title", () => {
  function Section() {
    const { id, title } = useLoginsSection()
    return h('span', { 'data-section': true }, `${id} ${title}`)
  }
  // The page's own title orders it first, and every section names its id, which a command opens.
  expect(SettingsSection.point).toBe('settings.section')
  expect(render(Section)).toContain('models Models &amp; logins')
})
