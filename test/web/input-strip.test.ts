import type { UserMessage } from '@earendil-works/pi-ai'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Slot } from '../../web/src/app/boundary.tsx'
import type { ExtensionRecord } from '../../web/src/sdk/registry.ts'
import type { WebExtension } from '../../web/src/sdk/types.ts'

type Clickable = { 'aria-label'?: string; onClick?: () => unknown }
type ScrollStub = {
  addEventListener: (type: string, listener: () => void, options?: unknown) => void
  removeEventListener: (type: string) => void
}
type ContentStub = {
  querySelector: (selector: string) => {
    getBoundingClientRect: () => { top: number; height: number; bottom: number }
  } | null
}

const shell = vi.hoisted(() => ({
  scrollRef: { current: null } as { current: ScrollStub | null },
  contentRef: { current: null } as { current: ContentStub | null },
  id: 7 as number | undefined,
  entries: [] as readonly EntryRecord[],
  line: 100,
  rows: new Map<number, { top: number; height: number }>(),
  cards: new Map<string, { top: number; height: number }>(),
  board: undefined as { messages: unknown[]; next: number } | undefined,
  scrollNil: false,
  contentNil: false,
  pinNil: false,
  listeners: [] as { type: string; listener: () => void; options?: unknown }[],
  removed: [] as string[],
  observers: [] as { observed: unknown[]; disconnected: boolean }[],
  subscribe: undefined as ((onChange: () => void) => () => void) | undefined,
  snapshot: undefined as (() => unknown) | undefined,
  records: [] as ExtensionRecord[],
  clicks: new Map<string, () => unknown>(),
  emit: vi.fn<(name: string, value: unknown) => void>(),
  standing: undefined as Record<string, number> | undefined,
  destination: undefined as { address?: string | number } | undefined,
  conversations: [] as { id: number; title?: string; label?: string }[],
  overview: undefined as Record<string, { feature?: string }> | undefined,
}))

vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>()
  return {
    ...actual,
    useSyncExternalStore: ((
      subscribe: (onChange: () => void) => () => void,
      get: () => unknown,
      getServer?: () => unknown,
    ) => {
      shell.subscribe = subscribe
      shell.snapshot = get
      return getServer ? getServer() : get()
    }) as unknown as typeof actual.useSyncExternalStore,
  }
})
vi.mock('use-stick-to-bottom', async (original) => ({
  ...(await original<typeof import('use-stick-to-bottom')>()),
  useStickToBottomContext: () => {
    const scroll = shell.scrollRef.current
    if (!scroll && !shell.scrollNil) {
      shell.scrollRef.current = {
        addEventListener: (type: string, listener: () => void, options?: unknown) =>
          shell.listeners.push({ type, listener, options }),
        removeEventListener: (type: string) => shell.removed.push(type),
      }
    }
    if (shell.scrollNil) shell.scrollRef.current = null
    const content = shell.contentRef.current
    if (!content && !shell.contentNil) {
      shell.contentRef.current = {
        querySelector: (selector: string) => {
          const id = /data-entry-id="(\d+)"/.exec(selector)?.[1]
          const call = /data-tool-call-id="((?:[^"\\]|\\.)*)"/
            .exec(selector)?.[1]
            ?.replace(/\\(.)/g, '$1')
          const row =
            id === undefined
              ? undefined
              : call === undefined
                ? shell.rows.get(Number(id))
                : shell.cards.get(`${id}:${call}`)
          return row
            ? {
                getBoundingClientRect: () => ({
                  top: row.top,
                  height: row.height,
                  bottom: row.top + row.height,
                }),
              }
            : null
        },
      }
    }
    if (shell.contentNil) shell.contentRef.current = null
    return {
      scrollRef: shell.scrollRef,
      contentRef: shell.contentRef,
      isAtBottom: false,
    }
  },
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
vi.mock('@/sdk/events.ts', () => ({ events: { emit: shell.emit }, useEvent: () => {} }))
vi.mock('@/sdk/hooks.ts', async (original) => {
  const actual = await original<typeof import('@/sdk/hooks.ts')>()
  return {
    ...actual,
    useConversation: ((select?: (conversation: { id: number | undefined }) => unknown) =>
      select
        ? select({ id: shell.id })
        : { id: shell.id }) as unknown as typeof actual.useConversation,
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
    useExtensions: () => shell.records,
    useTranscript: () => shell.entries,
  }
})
vi.mock('react/jsx-dev-runtime', async (original) => {
  const runtime = await original<typeof import('react/jsx-dev-runtime')>()
  const jsxDEV: typeof runtime.jsxDEV = (...args) => {
    const props = args[1] as Clickable
    if (props['aria-label'] && props.onClick) shell.clicks.set(props['aria-label'], props.onClick)
    return runtime.jsxDEV(...args)
  }
  return { ...runtime, jsxDEV }
})

