import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { InputLine, TurnAnchor } from '@/sdk'

const shell = vi.hoisted(() => ({
  standing: undefined as Record<string, number> | undefined,
  destination: undefined as { address?: string | number } | undefined,
  conversations: [] as { id: number; title?: string; label?: string }[],
  overview: undefined as Record<string, { feature?: string }> | undefined,
  board: undefined as { messages: unknown[]; next: number } | undefined,
}))

vi.mock('@/sdk/client.ts', async () => {
  const { createStore } = await import('@/sdk/store.ts')
  const { createApi } = await import('@/sdk/api.ts')
  const { createRegistry } = await import('@/sdk/registry.ts')
  const { createReads } = await import('@/sdk/reads.ts')
  const { createUiState } = await import('@/sdk/ui-state.ts')
  const { FakeSource } = await import('@ultimate/test/web/fake-source.ts')
  const fetchMock = vi.fn<typeof globalThis.fetch>()
  const store = createStore({
    eventSource: (url: string) => new FakeSource(url),
    fetch: fetchMock,
    retryMs: 5,
  })
  const api = createApi(store, { fetch: fetchMock })
  return {
    store,
    api,
    reads: createReads(api, store),
    registry: createRegistry(),
    uiState: createUiState(undefined),
    bundle: undefined,
    switched: undefined,
  }
})
vi.mock('@/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
vi.mock('@/sdk/events.ts', () => ({ events: { emit: () => {} }, useEvent: () => {} }))
vi.mock('@/sdk/hooks.ts', async (original) => {
  const actual = await original<typeof import('@/sdk/hooks.ts')>()
  return {
    ...actual,
    useConversation: ((select?: (conversation: { id: number | undefined }) => unknown) =>
      select ? select({ id: 7 }) : { id: 7 }) as unknown as typeof actual.useConversation,
    useConversations: () => shell.conversations,
    useConversationSummary: (id: number | undefined) =>
      shell.conversations.find((conversation) => conversation.id === id),
    useDocOf: (_conversation: number | undefined, ref: { kind: string }) => {
      if (ref.kind === 'ultimate.standing-agents') return shell.standing
      if (ref.kind === 'ultimate.conversation-overview') return shell.overview
      if (ref.kind === 'board') return shell.board
      return undefined
    },
    useAction: () => ({ data: shell.destination }),
    useExtensions: () => [],
  }
})

import facet from '../../web.tsx'
import { accentOf } from '../../accent.tsx'

const provision = (facet as { provides?: { point: string; use: unknown }[] }).provides?.find(
  (entry) => entry.point === 'ultimate.inputSummary',
)
if (!provision) throw new Error('messages provides no ultimate.inputSummary')
const useInput = provision.use as (entry: EntryRecord) => InputLine | undefined

function Probe({ entry }: { entry: EntryRecord }) {
  const line = useInput(entry)
  if (!line) return null
  return h(
    'div',
    { 'data-tint': line.tint ? `${line.tint.fill}|${line.tint.edge}|${line.tint.tone}` : 'none' },
    h('span', { 'data-label': '' }, line.label),
    h('span', { 'data-text': '' }, line.text),
    line.tint?.icon,
  )
}

const render = (entry: EntryRecord) => renderToStaticMarkup(h(Probe, { entry }))

const anchorsProvision = (facet as { provides?: { point: string; use: unknown }[] }).provides?.find(
  (entry) => entry.point === 'ultimate.turnAnchors',
)
if (!anchorsProvision) throw new Error('messages provides no ultimate.turnAnchors')
const useAnchors = anchorsProvision.use as (input: {
  conversation: number | undefined
  entries: readonly EntryRecord[]
}) => readonly TurnAnchor[]

function AnchorProbe({
  conversation,
  entries,
}: {
  conversation: number | undefined
  entries: readonly EntryRecord[]
}) {
  const anchors = useAnchors({ conversation, entries })
  return h(
    'div',
    { 'data-anchors': anchors.length },
    anchors.map((anchor) =>
      h(
        'div',
        {
          'data-call': anchor.toolCallId,
          'data-entry': anchor.entryId,
          key: anchor.toolCallId,
        },
        h(
          'div',
          {
            'data-tint': anchor.line.tint
              ? `${anchor.line.tint.fill}|${anchor.line.tint.edge}|${anchor.line.tint.tone}`
              : 'none',
          },
          anchor.line.tint?.icon,
          h('span', { 'data-label': '' }, anchor.line.label),
          h('span', { 'data-text': '' }, anchor.line.text),
        ),
      ),
    ),
  )
}

const renderAnchors = (conversation: number, entries: readonly EntryRecord[]) =>
  renderToStaticMarkup(h(AnchorProbe, { conversation, entries }))

const askEntry = (id: number, conversationId: number, call: string) =>
  ({
    id,
    conversationId,
    kind: 'pi.assistant',
    model: [
      {
        role: 'assistant',
        content: [{ type: 'toolCall', id: call, name: 'ask_user', arguments: { text: 'Context' } }],
      },
    ],
  }) as unknown as EntryRecord

const question = (
  id: number,
  call: string,
  from: number,
  details: { text?: string; questions?: { text: string }[] },
) => ({
  id,
  from,
  to: 'user',
  at: 0,
  reply: true,
  state: 'delivered',
  call,
  text: details.text ?? 'Context',
  ...(details.questions ? { questions: details.questions } : {}),
})

const message = (
  id: number,
  kind: 'board.message' | 'board.reply',
  data: {
    from: number | 'user' | 'remote'
    text: string
    remote?: { project: string; machine: string }
  },
) =>
  ({
    id,
    conversationId: 7,
    kind,
    input: true,
    data,
    model: [{ role: 'user', content: data.text, timestamp: 0 }],
  }) as unknown as EntryRecord

beforeEach(() => {
  shell.standing = undefined
  shell.destination = undefined
  shell.conversations = []
  shell.overview = undefined
  shell.board = undefined
})

it('provides the neutral You line for a message from the user through the inbox', () => {
  const html = render(
    message(2, 'board.message', { from: 'user', text: 'Keep the **strip** one line.' }),
  )
  expect(html).toContain('>You</span>')
  expect(html).toContain('Keep the strip one line.')
  expect(html).not.toContain('**')
  expect(html).toContain('data-tint="none"')
  expect(html).not.toContain('lucide-mail')
  expect(html).not.toContain('border-sky-500')
})

it('provides the sender address, accent, mail icon and words for another conversation and a remote Ultimate', () => {
  shell.standing = { ultimate: 7 }
  shell.destination = { address: '@ultimate' }
  let html = render(message(2, 'board.message', { from: 7, text: '**Refine** the task.' }))
  const ultimate = accentOf('ultimate')
  expect(html).toContain('@ultimate')
  expect(html).toContain(`${ultimate.fill}|${ultimate.edge}|${ultimate.name}`)
  expect(html).toContain('class="lucide lucide-mail size-3.5 shrink-0 ')
  expect(html).toContain(ultimate.name)
  expect(html).toContain('Refine the task.')
  expect(html).not.toContain('**')

  shell.conversations = [{ id: 14, title: 'Fix the flaky test' }]
  shell.destination = undefined
  shell.standing = undefined
  html = render(message(3, 'board.reply', { from: 14, text: 'Approved. The branch is clean.' }))
  const other = accentOf(14)
  expect(html).toContain('Fix the flaky test')
  expect(html).toContain('#14')
  expect(html).toContain(`${other.fill}|${other.edge}|${other.name}`)
  expect(html).toContain('lucide-mail')
  expect(html).toContain('Approved. The branch is clean.')

  shell.conversations = []
  html = render(
    message(4, 'board.message', {
      from: 'remote',
      remote: { project: 'other', machine: 'box' },
      text: 'Remote request',
    }),
  )
  const remote = accentOf('remote')
  expect(html).toContain('@ultimate@other on box')
  expect(html).toContain(`${remote.fill}|${remote.edge}|${remote.name}`)
  expect(html).toContain('lucide-mail')
  expect(html).toContain('Remote request')
})

it('provides a question anchor with the sender, accent, question icon and first question text', () => {
  shell.standing = { ultimate: 7 }
  shell.destination = { address: '@ultimate' }
  shell.board = {
    messages: [
      question(1, 'call-ultimate', 7, {
        text: 'Context',
        questions: [{ text: 'Approve **ULT-170**?\nMore detail' }],
      }),
    ],
    next: 2,
  }
  let html = renderAnchors(7, [askEntry(2, 7, 'call-ultimate')])
  const ultimate = accentOf('ultimate')
  expect(html).toContain('data-anchors="1"')
  expect(html).toContain('data-entry="2"')
  expect(html).toContain('data-call="call-ultimate"')
  expect(html).toContain('>@ultimate</span>')
  expect(html).toContain(`${ultimate.fill}|${ultimate.edge}|${ultimate.name}`)
  expect(html).toContain('lucide-message-circle-question')
  expect(html).toContain(`size-3.5 shrink-0 ${ultimate.name}`)
  expect(html).toContain('Approve ULT-170? More detail')
  expect(html).not.toContain('**')

  shell.board = {
    messages: [
      question(3, 'call-text', 7, {
        text: '\n   \nThe **remote** is unreachable.\nSecond line',
      }),
    ],
    next: 4,
  }
  html = renderAnchors(7, [askEntry(2, 7, 'call-text')])
  expect(html).toContain('>@ultimate</span>')
  expect(html).toContain('The remote is unreachable.')
  expect(html).not.toContain('Second line')

  shell.board = {
    messages: [question(4, 'call-blank', 7, { text: '  \n\t' })],
    next: 5,
  }
  html = renderAnchors(7, [askEntry(2, 7, 'call-blank')])
  expect(html).toContain('<span data-text=""></span>')
})

it('returns no anchors before the message log loads', () => {
  expect(renderAnchors(7, [askEntry(2, 7, 'call-q')])).toContain('data-anchors="0"')
})

it("reads only this conversation's assistant ask_user calls, including a call with no arguments", () => {
  shell.standing = { ultimate: 7 }
  shell.destination = { address: '@ultimate' }
  shell.board = {
    messages: [
      question(0, 'call-old', 7, { questions: [{ text: 'Old question?' }] }),
      question(1, 'call-this', 7, { questions: [{ text: 'This question?' }] }),
      question(2, 'call-foreign', 9, { questions: [{ text: 'Foreign question?' }] }),
      question(3, 'call-other-tool', 7, { questions: [{ text: 'Other tool question?' }] }),
    ],
    next: 4,
  }
  const noModel = { id: 5, conversationId: 7, kind: 'pi.user' } as unknown as EntryRecord
  const foreign = askEntry(6, 9, 'call-foreign')
  const otherTool = {
    id: 7,
    conversationId: 7,
    kind: 'pi.assistant',
    model: [
      {
        role: 'assistant',
        content: [
          { type: 'toolCall', id: 'call-other-tool', name: 'agent_message', arguments: {} },
        ],
      },
    ],
  } as unknown as EntryRecord
  const noArgs = {
    id: 8,
    conversationId: 7,
    kind: 'pi.assistant',
    model: [
      {
        role: 'assistant',
        content: [{ type: 'toolCall', id: 'call-this', name: 'ask_user' }],
      },
    ],
  } as unknown as EntryRecord
  const html = renderAnchors(7, [noModel, foreign, otherTool, noArgs])
  expect(html).toContain('data-anchors="1"')
  expect(html).toContain('data-entry="8"')
  expect(html).toContain('This question?')
  expect(html).not.toContain('Old question?')
  expect(html).not.toContain('Foreign question?')
  expect(html).not.toContain('Other tool question?')
})

it('names a branch question sender as its card does, in the conversation accent', () => {
  shell.standing = { ultimate: 7 }
  shell.destination = { address: '@ultimate' }
  shell.conversations = [{ id: 14, title: 'Fix the flaky test' }]
  shell.board = {
    messages: [question(1, 'call-branch', 14, { questions: [{ text: 'Approve ULT-170?' }] })],
    next: 2,
  }
  let html = renderAnchors(14, [askEntry(2, 14, 'call-branch')])
  const branch = accentOf(14)
  expect(html).toContain('data-anchors="1"')
  expect(html).toContain('Fix the flaky test')
  expect(html).toContain('#14')
  expect(html).toContain(`${branch.fill}|${branch.edge}|${branch.name}`)
  expect(html).toContain('lucide-message-circle-question')
  expect(html).toContain(`size-3.5 shrink-0 ${branch.name}`)
  expect(html).toContain('Approve ULT-170?')

  shell.board = {
    messages: [question(3, 'call-branch-text', 14, { text: 'The **remote** is unreachable.' })],
    next: 4,
  }
  html = renderAnchors(14, [askEntry(2, 14, 'call-branch-text')])
  expect(html).toContain('The remote is unreachable.')
  expect(html).not.toContain('**')
})

it('declines an entry another source owns', () => {
  const other = {
    id: 5,
    conversationId: 7,
    kind: 'subagents.report',
    input: true,
    data: {},
  } as unknown as EntryRecord
  expect(render(other)).toBe('')
})
