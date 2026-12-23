import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  ui: new Map<string, unknown>(),
}))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
}))
vi.mock('@/sdk', () => ({
  api: { action: async () => undefined },
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  defineWebExtension: (facet: unknown) => facet,
  docRef: (kind: string) => ({ kind }),
  switched: false,
  useConnection: () => ({ status: 'open', since: 0 }),
  useConversations: () => [],
  useDocOf: () => undefined,
  useEvents: () => [],
  useExtensionUiState: (key: string, initial: unknown) => {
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
  useNow: () => 1_700_000_000_000,
}))
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: { children?: ReactNode }) => children ?? null,
  PopoverTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
  PopoverContent: ({ children }: { children?: ReactNode }) =>
    h('div', { 'data-popover': '' }, children),
}))
vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, disabled }: { checked?: boolean; disabled?: boolean }) =>
    h('button', {
      'data-switch': '',
      'aria-checked': checked,
      disabled,
      type: 'button',
    }),
}))
vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, disabled }: { checked?: boolean; disabled?: boolean }) =>
    h('input', {
      'data-checkbox': '',
      type: 'checkbox',
      checked,
      disabled,
      readOnly: true,
    }),
}))
vi.mock('@ultimate/ext/messages/ui.tsx', () => ({
  MessagesDoc: { kind: 'messages' },
  emptyMessages: { messages: [] },
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({ OverviewDoc: { kind: 'overview' } }))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  StandingDoc: { kind: 'standing' },
  useDefaultConversation: () => ({ id: undefined }),
}))
vi.mock('@ultimate/ext/coding-tools/ui.tsx', () => ({ Committed: { name: 'committed' } }))
vi.mock('@ultimate/ext/workspaces/ui.tsx', () => ({
  CheckRan: { name: 'check' },
  SubmissionLanded: { name: 'landed' },
}))
vi.mock('@ultimate/ext/lineage/ui.tsx', () => ({ Branched: { name: 'branched' } }))

type Facet = {
  slots: Record<string, { id?: string; component: (props: unknown) => ReactNode }[]>
  commands?: unknown[]
}

it('shows only the notification controls in the status-bar popover and registers no command', async () => {
  const facet = (await import('../../web.tsx')).default as unknown as Facet
  expect(facet.slots['statusline.right']).toMatchObject([{ id: 'sounds.control' }])
  const Control = facet.slots['statusline.right'][0].component
  const rendered = renderToStaticMarkup(h(Control, {}))
  expect(rendered.match(/data-switch/g)?.length).toBe(1)
  expect(rendered).toContain('Sounds')
  expect(rendered).toContain('Volume')
  expect(rendered).toContain('aria-label="Volume"')
  expect(rendered.match(/data-checkbox/g)?.length).toBe(4)
  for (const label of ['Needs input', 'Finished', 'Failed', 'Landed']) {
    expect(rendered).toContain(label)
    expect(rendered).toContain(`aria-label="Play ${label}"`)
  }
  expect(rendered).toContain('Landings from any branch; other sounds from the default conversation')
  expect(rendered).not.toContain('Narrator')
  expect(rendered).not.toContain('Sound of agents')
  expect(facet.commands ?? []).toEqual([])
})

it('shows the muted icon while sounds are off', async () => {
  const facet = (await import('../../web.tsx')).default as unknown as Facet
  const Control = facet.slots['statusline.right'][0].component
  state.ui.clear()
  state.ui.set('muted', true)
  const rendered = renderToStaticMarkup(h(Control, {}))
  expect(rendered).toContain('lucide-volume-off')
  expect(rendered).not.toContain('lucide-volume-2')
  state.ui.clear()
  const unmuted = renderToStaticMarkup(h(Control, {}))
  expect(unmuted).toContain('lucide-volume-2')
  expect(unmuted).not.toContain('lucide-volume-off')
})
