/**
 * What `workspaces` provides to the browser: the lander row in the sidebar header, the phone landing mark, the
 * child-row checkout icon and the worktree state of lineage's branch rows.
 */
import { expect, it, vi } from 'vitest'

const hooks = vi.hoisted(() => ({
  useBranchRow: () => undefined,
  useLanderRow: () => undefined,
  useLandingMark: () => undefined,
  workspaceItems: {} as Record<string, unknown>,
}))

vi.mock('@/sdk', () => ({
  LandingMark: { point: 'ultimate.landingMark' },
  ProjectLabel: { point: 'ultimate.projectLabel' },
  AllProvided: () => null,
  Provided: () => null,
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  column: () => '',
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  InputSummary: { point: 'ultimate.inputSummary' },
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  useConversation: () => undefined,
  useConversations: () => [],
  useTranscript: () => [],
}))
vi.mock('@/components/ai/message', () => ({ MentionText: () => null }))
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children }: { children?: unknown }) => children ?? null,
  CollapsibleContent: ({ children }: { children?: unknown }) => children ?? null,
  CollapsibleTrigger: ({ children }: { children?: unknown }) => children ?? null,
}))
vi.mock('@ultimate/ext/lineage/ui.tsx', () => ({
  BranchRow: { point: 'lineage.branch-row' },
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  topOf: () => undefined,
  UnderRow: () => null,
  useLiveConversations: () => ({ conversations: [], working: new Map(), overview: {} }),
  useShownId: () => undefined,
  ConversationsListed: { point: 'conversations.listed' },
}))
vi.mock('@ultimate/ext/messages/ui.tsx', () => ({ AgentName: () => null }))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  ChildBadge: { point: 'subagents.childBadge' },
  ChildIsolated: { point: 'subagents.child-isolated' },
  ChildResult: { point: 'subagents.childResult' },
  CompactMenu: () => null,
  standingStateOf: () => () => 'idle',
  useCoordinator: () => undefined,
}))
vi.mock('../../branch-row.tsx', () => ({ useBranchRow: hooks.useBranchRow }))
vi.mock('../../landed.tsx', () => ({ useLanderRow: hooks.useLanderRow }))
vi.mock('../../landing-mark.tsx', () => ({ useLandingMark: hooks.useLandingMark }))
vi.mock('../../data.tsx', () => ({
  useWorkspaceIndex: () => ({ items: hooks.workspaceItems }),
}))
vi.mock('../../landing.tsx', () => ({
  CommitCount: () => null,
  LandedAt: () => null,
  LandingCard: () => null,
  useGithubRepo: () => null,
}))
vi.mock('../../log.tsx', () => ({
  headline: () => '',
  LanderLogEntry: () => null,
  LanderReport: () => null,
  toneOf: () => 'landed',
  WorkspaceCall: () => null,
}))
vi.mock('../../child.tsx', () => ({
  IsolateBadge: () => null,
  IsolatedIcon: () => null,
  Landed: () => null,
}))
vi.mock('../../project-label.ts', () => ({ worktreeLabel: () => undefined }))

it('provides the lander row in the header, the landing mark, the child checkout icon and the branch-row state', async () => {
  const facet = (await import('../../web.tsx')).default as {
    slots?: Record<string, { id?: string; component: unknown }[]>
    provides?: { point: string; use: unknown }[]
  }
  const provider = (point: string) => facet.provides?.find((entry) => entry.point === point)?.use
  expect(provider('ultimate.landingMark')).toBe(hooks.useLandingMark)
  expect(provider('lineage.branch-row')).toBe(hooks.useBranchRow)
  expect(provider('subagents.child-isolated')).toBeDefined()
  expect((provider('subagents.child-isolated') as (id: number) => unknown)(7)).toBeTruthy()
  expect(provider('conversations.listed')).toBeDefined()
  expect(provider('ultimate.inputSummary')).toBeDefined()
  expect(provider('lineage.lander-row')).toBeUndefined()
  expect(facet.slots?.['sidebar.header']).toEqual([
    { id: 'workspaces.lander', component: expect.any(Function) },
  ])
  expect(Object.keys(facet.slots ?? {})).not.toContain('sidebar')
  const statusLine = (await import('@ultimate/ext/status-line/ui.tsx')) as unknown as {
    StatusLineLayout: { point: string }
    StatusLineCwd: { point: string }
  }
  expect(statusLine.StatusLineLayout.point).toBe('status-line.layout')
  expect(statusLine.StatusLineCwd.point).toBe('status-line.cwd')
  const removed = [
    'statusline.right',
    'sidebar.top',
    'sidebar.unlisted',
    'sidebar.under-source',
    'sidebar.under-ultimate',
    'lineage.ultimate-row',
    'lineage.lander-row',
  ]
  for (const name of removed) {
    expect(facet.provides?.map((item) => item.point)).not.toContain(name)
    expect(Object.keys(facet.slots ?? {})).not.toContain(name)
  }
})

it('provides the workspace of a conversation for status-line.cwd and undefined for another', async () => {
  const facet = (await import('../../web.tsx')).default as {
    provides?: { point: string; use: (id: number) => unknown }[]
  }
  hooks.workspaceItems = {
    '12': { path: '/repo/wt', branch: 'feature/x', folder: 'repo' },
  }
  const provider = facet.provides?.find((entry) => entry.point === 'status-line.cwd')?.use
  expect(provider).toBeDefined()
  expect(provider!(12)).toEqual({ path: '/repo/wt', branch: 'feature/x', folder: 'repo' })
  expect(provider!(13)).toBeUndefined()
  hooks.workspaceItems = {}
  expect(provider!(12)).toBeUndefined()
})
