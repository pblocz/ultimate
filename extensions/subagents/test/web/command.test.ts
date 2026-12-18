/**
 * The subagents facet as the shell installs it: ⌘K **Show agent definitions** shows the Settings page at the Agents &
 * model families section, and no right-panel tab is left for the agents list.
 */
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  ui: new Map<string, unknown>(),
  surfaces: [] as string[],
}))
vi.mock('@/sdk/client.ts', () => ({
  uiState: {
    get: (key: string) => state.ui.get(key),
    set: (key: string, value: unknown) => state.ui.set(key, value),
  },
}))
vi.mock('@/sdk', () => ({
  api: { action: async () => null },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  InputSummary: { point: 'ultimate.inputSummary' },
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  Provided: () => null,
  useAction: () => ({ data: undefined, refetch: async () => undefined }),
  useConversation: () => ({ id: 1 }),
  useConversationSummary: () => undefined,
  useToolDuration: () => undefined,
  useUltimate: () => ({ showSurface: (id: string) => state.surfaces.push(id) }),
}))
vi.mock('@ultimate/ext/models/ui.tsx', () => ({ useFamilies: () => undefined }))
vi.mock('@ultimate/ext/settings/ui.tsx', async (original) => ({
  ...(await original<typeof import('@ultimate/ext/settings/ui.tsx')>()),
}))
vi.mock('@/components/ai/message', () => ({
  MentionText: () => null,
  Message: () => null,
  MessageResponse: () => null,
}))
vi.mock('@/components/ai/shimmer', () => ({ Shimmer: () => null }))
vi.mock('@/components/ai/tool', () => ({
  Tool: () => null,
  ToolContent: () => null,
  ToolDiagnostics: () => null,
  ToolHeader: () => null,
  ToolOutput: () => null,
  ToolSection: () => null,
}))
vi.mock('../../definitions.tsx', () => ({ DefinitionDialog: () => null }))
vi.mock('../../overview.tsx', () => ({ AgentsOverview: () => null }))
vi.mock('../../persona.tsx', () => ({ PersonaButton: () => null }))
vi.mock('../../messages.tsx', () => ({
  AgentInbox: () => null,
  AgentInput: () => null,
  AgentMessages: () => null,
}))
vi.mock('../../ui.tsx', () => ({
  AgentSender: () => null,
  ChildBadge: { point: 'subagents.child-badge' },
  ChildResult: { point: 'subagents.child-result' },
  openAgentSource: () => undefined,
  RunName: () => null,
}))
vi.mock('../../section.tsx', () => ({ useAgentsSection: () => ({ id: 'agents' }) }))
vi.mock('../../standing.tsx', () => ({
  StandingAgents: () => null,
  useStandingListed: () => new Set(),
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  ConversationsListed: { point: 'conversations.listed' },
}))

const facet = (await import('../../web.tsx')).default

it('shows the Settings page with the Agents & model families section open', async () => {
  const command = (facet.commands ?? []).find((item) => item.title === 'Show agent definitions')
  expect(command, 'no Show agent definitions command').toBeDefined()
  await command!.run({ showSurface: (id: string) => state.surfaces.push(id) } as never)
  expect(state.surfaces).toEqual(['settings'])
  expect(state.ui.get('ext.settings.open')).toEqual(['agents'])
})

it('declares no panel for the agents list', () => {
  expect(facet.panels ?? []).toEqual([])
})

it('adds the Agents & model families section to the Settings page, claims standing rows, and adds its sidebar contribution', () => {
  expect((facet.provides ?? []).map((provision) => provision.point)).toEqual([
    'settings.section',
    'conversations.listed',
    'ultimate.inputSummary',
  ])
  expect((facet.commands ?? []).map((command) => command.id)).toEqual(['subagents.open'])
  expect(facet.slots?.['sidebar.header']).toEqual([
    { id: 'subagents.standing', component: expect.any(Function) },
  ])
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
