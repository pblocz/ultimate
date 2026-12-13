/**
 * The mcp servers under its row of the Extensions section, which moved to `extensions`: the section renders the point,
 * and mcp's own facet fills it.
 */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ExtensionRecord } from '@/sdk/registry.ts'
import type { McpServerStatus } from '../../refs.ts'

const state = vi.hoisted(() => ({
  records: [] as unknown[],
  servers: [] as unknown[],
}))
vi.mock('@/sdk/client.ts', () => ({
  api: { action: async () => null },
  reads: {},
  registry: { getSnapshot: () => state.records, subscribe: () => () => {} },
  store: { getState: () => ({}), notify: () => undefined, subscribe: () => () => {} },
  uiState: { get: () => undefined, set: () => undefined, subscribe: () => () => {} },
}))
vi.mock('@/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
vi.mock('@/sdk/hooks.ts', async (original) => ({
  ...(await original<typeof import('@/sdk/hooks.ts')>()),
  useAction: () => ({ data: state.servers, refetch: async () => undefined }),
  useEvent: () => undefined,
  useExtensions: () => state.records,
  useNow: () => 0,
  useSystem: () => undefined,
}))

const mcp = (await import('../../web.tsx')).default
const { ExtensionDetails } = await import('@ultimate/ext/extensions/ui.tsx')
const { Provided } = await import('@/app/boundary.tsx')

/** What the Extensions section renders under a row: the point's value for `name`. */
const Show = Provided as unknown as (props: {
  point: typeof ExtensionDetails
  input: string
  children: (part: ReactNode) => ReactNode
}) => ReactNode
const Row = ({ name }: { name: string }) =>
  h(Show, {
    point: ExtensionDetails,
    input: name,
    children: (part: ReactNode) => h('div', null, part),
  })

state.records = [{ name: 'mcp', version: 1, loading: false, extension: mcp }] as ExtensionRecord[]
state.servers = [
  {
    name: 'files',
    source: 'user',
    transport: 'stdio',
    state: 'connected',
    tools: 3,
  },
  {
    name: 'search',
    source: 'project',
    transport: 'http',
    state: 'failed',
    error: 'ECONNREFUSED',
    retryAt: 90_000,
  },
] satisfies McpServerStatus[]

it('lists its servers under the open row, through the point the Extensions section renders', () => {
  const markup = renderToStaticMarkup(h(Row, { name: 'mcp' }))
  expect(markup).toContain('files')
  expect(markup).toContain('3 tools')
  expect(markup).toContain('search')
  expect(markup).toContain('ECONNREFUSED')
})

it("shows nothing of another extension's row", () => {
  expect(renderToStaticMarkup(h(Row, { name: 'other' }))).toBe('<div></div>')
})
