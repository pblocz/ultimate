import type { UserMessage } from '@earendil-works/pi-ai'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement as h } from 'react'
import type { ComponentType, EffectCallback } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ExtensionRecord } from '@/sdk/registry.ts'
import type { WebExtension } from '@/sdk/types.ts'
import { accentOf } from '@ultimate/ext/messages/ui.tsx'
import automationsFacet from '@ultimate/ext/automations/web.tsx'
import workspacesFacet from '@ultimate/ext/workspaces/web.tsx'

type Clickable = { 'aria-label'?: string; onClick?: () => unknown }

type Facet = { provides?: { point: string; use: unknown }[] }

const shell = vi.hoisted(() => ({
  id: 7 as number | undefined,
  entries: [] as readonly EntryRecord[],
  viewTop: 100,
  rowBottom: 60,
  rowPresent: true,
  queries: [] as string[],
  scrollListeners: new Map<string, () => void>(),
  subscribe: undefined as ((onChange: () => void) => () => void) | undefined,
  clicks: new Map<string, () => unknown>(),
  emit: vi.fn<(name: string, value: unknown) => void>(),
  standing: undefined as Record<string, number> | undefined,
  destination: undefined as { address?: string | number } | undefined,
  conversations: [] as { id: number; title?: string; label?: string }[],
  overview: undefined as Record<string, { feature?: string }> | undefined,
  records: [] as ExtensionRecord[],
  state: {
    ready: false,
    value: false,
    effects: [] as EffectCallback[],
    deps: undefined as readonly unknown[] | undefined,
  },
}))

vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>()
  return {
    ...actual,
    useSyncExternalStore: ((
      subscribe: (onChange: () => void) => () => void,
      snapshot: () => unknown,
    ) => {
      shell.subscribe = subscribe
      return snapshot()
    }) as unknown as typeof actual.useSyncExternalStore,
    useState: ((initial: unknown) => {
      if (!shell.state.ready) {
        shell.state.ready = true
        shell.state.value = initial as boolean
      }
      const set = (next: unknown) => {
        shell.state.value =
          typeof next === 'function'
            ? Boolean((next as (previous: boolean) => unknown)(shell.state.value))
            : Boolean(next)
      }
      return [shell.state.value, set]
    }) as unknown as typeof actual.useState,
    useEffect: (effect: EffectCallback, deps?: readonly unknown[]) => {
      const previous = shell.state.deps
      const changed =
        deps === undefined ||
        previous === undefined ||
        deps.length !== previous.length ||
        deps.some((dep, index) => !Object.is(dep, previous[index]))
      if (changed) {
        shell.state.effects.push(effect)
        shell.state.deps = deps === undefined ? undefined : [...deps]
      }
    },
  }
})
vi.mock('use-stick-to-bottom', async (original) => ({
  ...(await original<typeof import('use-stick-to-bottom')>()),
  useStickToBottomContext: () => ({
    scrollRef: {
      current: {
        getBoundingClientRect: () => ({ top: shell.viewTop }),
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
          shell.queries.push(selector)
          return shell.rowPresent && selector.startsWith('[data-entry-id="')
            ? { getBoundingClientRect: () => ({ bottom: shell.rowBottom }) }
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

import extension from '../../web.tsx'
import { firstLine, lastInput, pinText } from '../../message.tsx'
import { rowAbove, watchRow } from '../../place.tsx'

const slot = extension.slots?.['transcript.top']
const item = Array.isArray(slot) ? slot[0]! : slot!
const Pin = (typeof item === 'function' ? item : item.component) as ComponentType

/** The input-summary provision of a real optional facet, installed for the strip to use. */
const installed = (name: string, facet: unknown): ExtensionRecord => {
  const provision = (facet as Facet).provides?.find(
    (entry) => entry.point === 'last-user.input-summary',
  )
  if (!provision) throw new Error(`${name} provides no last-user.input-summary`)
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

const render = () => renderToStaticMarkup(h(Pin))

const fileLine = (name: string) =>
  `Attached file: \`${name}\` (1.2 MB, application/pdf) at \`/h/${name}\``

beforeEach(() => {
  shell.id = 7
  shell.entries = []
  shell.viewTop = 100
  shell.rowBottom = 60
  shell.rowPresent = true
  shell.queries.length = 0
  shell.scrollListeners.clear()
  shell.subscribe = undefined
  shell.clicks.clear()
  shell.emit.mockClear()
  shell.standing = undefined
  shell.destination = undefined
  shell.conversations = []
  shell.overview = undefined
  shell.records = []
  shell.state.ready = false
  shell.state.value = false
  shell.state.effects.length = 0
  shell.state.deps = undefined
})
afterEach(() => {
  shell.state.effects.length = 0
  vi.unstubAllGlobals()
})

it('registers in transcript.top after the pinned prompt card', () => {
  expect(typeof item === 'function' ? 0 : (item.order ?? 0)).toBe(1)
})

it('shows the newest input of the shown conversation, not the older typed user turn', () => {
  shell.standing = { ultimate: 7 }
  shell.destination = { address: '@ultimate' }
  shell.entries = [
    user(1, 7, 'Earlier words'),
    assistant(2, 7),
    board(3, 'board.message', { from: 7, text: 'Refine the task for the new top strip.' }),
    assistant(4, 7),
    user(5, 9, 'Other chat'),
  ]
  const html = render()
  expect(html).toContain('data-ui="last-user-pin"')
  expect(html).toContain('@ultimate')
  expect(html).toContain('Refine the task for the new top strip.')
  expect(html).not.toContain('Earlier words')
  expect(html).not.toContain('Other chat')
  expect(html).toContain('aria-label="Jump to the last input"')
  expect(html).toContain('title="Refine the task for the new top strip."')
})

it('shows no strip in a conversation with no input', () => {
  shell.entries = [assistant(1, 7)]
  expect(render()).not.toContain('last-user-pin')
  shell.id = undefined
  shell.entries = [user(1, 7, 'Hello')]
  expect(render()).not.toContain('last-user-pin')
})

it('keeps the label You and today text for a typed user message', () => {
  shell.entries = [user(1, 7, 'Plain text')]
  let html = render()
  expect(html).toContain('>You</span>')
  expect(html).toContain('Plain text')
  expect(html).toContain('title="Plain text"')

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
  shell.entries = [user(2, 7, `${fileLine('report.pdf')}\n${fileLine('notes.pdf')}`)]
  html = render()
  expect(html).toContain('2 files')
  expect(html).not.toContain('Attached file')
})

it('shows a message from the user through the inbox as You in the neutral row', () => {
  shell.entries = [
    user(1, 7, 'Older typed words'),
    board(2, 'board.message', { from: 'user', text: 'Keep the strip one line.' }),
  ]
  const html = render()
  expect(html).toContain('>You</span>')
  expect(html).toContain('Keep the strip one line.')
  expect(html).not.toContain('Older typed words')
  expect(html).toContain('border-border/80 bg-secondary/80')
  expect(html).not.toContain('border-sky-500')
  expect(html).not.toContain('border-purple-500')
  expect(html).not.toContain('border-brand')
  expect(html).not.toContain('lucide-mail')
})

it('shows an agent message with its sender address, accent fill and edge, mail icon and words', () => {
  shell.standing = { ultimate: 7 }
  shell.destination = { address: '@ultimate' }
  shell.entries = [board(2, 'board.message', { from: 7, text: '**Refine** the task.' })]
  let html = render()
  const ultimate = accentOf('ultimate')
  expect(html).toContain('@ultimate')
  expect(html).toContain(ultimate.fill)
  expect(html).toContain(ultimate.edge)
  expect(html).toContain(ultimate.name)
  expect(html).toContain('lucide-mail')
  expect(html).toContain('Refine the task.')
  expect(html).not.toContain('**')

  shell.conversations = [{ id: 14, title: 'Fix the flaky test' }]
  shell.destination = undefined
  shell.standing = undefined
  shell.entries = [board(3, 'board.reply', { from: 14, text: 'Approved. The branch is clean.' })]
  html = render()
  const other = accentOf(14)
  expect(html).toContain('Fix the flaky test')
  expect(html).toContain('#14')
  expect(html).toContain(other.fill)
  expect(html).toContain(other.edge)
  expect(html).toContain(other.name)
  expect(html).toContain('lucide-mail')
  expect(html).toContain('Approved. The branch is clean.')

  shell.conversations = []
  shell.entries = [
    board(4, 'board.message', {
      from: 'remote',
      remote: { project: 'other', machine: 'box' },
      text: 'Remote request',
    }),
  ]
  html = render()
  const remote = accentOf('remote')
  expect(html).toContain('@ultimate@other on box')
  expect(html).toContain(remote.fill)
  expect(html).toContain(remote.edge)
  expect(html).toContain(remote.name)
  expect(html).toContain('lucide-mail')
  expect(html).toContain('Remote request')
})

it('shows a subagent report with its sender, brand fill and edge, bot icon and body', () => {
  shell.entries = [
    input(2, 7, 'subagents.report', {
      kind: 'report',
      sender: 31,
      agent: 'scout',
      body: 'The strip reads only user entries.',
    }),
  ]
  const html = render()
  expect(html).toContain('scout #31')
  expect(html).toContain('bg-brand/5')
  expect(html).toContain('border-brand/20')
  expect(html).toMatch(/class="[^"]*text-brand[^"]*">scout #31</)
  expect(html).toContain('class="lucide lucide-bot size-3.5 shrink-0 text-brand"')
  expect(html).toContain('The strip reads only user entries.')
})

it('shows a subagent instruction with the sender its card names and the brand row', () => {
  shell.conversations = [{ id: 43, title: '@ultimate', label: 'agent' }]
  shell.entries = [
    input(2, 7, 'subagents.instruction', {
      kind: 'instruction',
      sender: 43,
      agent: 'coordinator',
      body: 'Run the tests first.',
    }),
  ]
  let html = render()
  expect(html).toContain('@ultimate')
  expect(html).toContain('#43')
  expect(html).toContain('bg-brand/5')
  expect(html).toContain('border-brand/20')
  expect(html).toContain('text-brand')
  expect(html).toContain('lucide-bot')
  expect(html).toContain('Run the tests first.')

  shell.conversations = []
  shell.entries = [
    input(3, 7, 'subagents.instruction', {
      kind: 'instruction',
      sender: 99,
      agent: 'coordinator',
      body: 'No summary yet.',
    }),
  ]
  html = render()
  expect(html).toContain('#99')
  expect(html).not.toContain('coordinator')
  expect(html).toContain('No summary yet.')
})

it('shows a lander report with its outcome tone, icon and headline when workspaces is installed', () => {
  shell.records = [installed('workspaces', workspacesFacet)]
  shell.entries = [
    lander(2, {
      outcome: 'landed',
      sha: '1a2b3c4d5e6f',
      commits: ['1a2b3c4d5e6f'],
      target: 'main',
    }),
  ]
  let html = render()
  expect(html).toContain('>lander</span>')
  expect(html).toContain('Landed 1a2b3c4 on main · not pushed')
  expect(html).toContain('bg-success/[0.07]')
  expect(html).toContain('border-success/25')
  expect(html).toContain('text-success')
  expect(html).toContain('class="lucide lucide-check size-3.5 shrink-0 text-success"')

  shell.entries = [
    lander(3, {
      outcome: 'landed',
      sha: '1a2b3c4d5e6f',
      commits: ['1a2b3c4d5e6f'],
      target: 'main',
      reason: 'Push failed: denied',
    }),
  ]
  html = render()
  expect(html).toContain('>lander</span>')
  expect(html).toContain('Landed 1a2b3c4 on main · Push failed: denied')
  expect(html).toContain('bg-warning/[0.07]')
  expect(html).toContain('border-warning/25')
  expect(html).toContain('text-warning')
  expect(html).toContain(
    'class="lucide lucide-triangle-alert lucide-alert-triangle size-3.5 shrink-0 text-warning"',
  )

  shell.entries = [lander(4, { outcome: 'failed', reason: 'landing gates blocked it: audit' })]
  html = render()
  expect(html).toContain('>lander</span>')
  expect(html).toContain('Not landed: landing gates blocked it: audit')
  expect(html).toContain('bg-error/[0.07]')
  expect(html).toContain('border-error/25')
  expect(html).toContain('text-error')
  expect(html).toContain('class="lucide lucide-x size-3.5 shrink-0 text-error"')
})

it('shows an automation fire with its name, success row, dot and fired text when automations is installed', () => {
  shell.records = [installed('automations', automationsFacet)]
  shell.entries = [
    input(2, 7, 'automations.fired', {
      id: 'A1',
      name: 'Daily checks',
      text: 'Run the **test** suite.',
    }),
  ]
  let html = render()
  expect(html).toContain('Daily checks')
  expect(html).toContain('fired: Run the test suite.')
  expect(html).toContain('bg-success/[0.07]')
  expect(html).toContain('border-success/25')
  expect(html).toContain('text-success')
  expect(html).toContain('inline-block size-1.5 shrink-0 rounded-full bg-success')

  shell.entries = [input(3, 7, 'automations.fired', { id: 'A2', name: 'Nightly', text: '' })]
  html = render()
  expect(html).toContain('Nightly')
  expect(html).toContain('>fired</span>')
  expect(html).not.toContain('fired:')
})

it('shows each optional source when both providers are installed, in either order', () => {
  const report = lander(2, {
    outcome: 'landed',
    sha: '1a2b3c4d5e6f',
    commits: ['1a2b3c4d5e6f'],
    target: 'main',
  })
  const fire = input(3, 7, 'automations.fired', {
    id: 'A1',
    name: 'Daily checks',
    text: 'Run the test suite.',
  })
  const other = input(
    4,
    7,
    'watchdog.quiet',
    { conversation: 4, text: 'Waiting' },
    'Waiting for quiet',
  )
  for (const records of [
    [installed('workspaces', workspacesFacet), installed('automations', automationsFacet)],
    [installed('automations', automationsFacet), installed('workspaces', workspacesFacet)],
  ]) {
    shell.records = records
    shell.entries = [report]
    let html = render()
    expect(html).toContain('>lander</span>')
    expect(html).toContain('Landed 1a2b3c4 on main · not pushed')
    shell.entries = [fire]
    html = render()
    expect(html).toContain('Daily checks')
    expect(html).toContain('fired: Run the test suite.')
    shell.entries = [other]
    html = render()
    expect(html).toContain('>system</span>')
    expect(html).not.toContain('data-extension-error')
  }
})

it('shows system for another typed input and for a lander report without its provider', () => {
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
  expect(html).not.toContain('text-brand')

  shell.records = []
  // The report's model input carries the first line a system row shows without its provider.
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

it('keeps the system row when an installed provider declines another input', () => {
  shell.entries = [
    input(2, 7, 'watchdog.quiet', { conversation: 4, text: 'Waiting' }, 'Waiting for quiet'),
  ]
  for (const [name, facet] of [
    ['workspaces', workspacesFacet],
    ['automations', automationsFacet],
  ] as const) {
    shell.records = [installed(name, facet)]
    const html = render()
    expect(html).toContain('>system</span>')
    expect(html).toContain('Waiting for quiet')
    expect(html).toContain('border-border/80 bg-secondary/80')
    expect(html).not.toContain('data-extension-error')
    expect(html).not.toContain('bg-success')
  }
})

it('shows the strip while the newest input row is above the view', () => {
  shell.entries = [board(2, 'board.message', { from: 14, text: 'Latest input' })]
  shell.viewTop = 100
  shell.rowBottom = 60
  expect(render()).toContain('data-ui="last-user-pin"')
})

it('hides the strip while the newest input row is in the view, below it or missing', () => {
  shell.entries = [board(2, 'board.message', { from: 14, text: 'Latest input' })]
  shell.viewTop = 100
  shell.rowBottom = 120
  expect(render()).not.toContain('last-user-pin')
  shell.rowBottom = 260
  expect(render()).not.toContain('last-user-pin')
  shell.rowPresent = false
  expect(render()).not.toContain('last-user-pin')
})

it('asks the transcript to reveal the newest input on a click and hides first', async () => {
  shell.entries = [
    user(1, 7, 'Earlier'),
    board(2, 'board.message', { from: 14, text: 'Latest input' }),
  ]
  render()
  const button = shell.clicks.get('Jump to the last input')
  expect(button).toBeDefined()
  for (const effect of shell.state.effects.splice(0)) effect()
  expect(shell.state.value).toBe(false)
  await button?.()
  expect(shell.emit).toHaveBeenCalledWith('ultimate:reveal-entry', {
    conversationId: 7,
    entryId: 2,
  })
  expect(shell.state.value).toBe(true)
  expect(render()).not.toContain('last-user-pin')
  for (const effect of shell.state.effects.splice(0)) effect()
  expect(shell.state.value).toBe(false)
})

it('keeps the full one-line text in the title, before the ellipsis', () => {
  const long = `First line with **bold**\nsecond line ${'and more words '.repeat(12)}`.trim()
  shell.entries = [board(2, 'board.message', { from: 14, text: long })]
  const html = render()
  const one = `First line with bold second line ${'and more words '.repeat(12)}`.trim()
  expect(html).toContain(`title="${one}"`)
  expect(html).toContain(`>${one}</span>`)
  expect(html).not.toContain('**')
})

it('picks the newest input entry of the conversation and skips other entries', () => {
  const entries = [
    user(1, 7, 'Earlier'),
    assistant(2, 7),
    board(4, 'board.message', { from: 14, text: 'Latest' }),
    {
      id: 5,
      conversationId: 7,
      kind: 'pi.user',
      model: [{ role: 'assistant', content: [] }],
    } as unknown as EntryRecord,
    { id: 6, conversationId: 7, kind: 'pi.user' } as unknown as EntryRecord,
    { id: 7, conversationId: 7, kind: 'pi.user', model: [] } as unknown as EntryRecord,
    {
      id: 8,
      conversationId: 7,
      kind: 'pi.reset',
      model: [{ role: 'user', content: 'handoff' }],
    } as unknown as EntryRecord,
    user(9, 9, 'Other'),
  ]
  expect(lastInput(entries, 7)?.id).toBe(4)
  expect(lastInput(entries, 7)?.entry.kind).toBe('board.message')
  expect(lastInput(entries, 8)).toBeUndefined()
  expect(lastInput(entries, undefined)).toBeUndefined()
  // Only a typed user entry needs a user message; another input with a non-user model still counts.
  const odd = [
    {
      id: 10,
      conversationId: 7,
      kind: 'board.message',
      input: true,
      model: [{ role: 'assistant', content: [] }],
    } as unknown as EntryRecord,
  ]
  expect(lastInput(odd, 7)?.id).toBe(10)
})

it('reads the first line of an input without Markdown marks', () => {
  const entry = input(1, 7, 'watchdog.quiet', {}, '  \n## **Wait** for `quiet`\nSecond line')
  expect(firstLine(entry)).toBe('Wait for quiet')
  expect(firstLine({ id: 2, conversationId: 7, kind: 'pi.user' } as EntryRecord)).toBe('')
})

it('reads the words, skill, and attachment counts of a user message', () => {
  expect(pinText({ content: 'Plain text' })).toBe('Plain text')
  expect(pinText({ content: '   ' })).toBe('')
  const skill = (request: string) =>
    `<skill name="ship" location="/s/SKILL.md">\nReferences are relative to /s.\n\nBody\n</skill>${request}`
  expect(pinText({ content: skill('') })).toBe('/skill:ship')
  expect(pinText({ content: skill('\n\nnow') })).toBe('/skill:ship now')
  expect(pinText({ content: [{ type: 'image', data: 'AAAA', mimeType: 'image/png' }] })).toBe(
    '1 image',
  )
  expect(
    pinText({
      content: [
        { type: 'image', data: 'AAAA', mimeType: 'image/png' },
        { type: 'image', data: 'BBBB', mimeType: 'image/png' },
      ],
    }),
  ).toBe('2 images')
  expect(pinText({ content: `${fileLine('a.pdf')}\n${fileLine('b.pdf')}` })).toBe('2 files')
  expect(
    pinText({
      content: [
        { type: 'text', text: '  \n' },
        { type: 'image', data: 'AAAA', mimeType: 'image/png' },
        { type: 'text', text: fileLine('a.pdf') },
      ],
    }),
  ).toBe('1 image · 1 file')
})

it('shows the strip only while the row bottom is at or above the view top', () => {
  const scroll = (at: number) =>
    ({ getBoundingClientRect: () => ({ top: at }) }) as unknown as Element
  const content = (bottom: number | null) =>
    ({
      querySelector: () => (bottom === null ? null : { getBoundingClientRect: () => ({ bottom }) }),
    }) as unknown as Element
  expect(rowAbove(scroll(100), content(60), 3)).toBe(true)
  expect(rowAbove(scroll(100), content(100), 3)).toBe(true)
  expect(rowAbove(scroll(100), content(101), 3)).toBe(false)
  expect(rowAbove(scroll(100), content(null), 3)).toBe(false)
  expect(rowAbove(null, content(60), 3)).toBe(false)
  expect(rowAbove(scroll(100), null, 3)).toBe(false)
  expect(rowAbove(scroll(100), content(60), undefined)).toBe(false)
})

it('watches the newest input row through the transcript scroll subscription', () => {
  shell.entries = [board(2, 'board.message', { from: 14, text: 'Latest input' })]
  const observed: object[] = []
  let disconnected = false
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(target: object) {
        observed.push(target)
      }
      disconnect() {
        disconnected = true
      }
    },
  )
  render()
  expect(shell.subscribe).toBeDefined()
  shell.queries.length = 0
  const onChange = vi.fn<() => void>()
  const stop = shell.subscribe!(onChange)
  expect(shell.queries).toEqual(['[data-entry-id="2"]'])
  expect(shell.scrollListeners.get('scroll')).toBe(onChange)
  expect(observed).toHaveLength(3)
  stop()
  expect(shell.scrollListeners.has('scroll')).toBe(false)
  expect(disconnected).toBe(true)

  observed.length = 0
  shell.rowPresent = false
  const stopMissing = shell.subscribe!(onChange)
  expect(observed).toHaveLength(2)
  stopMissing()
})

it('wakes on scroll and when the view or row resizes, and stops on cleanup', () => {
  const listeners = new Map<string, () => void>()
  const scroll = {
    addEventListener: vi.fn<(type: string, listener: () => void) => void>((type, listener) =>
      listeners.set(type, listener),
    ),
    removeEventListener: vi.fn<(type: string, listener: () => void) => void>((type, listener) => {
      if (listeners.get(type) === listener) listeners.delete(type)
    }),
  }
  const row = {}
  const content = {
    querySelector: (selector: string) => (selector === '[data-entry-id="3"]' ? row : null),
  }
  const observed: object[] = []
  let disconnected = false
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(target: object) {
        observed.push(target)
      }
      disconnect() {
        disconnected = true
      }
    },
  )
  const onChange = vi.fn<() => void>()
  const stop = watchRow(scroll as unknown as Element, content as unknown as Element, 3, onChange)
  expect(scroll.addEventListener).toHaveBeenCalledWith('scroll', onChange, { passive: true })
  expect(observed).toEqual([scroll, content, row])
  listeners.get('scroll')!()
  expect(onChange).toHaveBeenCalledOnce()
  stop()
  expect(scroll.removeEventListener).toHaveBeenCalledWith('scroll', onChange)
  expect(disconnected).toBe(true)

  observed.length = 0
  const noRow = { querySelector: () => null }
  const stopNoRow = watchRow(scroll as unknown as Element, noRow as unknown as Element, 3, onChange)
  expect(observed).toEqual([scroll, noRow])
  stopNoRow()

  const empty = { addEventListener: vi.fn<(type: string, listener: () => void) => void>() }
  const query = { querySelector: vi.fn<(selector: string) => object | null>() }
  watchRow(empty as unknown as Element, query as unknown as Element, undefined, onChange)()
  watchRow(null, query as unknown as Element, 3, onChange)()
  watchRow(empty as unknown as Element, null, 3, onChange)()
  expect(empty.addEventListener).not.toHaveBeenCalled()
  expect(query.querySelector).not.toHaveBeenCalled()
})
