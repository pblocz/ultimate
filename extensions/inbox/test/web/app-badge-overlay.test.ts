/**
 * The badge as every surface gets it: the Inbox extension's `overlay` slot, rendered with the Inbox closed. Server
 * rendering has no commit phase, so `react`'s `useEffect` runs each effect when its dependencies change, as React does.
 */
import { createElement } from 'react'
import type { EffectCallback } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import type { Message } from '@ultimate/ext/messages/refs.ts'

const state = vi.hoisted(() => ({
  log: undefined as { messages: Message[] } | undefined,
  /** The notices document, read apart from the log: `undefined` until it arrives. */
  open: undefined as { items: { key: string }[] } | undefined,
  deps: undefined as unknown[] | undefined,
}))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useEffect: (effect: EffectCallback, deps?: unknown[]) => {
    const previous = state.deps
    if (
      !previous ||
      !deps ||
      deps.length !== previous.length ||
      deps.some((value, index) => !Object.is(value, previous[index]))
    )
      effect()
    state.deps = deps
  },
}))
vi.mock('@/sdk', () => ({
  AllProvided: ({ children }: { children: (values: unknown[]) => unknown }) => children([]),
  api: { action: async () => null },
  cn: (...classes: string[]) => classes.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (config: unknown) => config,
  events: { emit: () => {} },
  formatAgo: () => '',
  formatTime: () => '',
  Header: () => null,
  PhonePaletteButton: () => null,
  provide: () => ({}),
  Sidebar: () => null,
  useDocOf: (_conversation: number, ref: { kind: string }) =>
    ref.kind === 'messages' ? state.log : state.open,
  useEvent: () => {},
  useNow: () => 0,
  useUltimate: () => ({}),
  useViewport: () => 'desktop',
}))
vi.mock('@/components/ui/button', () => ({ Button: () => null }))
vi.mock('@/components/ui/kbd', () => ({ Kbd: () => null }))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  FeatureTag: () => null,
  useOverview: () => ({}),
  useStandingName: () => undefined,
}))
vi.mock('@ultimate/ext/messages/ui.tsx', () => ({
  Body: () => null,
  emptyMessages: { messages: [] },
  MessageImages: () => null,
  MessagesDoc: { kind: 'messages' },
  questionLine: () => undefined,
  stateTone: { waits: '' },
}))
vi.mock('@ultimate/ext/questions/card.tsx', () => ({ MessageQuestions: () => null }))
vi.mock('@ultimate/ext/sidebar/ui.tsx', () => ({ UnderUltimate: {} }))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  openDefaultConversation: () => {},
  useDefaultConversation: () => ({}),
}))

const ask = (id: number, fields: Partial<Message> = {}): Message => ({
  id,
  from: 40 + id,
  to: 'user',
  text: `Question ${id}`,
  at: id * 100,
  reply: true,
  state: 'delivered',
  ...fields,
})

afterEach(() => {
  state.log = undefined
  state.open = undefined
  state.deps = undefined
  vi.unstubAllGlobals()
})

it('draws the badge beside every surface', async () => {
  // Imported here, not at this file's top: the registration runs inside the test that proves it.
  const extension = (await import('../../web.tsx')).default as { slots: { overlay: unknown[] } }
  const { AppBadge } = await import('../../badge.tsx')
  // The whole list, because `toContain` passes on a missing list: `AppBadge` follows `InboxLink` in the overlay.
  expect(extension.slots.overlay).toEqual([expect.any(Function), AppBadge])
})

it('shows the waiting count on the app icon with the Inbox closed, and clears it at zero', async () => {
  const { AppBadge } = await import('../../badge.tsx')
  const icon = {
    setAppBadge: vi.fn<(count?: number) => Promise<void>>(async () => {}),
    clearAppBadge: vi.fn<() => Promise<void>>(async () => {}),
  }
  vi.stubGlobal('navigator', icon)
  const draw = () => renderToStaticMarkup(createElement(AppBadge))
  // Before the messages arrive the icon keeps whatever another window set.
  draw()
  expect(icon.setAppBadge).not.toHaveBeenCalled()
  expect(icon.clearAppBadge).not.toHaveBeenCalled()
  // A page that loads the messages before the alerts keeps the icon as it was: an alert may still arrive.
  state.log = { messages: [] }
  draw()
  expect(icon.clearAppBadge).not.toHaveBeenCalled()
  state.open = { items: [] }
  state.log = { messages: [ask(1), ask(2), ask(3, { state: 'answered' })] }
  draw()
  expect(icon.setAppBadge).toHaveBeenLastCalledWith(2)
  // An alert alone counts too: the badge is the sidebar row's count, not only the questions'.
  state.log = { messages: [ask(1, { state: 'answered' }), ask(2, { state: 'answered' })] }
  state.open = { items: [{ key: 'notice:1' }] }
  draw()
  expect(icon.setAppBadge).toHaveBeenLastCalledWith(1)
  // Answering one of two: the icon counts the one that waits.
  state.log = { messages: [ask(1, { state: 'answered' }), ask(2, { state: 'answered' })] }
  state.open = { items: [] }
  draw()
  expect(icon.clearAppBadge).toHaveBeenCalledOnce()
})
