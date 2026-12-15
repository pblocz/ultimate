/**
 * What `lineage` contributes as a web facet: the project tree in the sidebar, Branch mode and its folder picker, the
 * seen overlay, and the points other extensions' browser code reads. `coding-workflow` contributes no web facet.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it, vi } from 'vitest'

const components = vi.hoisted(() => ({
  BranchFolderPicker: () => null,
  Conversations: () => null,
  Seen: () => null,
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
vi.mock('@ultimate/ext/sidebar/ui.tsx', () => ({ Unlisted: { point: 'sidebar.unlisted' } }))
vi.mock('../../branchmode.tsx', () => ({
  BranchFolderPicker: components.BranchFolderPicker,
  useBranchMode: components.useBranchMode,
  useBranchTarget: components.useBranchTarget,
}))
vi.mock('../../sidebar.tsx', () => ({
  Conversations: components.Conversations,
  Seen: components.Seen,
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
vi.mock('../../calls.tsx', () => ({
  MemoryCall: () => null,
  NotifyCall: () => null,
  RememberCall: () => null,
}))

type Facet = {
  slots: Record<string, { component: unknown; order?: number }[]>
  provides: { point: string; use: unknown }[]
  tools: Record<string, unknown>
}

it('registers the project tree, Branch mode and the composer folder picker, and provides their points', async () => {
  const facet = (await import('../../web.tsx')).default as unknown as Facet
  expect(facet.slots.sidebar).toEqual([{ component: components.Conversations, order: 100 }])
  expect(facet.slots['composer.toolbar']).toEqual([
    { component: components.BranchFolderPicker, order: -1 },
  ])
  expect(facet.slots.overlay).toEqual([components.Seen])
  expect(facet.provides.map(({ point }) => point)).toEqual(
    expect.arrayContaining(['ultimate.composerModes', 'models.target', 'sidebar.unlisted']),
  )
  const provider = (point: string) => facet.provides.find((entry) => entry.point === point)?.use
  expect(provider('ultimate.composerModes')).toBe(components.useBranchMode)
  expect(provider('models.target')).toBe(components.useBranchTarget)
  expect(Object.keys(facet.tools).toSorted()).toEqual(['note', 'notify'])
  // Conversation 1 is the project's keeper: the project bar stands for it, so no list shows it.
  expect([...(provider('sidebar.unlisted') as () => ReadonlySet<number>)()]).toEqual([1])
})

it('has no web facet in coding-workflow', () => {
  expect(existsSync(resolve('extensions/coding-workflow/web.tsx'))).toBe(false)
})
