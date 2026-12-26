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

const { MessageCall, messageOfCall, sentMessageId } = await import('../../cards.tsx')
const { MessageFiles, filesOfDetails } = await import('../../files.tsx')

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
  expect(html).toContain('class="flex min-w-0 flex-col gap-2 px-3 py-2" data-message-files=""')
  expect(html).toContain(
    'class="grid min-w-0 grid-cols-2 gap-2 max-sm:grid-cols-1" data-file-tiles=""',
  )
  expect(html.match(/data-file-tile=/g)).toHaveLength(2)
  expect(html.match(/data-file-row=/g)).toHaveLength(2)
  expect(html).toContain('data-file-tile="video"')
  expect(html).toContain('data-file-tile="image"')
  expect(html).toContain(`src="/api/files/${files[0].handle}"`)
  expect(html).toContain(`src="/api/files/${files[1].handle}"`)
  const control =
    'class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"'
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
    const tag = controlTag(html, `Download ${name}`)!
    expect(tag).toContain(`title="Download ${name}"`)
    expect(tag).toContain(control)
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

it('shows an open-in-new-tab link beside the download control of an image tile', () => {
  const image = file('a', 'chart.png', 186_368, 'image/png')
  const html = renderToStaticMarkup(createElement(MessageFiles, { files: [image] }))
  const captionAt = html.indexOf('<figcaption')
  const captionEnd = html.indexOf('</figcaption>')
  expect(captionAt).toBeGreaterThanOrEqual(0)
  expect(captionEnd).toBeGreaterThan(captionAt)
  const caption = html.slice(captionAt, captionEnd)
  const openTag = controlTag(caption, 'Open the image in a new tab')
  expect(openTag).toBeDefined()
  expect(openTag).toContain('<a')
  expect(openTag).toContain(`href="/api/files/${image.handle}"`)
  expect(openTag).toContain('target="_blank"')
  expect(openTag).toContain('rel="noopener"')
  expect(openTag).toContain('title="Open the image in a new tab"')
  expect(openTag).toContain(
    'class="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"',
  )
  const open = caption.slice(
    caption.lastIndexOf('<', caption.indexOf('aria-label="Open the image in a new tab"')),
  )
  const openEnd = open.indexOf('</a>')
  expect(openEnd).toBeGreaterThan(0)
  expect(open.slice(0, openEnd)).toContain('lucide-square-arrow-out-up-right')
  const downloadTag = controlTag(caption, 'Download chart.png')
  expect(downloadTag).toBeDefined()
  expect(downloadTag).toContain('<a')
  expect(downloadTag).toContain(`href="/api/files/${image.handle}?download=1"`)
  expect(downloadTag).toContain('download')
  expect(caption.indexOf('Open the image in a new tab')).toBeLessThan(
    caption.indexOf('Download chart.png'),
  )
})

it('shows no open-in-new-tab link on a video tile or a file row', () => {
  const video = file('b', 'walkthrough.mp4', 18_874_368, 'video/mp4')
  const pdf = file('c', 'report.pdf', 2_516_582, 'application/pdf')
  const html = renderToStaticMarkup(createElement(MessageFiles, { files: [video, pdf] }))
  expect(html).toContain('data-file-tile="video"')
  expect(html).toContain('data-file-row=""')
  expect(html).not.toContain('Open the image in a new tab')
  expect(html).not.toContain('lucide-square-arrow-out-up-right')
})

it('shows the files of a report_user and an ask_user bubble from the tool result details when the log no longer holds the message', () => {
  shell.board = { messages: [], next: 1 }
  const files = [file('e', 'gone.pdf', 2048, 'application/pdf')]
  expect(filesOfDetails(undefined)).toBeUndefined()
  expect(filesOfDetails(null)).toBeUndefined()
  expect(filesOfDetails('text')).toBeUndefined()
  expect(filesOfDetails({})).toBeUndefined()
  expect(filesOfDetails({ files: [] })).toBeUndefined()
  expect(filesOfDetails({ files: 'not a list' })).toBeUndefined()
  expect(filesOfDetails({ files })).toEqual(files)
  expect(renderToStaticMarkup(createElement(MessageFiles, { files: [] }))).toBe('')
  expect(renderToStaticMarkup(createElement(MessageFiles, { files: undefined }))).toBe('')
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
  expect(report).toContain('data-file-row')
  expect(report).not.toContain('data-file-tiles')
  expect(controlTag(report, 'Download gone.pdf')).toBeDefined()
  const image = renderCall(
    callView({
      id: 'call-image',
      name: 'report_user',
      args: { text: 'One image.' },
      output: 'Message 10 sent with 1 file.',
      details: { files: [file('1', 'one.png', 186_368, 'image/png')] },
    }),
  )
  expect(image).toContain('<img')
  expect(image).not.toContain('<video')
  const bare = renderCall(
    callView({
      id: 'call-bare',
      name: 'report_user',
      args: { text: 'Nothing attached.' },
      output: 'Message 9 sent.',
    }),
  )
  expect(bare).not.toContain('data-message-files')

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
  expect(html).toContain(
    'class="grid min-w-0 grid-cols-2 gap-2 max-sm:grid-cols-1" data-file-tiles=""',
  )
  expect(html).toContain('<video')
  expect(html).not.toContain('<img')
  const filesAt = html.indexOf('data-message-files')
  const answerAt = html.indexOf('data-answer-card')
  expect(filesAt).toBeGreaterThanOrEqual(0)
  expect(answerAt).toBeGreaterThanOrEqual(0)
  expect(filesAt).toBeLessThan(answerAt)
})

it('finds the message of a message tool call by its output id or its call id', () => {
  const bare = {
    id: 1,
    from: 7,
    to: 'user',
    text: 'Bare',
    at: 0,
    reply: false,
    state: 'delivered',
  } as const
  const called = {
    id: 2,
    from: 7,
    to: 'user',
    text: 'Called',
    at: 0,
    reply: false,
    state: 'delivered',
    call: 'call-b',
  } as const
  expect(messageOfCall([bare, called], { id: 'call-b', output: 'Message 1 sent.' })).toBe(bare)
  expect(messageOfCall([bare, called], { id: 'call-b', output: 'Message 9 sent.' })).toBe(called)
  expect(messageOfCall([bare], { id: 'call-x', output: 'Message 1 sent.' })).toBe(bare)
  expect(messageOfCall([bare, called], { id: 'call-x', output: 'Message 9 sent.' })).toBeUndefined()
  expect(messageOfCall(undefined, { id: 'call-b', output: 'Message 2 sent.' })).toBeUndefined()
})

it('reads the message id of a message tool result line, with or without files', () => {
  expect(sentMessageId('Message 4 sent.')).toBe(4)
  expect(sentMessageId('Message 12 sent.')).toBe(12)
  expect(sentMessageId('Message 1 sent with 1 file.')).toBe(1)
  expect(sentMessageId('Message 4 sent with 12 files.')).toBe(4)
  expect(sentMessageId('Message 4 sent with 2 files.')).toBe(4)
  expect(sentMessageId('x Message 4 sent.')).toBeUndefined()
  expect(sentMessageId('Message 4 sent. more')).toBeUndefined()
  expect(sentMessageId('Message abc sent.')).toBeUndefined()
  expect(sentMessageId('Message 4 sent with 2 files')).toBeUndefined()
})
