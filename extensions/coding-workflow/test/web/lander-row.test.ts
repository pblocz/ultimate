import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { LanderRow } from '../../lander.tsx'

// No live store in the static render; keep the real marks, state words and menu primitives.
vi.mock('@/sdk/client', () => ({}))
vi.mock('@/sdk', async () => ({
  ...(await import('@/sdk/format')),
  ...(await import('cn')),
  api: { action: () => new Promise(() => {}) },
  definePoint: (name: string) => ({ name }),
  events: { emit: () => {} },
  Provided: ({ children }: { children: () => ReactNode }) => children(),
  useConversations: () => [],
  useDocOf: () => ({}),
  useStore: () => undefined,
  useUltimate: () => ({ showSurface: () => {}, switchConversation: () => {} }),
}))

const index = {
  landerConversations: { '/repo': 7, '/repo/src': 9 },
  items: {},
  landers: {},
  queue: [],
  results: {},
}

/** A lander of another repository, one submission waiting, one landing made two hours ago. */
const render = (landing = false) =>
  renderToStaticMarkup(
    createElement(LanderRow, {
      conversation: { id: 9, title: '@lander /repo/src', busy: false },
      index: {
        ...index,
        queue: [{ id: 'submission', source: '/repo/src', state: 'queued' }],
        results: {
          submission: { lander: 9, sha: 'abc1234', steps: [{ step: 'landed', at: 7_200_000 }] },
        },
      } as never,
      now: 14_400_000,
      presence: landing ? 'working' : 'idle',
      shown: false,
      state: landing ? 'working' : 'idle',
      landing,
      toggle: createElement('button', { 'data-landed-toggle': true, type: 'button' }, 'Landed 4'),
    }),
  )

it('names the lander and the folder it serves, with its age and its menu on the first line', () => {
  const html = render()
  expect(html).toContain('>Lander</span>')
  expect(html).toContain('>/repo/src</span>')
  expect(html).toContain('>2h</span>')
  // The menu's trigger follows the age, on the same line.
  expect(html.indexOf('>2h</span>')).toBeLessThan(html.indexOf('Conversation actions'))
})

it('shows its state word and its queue on the second line, below the age', () => {
  const html = render()
  expect(html).toContain('>idle</span>')
  expect(html).toContain('queue 1')
  expect(html.indexOf('>2h</span>')).toBeLessThan(html.indexOf('>idle</span>'))
  expect(html.indexOf('>idle</span>')).toBeLessThan(html.indexOf('data-landed-toggle'))
})

it('says landing while a submission lands, in the brand colour', () => {
  const html = render(true)
  expect(html).toContain('>landing</span>')
  expect(html).toContain('text-brand')
})

it('leaves the Landed toggle outside the conversation button, so a click folds instead of opening', () => {
  const html = render()
  const before = html.slice(0, html.indexOf('<button data-landed-toggle'))
  const opened = (before.match(/<button\b/g) ?? []).length
  const closed = (before.match(/<\/button>/g) ?? []).length
  expect(opened).toBe(closed)
})
