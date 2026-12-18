/**
 * The picker's family row: it shows the Settings page at the Agents & model families section and closes the picker.
 *
 * The suite has no DOM: it renders the picker to a string, and records every element so a test can call the selection
 * a person gives the row.
 */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  records: [] as { type: unknown; props: Record<string, unknown> }[],
  ui: new Map<string, unknown>(),
  surfaces: [] as string[],
  /** What the picker did with its dialog, in order. */
  dialogs: [] as string[],
  models: undefined as { providers: unknown[]; models: unknown[] } | undefined,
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
  uiState: {
    get: (key: string) => state.ui.get(key),
    set: (key: string, value: unknown) => state.ui.set(key, value),
  },
}))
vi.mock('@/sdk', () => ({
  api: { action: async () => null, configure: async () => null },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  errorMessage: (error: unknown) => String(error),
  useDialog: () => [true, (open: boolean) => state.dialogs.push(`picker ${open}`)],
  useUltimate: () => ({ showSurface: (id: string) => state.surfaces.push(id) }),
}))
vi.mock('../../families.tsx', () => ({
  FamilyDot: () => null,
  familyOf: () => undefined,
  modelIdOf: (ref: string) => ref,
  runsOn: () => undefined,
  thinkingOf: () => undefined,
  useFamilies: () => ({ families: [] }),
}))
vi.mock('../../state.tsx', () => ({
  authLabel: () => undefined,
  dialogs: { picker: 'models.picker', login: 'models.login' },
  formatWindow: (tokens: number) => String(tokens),
  notePick: () => undefined,
  openLogin: () => undefined,
  price: (value: number) => String(value),
  selectModel: async () => undefined,
  useCurrentModel: () => ({
    id: 1,
    ref: undefined,
    thinking: undefined,
    family: undefined,
    models: state.models,
    loading: false,
    override: undefined,
  }),
  usePickerTarget: () => undefined,
}))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children: unknown }) => children,
  DialogContent: ({ children }: { children: unknown }) => children,
  DialogDescription: () => null,
  DialogTitle: () => null,
}))
vi.mock('@/components/ui/command', () => ({
  Command: ({ children }: { children: unknown }) => children,
  CommandEmpty: () => null,
  CommandGroup: ({ children }: { children: unknown }) => children,
  CommandInput: () => null,
  CommandItem: ({ children, onSelect }: { children: unknown; onSelect?: () => void }) =>
    h('button', { onClick: onSelect, type: 'button' }, children as ReactNode),
  CommandList: ({ children }: { children: unknown }) => children,
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

const { ModelPicker } = await import('../../picker.tsx')

it('opens the Settings page at the Agents & model families section, and closes the picker', () => {
  state.records.length = 0
  renderToStaticMarkup(h(ModelPicker))
  const row = state.records.find(
    (item) =>
      typeof item.props.onSelect === 'function' &&
      (Array.isArray(item.props.children) ? item.props.children : [item.props.children]).some(
        (child) => typeof child === 'string' && child.includes('Model families'),
      ),
  )
  expect(row, 'no Model families row').toBeDefined()
  ;(row!.props.onSelect as () => void)()
  expect(state.surfaces).toEqual(['settings'])
  expect(state.ui.get('ext.settings.open')).toEqual(['agents'])
  expect(state.dialogs).toContain('picker false')
})

it('orders direct matches first and runnable models before missing logins', async () => {
  const { rankModels } = await import('../../picker.tsx')
  const model = (id: string, available: boolean) => ({ id, available }) as never
  const ordered = rankModels(
    [
      model('claude-old', false),
      model('eu.anthropic.claude-opus', true),
      model('claude-opus', true),
      model('eu.claude-old', false),
    ],
    ['claude'],
  ).map((item) => item.id)
  expect(ordered).toEqual([
    'claude-opus',
    'eu.anthropic.claude-opus',
    'claude-old',
    'eu.claude-old',
  ])
})

it('lists only runnable models without a query', () => {
  const model = (id: string, available: boolean) => ({
    id,
    name: id,
    provider: 'anthropic',
    available,
    reasoning: false,
    thinkingLevels: ['off'],
    contextWindow: 200_000,
    cost: { input: 1, output: 2 },
  })
  state.models = {
    providers: [{ id: 'anthropic', name: 'anthropic', status: { configured: true } }],
    models: [model('claude-opus', true), model('claude-missing', false)],
  }
  state.records.length = 0
  const markup = renderToStaticMarkup(h(ModelPicker))
  expect(markup).toContain('claude-opus')
  expect(markup).not.toContain('claude-missing')
  state.models = undefined
})
