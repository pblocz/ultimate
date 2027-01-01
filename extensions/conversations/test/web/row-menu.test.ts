/** `conversations.row-menu`: the top and item slots every provider adds to a conversation's row menu. */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  providers: [] as {
    point: string
    use: (input: number) => { top?: ReactNode; items?: ReactNode }
  }[],
}))

vi.mock('@/sdk', () => ({
  AllProvided: ({
    point,
    input,
    children,
  }: {
    point: { point: string }
    input: number
    children: (values: readonly { top?: ReactNode; items?: ReactNode }[]) => ReactNode
  }) =>
    children(
      state.providers
        .filter((provider) => provider.point === point.point)
        .map((provider) => provider.use(input)),
    ),
  definePoint: (point: string) => ({ point }),
}))

import { ConversationRowMenu, RowMenuItems, RowMenuTop } from '../../ui.tsx'

it('names the conversations.row-menu point and renders each top and item value in order', () => {
  expect(ConversationRowMenu.point).toBe('conversations.row-menu')
  state.providers = [
    {
      point: 'conversations.row-menu',
      use: (id) => ({
        top: h('span', { key: 'top', 'data-top': id }, `top ${id}`),
        items: h('span', { key: 'items', 'data-items': id }, `items ${id}`),
      }),
    },
    {
      point: 'conversations.row-menu',
      use: (id) => ({
        items: h('span', { key: 'second', 'data-second': id }, `second ${id}`),
      }),
    },
    { point: 'conversations.row-menu', use: () => ({}) },
    { point: 'conversations.row-menu', use: () => undefined as never },
    { point: 'other.point', use: () => ({ top: h('span', null, 'not mine') }) },
  ]
  const top = renderToStaticMarkup(h(RowMenuTop, { id: 7 }))
  expect(top).toContain('data-top="7"')
  expect(top).not.toContain('data-items')
  expect(top).not.toContain('not mine')
  expect(top).not.toContain('Stryker')
  const items = renderToStaticMarkup(h(RowMenuItems, { id: 7 }))
  expect(items).toContain('data-items="7"')
  expect(items).toContain('data-second="7"')
  expect(items.indexOf('data-items')).toBeLessThan(items.indexOf('data-second'))
  expect(items).not.toContain('data-top')
  expect(items).not.toContain('not mine')
  expect(items).not.toContain('Stryker')
})

it('renders nothing when no provider fills the slots', () => {
  state.providers = []
  expect(renderToStaticMarkup(h(RowMenuTop, { id: 7 }))).toBe('')
  expect(renderToStaticMarkup(h(RowMenuItems, { id: 7 }))).toBe('')
})
