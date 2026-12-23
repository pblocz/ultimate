/** What the automations web facet registers: its sidebar section and no removed sidebar insertion point. */
import { expect, it, vi } from 'vitest'

vi.mock('@/sdk', () => ({
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  Fold: () => null,
  InputSummary: { point: 'ultimate.inputSummary' },
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  useToolDuration: () => undefined,
  useUltimate: () => ({}),
}))
vi.mock('@/components/ai/message', () => ({ MessageResponse: () => null }))
vi.mock('@/components/ai/tool', () => ({
  Tool: () => null,
  ToolContent: () => null,
  ToolDiagnostics: () => null,
  ToolHeader: () => null,
  ToolOutput: () => null,
}))
vi.mock('@/components/ui/button', () => ({ Button: () => null }))
vi.mock('../../chip.tsx', () => ({ Chip: () => null }))
vi.mock('../../panel.tsx', () => ({ AutomationsPanel: () => null }))
vi.mock('../../sidebar.tsx', () => ({ AutomationsSection: () => null }))
vi.mock('../../parts.tsx', () => ({
  Dot: () => null,
  openAutomationsPanel: () => {},
  useAutomations: () => ({ data: [] }),
  useOpenAutomation: () => () => {},
  wordsLine: () => '',
}))

it('contributes automations.section to sidebar.main and registers no removed sidebar point', async () => {
  const facet = (await import('../../web.tsx')).default as {
    slots?: Record<string, { id?: string; component: unknown }[]>
    provides?: { point: string }[]
  }
  expect(facet.slots?.['sidebar.main']).toEqual([
    { id: 'automations.section', component: expect.any(Function) },
  ])
  expect(facet.slots?.['statusline.right']).toEqual([
    { id: 'automations.chip', component: expect.any(Function) },
  ])
  expect((facet.provides ?? []).map((item) => item.point)).toContain('ultimate.inputSummary')
  const removed = [
    'sidebar.top',
    'sidebar.unlisted',
    'sidebar.under-source',
    'sidebar.under-ultimate',
    'lineage.ultimate-row',
    'lineage.lander-row',
  ]
  for (const name of removed) {
    expect(Object.keys(facet.slots ?? {})).not.toContain(name)
    expect((facet.provides ?? []).map((item) => item.point)).not.toContain(name)
  }
})
