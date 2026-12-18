import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  previews: [] as unknown[],
}))

vi.stubGlobal('location', {
  hostname: 'desk.tail.ts.net',
  origin: 'https://desk.tail.ts.net',
  href: 'https://desk.tail.ts.net/',
})

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: () => state.previews,
}))
vi.mock('@/sdk', () => ({
  cn: (...values: unknown[]) => values.filter(Boolean).join(' '),
  defineWebExtension: (facet: unknown) => facet,
  shortenPath: (path: string) => path,
  useAction: () => ({ data: undefined, refetch: async () => undefined }),
  useConversations: () => [],
  useStore: () => undefined,
  useSystem: () => ({ process: { url: 'http://127.0.0.1:4747' } }),
  useToolDuration: () => undefined,
}))
vi.mock('@/components/ai/shimmer', () => ({ Shimmer: () => null }))
vi.mock('@/components/ai/tool', () => ({
  Tool: ({ children }: { children?: ReactNode }) => children ?? null,
  ToolContent: ({ children }: { children?: ReactNode }) => children ?? null,
  ToolHeader: () => null,
  ToolOutput: () => null,
  ToolSection: ({ children }: { children?: ReactNode }) => children ?? null,
}))
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children }: { children?: ReactNode }) => children ?? null,
  CollapsibleContent: ({ children }: { children?: ReactNode }) => children ?? null,
  CollapsibleTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
}))
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children?: ReactNode }) => children ?? null,
  DropdownMenuContent: ({ children }: { children?: ReactNode }) => children ?? null,
  DropdownMenuItem: ({ children }: { children?: ReactNode }) => children ?? null,
  DropdownMenuLabel: ({ children }: { children?: ReactNode }) => children ?? null,
  DropdownMenuTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
}))

type LinkFacet = {
  link: (props: { href: string; children: ReactNode; core: ReactNode }) => ReactNode
}
let facet: LinkFacet
beforeAll(async () => {
  facet = (await import('../../web.tsx')).default as unknown as LinkFacet
})
beforeEach(() => {
  state.previews = []
})

it('offers no tailnet address for a running preview on a page off loopback', () => {
  state.previews = [
    {
      id: 'p1',
      url: 'http://127.0.0.1:41234',
      conversationId: 3,
      running: true,
      tailnet: 'https://desk.tail.ts.net:46335',
    },
  ]
  const markup = renderToStaticMarkup(
    createElement(facet.link, {
      href: 'http://127.0.0.1:41234/?conversation=3',
      children: 'preview',
      core: null,
    }),
  )
  expect(markup).toContain('data-preview-link="off"')
  expect(markup).toContain('title="Only on this machine"')
  expect(markup).not.toContain('desk.tail.ts.net')
})

it('frames a running preview on a loopback page', async () => {
  state.previews = [
    {
      id: 'p1',
      url: 'http://127.0.0.1:41234',
      conversationId: 3,
      running: true,
    },
  ]
  vi.stubGlobal('location', {
    hostname: '127.0.0.1',
    origin: 'http://127.0.0.1:4747',
    href: 'http://127.0.0.1:4747/',
  })
  vi.resetModules()
  const fresh = (await import('../../web.tsx')).default as unknown as LinkFacet
  const markup = renderToStaticMarkup(
    createElement(fresh.link, {
      href: 'http://127.0.0.1:41234/?conversation=3',
      children: 'preview',
      core: null,
    }),
  )
  expect(markup).toContain('data-preview-link="frame"')
  expect(markup).toContain('title="Show preview"')
})