import messagesFacet from '@ultimate/ext/messages/web.tsx'
import subagentsFacet from '@ultimate/ext/subagents/web.tsx'
import workspacesFacet from '@ultimate/ext/workspaces/web.tsx'
import automationsFacet from '@ultimate/ext/automations/web.tsx'
import {
  firstLine,
  InputStrip,
  pinText,
  reachedInput,
  TranscriptPins,
} from '../../web/src/app/input-strip.tsx'

const pinnedTarget = {
  getBoundingClientRect: () => ({ bottom: shell.line }),
  offsetHeight: 44,
}
const pinned = {
  get current() {
    return shell.pinNil ? null : pinnedTarget
  },
} as unknown as Parameters<typeof InputStrip>[0]['pinned']

/** The input-summary provision of a real facet, installed for the strip to use. */
const installed = (name: string, facet: unknown): ExtensionRecord => {
  const provision = (facet as { provides?: { point: string; use: unknown }[] }).provides?.find(
    (entry) => entry.point === 'ultimate.inputSummary',
  )
  if (!provision) throw new Error(`${name} provides no ultimate.inputSummary`)
  return {
    name,
    version: 1,
    loading: false,
    extension: { provides: [provision] } as unknown as WebExtension,
  }
}

/** All the provisions of a real facet, installed for the strip to use. */
const installedFacet = (name: string, facet: unknown): ExtensionRecord => ({
  name,
  version: 1,
  loading: false,
  extension: {
    provides: (facet as { provides?: unknown[] }).provides ?? [],
  } as unknown as WebExtension,
})

const user = (id: number, conversationId: number, content: UserMessage['content']) =>
  ({
    id,
    conversationId,
    kind: 'pi.user',
    model: [{ role: 'user', content, timestamp: 0 }],
  }) as unknown as EntryRecord

const assistant = (id: number, conversationId: number) =>
  ({
    id,
    conversationId,
    kind: 'pi.assistant',
    model: [{ role: 'assistant', content: [{ type: 'text', text: 'Answer' }] }],
  }) as unknown as EntryRecord

/** An input entry another source sent to the conversation: its data, its model input text and `input: true`. */
const input = (
  id: number,
  conversationId: number,
  kind: string,
  data: unknown,
  text = 'Input text',
) =>
  ({
    id,
    conversationId,
    kind,
    input: true,
    data,
    model: [{ role: 'user', content: text, timestamp: 0 }],
  }) as unknown as EntryRecord

const board = (
  id: number,
  kind: 'board.message' | 'board.reply',
  data: { from: number | 'user' | 'remote'; text: string; remote?: object },
) => input(id, 7, kind, data, `Wrapped ${data.text}`)

const lander = (id: number, outcome: object) =>
  input(id, 7, 'workspaces.lander-report', { id: `s${id}`, outcome })

const fileLine = (name: string) =>
  `Attached file: \`${name}\` (1.2 MB, application/pdf) at \`/h/${name}\``

const render = () => renderToStaticMarkup(h(InputStrip, { pinned }))

/** An assistant entry with the given tool calls. */
const toolEntry = (
  id: number,
  conversationId: number,
  list: { id: string; name: string; arguments?: object }[],
) =>
  ({
    id,
    conversationId,
    kind: 'pi.assistant',
    model: [{ role: 'assistant', content: list.map((call) => ({ type: 'toolCall', ...call })) }],
  }) as unknown as EntryRecord

/** A pi.tool-result entry for `call`. */
const toolResult = (id: number, conversationId: number, call: string, text = '') =>
  ({
    id,
    conversationId,
    kind: 'pi.tool-result',
    model: [
      {
        role: 'toolResult',
        toolCallId: call,
        toolName: 'ask_user',
        content: text ? [{ type: 'text', text }] : [],
        timestamp: 0,
      },
    ],
  }) as unknown as EntryRecord

/** A question message the board log holds, from conversation `from` and tied to call `call`. */
const asked = (
  id: number,
  call: string,
  from: number,
  details: { text?: string; questions?: { text: string }[]; state?: string } = {},
) => ({
  id,
  from,
  to: 'user',
  at: 0,
  reply: true,
  state: details.state ?? 'delivered',
  call,
  text: details.text ?? 'Context of the question.',
  ...(details.questions ? { questions: details.questions } : {}),
})

/** The messages facet installed for the shown conversation, @ultimate (#7). */
const questionStrip = (messages: unknown[]) => {
  shell.records = [installedFacet('messages', messagesFacet)]
  shell.standing = { ultimate: 7 }
  shell.destination = { address: '@ultimate' }
  shell.board = { messages, next: messages.length + 1 }
}

