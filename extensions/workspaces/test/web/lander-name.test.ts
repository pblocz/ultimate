import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ExtensionRecord } from '@/sdk/registry.ts'
import { defineWebExtension, provide } from '@/sdk/types.ts'
import { Address } from '@ultimate/ext/messages/cards.tsx'
import { AgentName } from '@ultimate/ext/messages/points.tsx'
import { landerName } from '../../lander-name.ts'

// Two landers of one project: the project's own repository and its `lib` folder.
const index = { landerConversations: { '/repo': 7, '/repo/src': 9 } }
const conversations = [
  { id: 7, title: '@lander' },
  { id: 9, title: '@lander /repo/src' },
  { id: 12, title: 'Plan a trip' },
]
const state = vi.hoisted(() => ({ records: [] as ExtensionRecord[] }))
// The real hooks and client connect to a server; a card needs only the installed facets.
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
vi.mock('@/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
vi.mock('@/sdk/client.ts', () => ({
  api: { action: async () => null },
  reads: {},
  registry: { getSnapshot: () => state.records, subscribe: () => () => {} },
  store: { getState: () => ({}), subscribe: () => () => {} },
  uiState: {},
}))
vi.mock('@/sdk/hooks.ts', async (original) => ({
  ...(await original<typeof import('@/sdk/hooks.ts')>()),
  useCompact: () => undefined,
  useConversation: () => ({ id: 12 }),
  useConversations: () => conversations,
  useConversationSummary: () => undefined,
  useDocOf: () => undefined,
  useExtensions: () => state.records,
  useNow: () => 0,
  useTranscript: () => [],
  useUltimate: () => ({ switchConversation: () => {} }),
}))
vi.mock('@/components/ai/message', () => ({ MentionText: () => null, MessageResponse: () => null }))
vi.mock('@/components/ai/shimmer', () => ({
  Shimmer: ({ children }: { children?: unknown }) => children,
}))
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children }: { children?: unknown }) => children,
  CollapsibleContent: ({ children }: { children?: unknown }) => children,
  CollapsibleTrigger: ({ children }: { children?: unknown }) => children,
}))

it('names a lander by its conversation title without the @, folder included', () => {
  expect(landerName(index, { id: 7, title: '@lander' })).toBe('lander')
  expect(landerName(index, { id: 9, title: '@lander /repo/src' })).toBe('lander /repo/src')
})

it('names no other conversation as a lander', () => {
  expect(landerName(index, { id: 12, title: '@lander' })).toBeUndefined()
  expect(landerName(index, { id: 12, title: 'Plan a trip' })).toBeUndefined()
  expect(landerName(index, undefined)).toBeUndefined()
})

it('keeps the plain name while a lander title has not loaded', () => {
  expect(landerName(index, { id: 9 })).toBe('lander')
})

it('reads @lander /repo/src in a card, as workspaces provides the name', () => {
  // What `web.tsx` provides: a name from the conversation the card asks about.
  state.records = [
    {
      name: 'workspaces',
      version: 1,
      loading: false,
      extension: defineWebExtension({
        provides: [
          provide(AgentName, (id: number) =>
            landerName(
              index,
              conversations.find((conversation) => conversation.id === id),
            ),
          ),
        ],
      }),
    },
  ]
  const card = (id: number) => renderToStaticMarkup(createElement(Address, { id }))
  expect(card(9)).toContain('@lander /repo/src')
  expect(card(7)).toContain('@lander')
  expect(card(7)).not.toContain('/repo/src')
  // A conversation that is no lander stays a conversation link.
  expect(card(12)).not.toContain('@lander')
})
