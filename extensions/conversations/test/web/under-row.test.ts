/** `conversations.under-row`: every provider's rows render in discovery order for the conversation's id. */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  providers: [] as { point: string; use: (input: number) => ReactNode }[],
}))

vi.mock('@/sdk', () => ({
  AllProvided: ({
    point,
    input,
    children,
  }: {
    point: { point: string }
    input: number
    children: (values: readonly ReactNode[]) => ReactNode
  }) =>
    children(
      state.providers
        .filter((provider) => provider.point === point.point)
        .map((provider) => provider.use(input)),
    ),
  definePoint: (point: string) => ({ point }),
}))

import { UnderRow, underRows } from '../../ui.tsx'

it('renders two providers’ rows for the conversation id, in discovery order', () => {
  state.providers = [
    {
      point: 'conversations.under-row',
      use: (id) => h('span', { 'data-thread-row': id, key: 'thread' }, `thread under ${id}`),
    },
    {
      point: 'conversations.under-row',
      use: (id) => h('span', { 'data-extra-row': id, key: 'extra' }, `extra under ${id}`),
    },
    {
      point: 'other.point',
      use: () => h('span', null, 'not mine'),
    },
  ]
  const html = renderToStaticMarkup(h(UnderRow, { id: 7 }))
  expect(html).toContain('data-thread-row="7"')
  expect(html).toContain('data-extra-row="7"')
  expect(html.indexOf('data-thread-row')).toBeLessThan(html.indexOf('data-extra-row'))
  expect(html).not.toContain('not mine')
})

it('leaves out null and undefined provider rows', () => {
  const row = h('span', { key: 'row' }, 'row')
  expect(underRows([null, row, undefined])).toEqual([row])
  expect(underRows([])).toEqual([])
})