beforeEach(() => {
  shell.id = 7
  shell.entries = []
  shell.line = 100
  shell.rows = new Map()
  shell.cards = new Map()
  shell.board = undefined
  shell.scrollNil = false
  shell.contentNil = false
  shell.pinNil = false
  shell.listeners = []
  shell.removed = []
  shell.observers = []
  shell.subscribe = undefined
  shell.snapshot = undefined
  shell.scrollRef = { current: null }
  shell.contentRef = { current: null }
  shell.records = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      record = { observed: [] as unknown[], disconnected: false }
      callback: () => void
      constructor(callback: () => void) {
        this.callback = callback
        shell.observers.push(this.record)
      }
      observe(element: unknown) {
        this.record.observed.push(element)
      }
      disconnect() {
        this.record.disconnected = true
      }
    },
  )
  shell.clicks.clear()
  shell.emit.mockClear()
  shell.standing = undefined
  shell.destination = undefined
  shell.conversations = []
  shell.overview = undefined
})
afterEach(() => {
  vi.unstubAllGlobals()
})

it('shows the last input whose row top reached the reading line, hiding the strip at the first input', () => {
  shell.entries = [
    user(1, 7, 'First input'),
    assistant(2, 7),
    user(3, 7, 'Second input'),
    assistant(4, 7),
    user(5, 7, 'Newest input'),
  ]
  shell.rows = new Map([
    [1, { top: 40, height: 20 }],
    [3, { top: 100, height: 20 }],
    [5, { top: 140, height: 20 }],
  ])
  let html = render()
  expect(html).toContain('data-ui="input-strip"')
  expect(html).toContain('Second input')
  expect(html).not.toContain('First input')
  expect(html).not.toContain('Newest input')

  // At the bottom the newest input row is above the line.
  shell.rows.set(5, { top: 90, height: 20 })
  html = render()
  expect(html).toContain('Newest input')
  expect(html).not.toContain('Second input')

  // A row top at the line, 0.5 px and 1 px below it count as reached.
  shell.rows.set(5, { top: shell.line, height: 20 })
  expect(render()).toContain('Newest input')
  shell.rows.set(5, { top: shell.line + 0.5, height: 20 })
  expect(render()).toContain('Newest input')
  shell.rows.set(5, { top: shell.line + 1, height: 20 })
  expect(render()).toContain('Newest input')
})

it('hides the strip when no input row reached the reading line', () => {
  shell.entries = [user(1, 7, 'First input'), user(3, 7, 'Second input')]
  shell.rows = new Map([
    [1, { top: 101.5, height: 20 }],
    [3, { top: 200, height: 20 }],
  ])
  expect(render()).not.toContain('data-ui="input-strip"')
})

it('skips an input with no row or with a zero-height row', () => {
  shell.entries = [user(1, 7, 'Older input'), user(3, 7, 'Newest input')]
  shell.rows = new Map([[1, { top: 60, height: 20 }]])
  let html = render()
  expect(html).toContain('Older input')
  expect(html).not.toContain('Newest input')

  shell.rows.set(3, { top: 50, height: 0 })
  html = render()
  expect(html).toContain('Older input')
  expect(html).not.toContain('Newest input')
})

it('asks the transcript to reveal the shown input on a click and keeps showing it', async () => {
  shell.entries = [user(1, 7, 'First input'), user(3, 7, 'Shown input'), user(5, 7, 'Newer input')]
  shell.rows = new Map([
    [1, { top: 20, height: 20 }],
    [3, { top: 60, height: 20 }],
    [5, { top: 150, height: 20 }],
  ])
  let html = render()
  expect(html).toContain('aria-label="Jump to the input"')
  expect(html).toContain('Shown input')
  const click = shell.clicks.get('Jump to the input')
  expect(click).toBeDefined()
  await click?.()
  expect(shell.emit).toHaveBeenCalledWith('ultimate:reveal-entry', {
    conversationId: 7,
    entryId: 3,
  })
  html = render()
  expect(html).toContain('Shown input')
  expect(html).not.toContain('Newer input')
})

it('keeps the full one-line text in the title, before the ellipsis', () => {
  shell.records = [installed('messages', messagesFacet)]
  const long = `First line with **bold**\nsecond line ${'and more words '.repeat(12)}`.trim()
  shell.entries = [board(2, 'board.message', { from: 14, text: long })]
  shell.rows = new Map([[2, { top: 60, height: 20 }]])
  const html = render()
  const one = `First line with bold second line ${'and more words '.repeat(12)}`.trim()
  expect(html).toContain(`title="${one}"`)
  expect(html).toContain(`>${one}</span>`)
  expect(html).not.toContain('**')
})

