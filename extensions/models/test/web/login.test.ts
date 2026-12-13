/**
 * The login dialog opened on one provider, as Manage does: its rows start with that provider, even while another
 * provider's id also matches the search it opens with.
 *
 * The suite has no DOM: it renders the dialog to a string, and records every element so a test can read the rows in the
 * order the dialog draws them.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  records: [] as { type: unknown; props: Record<string, unknown> }[],
  providers: [] as unknown[],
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
  errorMessage: (error: unknown) => String(error),
  getConversation: () => ({}),
  refreshModels: async () => undefined,
  useConversation: () => ({ id: 1 }),
  useCopy: () => ({ copied: false, copy: () => undefined }),
  useDialog: () => [true, () => undefined],
  useDoc: () => undefined,
  useDocOf: () => undefined,
  useModels: () => ({ providers: state.providers, models: [] }),
  useNow: () => 0,
  useStore: () => undefined,
  useUltimate: () => ({ open: () => undefined, close: () => undefined }),
}))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children: unknown }) => children,
  DialogContent: ({ children }: { children: unknown }) => children,
  DialogDescription: () => null,
  DialogTitle: () => null,
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

const { LoginDialog } = await import('../../login.tsx')
const { openLogin } = await import('../../state.tsx')

const provider = (
  id: string,
  name: string,
  {
    configured = true,
    type = 'api_key',
  }: { configured?: boolean; type?: string } = {},
) => ({
  id,
  name,
  status: { configured, source: 'stored' },
  authTypes: [{ type, name: `${name} ${type === 'oauth' ? 'OAuth' : 'API key'}` }],
})
state.providers = [provider('openai-codex', 'OpenAI Codex'), provider('openai', 'OpenAI')]

/** The provider ids of the dialog's rows, in the order it draws them. */
function rows() {
  return state.records.flatMap((item) => {
    if (item.type !== 'span') return []
    const children = item.props.children
    // The row's provider id is the one span of this size and tone; the other spans hold its name and type.
    return typeof children === 'string' &&
      typeof item.props.className === 'string' &&
      item.props.className.includes('text-muted-foreground/50')
      ? [children]
      : []
  })
}

it('starts on the provider Manage asked for alone, not on another whose id also matches', () => {
  state.records.length = 0
  openLogin({ open: () => undefined, close: () => undefined }, 'openai')
  renderToStaticMarkup(h(LoginDialog))
  // `openai-codex` also carries the id `openai` in its search text: it must not be offered here.
  expect(rows()).toEqual(['openai'])
})

it('starts on the provider list when nothing named one', () => {
  state.records.length = 0
  openLogin({ open: () => undefined, close: () => undefined })
  renderToStaticMarkup(h(LoginDialog))
  // Configured first, then by name: the list as it was.
  expect(rows()).toEqual(['openai', 'openai-codex'])
})

it('lists configured logins first, then a subscription before an API key', () => {
  state.providers = [
    provider('b', 'Bravo', { configured: false, type: 'oauth' }),
    provider('a', 'Alpha'),
    provider('c', 'Charlie', { type: 'oauth' }),
  ]
  state.records.length = 0
  openLogin({ open: () => undefined, close: () => undefined })
  renderToStaticMarkup(h(LoginDialog))
  // The trailing 'not configured' is the row's open hint, not a provider id.
  expect(rows().filter((id) => id !== 'not configured')).toEqual(['c', 'a', 'b'])
})

