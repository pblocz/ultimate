/**
 * The workspaces lander row: the row and its Landed fold with fixed landings, the queue count, the summed commits, the
 * DiffsHub compare link, the `+N more` toggle and the fold keys.
 */
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { WorkspaceIndex } from '../../types.ts'
import type { Landing } from '../../types.ts'
import type { LanderRowInput } from '../../landed.tsx'

const state = vi.hoisted(() => ({
  index: {} as unknown as WorkspaceIndex,
  landings: [] as Landing[],
  sidebarKeys: [] as string[],
  sidebarState: {} as Record<string, unknown>,
  onOpenChange: undefined as ((open: boolean) => void) | undefined,
  read: {
    get: () => ({ data: [] as Landing[], loading: false, settled: true }),
    subscribe: () => () => {},
    use: () => () => {},
    refetch: async () => undefined,
    repoll: () => {},
  },
}))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
  useEffect: () => undefined,
}))
vi.mock('@/sdk/client', () => ({
  reads: {
    get: () => {
      state.read.get = () => ({ data: state.landings, loading: false, settled: true })
      return state.read
    },
  },
  store: { notify: () => {} },
}))
vi.mock('@/sdk', async () => {
  const format = await import('@/sdk/format')
  return {
    ...format,
    AllProvided: ({ children }: { children: (values: unknown[]) => ReactNode }) => children([]),
    api: { action: async () => ({}) },
    cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    definePoint: (point: string) => ({ point }),
    events: { emit: () => {} },
    Fold: ({ children }: { children?: ReactNode }) => children ?? null,
    formatTime: () => '18:07',
    Provided: ({ children }: { children: (value: unknown) => ReactNode }) => children(undefined),
    useConversationSummary: () => undefined,
    useConversations: () => [],
    useDocOf: (_conversation: number, ref: { kind: string }) =>
      ref.kind === 'ultimate.workspaces' ? state.index : undefined,
    useEvents: () => undefined,
    useUltimate: () => ({ switchConversation: () => {}, showSurface: () => {} }),
  }
})
vi.mock('@/components/ai/message', () => ({ MentionText: () => null }))
vi.mock('@/components/ui/button', () => ({
  Button: ({ children }: { children?: ReactNode }) => children ?? null,
}))
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({
    children,
    onOpenChange,
    ...props
  }: { children?: ReactNode; onOpenChange?: (open: boolean) => void } & Record<
    string,
    unknown
  >) => {
    state.onOpenChange = onOpenChange
    return createElement('div', { ...props, 'data-open': String(props.open) }, children)
  },
  CollapsibleContent: ({ children }: { children?: ReactNode }) => children ?? null,
  CollapsibleTrigger: ({
    children,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) =>
    createElement('button', props, children),
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({ CompactMenu: () => null }))
vi.mock('@ultimate/ext/conversations/ui.tsx', async () => {
  const stateModule = await import('@ultimate/lib/message-state.ts')
  return {
    AgentMark: ({ presence }: { presence: string }) =>
      createElement('span', { 'data-presence': presence }),
    FeatureTag: ({ feature }: { feature: string }) =>
      createElement('span', { 'data-feature': feature }, feature),
    stateTone: stateModule.stateTone,
    stateWord: stateModule.stateWord,
    useAgentTitle: (name: string) => ({ title: name.replace(/^./, (c) => c.toUpperCase()) }),
    useStandingName: () => undefined,
  }
})
vi.mock('@ultimate/ext/messages/ui.tsx', async () => {
  const data = await import('@ultimate/ext/messages/data.tsx')
  return {
    AgentName: () => null,
    emptyMessages: data.emptyMessages,
    waitingOnUser: data.waitingOnUser,
  }
})
vi.mock('@ultimate/ext/sidebar/ui.tsx', () => ({
  useShell: () => ({
    switchConversation: () => {},
    showSurface: () => {},
    openPanel: () => {},
  }),
  useSidebarState: (key: string, initial: unknown) => {
    state.sidebarKeys.push(key)
    if (!Object.hasOwn(state.sidebarState, key)) state.sidebarState[key] = initial
    return [
      state.sidebarState[key],
      (next: unknown) => {
        state.sidebarState[key] =
          typeof next === 'function'
            ? (next as (value: unknown) => unknown)(state.sidebarState[key])
            : next
      },
    ]
  },
}))
vi.mock('../../data.tsx', () => ({ useWorkspaceIndex: () => state.index }))

import { useLanderRow } from '../../landed.tsx'