it('renders a typed user input in the neutral row, with its words, skill and attachment counts', () => {
  shell.records = []
  shell.rows = new Map([[1, { top: 60, height: 20 }]])
  shell.entries = [user(1, 7, 'Plain text')]
  let html = render()
  expect(html).toContain('>You</span>')
  expect(html).toContain('Plain text')
  expect(html).toContain('border-border/80 bg-secondary/80')
  expect(html).not.toContain('lucide-mail')
  expect(html).not.toContain('lucide-bot')

  const body = 'Follow every instruction in the skill body.'
  shell.entries = [
    user(
      1,
      7,
      `<skill name="review" location="/skills/review/SKILL.md">\nReferences are relative to /skills/review.\n\n${body}\n</skill>\n\ncheck this change`,
    ),
  ]
  html = render()
  expect(html).toContain('/skill:review check this change')
  expect(html).not.toContain(body)

  shell.entries = [user(1, 7, [{ type: 'image', data: 'AAAA', mimeType: 'image/png' }])]
  expect(render()).toContain('1 image')
  shell.entries = [user(1, 7, `${fileLine('report.pdf')}\n${fileLine('notes.pdf')}`)]
  html = render()
  expect(html).toContain('2 files')
  expect(html).not.toContain('Attached file')
})

it('shows the neutral system row for another typed input and for an input with its owner off', () => {
  shell.records = []
  shell.rows = new Map([
    [2, { top: 60, height: 20 }],
    [3, { top: 60, height: 20 }],
  ])
  shell.entries = [
    input(
      2,
      7,
      'watchdog.quiet',
      { conversation: 4, text: 'Waiting' },
      '## Waiting **quiet**\nSecond line with `code`',
    ),
  ]
  let html = render()
  expect(html).toContain('>system</span>')
  expect(html).toContain('Waiting quiet')
  expect(html).not.toContain('Waiting **quiet**')
  expect(html).not.toContain('Second line')
  expect(html).toContain('border-border/80 bg-secondary/80')
  expect(html).not.toContain('lucide-mail')
  expect(html).not.toContain('lucide-bot')
  expect(html).not.toContain('lucide-check')
  expect(html).not.toContain('text-brand')

  shell.entries = [
    {
      ...(lander(3, { outcome: 'failed', reason: 'gate failed' }) as unknown as object),
      model: [{ role: 'user', content: 'Landed **abc1234** on main\nMore detail' }],
    } as unknown as EntryRecord,
  ]
  html = render()
  expect(html).toContain('>system</span>')
  expect(html).toContain('Landed abc1234 on main')
  expect(html).not.toContain('Landed **abc1234**')
  expect(html).not.toContain('More detail')
  expect(html).not.toContain('lucide-check')
  expect(html).not.toContain('bg-success')
})

it('pins the prompt card above the strip and the contributions from order 1 below it', () => {
  const Prompt = () => h('div', { 'data-slot': 'prompt' }, 'Prompt')
  const Marks = () => h('div', { 'data-slot': 'marks' }, 'Marks')
  const Later = () => h('div', { 'data-slot': 'later' }, 'Later')
  const slotRecord = (name: string, component: () => unknown, order: number): ExtensionRecord => ({
    name,
    version: 1,
    loading: false,
    extension: {
      slots: { 'transcript.top': [{ component, order }] },
    } as unknown as WebExtension,
  })
  shell.records = [
    slotRecord('messages', Marks, 1),
    slotRecord('later', Later, 2),
    slotRecord('context', Prompt, 0),
  ]
  shell.entries = [user(1, 7, 'Plain text')]
  shell.rows = new Map([[1, { top: 60, height: 20 }]])
  const html = renderToStaticMarkup(h(TranscriptPins, { pinned }))
  const prompt = html.indexOf('data-slot="prompt"')
  const strip = html.indexOf('data-ui="input-strip"')
  const marks = html.indexOf('data-slot="marks"')
  const later = html.indexOf('data-slot="later"')
  expect(prompt).toBeGreaterThanOrEqual(0)
  expect(strip).toBeGreaterThan(prompt)
  expect(marks).toBeGreaterThan(strip)
  expect(later).toBeGreaterThan(marks)
  expect(html.split('data-slot="prompt"')).toHaveLength(2)
  expect(html.split('data-slot="marks"')).toHaveLength(2)
  expect(html.split('data-slot="later"')).toHaveLength(2)
  expect(html.split('data-ui="input-strip"')).toHaveLength(2)
})

it('reads the first line of an input without marks and skips a missing or non-user model', () => {
  expect(
    firstLine(input(1, 7, 'watchdog.quiet', {}, '  \n## **Wait** for `quiet`\nSecond line')),
  ).toBe('Wait for quiet')
  expect(firstLine({ id: 2, conversationId: 7, kind: 'watchdog.quiet' } as EntryRecord)).toBe('')
  expect(
    firstLine({
      id: 3,
      conversationId: 7,
      kind: 'pi.user',
      model: [{ role: 'user', content: [{ type: 'text', text: 'Hi **there**' }] }],
    } as unknown as EntryRecord),
  ).toBe('Hi there')
  expect(
    firstLine({
      id: 4,
      conversationId: 7,
      kind: 'watchdog.quiet',
      model: [{ role: 'assistant', content: 'not input' }],
    } as unknown as EntryRecord),
  ).toBe('')
})

