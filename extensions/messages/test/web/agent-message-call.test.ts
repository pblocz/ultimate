/**
 * The `agent_message` tool card: a `wake: false` call is the yellow `Note → #N` card without `expects reply`, and a
 * call that expects a reply keeps its message card.
 */
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ToolCallView } from '@/sdk'

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
vi.mock('@/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
vi.mock('@/sdk/client.ts', () => ({
  api: { action: async () => null },
  reads: {},
  registry: { getSnapshot: () => [], subscribe: () => () => {} },
  store: { getState: () => ({}), subscribe: () => () => {} },
  uiState: {},
}))
vi.mock('@/sdk/hooks.ts', async (original) => ({
  ...(await original<typeof import('@/sdk/hooks.ts')>()),
  useCompact: () => undefined,
  useConversation: (select?: (conversation: { id: number }) => unknown) =>
    select ? select({ id: 7 }) : { id: 7 },
  useConversationSummary: () => undefined,
  useDocOf: () => undefined,
  useExtensions: () => [],
  useNow: () => 0,
  useTranscript: () => [],
  useUltimate: () => ({ switchConversation: () => {}, showSurface: () => {} }),
}))

const stored = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
  removeItem: (key: string) => stored.delete(key),
})

type Facet = {
  tools: Record<string, (props: { call: ToolCallView; core: ReactNode }) => ReactNode>
}

async function renderCall(call: Partial<ToolCallView> & { args: Record<string, unknown> }) {
  const facet = (await import('../../web.tsx')).default as unknown as Facet
  return renderToStaticMarkup(
    createElement(facet.tools.agent_message as never, {
      call: { id: 'call-1', name: 'agent_message', status: 'done', output: '', ...call },
      core: createElement('div', { 'data-unknown-call': 'call-1' }, 'core'),
    }),
  )
}

it('renders an agent_message call with wake: false as the yellow Note → card, and a reply call as its message card', async () => {
  const note = await renderCall({
    args: { to: '#9', text: 'Remember the plan', wake: false },
    output: 'Left a note in #9.',
  })
  expect(note).toContain('Note →')
  expect(note).toContain('data-lineage-note="left"')
  expect(note).toContain('Remember the plan')
  expect(note).not.toContain('expects reply')
  expect(note).not.toContain('Message to')

  const reply = await renderCall({
    args: { to: '#9', text: 'Please confirm', reply: true },
    output: 'Message 5 sent.',
  })
  expect(reply).toContain('Message to')
  expect(reply).toContain('expects reply')
  expect(reply).toContain('Please confirm')
  expect(reply).not.toContain('data-lineage-note')
})
