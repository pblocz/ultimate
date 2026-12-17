import type { UserMessage } from '@earendil-works/pi-ai'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement as h } from 'react'
import type { ComponentType, EffectCallback } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

type Clickable = { 'aria-label'?: string; onClick?: () => unknown }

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
    useTranscript: () => shell.entries,
    useExtensions: () => [],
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
import { lastUser, pinText } from '../../message.tsx'
import { rowAbove, watchRow } from '../../place.tsx'

const slot = extension.slots?.['transcript.top']
const item = Array.isArray(slot) ? slot[0]! : slot!
const Pin = (typeof item === 'function' ? item : item.component) as ComponentType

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

it('shows the newest user turn of the shown conversation with the label You', () => {
  shell.entries = [
    user(1, 7, 'First question'),
    assistant(2, 7),
    user(3, 7, 'Newest question'),
    user(4, 9, 'Other chat'),
  ]
  const html = render()
  expect(html).toContain('data-ui="last-user-pin"')
  expect(html).toContain('>You<')
  expect(html).toContain('Newest question')
  expect(html).not.toContain('First question')
  expect(html).not.toContain('Other chat')
  expect(html).toContain('aria-label="Jump to your last message"')
  expect(html).toContain('title="Newest question"')
})

it('shows no strip in a conversation with no user message', () => {
  shell.entries = [assistant(1, 7)]
  expect(render()).not.toContain('last-user-pin')
  shell.id = undefined
  shell.entries = [user(1, 7, 'Hello')]
  expect(render()).not.toContain('last-user-pin')
})

it('shows the skill name and request for a skill input, not the expanded skill body', () => {
  const body = 'Follow every instruction in the skill body.'
  shell.entries = [
    user(
      1,
      7,
      `<skill name="review" location="/skills/review/SKILL.md">\nReferences are relative to /skills/review.\n\n${body}\n</skill>\n\ncheck this change`,
    ),
  ]
  const html = render()
  expect(html).toContain('/skill:review check this change')
  expect(html).toContain('review')
  expect(html).toContain('check this change')
  expect(html).not.toContain(body)
})

it('shows a short count for a message with only images or only files', () => {
  shell.entries = [user(1, 7, [{ type: 'image', data: 'AAAA', mimeType: 'image/png' }])]
  expect(render()).toContain('1 image')
  shell.entries = [user(2, 7, `${fileLine('report.pdf')}\n${fileLine('notes.pdf')}`)]
  const html = render()
  expect(html).toContain('2 files')
  expect(html).not.toContain('Attached file')
})

it('shows the strip while the real user row is above the view', () => {
  shell.entries = [user(1, 7, 'Hello')]
  shell.viewTop = 100
  shell.rowBottom = 60
  expect(render()).toContain('data-ui="last-user-pin"')
})

it('hides the strip while the real row is in the view or below it', () => {
  shell.entries = [user(1, 7, 'Hello')]
  shell.viewTop = 100
  shell.rowBottom = 120
  expect(render()).not.toContain('last-user-pin')
  shell.rowBottom = 260
  expect(render()).not.toContain('last-user-pin')
})

it('asks the transcript to reveal the last user message on a click', async () => {
  shell.entries = [user(1, 7, 'Earlier'), user(2, 7, 'Latest')]
  render()
  await shell.clicks.get('Jump to your last message')?.()
  expect(shell.emit).toHaveBeenCalledWith('ultimate:reveal-entry', {
    conversationId: 7,
    entryId: 2,
  })
})

it('hides immediately on click and returns after the reveal moves the row into view', async () => {
  shell.entries = [user(2, 7, 'Latest')]
  expect(render()).toContain('last-user-pin')
  for (const effect of shell.state.effects.splice(0)) effect()
  expect(shell.state.value).toBe(false)
  await shell.clicks.get('Jump to your last message')?.()
  expect(shell.state.value).toBe(true)
  expect(render()).not.toContain('last-user-pin')
  for (const effect of shell.state.effects.splice(0)) effect()
  expect(shell.state.value).toBe(false)
  shell.rowBottom = 120
  expect(render()).not.toContain('last-user-pin')
  shell.rowBottom = 60
  expect(render()).toContain('last-user-pin')
})

it('picks the newest user entry of the conversation and skips other entries', () => {
  const entries = [
    user(1, 7, 'Earlier'),
    assistant(2, 7),
    user(4, 7, 'Latest'),
    {
      id: 5,
      conversationId: 7,
      kind: 'pi.user',
      model: [{ role: 'assistant', content: [] }],
    } as unknown as EntryRecord,
    { id: 6, conversationId: 7, kind: 'pi.user' } as unknown as EntryRecord,
    {
      id: 7,
      conversationId: 7,
      kind: 'pi.reset',
      model: [{ role: 'user', content: 'handoff' }],
    } as unknown as EntryRecord,
    user(8, 9, 'Other'),
  ]
  expect(lastUser(entries, 7)).toEqual({ id: 4, conversation: 7, text: 'Latest' })
  expect(lastUser(entries, 8)).toBeUndefined()
  expect(lastUser(entries, undefined)).toBeUndefined()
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

it('watches the last user row through the transcript scroll subscription', () => {
  shell.entries = [user(1, 7, 'Hello')]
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
  expect(shell.queries).toEqual(['[data-entry-id="1"]'])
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