it('reads the words, skill without request, and attachment counts of a user message', () => {
  const skill = (request: string) =>
    `<skill name="ship" location="/s/SKILL.md">\nReferences are relative to /s.\n\nBody\n</skill>${request}`
  expect(pinText({ content: 'Plain text' })).toBe('Plain text')
  expect(pinText({ content: '   ' })).toBe('')
  expect(pinText({ content: skill('') })).toBe('/skill:ship')
  expect(pinText({ content: skill('\n\n  ') })).toBe('/skill:ship')
  expect(pinText({ content: skill('\n\nnow') })).toBe('/skill:ship now')
  expect(pinText({ content: [{ type: 'image', data: 'A', mimeType: 'image/png' }] })).toBe(
    '1 image',
  )
  expect(
    pinText({
      content: [
        { type: 'image', data: 'A', mimeType: 'image/png' },
        { type: 'image', data: 'B', mimeType: 'image/png' },
      ],
    }),
  ).toBe('2 images')
  expect(
    pinText({
      content: [
        { type: 'image', data: 'A', mimeType: 'image/png' },
        { type: 'text', text: '' },
      ],
    }),
  ).toBe('1 image')
  expect(
    pinText({
      content: [
        { type: 'image', data: 'A', mimeType: 'image/png' },
        { type: 'text', text: fileLine('a.pdf') },
      ],
    }),
  ).toBe('1 image · 1 file')
  expect(pinText({ content: fileLine('a.pdf') })).toBe('1 file')
  expect(pinText({ content: `${fileLine('a.pdf')}\n${fileLine('b.pdf')}` })).toBe('2 files')
})

it('selects the last reached input of the conversation, skipping other entries and conversations', () => {
  const assistantRow = { top: 10, height: 20 }
  const rows = new Map<number, { top: number; height: number }>([
    [1, { top: 20, height: 20 }],
    [2, assistantRow],
    [3, { top: 30, height: 20 }],
    [4, { top: 40, height: 20 }],
    [5, { top: 50, height: 20 }],
  ])
  const row = (id: number) => rows.get(id)
  const older = user(1, 7, 'Older')
  const assistantEntry = assistant(2, 7)
  const other = user(5, 9, 'Other chat')
  expect(reachedInput([older, assistantEntry], 7, 100, row)?.id).toBe(1)
  expect(reachedInput([older, other], 7, 100, row)?.id).toBe(1)
  const noMessage = {
    id: 3,
    conversationId: 7,
    kind: 'pi.user',
    model: [{ role: 'assistant', content: [] }],
  } as unknown as EntryRecord
  expect(reachedInput([older, noMessage], 7, 100, row)?.id).toBe(1)
  const emptyModel = {
    id: 4,
    conversationId: 7,
    kind: 'pi.user',
    model: [],
  } as unknown as EntryRecord
  expect(reachedInput([older, emptyModel], 7, 100, row)?.id).toBe(1)
  const missingModel = { id: 5, conversationId: 7, kind: 'pi.user' } as unknown as EntryRecord
  expect(reachedInput([older, missingModel], 7, 100, row)?.id).toBe(1)
  const oddInput = {
    id: 5,
    conversationId: 7,
    kind: 'board.message',
    input: true,
    data: { from: 'user', text: 'Odd' },
    model: [{ role: 'assistant', content: [] }],
  } as unknown as EntryRecord
  expect(reachedInput([older, oddInput], 7, 100, row)?.id).toBe(5)
  // A row top exactly 1 px below the reading line still counts as reached.
  rows.set(1, { top: 101, height: 20 })
  expect(reachedInput([older], 7, 100, row)?.id).toBe(1)
})

it('shows a blocking ask_user question once its card top reaches the reading line', () => {
  questionStrip([asked(11, 'call-q', 7, { questions: [{ text: 'Approve **ULT-170**?' }] })])
  shell.entries = [
    user(1, 7, 'Please start the work.'),
    toolEntry(2, 7, [{ id: 'call-q', name: 'ask_user', arguments: { text: 'Context' } }]),
  ]
  shell.rows = new Map([[1, { top: 40, height: 20 }]])
  shell.cards = new Map([['2:call-q', { top: shell.line + 2, height: 60 }]])
  let html = render()
  expect(html).toContain('Please start the work.')
  expect(html).not.toContain('Approve ULT-170?')

  shell.cards.set('2:call-q', { top: shell.line, height: 60 })
  html = render()
  expect(html).toContain('Approve ULT-170?')
  expect(html).not.toContain('Please start the work.')

  shell.cards.set('2:call-q', { top: shell.line + 1, height: 60 })
  html = render()
  expect(html).toContain('Approve ULT-170?')
  expect(html).not.toContain('Please start the work.')
})

