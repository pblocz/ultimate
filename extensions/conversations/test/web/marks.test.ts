/** A standing agent's tile: its corner presence dot, and the unseen answer dot in the same place. */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.mock('@/sdk', () => ({
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  useDocOf: () => ({}),
}))
vi.mock('@/components/ui/tooltip', () => {
  const pass = ({ children }: { children?: ReactNode }) => children ?? null
  return { Tooltip: pass, TooltipContent: pass, TooltipTrigger: pass }
})

import { AgentMark } from '../../marks.tsx'

it('draws the unseen presence as an amber dot in the presence dot’s place, labelled New answer', () => {
  const unseen = renderToStaticMarkup(h(AgentMark, { name: 'sync', presence: 'unseen' }))
  const idle = renderToStaticMarkup(h(AgentMark, { name: 'sync', presence: 'idle' }))
  expect(unseen).toContain('data-agent-mark="sync"')
  expect(unseen).toContain('data-presence="unseen"')
  expect(unseen).toContain(
    'absolute -right-0.5 -bottom-0.5 rounded-full ring-2 ring-sidebar size-2 bg-amber-400',
  )
  expect(unseen).toContain('aria-label="New answer"')
  expect(unseen).toContain('role="img"')
  expect(idle).toContain('data-presence="idle"')
  expect(idle).toContain(
    'absolute -right-0.5 -bottom-0.5 rounded-full ring-2 ring-sidebar size-2 bg-muted-foreground/60',
  )
  expect(idle).not.toContain('aria-label="New answer"')
  // The unseen mark carries the label, so its tile is not hidden from assistive technology while the glyph is.
  expect(unseen).not.toMatch(/^<span aria-hidden="true"/)
  expect(unseen).toContain('<span aria-hidden="true" class="contents">')
  expect(idle).toMatch(/^<span aria-hidden="true"/)
})

it('draws each presence dot with its colour and keeps the unseen dot’s size on small tiles', () => {
  const cases = [
    ['working', 'animate-pulse-dot bg-brand'],
    ['landing', 'animate-pulse-dot bg-success'],
    ['waiting', 'bg-amber-400'],
    ['idle', 'bg-muted-foreground/60'],
  ] as const
  for (const [presence, tone] of cases) {
    const html = renderToStaticMarkup(h(AgentMark, { name: 'sync', presence }))
    expect(html).toContain(`data-presence="${presence}"`)
    expect(html).toContain(
      `absolute -right-0.5 -bottom-0.5 rounded-full ring-2 ring-sidebar size-2 ${tone}`,
    )
    expect(html).not.toContain('aria-label="New answer"')
  }
  const small = renderToStaticMarkup(h(AgentMark, { name: 'sync', presence: 'unseen', size: 'sm' }))
  expect(small).toContain('data-presence="unseen"')
  expect(small).toContain('aria-label="New answer"')
  expect(small).toContain(
    'absolute -right-0.5 -bottom-0.5 rounded-full ring-2 ring-sidebar size-1.5 ring-[1.5px] bg-amber-400',
  )
})
