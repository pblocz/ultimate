/** A conversation row's leading state mark: working dot, settled icon or unseen dot. */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.mock('@/sdk', () => ({
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
}))
vi.mock('@/components/ui/tooltip', () => {
  const pass = ({ children }: { children?: ReactNode }) => children ?? null
  return { Tooltip: pass, TooltipContent: pass, TooltipTrigger: pass }
})

import { StateMark } from '../../state.tsx'

const render = (props: Parameters<typeof StateMark>[0]) => renderToStaticMarkup(h(StateMark, props))

it('shows the working dot in the brand colour for self and subagents', () => {
  const self = render({ working: 'self', unseen: false })
  expect(self).toContain('aria-label="Working"')
  expect(self).toContain('animate-pulse-dot')
  expect(self).toContain('bg-brand')
  expect(self).toContain('data-status="working"')
  expect(self).toContain('text-muted-foreground')
  expect(self).toContain('flex size-3 shrink-0 items-center justify-center')
  const subagents = render({ working: 'subagents', unseen: false })
  expect(subagents).toContain('aria-label="Subagents working"')
  // Working outranks a settled state passed beside it.
  const busyWithState = render({ working: 'self', state: 'done', unseen: false })
  expect(busyWithState).toContain('aria-label="Working"')
  expect(busyWithState).not.toContain('lucide-circle-check')
  expect(busyWithState).toContain('flex items-center justify-center')
})

it('shows each settled state with its icon, label and tone', () => {
  const cases = [
    ['waits', 'Waits on you', 'lucide-circle-help', 'text-amber-700 dark:text-amber-300'],
    ['awaiting', 'Awaiting @ultimate', 'lucide-circle-help', 'text-brand'],
    ['done', 'Done: its answer went to its parent', 'lucide-circle-check', 'text-success'],
    ['failed', 'Its latest run failed', 'lucide-circle-x', 'text-error'],
    ['paused', 'Paused: nothing runs until you resume', 'lucide-pause', 'text-warning'],
  ] as const
  for (const [state, label, icon, tone] of cases) {
    const html = render({ state, unseen: false })
    expect(html).toContain(`aria-label="${label}"`)
    expect(html).toContain(icon)
    expect(html).toContain(tone)
    expect(html).not.toContain('animate-pulse-dot')
  }
})

it('shows an unseen answer as an amber or brand dot, and nothing when idle and seen', () => {
  const brand = render({ state: 'idle', unseen: true })
  expect(brand).toContain('aria-label="New answer"')
  expect(brand).toContain('bg-brand')
  expect(brand).toContain('data-status="idle"')
  expect(brand).not.toContain('data-status="waiting"')
  const amber = render({ state: 'idle', unseen: true, unseenTone: 'amber' })
  expect(amber).toContain('bg-amber-400')
  expect(amber).toContain('data-status="waiting"')
  const quiet = render({ state: 'idle', unseen: false })
  expect(amber).toContain('size-1.5 rounded-full')
  expect(quiet).not.toContain('aria-label=')
  expect(quiet).not.toContain('role="img"')
  expect(quiet).toContain('flex size-3 shrink-0 items-center justify-center')
})