it('keeps the question row in every state its card renders in', () => {
  const question = { questions: [{ text: 'Approve ULT-170?' }] }
  const call = toolEntry(2, 7, [{ id: 'call-q', name: 'ask_user', arguments: { text: 'Context' } }])
  const cases: [string, EntryRecord[]][] = [
    // Open, and a stopped call from which its message stays open: the call has no result.
    ['delivered', [call]],
    // A timed-out call: its result is in, and the open message keeps its card.
    ['delivered', [call, toolResult(3, 7, 'call-q', 'Timed out.')]],
    ['answered', [call, toolResult(3, 7, 'call-q', 'Yes.')]],
    ['dismissed', [call, toolResult(3, 7, 'call-q', 'Dismissed.')]],
  ]
  for (const [messageState, entries] of cases) {
    questionStrip([asked(11, 'call-q', 7, { ...question, state: messageState })])
    shell.entries = entries
    shell.cards = new Map([['2:call-q', { top: 40, height: 60 }]])
    const html = render()
    expect(html).not.toContain('data-extension-error')
    expect(html).toContain('>@ultimate</span>')
    expect(html).toContain('Approve ULT-170?')
  }
})

it('skips a wait: false ask_user question', () => {
  questionStrip([
    asked(11, 'call-blocking', 7, { questions: [{ text: 'Blocking question?' }] }),
    asked(12, 'call-later', 7, { questions: [{ text: 'Later question?' }] }),
  ])
  shell.entries = [
    user(1, 7, 'Start here.'),
    toolEntry(2, 7, [{ id: 'call-blocking', name: 'ask_user', arguments: { text: 'Context' } }]),
    toolEntry(4, 7, [
      { id: 'call-later', name: 'ask_user', arguments: { text: 'Later', wait: false } },
    ]),
  ]
  shell.rows = new Map([[1, { top: 20, height: 20 }]])
  shell.cards = new Map([
    ['2:call-blocking', { top: 30, height: 60 }],
    ['4:call-later', { top: 40, height: 60 }],
  ])
  const html = render()
  expect(html).toContain('Blocking question?')
  expect(html).not.toContain('Later question?')
  expect(html).not.toContain('Start here.')
})

it('skips a refused ask_user call with no card', () => {
  questionStrip([asked(11, 'call-blocking', 7, { questions: [{ text: 'Blocking question?' }] })])
  shell.entries = [
    user(1, 7, 'Start here.'),
    toolEntry(2, 7, [{ id: 'call-blocking', name: 'ask_user', arguments: { text: 'Context' } }]),
    toolEntry(4, 7, [
      { id: 'call-refused', name: 'ask_user', arguments: { text: 'Refused context' } },
    ]),
    toolResult(5, 7, 'call-refused', 'Refused.'),
  ]
  shell.rows = new Map([[1, { top: 20, height: 20 }]])
  shell.cards = new Map([
    ['2:call-blocking', { top: 30, height: 60 }],
    ['4:call-refused', { top: 40, height: 60 }],
  ])
  const html = render()
  expect(html).toContain('Blocking question?')
  expect(html).not.toContain('Refused context')
  expect(html).not.toContain('Start here.')
})

it('picks a later user input over an earlier question once the input reaches the line', () => {
  questionStrip([asked(11, 'call-q', 7, { questions: [{ text: 'Blocking question?' }] })])
  shell.entries = [
    toolEntry(2, 7, [{ id: 'call-q', name: 'ask_user', arguments: { text: 'Context' } }]),
    user(5, 7, 'Later input words.'),
  ]
  shell.cards = new Map([['2:call-q', { top: 40, height: 60 }]])
  shell.rows = new Map([[5, { top: shell.line + 2, height: 20 }]])
  let html = render()
  expect(html).toContain('Blocking question?')
  expect(html).not.toContain('Later input words.')

  shell.rows.set(5, { top: shell.line, height: 20 })
  html = render()
  expect(html).toContain('>You</span>')
  expect(html).toContain('Later input words.')
  expect(html).not.toContain('Blocking question?')

  shell.rows.set(5, { top: shell.line - 1, height: 20 })
  html = render()
  expect(html).toContain('Later input words.')
  expect(html).not.toContain('Blocking question?')
})

it('picks the last reached question when one entry asks twice', () => {
  questionStrip([
    asked(11, 'call-a', 7, { questions: [{ text: 'First question?' }] }),
    asked(12, 'call-b', 7, { questions: [{ text: 'Second question?' }] }),
  ])
  shell.entries = [
    toolEntry(2, 7, [
      { id: 'call-a', name: 'ask_user', arguments: { text: 'A' } },
      { id: 'call-b', name: 'ask_user', arguments: { text: 'B' } },
    ]),
  ]
  shell.cards = new Map([
    ['2:call-a', { top: 40, height: 60 }],
    ['2:call-b', { top: shell.line + 20, height: 60 }],
  ])
  let html = render()
  expect(html).toContain('First question?')
  expect(html).not.toContain('Second question?')

  shell.cards.set('2:call-b', { top: shell.line, height: 60 })
  html = render()
  expect(html).toContain('Second question?')
  expect(html).not.toContain('First question?')
})

