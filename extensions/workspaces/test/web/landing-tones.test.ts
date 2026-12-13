import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { StatusChip } from '../../log.tsx'
import type { Submission } from '../../log.tsx'
import { CheckoutState, QueueStep } from '../../panel.tsx'
import type { QueueEntry, Workspace } from '../../types.ts'

const now = 1_000_000
// A chip and a line need the clock, not a server: the store's reads stay empty and the time is fixed.
vi.mock('@/sdk/client', () => ({
  api: { action: async () => null },
  reads: {},
  registry: { getSnapshot: () => [], subscribe: () => () => {} },
  store: { getState: () => ({}), subscribe: () => () => {} },
  uiState: {},
}))
vi.mock('@/sdk', async () => ({
  ...(await import('@/sdk/format')),
  ...(await import('cn')),
  api: { action: async () => null },
  definePoint: (name: string) => ({ name }),
  events: { emit: () => {} },
  Provided: ({ children }: { children: () => ReactNode }) => children(),
  useConversations: () => [],
  useDocOf: () => ({}),
  useNow: () => now,
  useStore: () => undefined,
  useUltimate: () => ({ showSurface: () => {}, switchConversation: () => {} }),
}))

const submission = (state: Partial<Submission>): Submission => ({
  tip: 'abc1234',
  target: 'main',
  steps: [],
  ...state,
})

/** The chip of a submission in each state, as its submit card shows it. */
const chip = (state: Partial<Submission>) =>
  renderToStaticMarkup(createElement(StatusChip, { state: submission(state) }))

it('shows the landing step and its elapsed time in the success green, and the other states as they were', () => {
  // A submission that waits.
  const queued = chip({ position: 2 })
  expect(queued).toContain('queued #2')
  expect(queued).not.toContain('text-brand')
  expect(queued).not.toContain('text-success')
  // The one that lands now: its step, counting up, in green.
  const landing = chip({
    landing: true,
    step: 'running checks',
    steps: [{ step: 'running checks', at: now - 2_000 }],
  })
  expect(landing).toContain('running checks')
  expect(landing).toContain('>2.0s</span>')
  expect(landing).toContain('text-success')
  expect(landing).toContain('text-success/70')
  expect(landing).not.toContain('text-brand')
  // A landing that ended keeps its own colour.
  const landed = chip({
    outcome: { outcome: 'landed', sha: 'abc1234', commits: ['abc1234'], pushed: 'origin/main' },
  })
  expect(landed).toContain('Landed abc1234')
  expect(landed).toContain('text-success')
  expect(landed).not.toContain('text-brand')
})

/** A submission of the shown checkout: `state` is the lander's, and it waits for `target` otherwise. */
const entry = (state: QueueEntry['state']): QueueEntry => ({
  id: 'submission',
  conversationId: 7,
  source: '/repo',
  target: 'main',
  tip: 'abc1234',
  at: 1,
  divergence: 'None',
  state,
  ...(state === 'landing' ? { step: 'running checks' } : {}),
  steps: [],
})

const checkout = (queued: QueueEntry) =>
  renderToStaticMarkup(
    createElement(CheckoutState, { queued, workspace: { state: 'ready' } as Workspace }),
  )

it('shows the checkout line and the lander queue step in the success green while a submission lands', () => {
  const landing = entry('landing')
  expect(checkout(landing)).toContain('landing…')
  expect(checkout(landing)).toContain('text-success')
  expect(renderToStaticMarkup(createElement(QueueStep, { item: landing }))).toContain(
    'text-success',
  )
  // A queued submission keeps today's colour, in both lines.
  const queued = entry('queued')
  expect(checkout(queued)).toContain('queued')
  expect(checkout(queued)).toContain('text-brand')
  const step = renderToStaticMarkup(createElement(QueueStep, { item: queued }))
  expect(step).toContain('queued for main')
  expect(step).toContain('text-muted-foreground')
  expect(step).not.toContain('text-success')
})
