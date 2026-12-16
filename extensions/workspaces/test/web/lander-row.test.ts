import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import type { ConversationState } from '@ultimate/ext/conversations/ui.tsx'
import type { useWorkspaceIndex } from '@ultimate/ext/workspaces/ui.tsx'
import { LanderRow, landingOf, landerPresence } from '../../lander-row.tsx'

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

/**
 * A lander of another repository, one submission waiting, one landing made two hours ago; `landing` adds a submission
 * in the `landing` state, which the sidebar's own rule turns into the row's presence and word.
 */
function render(landing = false) {
  const seen = {
    ...index,
    queue: [
      { id: 'submission', source: '/repo/src', state: 'queued' },
      ...(landing ? [{ id: 'landing', source: '/repo/src', state: 'landing', steps: [] }] : []),
    ],
    results: {
      submission: { lander: 9, sha: 'abc1234', steps: [{ step: 'landed', at: 7_200_000 }] },
    },
  } as unknown as ReturnType<typeof useWorkspaceIndex>
  const working = landingOf(seen, 9)
  const state: ConversationState = working ? 'working' : 'idle'
  return renderToStaticMarkup(
    createElement(LanderRow, {
      conversation: { id: 9, title: '@lander /repo/src', busy: false },
      index: seen,
      now: 14_400_000,
      presence: landerPresence(state, false, working),
      shown: false,
      state,
      landing: working,
      toggle: createElement('button', { 'data-landed-toggle': true, type: 'button' }, 'Landed 4'),
    }),
  )
}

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

it('says landing in the success green, with a pulsing green dot, while a submission lands', () => {
  const html = render(true)
  expect(html).toMatch(/class="shrink-0 text-success">landing<\/span>/)
  expect(html).toContain('data-presence="landing"')
  expect(html).toContain('animate-pulse-dot bg-success')
})

it('keeps the idle lander as it was', () => {
  const html = render()
  expect(html).toMatch(/class="shrink-0">idle<\/span>/)
  expect(html).toContain('data-presence="idle"')
  expect(html).toContain('bg-muted-foreground/60')
})

it('leaves the Landed toggle outside the conversation button, so a click folds instead of opening', () => {
  const html = render()
  const before = html.slice(0, html.indexOf('<button data-landed-toggle'))
  const opened = (before.match(/<button\b/g) ?? []).length
  const closed = (before.match(/<\/button>/g) ?? []).length
  expect(opened).toBe(closed)
})
