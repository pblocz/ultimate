/**
 * What `lineage` contributes as a web facet: the In flight and Earlier/Concluded sidebar contributions, Branch mode
 * and its folder picker. `coding-workflow` contributes no web facet, and lineage registers no removed sidebar point.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it, vi } from 'vitest'

const components = vi.hoisted(() => ({
  BranchFolderPicker: () => null,
  HistoryContribution: () => null,
  InFlightContribution: () => null,
  useBranchMode: () => undefined,
  useBranchTarget: () => undefined,
}))

vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('@/sdk', () => ({
  ComposerModes: { point: 'ultimate.composerModes' },
  api: {},
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  column: () => '',
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: String,
  events: { emit: () => {} },
  formatAgo: () => '',
  Header: () => null,
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  Provided: () => null,
  Sidebar: () => null,
  StatusLine: () => null,
  useDocOf: () => undefined,
  useNow: () => 0,
  useUiState: () => [null, () => {}],
  useUltimate: () => ({}),
}))
vi.mock('@/components/ai/message', () => ({ MessageResponse: () => null }))
vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: () => null,
  TooltipContent: () => null,
  TooltipTrigger: () => null,
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({ ConversationRef: () => null }))
vi.mock('@ultimate/ext/models/ui.tsx', () => ({ ModelTargetPoint: { point: 'models.target' } }))
vi.mock('../../branchmode.tsx', () => ({
  BranchFolderPicker: components.BranchFolderPicker,
  useBranchMode: components.useBranchMode,
  useBranchTarget: components.useBranchTarget,
}))
vi.mock('../../sidebar.tsx', () => ({
  HistoryContribution: components.HistoryContribution,
  InFlightContribution: components.InFlightContribution,
}))
vi.mock('../../refs.ts', () => ({
  ForgetAction: { extension: 'lineage', name: 'forget' },
  MemoryDoc: { kind: 'lineage.memory' },
}))
vi.mock('../../ui.tsx', () => ({
  MEMORY_FOCUS: 'ext.lineage.memoryFocus',
  MEMORY_SURFACE: 'memory',
  MemoryHeader: { point: 'lineage.memory-header' },
  useOpenMemory: () => () => {},
}))

type Facet = {
  slots: Record<string, { component: unknown; order?: number; id?: string }[]>
  provides: { point: string; use: unknown }[]
  tools: Record<string, unknown>
}

it('registers the in-flight and history sections and the composer folder picker, and provides its points', async () => {
  const facet = (await import('../../web.tsx')).default as unknown as Facet
  expect(facet.slots['sidebar.main']).toEqual([
    { id: 'lineage.in-flight', component: components.InFlightContribution },
  ])
  expect(facet.slots['sidebar.footer']).toEqual([
    { id: 'lineage.history', component: components.HistoryContribution },
  ])
  expect(facet.slots['composer.toolbar']).toEqual([
    { component: components.BranchFolderPicker, order: -1 },
  ])
  const removed = [
    'sidebar',
    'sidebar.top',
    'sidebar.unlisted',
    'sidebar.under-source',
    'sidebar.under-ultimate',
    'lineage.ultimate-row',
    'lineage.lander-row',
  ]
  for (const name of removed) {
    expect(Object.keys(facet.slots)).not.toContain(name)
    expect(facet.provides.map((item) => item.point)).not.toContain(name)
  }
  const points = facet.provides.map(({ point }) => point)
  expect(points).toEqual(expect.arrayContaining(['ultimate.composerModes', 'models.target']))
  expect(points).not.toContain('sidebar.unlisted')
  expect(points).not.toContain('lineage.ultimate-row')
  expect(points).not.toContain('lineage.lander-row')
  const provider = (point: string) => facet.provides.find((entry) => entry.point === point)?.use
  expect(provider('ultimate.composerModes')).toBe(components.useBranchMode)
  expect(provider('models.target')).toBe(components.useBranchTarget)
  expect(facet.tools).toBeUndefined()
})

it('has no web facet in coding-workflow', () => {
  expect(existsSync(resolve('extensions/coding-workflow/web.tsx'))).toBe(false)
})
