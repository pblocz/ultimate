import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { Message } from '@ultimate/ext/messages/refs.ts'
import type { MessageFile } from '@ultimate/ext/messages/refs.ts'

vi.mock('@/sdk', async () => {
  const { createElement: h } = await import('react')
  const { formatBytes } = await import('@/sdk/format.ts')
  return {
    AllProvided: ({ children }: { children: (values: unknown[]) => unknown }) => children([]),
    api: { action: async () => null },
    cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
    definePoint: (point: string) => ({ point }),
    defineWebExtension: (definition: unknown) => definition,
    events: { emit: () => undefined },
    formatAgo: () => '1m',
    formatBytes,
    formatTime: () => 'now',
    Header: ({ children }: { children?: unknown }) => h('header', null, children as never),
    PhonePaletteButton: () => null,
    Sidebar: () => null,
    useDocOf: () => undefined,
    useEvent: () => undefined,
    useNow: () => 2_000,
    useUltimate: () => ({ showSurface: () => undefined, switchConversation: () => undefined }),
    useViewport: () => 'desktop',
  }
})
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  FeatureTag: () => null,
  stateTone: { waits: '' },
  useOverview: () => ({}),
  useStandingName: () => undefined,
}))
vi.mock('@ultimate/ext/messages/ui.tsx', async () => {
  const { MessageFiles } = await import('@ultimate/ext/messages/files.tsx')
  const { createElement: h } = await import('react')
  return {
    Body: ({ text }: { text: string }) => h('div', { 'data-body': '' }, text),
    MessageFiles,
    MessageImages: () => null,
    MessagesDoc: { kind: 'board' },
    emptyMessages: { messages: [], next: 1 },
    questionLine: () => undefined,
  }
})
vi.mock('@ultimate/ext/questions/ui.tsx', async () => {
  const { createElement: h } = await import('react')
  return {
    AnswerAction: { name: 'answer' },
    DismissAction: { name: 'dismiss' },
    MessageAnswered: () => null,
    MessageQuestions: () => h('div', { 'data-answer-card': '' }, 'answer card'),
    waiting: () => [],
  }
})
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  openDefaultConversation: async () => undefined,
  useDefaultConversation: () => ({ address: undefined, label: 'Ultimate' }),
}))

const { QuestionPane } = await import('../../web.tsx')

const file = (letter: string, name: string, size: number, mimeType: string): MessageFile => ({
  handle: letter.repeat(32),
  name,
  size,
  mimeType,
})

it("shows the question's media tiles and rows under the question", () => {
  const image = file('a', 'chart.png', 186_368, 'image/png')
  const pdf = file('b', 'report.pdf', 2_516_582, 'application/pdf')
  const message: Message = {
    id: 9,
    from: 7,
    to: 'user',
    text: 'Which file should I upload?',
    at: 1_000,
    reply: true,
    state: 'delivered',
    questions: [{ text: 'Which file?', kind: 'text' }],
    files: [image, pdf],
  }
  const html = renderToStaticMarkup(
    createElement(QuestionPane, {
      now: 2_000,
      phone: false,
      row: { kind: 'question', key: 'question:9', at: 1_000, message },
    }),
  )
  expect(html).toContain('data-message-files')
  expect(html).toContain('data-file-tile="image"')
  expect(html).toContain('data-file-row')
  expect(html).toContain('chart.png')
  expect(html).toContain('PNG image')
  expect(html).toContain('report.pdf')
  expect(html).toContain('PDF document')
  expect(html).toContain(`src="/api/files/${image.handle}"`)
  const questionAt = html.indexOf('Which file should I upload?')
  const filesAt = html.indexOf('data-message-files')
  const answerAt = html.indexOf('data-answer-card')
  expect(questionAt).toBeGreaterThanOrEqual(0)
  expect(filesAt).toBeGreaterThan(questionAt)
  expect(answerAt).toBeGreaterThan(filesAt)

  for (const files of [undefined, []]) {
    const bare = renderToStaticMarkup(
      createElement(QuestionPane, {
        now: 2_000,
        phone: false,
        row: {
          kind: 'question',
          key: 'question:9',
          at: 1_000,
          message: { ...message, files },
        },
      }),
    )
    expect(bare).not.toContain('data-inbox-files')
    expect(bare).not.toContain('data-message-files')
  }
})

it('shows an open-in-new-tab link on the question image tile', () => {
  const image = file('a', 'chart.png', 186_368, 'image/png')
  const message: Message = {
    id: 9,
    from: 7,
    to: 'user',
    text: 'Which file should I upload?',
    at: 1_000,
    reply: true,
    state: 'delivered',
    questions: [{ text: 'Which file?', kind: 'text' }],
    files: [image],
  }
  const html = renderToStaticMarkup(
    createElement(QuestionPane, {
      now: 2_000,
      phone: false,
      row: { kind: 'question', key: 'question:9', at: 1_000, message },
    }),
  )
  const openAt = html.indexOf('aria-label="Open the image in a new tab"')
  expect(openAt).toBeGreaterThanOrEqual(0)
  const openTag = html.slice(html.lastIndexOf('<', openAt), html.indexOf('>', openAt) + 1)
  expect(openTag).toContain('<a')
  expect(openTag).toContain(`href="/api/files/${image.handle}"`)
})
