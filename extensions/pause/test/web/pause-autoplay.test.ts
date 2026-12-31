import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  doc: undefined as Record<string, unknown> | undefined,
  pauseState: undefined as Record<string, unknown> | undefined,
  now: 1_700_000_000_000,
}))

vi.mock('@/sdk', () => ({
  api: { action: async () => undefined },
  attention: (renderer: unknown) => renderer,
  Card: ({
    children,
    attention: _attention,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) =>
    createElement('section', props, children),
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: (error: unknown) => String(error),
  formatDuration: (ms: number) => `${ms}ms`,
  getState: () => ({}),
  ParkedRuns: { name: 'parked' },
  provide: () => ({}),
  useAction: () => ({ data: state.pauseState }),
  useDocOf: () => state.doc,
  useNow: () => state.now,
  useTasks: () => undefined,
  useViewport: () => 'desktop',
  useUltimate: () => ({ switchConversation: () => {} }),
}))
vi.mock('@/sdk/client.ts', () => ({ store: { notify: () => {} } }))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  ConversationRef: ({ id }: { id: number }) => createElement('span', null, `#${id}`),
  ConversationRowMenu: { point: 'conversations.row-menu' },
}))
vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    variant: _variant,
    size: _size,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) =>
    createElement('button', props, children),
}))
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: { children?: ReactNode }) => children ?? null,
  PopoverTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
  PopoverContent: ({ children }: { children?: ReactNode }) => createElement('div', null, children),
}))

const limit = {
  provider: 'anthropic',
  model: 'claude-opus-5-5',
  error: '429 rate limited',
  at: 1000,
  conversationId: 2,
}

const facet = async () =>
  (await import('../../web.tsx')).default as unknown as {
    entries: Record<string, (props: { entry: EntryRecord }) => ReactNode>
    slots: {
      'statusline.right': {
        id?: string
        component: (props: Record<string, never>) => ReactNode
        phone?: boolean
      }[]
    }
  }

it('shows the effective play-by-itself time on the rate-limit card', async () => {
  const entry = { data: limit } as unknown as EntryRecord
  const pause = await facet()
  expect(pause.slots['statusline.right']).toMatchObject([
    { id: 'pause.item', phone: true },
    { id: 'pause.play', phone: true },
  ])
  const Card = pause.entries['pause.limit']
  state.doc = { paused: true, since: 500, limit }
  expect(renderToStaticMarkup(createElement(Card, { entry }))).toContain(
    'Plays by itself 30 min after the limit, or press Play',
  )
  state.doc = { paused: true, since: 500, limit, autoPlay: false }
  expect(renderToStaticMarkup(createElement(Card, { entry }))).toContain(
    'Nothing retries until you press Play',
  )
  state.doc = { paused: true, since: 500, limit, manual: true, autoPlay: 30 }
  expect(renderToStaticMarkup(createElement(Card, { entry }))).toContain(
    'Nothing retries until you press Play',
  )
  state.doc = { paused: false, since: 500, limit, autoPlay: 30 }
  expect(renderToStaticMarkup(createElement(Card, { entry }))).toContain(
    'Nothing retries until you press Play',
  )
  state.doc = undefined
  expect(renderToStaticMarkup(createElement(Card, { entry }))).toContain(
    'Nothing retries until you press Play',
  )
})

it('checks the play-by-itself control only when the state has a delay', async () => {
  const Item = (await facet()).slots['statusline.right'][0].component
  state.doc = { paused: true, since: 500 }
  state.pauseState = { paused: true, since: 500, running: [], autoPlay: 30 }
  const on = renderToStaticMarkup(createElement(Item, {}))
  const checked = /<input[^>]*type="checkbox"[^>]*>/.exec(on)?.[0] ?? ''
  const number = /<input[^>]*type="number"[^>]*>/.exec(on)?.[0] ?? ''
  expect(checked).toMatch(/checked/)
  expect(number).toContain('value="30"')
  state.pauseState = { paused: true, since: 500, running: [] }
  const off = renderToStaticMarkup(createElement(Item, {}))
  const unchecked = /<input[^>]*type="checkbox"[^>]*>/.exec(off)?.[0] ?? ''
  expect(unchecked).not.toMatch(/checked/)
})
