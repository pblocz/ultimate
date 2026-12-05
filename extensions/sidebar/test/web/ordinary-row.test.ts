import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { OrdinaryRow } from '../../row.tsx'

// No live store or optional phase provider in the static render; keep the real marks and menu primitives.
vi.mock('@/sdk/client', () => ({}))
vi.mock('@/sdk', async () => ({
  ...(await import('@/sdk/format')),
  ...(await import('cn')),
  definePoint: (id: string) => ({ id }),
  Provided: ({ children }: { children: () => ReactNode }) => children(),
}))

const render = (props: Partial<Parameters<typeof OrdinaryRow>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(TooltipProvider, {
      children: createElement(OrdinaryRow, {
        conversation: { id: 10, busy: false, title: 'Plan a trip', answerAt: 1_000 },
        log: { next: 1, messages: [] },
        docked: true,
        now: 7_201_000,
        shown: false,
        unseen: false,
        onOpen: () => {},
        ...props,
      }),
    }),
  )

it('shows what a chat waits for and its last activity', () => {
  const html = render({
    overview: { runState: 'answered', activity: 'Listed three routes' },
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
  expect(html).toContain('waits on you')
  expect(html).toContain('Listed three routes')
  expect(html).toContain('2h')
})

it('keeps an idle chat quiet even when its unseen reply has activity to show', () => {
  const html = render({
    overview: { runState: 'answered', activity: 'Listed three routes' },
    unseen: true,
  })
  expect(html).toContain('Plan a trip')
  expect(html).toContain('2h')
  expect(html).toContain('New answer')
  expect(html).toContain('bg-amber-400')
  expect(html).toContain('data-status="waiting"')
  expect(html).not.toContain('Listed three routes')
  expect(html).not.toContain('>idle<')
})
