/** The composer's Cwd item reads the status-line.cwd point and keeps its cwd and branch fallback without a value. */
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  workspace: undefined as { path: string; branch: string; folder?: string } | undefined,
  hasProvider: true,
  system: {
    machine: { home: '/home/node' },
    execution: { defaultCwd: '/home/node/app' },
    code: { ultimateRoot: '/home/node/app', branch: 'main', dirty: true, sha: 'abc1234' },
  },
  conversation: {
    id: 12,
    agent: { cwd: '/home/node/app' },
    entries: [],
    usage: { models: {}, tools: {} },
  },
}))

vi.mock('@/sdk', async () => {
  const format = await import('@/sdk/format.ts')
  return {
    ...format,
    AllProvided: ({ children }: { children: (values: readonly unknown[]) => ReactNode }) =>
      children([]),
    ActionError: class extends Error {},
    StatusTarget: () => null,
    api: { action: async () => null, compact: async () => ({}) },
    cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
    definePoint: (name: string) => ({ point: name }),
    defineWebExtension: (facet: unknown) => facet,
    Provided: ({
      point,
      children,
    }: {
      point: { point: string }
      children: (value: unknown) => ReactNode
    }) =>
      children(
        point.point === 'status-line.cwd' && state.hasProvider ? state.workspace : undefined,
      ),
    provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
    Slot: () => null,
    useConnection: () => ({ status: 'open', since: 0 }),
    useConversation: () => state.conversation,
    useConversations: () => [],
    useDoc: () => undefined,
    useExtensions: () => [],
    useModels: () => undefined,
    useSystem: () => state.system,
    useTranscript: () => [],
    useViewport: () => 'desktop',
  }
})

vi.mock('@/components/ui/tooltip', async () => {
  const { createElement: h } = await import('react')
  return {
    Tooltip: ({ children }: { children?: ReactNode }) => children ?? null,
    TooltipContent: ({ children }: { children?: ReactNode }) =>
      h('div', { 'data-tooltip': '' }, children),
    TooltipTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
  }
})
vi.mock('@/components/ui/popover', () => {
  const pass = ({ children }: { children?: ReactNode }) => children ?? null
  return { Popover: pass, PopoverContent: pass, PopoverTrigger: pass }
})
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  ContextDoc: { kind: 'conversations.context' },
}))
vi.mock('@ultimate/ext/workspaces/ui.tsx', () => ({
  useWorkspaces: () => {
    throw new Error('Cwd must not read workspaces directly')
  },
}))

const facet = (await import('../../web.tsx')).default as {
  slots: { 'composer.status': (() => ReactNode)[] }
}
const Cwd = facet.slots['composer.status'][0]
const render = () => renderToStaticMarkup(createElement(Cwd))

it('renders the provided workspace as #id · folder and keeps the cwd and branch fallback without a provider', () => {
  state.hasProvider = true
  state.workspace = { path: '/repo/wt', branch: 'feature/x', folder: 'repo' }
  const provided = render()
  expect(provided).toContain('#12 · repo')
  expect(provided).toContain('/repo/wt')
  expect(provided).toContain('<div>feature/x</div>')
  expect(provided).not.toContain('(main')
  expect(provided).not.toContain('abc1234')

  state.workspace = { path: '/repo/wt', branch: 'feature/x' }
  const bare = render()
  expect(bare).toContain('>#12<')

  state.hasProvider = false
  state.workspace = undefined
  const withoutProvider = render()
  expect(withoutProvider).toContain('~/app')
  expect(withoutProvider).toContain('(main')
  expect(withoutProvider).toContain('text-warning')
  expect(withoutProvider).toContain('main @ abc1234')
  expect(withoutProvider).toContain('uncommitted changes')

  state.conversation.agent.cwd = '/home/node/other'
  const other = render()
  expect(other).toContain('~/other')
  expect(other).not.toContain('~/app')
  expect(other).not.toContain('(main')

  state.conversation.agent.cwd = '/home/node/app'
  state.system.code.dirty = false
  const clean = render()
  expect(clean).toContain('(main')
  expect(clean).toContain('main @ abc1234</div>')
  expect(clean).not.toContain('uncommitted changes')
  state.system.code.dirty = true

  state.hasProvider = true
  state.workspace = undefined
  expect(render()).toBe(withoutProvider)
})
