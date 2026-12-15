/**
 * What `workspaces` provides to the browser: the lander row and the phone landing mark, plus the worktree state of
 * lineage's branch rows.
 */
import { expect, it, vi } from 'vitest'

const hooks = vi.hoisted(() => ({
  useBranchRow: () => undefined,
  useLanderRow: () => undefined,
  useLandingMark: () => undefined,
}))

vi.mock('@/sdk', () => ({
  LandingMark: { point: 'ultimate.landingMark' },
  ProjectLabel: { point: 'ultimate.projectLabel' },
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  column: () => '',
  defineWebExtension: (facet: unknown) => facet,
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
  LanderRow: { point: 'lineage.lander-row' },
}))
vi.mock('@ultimate/ext/messages/ui.tsx', () => ({ AgentName: () => null }))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  ChildBadge: { point: 'subagents.childBadge' },
  ChildResult: { point: 'subagents.childResult' },
}))
vi.mock('../../branch-row.tsx', () => ({ useBranchRow: hooks.useBranchRow }))
vi.mock('../../landed.tsx', () => ({ useLanderRow: hooks.useLanderRow }))
vi.mock('../../landing-mark.tsx', () => ({ useLandingMark: hooks.useLandingMark }))
vi.mock('../../data.tsx', () => ({ useWorkspaceIndex: () => ({}) }))
vi.mock('../../landing.tsx', () => ({
  CommitCount: () => null,
  LandedAt: () => null,
  LandingCard: () => null,
  useGithubRepo: () => null,
}))
vi.mock('../../log.tsx', () => ({
  LanderLogEntry: () => null,
  LanderReport: () => null,
  WorkspaceCall: () => null,
}))
vi.mock('../../child.tsx', () => ({ IsolateBadge: () => null, Landed: () => null }))
vi.mock('../../project-label.ts', () => ({ worktreeLabel: () => undefined }))

it('provides the lander row, the landing mark and the branch-row worktree state', async () => {
  const facet = (await import('../../web.tsx')).default as unknown as {
    provides: { point: string; use: unknown }[]
  }
  const provider = (point: string) => facet.provides.find((entry) => entry.point === point)?.use
  expect(provider('ultimate.landingMark')).toBe(hooks.useLandingMark)
  expect(provider('lineage.lander-row')).toBe(hooks.useLanderRow)
  expect(provider('lineage.branch-row')).toBe(hooks.useBranchRow)
})
