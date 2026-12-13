/**
 * Replay the picker and Manage actions without a DOM. Record the controls from each render and check the rows the
 * login dialog shows.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  records: [] as { type: unknown; props: Record<string, unknown> }[],
  providers: [] as unknown[],
  dialogs: new Set<string>(),
  hooks: undefined as { index: number; values: Map<number, unknown> } | undefined,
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
vi.mock('react', async (original) => {
  const real = await original<typeof import('react')>()
  return {
    ...real,
    useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
    useState: (initial: unknown) => {
      const hooks = state.hooks
      if (!hooks) return real.useState(initial)
      const index = hooks.index++
      if (!hooks.values.has(index)) hooks.values.set(index, initial)
      return [hooks.values.get(index), (value: unknown) => hooks.values.set(index, value)]
    },
  }
})
vi.mock('@/sdk/client.ts', () => ({ uiState: { get: () => undefined, set: () => undefined } }))
vi.mock('@/sdk', () => ({
  api: { action: async () => null, configure: async () => null },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  errorMessage: (error: unknown) => String(error),
  getConversation: () => ({ id: 1, agent: {} }),
  refreshModels: async () => undefined,
  useConversation: () => ({ id: 1, agent: {} }),
  useCopy: () => ({ copied: false, copy: () => undefined }),
  useDialog: (id: string) => [state.dialogs.has(id), () => undefined],
  useDoc: () => undefined,
  useDocOf: () => undefined,
  useModels: () => ({
    providers: state.providers,
    models: [{ id: 'gpt-test', provider: 'openai', available: false }],
  }),
  useNow: () => 0,
  useStore: () => undefined,
  useUltimate: () => ({
    open: (id: string) => state.dialogs.add(id),
    close: (id: string) => state.dialogs.delete(id),
  }),
}))
vi.mock('../../families.tsx', () => ({
  FamilyDot: () => null,
  familyOf: () => undefined,
  modelIdOf: (ref: string) => ref.split('/')[1],
  runsOn: () => 'openai/gpt-test',
  thinkingOf: () => undefined,
  useFamilies: () => ({ families: [{ name: 'default' }] }),
}))
vi.mock('@/components/ui/command', () => ({
  Command: ({ children }: { children: unknown }) => children,
  CommandEmpty: () => null,
  CommandGroup: ({ children }: { children: unknown }) => children,
  CommandInput: () => null,
  CommandItem: ({ children }: { children: unknown }) => children,
  CommandList: ({ children }: { children: unknown }) => children,
}))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: unknown; open: boolean }) => (open ? children : null),
  DialogContent: ({ children }: { children: unknown }) => children,
  DialogDescription: () => null,
  DialogTitle: () => null,
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

const { LoginDialog } = await import('../../login.tsx')
const { ModelPicker } = await import('../../picker.tsx')
const { Logins } = await import('../../section.tsx')
const { dialogs, openLogin } = await import('../../state.tsx')
const actions = {
  open: (id: string) => state.dialogs.add(id),
  close: (id: string) => state.dialogs.delete(id),
}

const provider = (
  id: string,
  name: string,
  { configured = true, type = 'api_key' }: { configured?: boolean; type?: string } = {},
) => ({
  id,
  name,
  status: { configured, source: 'stored' },
  authTypes: [{ type, name: `${name} ${type === 'oauth' ? 'OAuth' : 'API key'}` }],
})
beforeEach(() => {
  state.providers = [provider('openai-codex', 'OpenAI Codex'), provider('openai', 'OpenAI')]
  state.dialogs.clear()
  state.hooks = undefined
})

function render(component: () => ReturnType<typeof h>) {
  state.records.length = 0
  if (state.hooks) state.hooks.index = 0
  renderToStaticMarkup(h(component))
}

function manageOpenAI() {
  render(Logins)
  const button = state.records.find((item) => item.props['aria-label'] === 'Manage OpenAI')
  expect(button, 'Manage OpenAI button').toBeDefined()
  ;(button!.props.onClick as () => void)()
}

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
  manageOpenAI()
  render(LoginDialog)
  expect(rows()).toEqual(['openai'])
})

it('shows all matches when a preset in the picker needs a login', () => {
  state.providers = [
    provider('openai-codex', 'OpenAI Codex'),
    provider('openai', 'OpenAI', { configured: false }),
    provider('anthropic', 'Anthropic'),
  ]
  actions.open(dialogs.picker)
  render(ModelPicker)
  const row = state.records.find((item) => item.props.value === 'family/default')
  expect(row, 'Default preset row').toBeDefined()
  ;(row!.props.onSelect as () => void)()
  render(LoginDialog)
  expect(rows().filter((id) => id !== 'not configured')).toEqual(['openai-codex', 'openai'])
})

it('restores substring search on the first edit after Manage', () => {
  manageOpenAI()
  state.hooks = { index: 0, values: new Map() }
  render(LoginDialog)
  expect(rows()).toEqual(['openai'])
  const input = state.records.find((item) => item.type === 'input')
  expect(input, 'provider search').toBeDefined()
  ;(input!.props.onChange as (event: { target: { value: string } }) => void)({
    target: { value: 'openai ' },
  })
  render(LoginDialog)
  expect(state.records.find((item) => item.type === 'input')?.props.value).toBe('openai ')
  expect(rows()).toEqual(['openai', 'openai-codex'])
})

it('starts on the provider list when nothing named one', () => {
  openLogin(actions)
  render(LoginDialog)
  // Configured first, then by name: the list as it was.
  expect(rows()).toEqual(['openai', 'openai-codex'])
})

it('lists configured logins first, then a subscription before an API key', () => {
  state.providers = [
    provider('b', 'Bravo', { configured: false, type: 'oauth' }),
    provider('a', 'Alpha'),
    provider('c', 'Charlie', { type: 'oauth' }),
  ]
  openLogin(actions)
  render(LoginDialog)
  // The trailing 'not configured' is the row's open hint, not a provider id.
  expect(rows().filter((id) => id !== 'not configured')).toEqual(['c', 'a', 'b'])
})

it('starts with a blank provider search before any request', async () => {
  vi.resetModules()
  const { LoginDialog: FreshLoginDialog } = await import('../../login.tsx')
  // Mount the dialog without an openLogin request to check its initial state.
  actions.open(dialogs.login)
  render(FreshLoginDialog)
  expect(state.records.find((item) => item.type === 'input')?.props.value).toBe('')
  expect(rows()).toEqual(['openai', 'openai-codex'])
})
