/**
 * The `request_permission` tool card in the asking conversation: the same `MessageCall` card as `ask_user`. Its call
 * has no `text` argument, so the bubble text comes from the message on the log.
 */
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ToolCallView } from '@/sdk'

const shell = vi.hoisted(() => ({
  board: undefined as { messages: unknown[]; next: number } | undefined,
}))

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
  useConversation: (select?: (conversation: { id: number }) => unknown) =>
    select ? select({ id: 7 }) : { id: 7 },
  useConversationSummary: () => undefined,
  useDocOf: (_conversation: number | undefined, ref: { kind?: string } | undefined) =>
    ref?.kind === 'board' ? shell.board : undefined,
  useExtensions: () => [],
  useNow: () => 0,
  useTranscript: () => [],
  useUltimate: () => ({ switchConversation: () => {}, showSurface: () => {} }),
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  openAgentSource: () => undefined,
  StandingDoc: { kind: 'ultimate.standing-agents' },
  useDefaultConversation: () => ({ address: undefined, id: undefined, label: 'default' }),
}))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  AgentMark: () => null,
  AgentTitle: () => null,
  ConversationRef: ({ id }: { id: number }) => createElement('span', null, `#${id}`),
  useAgentTitle: () => ({ title: 'Ultimate', brand: false }),
}))
vi.mock('@/components/ai/message', () => ({
  MessageResponse: ({ children }: { children?: unknown }) =>
    createElement('span', null, children as never),
  MentionText: ({ text }: { text: string }) => text,
}))
vi.mock('@/sdk', async (original) => {
  const actual = await original<typeof import('@/sdk')>()
  return {
    ...actual,
    Provided: ({
      point,
      children,
    }: {
      point: { point: string }
      children: (value: unknown) => unknown
    }) => {
      if (point.point === 'messages.answers')
        return children(createElement('div', { 'data-answer-card': '' }, 'Answer card'))
      if (point.point === 'messages.agent-name') return children('agent')
      return children(undefined)
    },
  }
})

type Facet = {
  tools: Record<string, (props: { call: ToolCallView; core: ReactNode }) => ReactNode>
}

async function loadFacet(): Promise<Facet> {
  return (await import('../../web.tsx')).default as unknown as Facet
}

const cardText = 'The agent asks for permission to run a hard command.'

const permissionCall = (input: Partial<ToolCallView> = {}): ToolCallView => ({
  id: 'call-perm',
  name: 'request_permission',
  status: 'done',
  output: '',
  images: [],
  diagnostics: [],
  args: {
    command: 'sudo apt update',
    patterns: [{ command: 'sudo apt update', pattern: 'sudo apt update *' }],
    reason: 'Install updates.',
  },
  ...input,
})

const permissionMessage = (input: Record<string, unknown> = {}) => ({
  id: 12,
  from: 7,
  to: 'user',
  text: cardText,
  at: 0,
  reply: true,
  state: 'delivered',
  call: 'call-perm',
  questions: [
    {
      ref: '1',
      kind: 'choice',
      text: 'Entry 1: allow `sudo apt update` with pattern `sudo apt update *`?',
      options: [{ key: 'a', label: 'Allow once' }],
    },
  ],
  ...input,
})

async function renderPermission(call: ToolCallView) {
  const facet = await loadFacet()
  return renderToStaticMarkup(
    createElement(facet.tools.request_permission as never, {
      call,
      core: createElement('div', { 'data-unknown-call': call.id }, 'core'),
    }),
  )
}

beforeEach(() => {
  shell.board = undefined
})

it('registers request_permission with the same MessageCall renderer as ask_user', async () => {
  const { tools } = await loadFacet()
  expect(tools.request_permission).toBeDefined()
  expect(tools.request_permission).toBe(tools.ask_user)
})

it('renders a request_permission call as the message card of its message, with the text from the log', async () => {
  shell.board = { messages: [permissionMessage()], next: 13 }
  const html = await renderPermission(permissionCall())
  expect(html).toContain(cardText)
  expect(html).toContain('data-message-outgoing="12"')
  expect(html).toContain('awaiting your reply')
  expect(html).not.toContain('data-unknown-call')
})

it('shows the pending line while a running request_permission call has no message on the log yet', async () => {
  shell.board = { messages: [], next: 1 }
  const html = await renderPermission(permissionCall({ status: 'running' }))
  expect(html).toContain('Writing you a message…')
})

it('keeps the card with the user answer under it after the user answers', async () => {
  shell.board = {
    messages: [
      permissionMessage({ state: 'answered' }),
      { id: 13, from: 'user', to: 7, text: 'Allow once', at: 60_000, reply: false, re: 12 },
    ],
    next: 14,
  }
  const html = await renderPermission(
    permissionCall({ output: 'The user answered message 12. Allowed once.' }),
  )
  expect(html).toContain(cardText)
  const replyAt = html.indexOf('Allow once')
  expect(replyAt).toBeGreaterThan(0)
  expect(html.indexOf(cardText)).toBeLessThan(replyAt)
  expect(html).toContain('data-compact-answer="13"')
})

it('keeps the generic tool card with its error for a failed call that posted no message', async () => {
  shell.board = { messages: [], next: 1 }
  const html = await renderPermission(permissionCall({ status: 'error' }))
  expect(html).toContain('data-unknown-call="call-perm"')
  expect(html).toContain('core')
})
