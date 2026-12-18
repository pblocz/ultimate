import type { UserMessage } from '@earendil-works/pi-ai'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ExtensionRecord } from '../../web/src/sdk/registry.ts'
import type { WebExtension } from '../../web/src/sdk/types.ts'

type Clickable = { 'aria-label'?: string; onClick?: () => unknown }

const shell = vi.hoisted(() => ({
  id: 7 as number | undefined,
  entries: [] as readonly EntryRecord[],
  line: 100,
  rows: new Map<number, { top: number; height: number }>(),
  scrollListeners: new Map<string, () => void>(),
  records: [] as ExtensionRecord[],
  clicks: new Map<string, () => unknown>(),
  emit: vi.fn<(name: string, value: unknown) => void>(),
  standing: undefined as Record<string, number> | undefined,
  destination: undefined as { address?: string | number } | undefined,
  conversations: [] as { id: number; title?: string; label?: string }[],
  overview: undefined as Record<string, { feature?: string }> | undefined,
}))

vi.mock('use-stick-to-bottom', async (original) => ({
  ...(await original<typeof import('use-stick-to-bottom')>()),
  useStickToBottomContext: () => ({
    scrollRef: {
      current: {
        addEventListener: (type: string, listener: () => void) =>
          shell.scrollListeners.set(type, listener),
        removeEventListener: (type: string, listener: () => void) => {
          if (shell.scrollListeners.get(type) === listener) shell.scrollListeners.delete(type)
        },
      },
    },
    contentRef: {
      current: {
        querySelector: (selector: string) => {
          const id = /data-entry-id="(\d+)"/.exec(selector)?.[1]
          const row = id === undefined ? undefined : shell.rows.get(Number(id))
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
      },
    },
    isAtBottom: false,
  }),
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
import { InputStrip, TranscriptPins } from '../../web/src/app/input-strip.tsx'

const pinned = {
  current: { getBoundingClientRect: () => ({ bottom: shell.line }) },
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

beforeEach(() => {
  shell.id = 7
  shell.entries = []
  shell.line = 100
  shell.rows = new Map()
  shell.scrollListeners.clear()
  shell.records = []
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

  // A row top at the line and 0.5 px below it both count as reached.
  shell.rows.set(5, { top: shell.line, height: 20 })
  expect(render()).toContain('Newest input')
  shell.rows.set(5, { top: shell.line + 0.5, height: 20 })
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
  const slotRecord = (
    name: string,
    component: () => unknown,
    order: number,
  ): ExtensionRecord => ({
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
