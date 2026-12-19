import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { PinnedList, PinnedRow } from '../../pinned.tsx'

// No live store or optional phase provider in the static render; keep the real marks and menu primitives.
const state = vi.hoisted(() => ({ pins: [] as number[] }))
vi.mock('@/sdk/client', () => ({}))
vi.mock('@/sdk', async () => ({
  ...(await import('@/sdk/format')),
  ...(await import('cn')),
  definePoint: (id: string) => ({ id }),
  Provided: ({
    children,
    point,
  }: {
    children: (value: unknown) => ReactNode
    point: { id?: string }
  }) =>
    children(point?.id === 'conversations.phase' ? { word: 'writing', waiting: false } : undefined),
  AllProvided: ({ children }: { children: (values: readonly unknown[]) => ReactNode }) =>
    children([]),
  ParkedRuns: { point: 'ultimate.parked' },
  useConversations: () => chats,
  useUiState: (key: string) => [key === 'ext.conversations.pinned' ? state.pins : [], () => {}],
  useUltimate: () => ({ showSurface: () => {}, switchConversation: () => {} }),
}))
const chats = [
  { id: 3, label: 'chat', title: 'Plan a trip', busy: false, inputAt: 1_000, answerAt: 1_000 },
]
vi.mock('../../ordinary.tsx', () => ({
  useChatRows: () => ({
    conversations: chats,
    docked: true,
    list: chats,
    log: { next: 1, messages: [] },
    now: 7_201_000,
    overview: {},
    primary: undefined,
    seen: {},
    setSeen: () => {},
    shownId: undefined,
  }),
}))

const render = (props: Partial<Parameters<typeof PinnedRow>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(PinnedRow, {
      conversation: { id: 10, busy: false, title: 'Plan a trip', answerAt: 1_000 },
      docked: true,
      log: { next: 1, messages: [] },
      now: 7_201_000,
      shown: false,
      unseen: false,
      ...props,
    }),
  )

it('starts with the pin, the state dot and the title, then shows the label tag, state word and age', () => {
  const html = render({ overview: { runState: 'answered', feature: 'Sidebar pins' } })
  expect(html).toContain('data-ui="pinned-row"')
  const pin = html.indexOf('lucide-pin')
  const dot = html.indexOf('data-status="idle"')
  const title = html.indexOf('Plan a trip')
  expect(pin).toBeGreaterThan(-1)
  expect(pin).toBeLessThan(dot)
  expect(dot).toBeLessThan(title)
  expect(html).toContain('data-feature="Sidebar pins"')
  expect(html.indexOf('data-feature="Sidebar pins"')).toBeGreaterThan(title)
  expect(html).toContain('>idle<')
  expect(html).toContain('2h')
})

it('keeps an idle pinned chat’s word and turns its dot amber for an unseen answer', () => {
  const html = render({ unseen: true })
  expect(html).toContain('data-status="waiting"')
  expect(html).toContain('bg-amber-400')
  expect(html).toContain('>idle<')
})

it('always says where a pinned chat stands, also while it only waits', () => {
  const working = render({
    conversation: { id: 10, busy: true, title: 'Plan a trip' },
  })
  expect(working).toContain('>writing<')
  expect(working).toContain('data-status="working"')

  const waiting = render({
    log: {
      next: 2,
      messages: [
        {
          id: 1,
          from: 10,
          to: 'user',
          reply: true,
          state: 'delivered',
          text: 'Which route?',
          at: 2_000,
        },
      ],
    },
  })
  expect(waiting).toContain('>waits on you<')

  const failed = render({ overview: { runState: 'error' } })
  expect(failed).toContain('>failed<')
  expect(failed).toContain('data-status="failed"')
})

it('draws the group only while a chat is pinned', () => {
  expect(renderToStaticMarkup(createElement(PinnedList, {}))).toBe('')
  state.pins = [3]
  const html = renderToStaticMarkup(createElement(PinnedList, {}))
  expect(html).toContain('aria-label="Pinned conversations"')
  expect(html).toContain('Plan a trip')
})