it('finds a question card whose tool call id has a quote and a backslash', () => {
  questionStrip([asked(11, 'call"q\\1', 7, { questions: [{ text: 'Quoted question?' }] })])
  shell.entries = [
    toolEntry(2, 7, [{ id: 'call"q\\1', name: 'ask_user', arguments: { text: 'Context' } }]),
  ]
  shell.cards = new Map([['2:call"q\\1', { top: 40, height: 60 }]])
  expect(render()).toContain('Quoted question?')
})

it('ignores an anchor inside an entry of another conversation', () => {
  const anchors = [
    {
      entryId: 9,
      toolCallId: 'call-x',
      line: { label: 'Foreign', text: 'Foreign question' },
    },
  ]
  shell.records = [
    {
      name: 'foreign',
      version: 1,
      loading: false,
      extension: { provides: [{ point: 'ultimate.turnAnchors', use: () => anchors }] },
    },
  ]
  shell.entries = [
    user(1, 7, 'Shown input.'),
    toolEntry(9, 9, [{ id: 'call-x', name: 'ask_user', arguments: {} }]),
  ]
  shell.rows = new Map([[1, { top: 40, height: 20 }]])
  shell.cards = new Map([['9:call-x', { top: 30, height: 60 }]])
  const html = render()
  expect(html).toContain('Shown input.')
  expect(html).not.toContain('Foreign question')
})

it('skips a question whose card is not in the view or has no height', () => {
  questionStrip([asked(11, 'call-q', 7, { questions: [{ text: 'Blocking question?' }] })])
  shell.entries = [
    user(1, 7, 'Shown input.'),
    toolEntry(2, 7, [{ id: 'call-q', name: 'ask_user', arguments: { text: 'Context' } }]),
  ]
  shell.rows = new Map([[1, { top: 40, height: 20 }]])
  let html = render()
  expect(html).toContain('Shown input.')
  expect(html).not.toContain('Blocking question?')

  shell.cards = new Map([['2:call-q', { top: 30, height: 0 }]])
  html = render()
  expect(html).toContain('Shown input.')
  expect(html).not.toContain('Blocking question?')

  shell.cards = new Map([['2:call-q', { top: 30, height: 60 }]])
  shell.contentNil = true
  expect(render()).not.toContain('data-ui="input-strip"')
})

it('changes the snapshot when another reached turn boundary wins', () => {
  questionStrip([
    asked(11, 'call-a', 7, { questions: [{ text: 'First question?' }] }),
    asked(12, 'call-b', 7, { questions: [{ text: 'Second question?' }] }),
  ])
  shell.entries = [
    user(1, 7, 'Shown input.'),
    toolEntry(2, 7, [{ id: 'call-a', name: 'ask_user', arguments: {} }]),
    toolEntry(4, 7, [{ id: 'call-b', name: 'ask_user', arguments: {} }]),
  ]
  shell.rows = new Map([[1, { top: 40, height: 20 }]])
  render()
  const shownInput = shell.snapshot?.()
  shell.cards = new Map([['2:call-a', { top: 50, height: 60 }]])
  const first = shell.snapshot?.()
  shell.cards.set('4:call-b', { top: 60, height: 60 })
  const second = shell.snapshot?.()
  expect(new Set([shownInput, first, second]).size).toBe(3)
})

it('changes the snapshot when a later input reaches the reading line', () => {
  shell.entries = [user(1, 7, 'First input.'), user(3, 7, 'Second input.')]
  shell.rows = new Map([[1, { top: 40, height: 20 }]])
  render()
  const first = shell.snapshot?.()
  shell.rows.set(3, { top: 60, height: 20 })
  const second = shell.snapshot?.()
  expect(second).not.toBe(first)
})

it('reveals a question card on a click and keeps showing the question', async () => {
  questionStrip([asked(11, 'call-q', 7, { questions: [{ text: 'Blocking question?' }] })])
  shell.entries = [
    toolEntry(2, 7, [{ id: 'call-q', name: 'ask_user', arguments: { text: 'Context' } }]),
  ]
  shell.cards = new Map([['2:call-q', { top: 40, height: 60 }]])
  let html = render()
  expect(html).toContain('Blocking question?')
  const click = shell.clicks.get('Jump to the input')
  expect(click).toBeDefined()
  await click?.()
  expect(shell.emit).toHaveBeenCalledWith('ultimate:reveal-entry', {
    conversationId: 7,
    entryId: 2,
    toolCallId: 'call-q',
  })
  html = render()
  expect(html).toContain('Blocking question?')
})