const landing = (
  sha: string,
  base: string,
  feature: string,
  extra: Partial<Landing> = {},
): Landing => ({
  type: 'landed',
  entry: Number.parseInt(sha, 16),
  at: 7_200_000,
  sha,
  base,
  commits: 1,
  feature,
  lander: 9,
  ...extra,
})

const compare = 'https://diffshub.com/acme/widgets/compare/a...b'
const landings = [
  // One feature landed twice in a row: one row, its commits summed, and its range reviewed together.
  landing('c', 'b', 'Folded feature'),
  landing('b', 'a', 'Folded feature', { compare }),
  landing('d', 'c', 'Feature 2'),
  landing('e', 'd', 'Feature 3'),
  landing('f', 'e', 'Feature 4'),
  landing('1', '0', 'Feature 5', { compare: 'https://diffshub.com/acme/widgets/compare/0...1' }),
  landing('2', '1', 'Feature 6', { compare: 'https://diffshub.com/acme/widgets/compare/1...2' }),
]

const index = {
  items: {},
  queue: [
    { id: 'queued', conversationId: 12, source: '/repo', state: 'queued', steps: [], tip: 't' },
  ],
  landers: {},
  landerConversations: { '/repo': 9 },
  results: {
    done: {
      outcome: 'landed',
      lander: 9,
      sha: 'abc1234',
      steps: [{ step: 'landed', at: 7_200_000 }],
      at: 7_200_000,
      target: 'main',
      tip: 't',
      divergence: 'None',
    },
  },
} as unknown as WorkspaceIndex

const input: LanderRowInput = {
  conversation: { id: 9, label: 'lander', title: '@lander', busy: false },
  state: 'idle',
  busy: false,
  shown: false,
  now: 14_400_000,
}

function row() {
  function Probe() {
    return useLanderRow(input)
  }
  return renderToStaticMarkup(createElement(Probe))
}

beforeEach(() => {
  state.index = index
  state.landings = landings
  state.sidebarKeys = []
  state.sidebarState = {}
  state.onOpenChange = undefined
})

it('draws the lander row and its Landed fold from the provider, with queue count, summed commits, compare link and +N more', () => {
  const html = row()
  // The lander's name, folder, age and queue count from the workspaces index.
  expect(html).toContain('>Lander</span>')
  expect(html).toContain('>idle</span>')
  expect(html).toContain('queue 1')
  expect(html).toContain('>2h</span>')
  // The Landed toggle carries the number of feature groups.
  expect(html).toContain('data-landed-toggle')
  expect(html).toMatch(/Landed<span[^>]*>6<\/span>/)
  // One row per feature, the folded feature summed to 2 commits and marked ×2.
  expect(html).toContain('data-feature="Folded feature"')
  expect(html).toContain('×2')
  expect(html).toMatch(/>2 commits</)
  // A single landing links to its DiffsHub compare.
  expect(html).toContain(`href="${compare.replace('a...b', '0...1')}"`)
  // Only the first five groups show; the rest wait behind +N more.
  expect(html).toContain('+1 more')
  expect(html).not.toContain('data-feature="Feature 6"')
  // Each lander keeps its own fold and +N more keys.
  expect(html).toContain('data-sidebar-section="landed:9"')
  expect(state.sidebarKeys).toEqual(expect.arrayContaining(['closedSections', 'landedAll']))
})

it('keeps the lander row and the landing state while one of its submissions lands', () => {
  state.index = {
    ...index,
    queue: [
      {
        id: 'landing',
        conversationId: 13,
        source: '/repo',
        target: 'main',
        tip: 't',
        at: 1,
        divergence: 'None',
        state: 'landing',
        steps: [],
      },
    ],
  }
  const html = row()
  expect(html).toContain('text-success">landing</span>')
  expect(html).toContain('data-presence="landing"')
})

it('folds the Landed list and shows every group from the lander’s own sidebar state keys', () => {
  state.sidebarState = { landedAll: { '9': true }, closedSections: [] }
  const all = row()
  expect(all).toContain('data-feature="Feature 6"')
  expect(all).toContain('fewer')
  expect(all).not.toContain('+1 more')
  expect(all).toContain('data-open="true"')

  state.sidebarState = { landedAll: {}, closedSections: ['landed:9'] }
  const closed = row()
  expect(closed).toContain('data-open="false"')
  expect(closed).toContain('+1 more')

  // The fold control writes the lander's own closed key through the sidebar state.
  state.sidebarState = {}
  row()
  state.onOpenChange?.(false)
  expect(state.sidebarState.closedSections).toEqual(['landed:9'])
  expect(row()).toContain('data-open="false"')
  state.onOpenChange?.(true)
  expect(state.sidebarState.closedSections).toEqual([])
  expect(row()).toContain('data-open="true"')
})
