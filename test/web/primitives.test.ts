import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.mock('../../web/src/sdk/hooks.ts', () => ({
  useConversation: () => ({ id: 1 }),
  useExtensions: () => [],
  usePanels: () => ({ open: false, tabs: [] }),
  useRegionOpen: () => true,
  useStore: () => undefined,
  useUiState: () => [null, () => {}],
}))
vi.mock('../../web/src/sdk/viewport.ts', () => ({
  overlays: () => false,
  useViewport: () => 'desktop',
}))
vi.mock('../../web/src/sdk/registry.ts', () => ({
  HOME: 'agent',
  panelBadges: () => [],
  slotItems: (_records: unknown, name: string) =>
    name === 'sidebar' ? [{ key: 'test', component: () => null }] : [],
}))
vi.mock('../../web/src/sdk/actions.ts', () => ({
  actions: {},
  layout: { mount: () => () => {} },
  newConversation: () => {},
  shellKeys: {},
}))
vi.mock('../../web/src/sdk/conversation-scope.tsx', async () => ({
  ConversationIdContext: (await import('react')).createContext<number | undefined>(undefined),
}))
vi.mock('../../web/src/app/boundary.tsx', () => ({
  ExtensionBoundary: ({ children }: { children?: unknown }) => children ?? null,
  Slot: () => 'sidebar content',
}))
vi.mock('../../web/src/app/composer.tsx', () => ({ Composer: () => null }))
vi.mock('../../web/src/app/header.tsx', () => ({ IconButton: () => null }))
vi.mock('../../web/src/app/transcript.tsx', () => ({ Transcript: () => null }))

const { Sidebar } = await import('../../web/src/app/primitives.tsx')

it('keeps the docked sidebar at its 18 rem width', () => {
  const html = renderToStaticMarkup(createElement(Sidebar))
  expect(html).toContain('w-72')
  expect(html).toContain('sidebar content')
})