it('filters a slot by phone and order bounds', () => {
  const A = () => h('span', { 'data-slot': 'a' }, 'A')
  const B = () => h('span', { 'data-slot': 'b' }, 'B')
  shell.records = [
    {
      name: 'a',
      version: 1,
      loading: false,
      extension: {
        slots: { 'statusline.left': [{ component: A, phone: true, order: 1 }] },
      },
    },
    {
      name: 'b',
      version: 1,
      loading: false,
      extension: {
        slots: { 'statusline.left': [{ component: B, phone: false, order: 0 }] },
      },
    },
  ]
  const phone = renderToStaticMarkup(h(Slot, { name: 'statusline.left', phone: true }))
  expect(phone).toContain('data-slot="a"')
  expect(phone).not.toContain('data-slot="b"')
  const desk = renderToStaticMarkup(h(Slot, { name: 'statusline.left', phone: false }))
  expect(desk).toContain('data-slot="b"')
  expect(desk).not.toContain('data-slot="a"')
  const below = renderToStaticMarkup(h(Slot, { name: 'statusline.left', below: 1 }))
  expect(below).toContain('data-slot="b"')
  expect(below).not.toContain('data-slot="a"')
  const from = renderToStaticMarkup(h(Slot, { name: 'statusline.left', from: 1 }))
  expect(from).toContain('data-slot="a"')
  expect(from).not.toContain('data-slot="b"')
})

it('subscribes to scroll and the sizes of the view, its rows and the pins', () => {
  shell.entries = [user(1, 7, 'Plain text')]
  shell.rows = new Map([[1, { top: 60, height: 20 }]])
  render()
  expect(typeof shell.subscribe).toBe('function')
  const changed = vi.fn<() => void>()
  const cleanup = shell.subscribe!(changed)
  expect(shell.listeners).toHaveLength(1)
  expect(shell.listeners[0]).toMatchObject({ type: 'scroll', options: { passive: true } })
  expect(shell.observers).toHaveLength(1)
  expect(shell.observers[0].observed).toEqual([
    shell.scrollRef.current,
    shell.contentRef.current,
    pinned.current,
  ])
  cleanup()
  expect(shell.removed).toEqual(['scroll'])
  expect(shell.observers[0].disconnected).toBe(true)

  // A scrolled view that is not there yet returns a no-op cleanup.
  shell.scrollNil = true
  shell.contentNil = true
  shell.pinNil = true
  render()
  const empty = shell.subscribe!(changed)
  expect(empty).toEqual(expect.any(Function))
  empty()
  expect(shell.observers).toHaveLength(1)
  expect(render()).not.toContain('data-ui="input-strip"')

  // Missing content and pins are not observed.
  shell.scrollNil = false
  render()
  const only = shell.subscribe!(changed)
  expect(shell.observers[1].observed).toEqual([shell.scrollRef.current])
  only()
  expect(shell.observers[1].disconnected).toBe(true)
})

it('renders no strip when the pinned stack has left the page', () => {
  shell.entries = [user(1, 7, 'Plain text')]
  shell.rows = new Map([[1, { top: 60, height: 20 }]])
  shell.pinNil = true
  expect(render()).not.toContain('data-ui="input-strip"')
})

it('renders each source through the four installed providers without an extension error', () => {
  shell.records = [
    installed('messages', messagesFacet),
    installed('subagents', subagentsFacet),
    installed('workspaces', workspacesFacet),
    installed('automations', automationsFacet),
  ]
  shell.standing = { ultimate: 7 }
  shell.destination = { address: '@ultimate' }
  shell.conversations = [{ id: 14, title: 'Fix the flaky test' }]
  shell.rows = new Map([
    [2, { top: 60, height: 20 }],
    [3, { top: 60, height: 20 }],
    [4, { top: 60, height: 20 }],
    [5, { top: 60, height: 20 }],
  ])
  const cases: [EntryRecord, string[]][] = [
    [
      board(2, 'board.message', { from: 'user', text: 'Please check **this**.' }),
      ['>You</span>', 'Please check this.'],
    ],
    [
      input(3, 7, 'subagents.report', {
        kind: 'report',
        sender: 31,
        agent: 'scout',
        body: 'The strip reads rows.',
      }),
      ['scout #31', 'The strip reads rows.'],
    ],
    [
      lander(4, {
        outcome: 'landed',
        sha: '1a2b3c4d5e6f',
        commits: ['1a2b3c4d5e6f'],
        target: 'main',
      }),
      ['>lander</span>', 'Landed 1a2b3c4 on main · not pushed'],
    ],
    [
      input(5, 7, 'automations.fired', {
        id: 'A1',
        name: 'Daily checks',
        text: 'Run the **test** suite.',
      }),
      ['Daily checks', 'fired: Run the test suite.'],
    ],
  ]
  for (const [entry, expected] of cases) {
    shell.entries = [entry]
    const html = render()
    for (const text of expected) expect(html).toContain(text)
    expect(html).not.toContain('data-extension-error')
  }
})
