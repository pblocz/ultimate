import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ToolCallView } from '@/sdk'
import type { MessageFile } from '../../refs.ts'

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
  useCompact: () => undefined,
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

const { MessageCall } = await import('../../cards.tsx')

const handle = (letter: string) => letter.repeat(32)
const file = (letter: string, name: string, size: number, mimeType: string): MessageFile => ({
  handle: handle(letter),
  name,
  size,
  mimeType,
})

const callView = (
  input: Partial<ToolCallView> & { args: Record<string, unknown> },
): ToolCallView => ({
  id: 'call-files',
  name: 'report_user',
  status: 'done',
  output: '',
  images: [],
  diagnostics: [],
  ...input,
})

const renderCall = (call: ToolCallView) =>
  renderToStaticMarkup(
    createElement(MessageCall, { call, core: createElement('div', null, 'core') }),
  )

/** The opening tag of the element with `aria-label` `label`. */
function controlTag(html: string, label: string) {
  const at = html.indexOf(`aria-label="${label}"`)
  if (at < 0) return undefined
  return html.slice(html.lastIndexOf('<', at), html.indexOf('>', at) + 1)
}

beforeEach(() => {
  shell.board = undefined
})

it('shows a report_user bubble with four files as two media tiles and two rows, each with its name, type, size and download control', () => {
  const files = [
    file('a', 'walkthrough.mp4', 18_874_368, 'video/mp4'),
    file('b', 'chart.png', 186_368, 'image/png'),
    file('c', 'report.pdf', 2_516_582, 'application/pdf'),
    file('d', 'render-logs.zip', 39_845_888, 'application/zip'),
  ]
  const message = {
    id: 1,
    from: 7,
    to: 'user',
    text: 'Here are the files.',
    at: 0,
    reply: false,
    state: 'delivered',
    call: 'call-files',
    files,
  }
  shell.board = { messages: [message], next: 2 }
  const html = renderCall(
    callView({
      id: 'call-files',
      name: 'report_user',
      args: { text: 'Here are the files.' },
      output: 'Message 1 sent with 4 files.',
    }),
  )
  expect(html).toContain('data-message-files')
  expect(html.match(/data-file-tile=/g)).toHaveLength(2)
  expect(html.match(/data-file-row=/g)).toHaveLength(2)
  expect(html).toContain('data-file-tile="video"')
  expect(html).toContain('data-file-tile="image"')
  expect(html).toContain(`src="/api/files/${files[0].handle}"`)
  expect(html).toContain(`src="/api/files/${files[1].handle}"`)
  const expected = [
    ['walkthrough.mp4', 'MP4 video · 18.0 MB'],
    ['chart.png', 'PNG image · 182.0 KB'],
    ['report.pdf', 'PDF document · 2.4 MB'],
    ['render-logs.zip', 'ZIP archive · 38.0 MB'],
  ]
  for (const [name, meta] of expected) {
    expect(html).toContain(name)
    expect(html).toContain(meta)
    expect(controlTag(html, `Download ${name}`), `a download control for ${name}`).toBeDefined()
  }
  for (const one of files.slice(0, 2)) {
    const tag = controlTag(html, `Download ${one.name}`)!
    expect(tag).toContain(`href="/api/files/${one.handle}?download=1"`)
    expect(tag).toContain('download')
  }
  for (const one of files.slice(2)) {
    expect(controlTag(html, `Download ${one.name}`)).toContain('<button')
  }
  expect(html).toContain('lucide-file-text')
  expect(html).toContain('lucide-file-archive')
})

it('shows the files of a report_user and an ask_user bubble from the tool result details when the log no longer holds the message', () => {
  shell.board = { messages: [], next: 1 }
  const files = [file('e', 'gone.pdf', 2048, 'application/pdf')]
  const report = renderCall(
    callView({
      id: 'call-report',
      name: 'report_user',
      args: { text: 'The report is attached.' },
      output: 'Message 3 sent with 1 file.',
      details: { files },
    }),
  )
  expect(report).toContain('gone.pdf')
  expect(report).toContain('PDF document · 2.0 KB')
  expect(controlTag(report, 'Download gone.pdf')).toBeDefined()

  const ask = renderCall(
    callView({
      id: 'call-ask',
      name: 'ask_user',
      args: {
        text: 'Which version?',
        questions: [{ text: 'Which version?', kind: 'text' }],
      },
      output: 'Asked the user as message 4, without waiting.',
      details: { files },
    }),
  )
  expect(ask).toContain('gone.pdf')
  expect(ask).toContain('PDF document · 2.0 KB')
  expect(controlTag(ask, 'Download gone.pdf')).toBeDefined()
})

it('places an ask_user bubble attachments before its answer card', () => {
  const files = [file('f', 'video.mp4', 2048, 'video/mp4')]
  const message = {
    id: 5,
    from: 7,
    to: 'user',
    text: 'Which one?',
    at: 0,
    reply: true,
    state: 'delivered',
    call: 'call-question',
    questions: [{ text: 'Which one?', kind: 'text' }],
    files,
  }
  shell.board = { messages: [message], next: 6 }
  const html = renderCall(
    callView({
      id: 'call-question',
      name: 'ask_user',
      args: {
        text: 'Which one?',
        questions: [{ text: 'Which one?', kind: 'text' }],
      },
      output: '',
    }),
  )
  const filesAt = html.indexOf('data-message-files')
  const answerAt = html.indexOf('data-answer-card')
  expect(filesAt).toBeGreaterThanOrEqual(0)
  expect(answerAt).toBeGreaterThanOrEqual(0)
  expect(filesAt).toBeLessThan(answerAt)
})
