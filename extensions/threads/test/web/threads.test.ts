import { createElement as h, isValidElement } from 'react'
import type { EffectCallback, ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type {
  ConversationSummary,
  ModelsResponse,
  StreamedView,
} from '@ultimate/shared/protocol.ts'
import { FakeSource, fakeSubscriptions } from '@ultimate/test/web/fake-source.ts'

// A web test of the threads facet on the real store: what the panel, the line under the message, the message action,
// the composer mode and the sidebar rows do with the conversations and the durable UI state the server sent.
const harness = vi.hoisted(() => ({
  sources: [] as FakeSource[],
  effects: [] as EffectCallback[],
  fetch: vi.fn<typeof fetch>(),
  pass: ({ children }: { children?: ReactNode }) => children ?? null,
  parked: new Set<number>(),
}))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
  useEffect: (effect: EffectCallback) => harness.effects.push(effect),
}))
vi.mock('@/sdk/client.ts', async () => {
  const { createStore } = await import('@/sdk/store.ts')
  const { createApi } = await import('@/sdk/api.ts')
  const { createRegistry } = await import('@/sdk/registry.ts')
  const { createUiState } = await import('@/sdk/ui-state.ts')
  const { createReads } = await import('@/sdk/reads.ts')
  const { FakeSource } = await import('@ultimate/test/web/fake-source.ts')
  const store = createStore({
    eventSource: (url) => {
      const stream = new FakeSource(url)
      harness.sources.push(stream)
      return stream
    },
    fetch: harness.fetch,
    retryMs: 5,
  })
  const api = createApi(store, { fetch: harness.fetch })
  return {
    store,
    api,
    reads: createReads(api, store),
    registry: createRegistry(),
    uiState: createUiState(api.updateUi),
    replaceNextSelection() {},
  }
})
vi.mock('@/sdk/resume.ts', () => ({ covered: () => false }))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: harness.pass,
  DialogContent: harness.pass,
  DialogDescription: harness.pass,
  DialogTitle: harness.pass,
}))
vi.mock('@/components/ui/command', () => ({
  Command: harness.pass,
  CommandEmpty: harness.pass,
  CommandGroup: harness.pass,
  CommandInput: () => null,
  CommandList: harness.pass,
  CommandItem: () => null,
}))

import type { EntryRecord } from '@earendil-works/pi-durable'
import { Composer } from '@/app/composer.tsx'
import { MessageActions } from '@/app/message-actions.tsx'
import { ConversationScope } from '@/sdk/conversation-scope.tsx'
import { registry, store, uiState } from '@/sdk/client.ts'
import { ComposerModes, MessageReference, ParkedRuns, provide } from '@/sdk/types.ts'
import type { ComposerMode } from '@/sdk/types.ts'
import { InFlight } from '@ultimate/ext/lineage/root.tsx'
import { OrdinaryConversations } from '@ultimate/ext/sidebar/ordinary.tsx'
import { PinnedList } from '@ultimate/ext/sidebar/pinned.tsx'
import threads from '@ultimate/ext/threads/web.tsx'

const modelList: ModelsResponse = {
  providers: [],
  models: [
    {
      provider: 'faux',
      id: 'main-model',
      name: 'main-model',
      contextWindow: 1000,
      maxTokens: 100,
      reasoning: false,
      thinkingLevels: ['off'],
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      available: true,
    },
  ],
}
const server = fakeSubscriptions(harness.sources)
const effects: (() => void)[] = []
const source = 44
const thread = 82

beforeEach(async () => {
  vi.useFakeTimers()
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {}, removeItem() {} })
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }))
  harness.fetch.mockReset()
  harness.fetch.mockImplementation(
    async (url, init) =>
      server.handle(url as string, init) ??
      Response.json(
        url === '/api/models'
          ? modelList
          : url === '/api/extensions/threads/actions/start'
            ? { result: { id: thread } }
            : { rev: 1 },
      ),
  )
  harness.sources.length = 0
  server.subscriptions.length = 0
  harness.effects.length = 0
  store.show(undefined)
  store.start()
  harness.sources[0].open()
  // The durable UI state is one store for the file: each test starts from none.
  uiState.set('ext.conversations.concluded', [])
  uiState.set('ext.conversations.pinned', [])
  uiState.set('ext.threads.open', null)
  harness.parked.clear()
  // The other extension's contribution to the same message row, to show that threads adds beside it.
  await registry.setLoaders({
    '/extensions/test-reference/web.tsx': async () => ({
      default: { provides: [provide(MessageReference, () => '#44/40')] },
    }),
    '/extensions/test-parked/web.tsx': async () => ({
      default: { provides: [provide(ParkedRuns, () => harness.parked)] },
    }),
    '/extensions/threads/web.tsx': async () => ({ default: threads }),
  })
  harness.sources[0].send('system', {
    process: { pid: 1, generation: 1 },
    build: { id: 'abc' },
    project: { settings: {} },
    extensions: [],
    extensionDiagnostics: [],
  } as never)
})
afterEach(() => {
  for (const release of effects.splice(0)) release()
  store.stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
async function settle() {
  for (let round = 0; round < 3; round++) {
    for (const effect of harness.effects.splice(0)) {
      const release = effect()
      if (release) effects.push(release)
    }
    await vi.advanceTimersByTimeAsync(10)
  }
}
/** Waits until the store holds the subscription of `id`, which its effects asked for. */
async function subscribed(id: number | undefined) {
  for (let round = 0; round < 20 && server.of(id) === undefined; round++)
    await vi.advanceTimersByTimeAsync(10)
  expect(server.of(id)).toBeDefined()
  return server.of(id)!
}
const root = () => server.of(undefined)!
const chat = (id: number, extra: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Chat ${id}`,
  busy: false,
  ...extra,
})
const threadOf = (id: number, at: number, extra: Partial<ConversationSummary> = {}) =>
  chat(id, {
    label: 'thread',
    title: `Thread ${id}`,
    branchOf: { conversationId: source, at },
    ...extra,
  })
/** The root stream's conversation list, as the server sent it. */
const state = (conversations: ConversationSummary[]) =>
  harness.sources.at(-1)!.send('conversations', conversations)
const view = (id: number, entries: EntryRecord[] = []) =>
  ({
    conversation: { id },
    entries,
    docs: {
      'pi.agent': { model: { provider: 'faux', modelId: 'main-model' }, thinkingLevel: 'off' },
    },
  }) as unknown as StreamedView
const message = (id: number, kind: string, text: string): EntryRecord =>
  ({
    id,
    conversationId: source,
    kind,
    model: [
      kind === 'pi.assistant'
        ? {
            role: 'assistant',
            content: [{ type: 'text', text }],
            stopReason: 'stop',
            timestamp: 1,
            api: 'faux',
            provider: 'faux',
            model: 'main-model',
            usage: {},
          }
        : { role: 'user', content: text, timestamp: 1 },
    ],
  }) as unknown as EntryRecord

type Props<P> = (props: P) => ReactNode
const Panel = threads.panels![0].component as unknown as Props<Record<string, never>>
const Line = threads.entries!['pi.assistant'] as unknown as Props<{
  entry: EntryRecord
  core: ReactNode
}>
const Action = threads.messageActions![0] as unknown as Props<{ entry: EntryRecord }>
const threadMode = threads.provides!.find((item) => item.point === ComposerModes.point)!
const rows = threads.provides!.find((item) => item.point === 'conversations.under-row')!

/** The mode the threads facet offers the composer of `conversation`. */
const modeOf = (conversation: number | undefined) => {
  let mode: ComposerMode | undefined
  function Probe() {
    mode = threadMode.use({ conversation, dock: false } as never) as ComposerMode | undefined
    return null
  }
  renderToStaticMarkup(h(Probe))
  return mode
}
/** The sidebar rows the threads facet nests under `id`'s row. */
const rowsOf = (id: number) => {
  let node: ReactNode = null
  function Probe() {
    node = rows.use(id as never) as ReactNode
    return null
  }
  renderToStaticMarkup(h(Probe))
  return renderToStaticMarkup(h('div', null, node))
}
/** Renders inside source `id`'s scope, whose ignored first pass lets its effects subscribe before the view is sent. */
async function inScope(id: number, entries: EntryRecord[], children: ReactNode) {
  const render = () => renderToStaticMarkup(h(ConversationScope, { children, id }))
  render()
  await settle()
  ;(await subscribed(id)).send('view', view(id, entries))
  return render
}
let captured: ReactElement<Record<string, unknown>> | null = null
/**
 * Keeps the element whose props carry `at` from what `of` renders. It walks the components as functions, inside this
 * render, so their hooks run with the dispatcher React set for this component.
 */
function Capture({ of, at }: { of: () => ReactNode; at: string }) {
  captured = null
  const walk = (node: ReactNode) => {
    if (captured) return
    if (Array.isArray(node)) return node.forEach(walk)
    if (!isValidElement<Record<string, unknown>>(node)) return
    if (node.props[at] !== undefined) captured = node
    if (typeof node.type === 'function') {
      if (
        (node.type as { prototype?: { isReactComponent?: boolean } }).prototype?.isReactComponent
      ) {
        walk(node.props.children as ReactNode)
        return
      }
      walk((node.type as (props: unknown) => ReactNode)(node.props))
    } else walk(node.props.children as ReactNode)
  }
  walk(of())
  return null
}
const click = () => (captured!.props.onClick as () => void)()
/** The calls the page made to an action's endpoint, with their JSON bodies. */
const actionsFor = (url: string) =>
  harness.fetch.mock.calls.flatMap(([called, init]) =>
    typeof called === 'string' && called.includes(url)
      ? [{ url: called, body: typeof init?.body === 'string' ? init.body : '' }]
      : [],
  )

it('opens the panel on the thread while the source composer keeps its own mode and target', async () => {
  state([chat(source), threadOf(thread, 40)])
  root().send('view', view(source))
  // The server remembered the open thread, so a reload reopens the same one.
  uiState.set('ext.threads.open', thread)
  const html = renderToStaticMarkup(h(Panel))
  expect(html).toContain(`data-thread-panel="${thread}"`)
  // The panel holds the thread's own conversation: its transcript and its scoped composer.
  expect(html).toContain(`id="composer-input-${thread}"`)
  expect(html).toContain('data-composer-target="scope"')

  // The source beside it keeps a live composer that sends to itself, in Normal mode.
  const composer = renderToStaticMarkup(h(Composer))
  expect(composer).toContain('id="composer-input"')
  expect(composer).toContain('data-composer-target="conversation"')
  expect(composer).toContain('data-composer-mode="normal"')

  // A second thread open elsewhere never takes the panel: the stored one does.
  state([chat(source), threadOf(thread, 40), threadOf(90, 41)])
  expect(renderToStaticMarkup(h(Panel))).toContain(`data-thread-panel="${thread}"`)
})

it('draws the line under the message a thread was forked at, in each of its states, and opens the panel', async () => {
  const entries = [message(40, 'pi.assistant', 'An answer')]
  state([chat(source), threadOf(thread, 40)])
  const render = await inScope(source, entries, h(Line, { core: null, entry: entries[0] }))
  // Idle: the line names the thread and nothing else.
  const idle = render()
  expect(idle).toContain(`data-thread-line="${thread}"`)
  expect(idle).toContain('Thread · Thread 82')
  expect(idle).not.toContain('replying…')
  expect(idle).not.toContain('closed')

  // Working: it says the thread is replying.
  state([chat(source), threadOf(thread, 40, { busy: true })])
  expect(render()).toContain('Thread · Thread 82 · replying…')

  // Closed: it keeps its place and says so.
  state([chat(source), threadOf(thread, 40)])
  uiState.set('ext.conversations.concluded', [thread])
  const closed = render()
  expect(closed).toContain('· closed')
  expect(closed).not.toContain('replying…')

  // A click opens the panel on that thread.
  uiState.set('ext.conversations.concluded', [])
  renderToStaticMarkup(
    h(ConversationScope, {
      children: h(Capture, {
        at: 'data-thread-line',
        of: () => Line({ core: null, entry: entries[0] }),
      }),
      id: source,
    }),
  )
  click()
  expect(uiState.get('ext.threads.open')).toBe(thread)
  expect(uiState.get('shell.panel')).toBe('threads')
})

it('opens the existing thread from the message action instead of forking another', async () => {
  const entries = [message(40, 'pi.assistant', 'An answer')]
  state([chat(source), threadOf(thread, 40)])
  const render = await inScope(source, entries, h(Action, { entry: entries[0] }))
  expect(render()).toContain(`data-thread-action="40"`)
  expect(render()).toContain('Open the thread')
  renderToStaticMarkup(
    h(ConversationScope, {
      children: h(Capture, { at: 'data-thread-action', of: () => Action({ entry: entries[0] }) }),
      id: source,
    }),
  )
  click()
  await settle()
  expect(uiState.get('ext.threads.open')).toBe(thread)
  // No thread was forked: the action was never called.
  expect(actionsFor('/threads/actions/start')).toEqual([])
})

it('forks a thread from the message action when the message has none yet', async () => {
  const entries = [message(40, 'pi.assistant', 'An answer')]
  state([chat(source)])
  const render = await inScope(source, entries, h(Action, { entry: entries[0] }))
  expect(render()).toContain('Start a thread')
  renderToStaticMarkup(
    h(ConversationScope, {
      children: h(Capture, { at: 'data-thread-action', of: () => Action({ entry: entries[0] }) }),
      id: source,
    }),
  )
  click()
  await settle()
  expect(actionsFor('/threads/actions/start').map((call) => JSON.parse(call.body))).toEqual([
    { args: { at: 40 }, conversationId: source },
  ])
  expect(uiState.get('ext.threads.open')).toBe(thread)
})

it('offers the Thread mode on a conversation and never inside a thread', async () => {
  state([chat(source), threadOf(thread, 40)])
  const mode = modeOf(source)
  expect(mode?.id).toBe('threads')
  expect(modeOf(thread)).toBeUndefined()
  expect(modeOf(undefined)).toBeUndefined()

  // Its send forks a thread at the source's last finished answer and opens the panel.
  await mode!.send('A tangent', [])
  expect(actionsFor('/threads/actions/start').map((call) => JSON.parse(call.body))).toEqual([
    { args: { text: 'A tangent' }, conversationId: source },
  ])
  expect(uiState.get('ext.threads.open')).toBe(thread)
  expect(uiState.get('shell.panel')).toBe('threads')
})

it('sends uploaded image references with the Thread mode action and omits images without any', async () => {
  state([chat(source)])
  const mode = modeOf(source)!
  await mode.send('A tangent', [{ ref: 'r1' }])
  expect(actionsFor('/threads/actions/start').map((call) => JSON.parse(call.body))).toEqual([
    { args: { text: 'A tangent' }, conversationId: source, images: [{ ref: 'r1' }] },
  ])
  await mode.send('A plain tangent', [])
  const bodies = actionsFor('/threads/actions/start').map((call) => JSON.parse(call.body))
  expect(bodies[1]).toEqual({ args: { text: 'A plain tangent' }, conversationId: source })
  expect(bodies[1]).not.toHaveProperty('images')
})

it('draws an open thread as a row under its source in the ordinary list and in the pinned list', async () => {
  state([chat(source, { title: 'A chat' }), threadOf(thread, 40)])
  root().send('view', view(source, [message(40, 'pi.assistant', 'An answer')]))
  // The chat row, then its thread below it, and the thread never as a row of its own.
  const ordinary = renderToStaticMarkup(h(OrdinaryConversations))
  expect(ordinary).toContain(`data-conversation="${source}"`)
  expect(ordinary.indexOf(`data-conversation="${source}"`)).toBeLessThan(
    ordinary.indexOf(`data-thread-row="${thread}"`),
  )
  expect(ordinary).not.toContain(`data-conversation="${thread}"`)

  // The same under the chat's pinned row, once: a pinned chat is one row with its threads inside it.
  uiState.set('ext.conversations.pinned', [source])
  const pinned = renderToStaticMarkup(h(PinnedList, {}))
  expect(pinned).toContain(`data-ui="pinned-row"`)
  expect(pinned.indexOf(`data-conversation="${source}"`)).toBeLessThan(
    pinned.indexOf(`data-thread-row="${thread}"`),
  )
  expect(pinned).not.toContain(`data-conversation="${thread}"`)
  expect(pinned.match(/data-thread-rows=/g) ?? []).toHaveLength(1)
  expect(pinned.match(/data-thread-row=/g) ?? []).toHaveLength(1)

  // Concluded, it leaves both lists.
  uiState.set('ext.conversations.concluded', [thread])
  expect(renderToStaticMarkup(h(OrdinaryConversations))).not.toContain('data-thread-row')
  expect(renderToStaticMarkup(h(PinnedList, {}))).not.toContain('data-thread-row')
})

it('draws an open thread under a branch in the In flight list', () => {
  const branch = 60
  const parent = chat(source, { title: 'A chat' })
  const row = chat(branch, {
    label: 'coordinator',
    title: 'A branch',
    branchOf: { conversationId: source, at: 40 },
  })
  state([parent, row, threadOf(90, 41, { branchOf: { conversationId: branch, at: 40 } })])
  const html = renderToStaticMarkup(
    h(InFlight, {
      flights: [{ conversation: row, working: true, parked: false }],
      now: 1_000,
      onConclude: () => {},
    }),
  )
  expect(html).toContain('A branch')
  // Its thread sits under the branch's own row, never as a row of its own.
  expect(html.indexOf('A branch')).toBeLessThan(html.indexOf('data-thread-row="90"'))
  expect(html).not.toContain('data-in-flight="90"')
})

it('provides conversations.under-row and draws an open thread as a row under its source, dropping it when concluded', async () => {
  expect(threads.provides!.some((item) => item.point === 'conversations.under-row')).toBe(true)
  expect(threads.provides!.some((item) => item.point === 'conversations.listed')).toBe(true)
  expect(threads.provides!.some((item) => item.point === 'sidebar.under-source')).toBe(false)
  expect(threads.provides!.some((item) => item.point === 'sidebar.unlisted')).toBe(false)
  state([chat(source), threadOf(thread, 40)])
  const open = rowsOf(source)
  expect(open).toContain(`data-thread-row="${thread}"`)
  expect(open).toContain('Thread 82')
  // No row for another conversation's thread.
  expect(rowsOf(7)).not.toContain('data-thread-row')

  uiState.set('ext.conversations.concluded', [thread])
  expect(rowsOf(source)).not.toContain('data-thread-row')
})

it('closes the thread from the panel: it is concluded, the panel closes and its row leaves', async () => {
  const entries = [message(40, 'pi.assistant', 'An answer')]
  state([chat(source), threadOf(thread, 40)])
  root().send('view', view(source, entries))
  uiState.set('ext.threads.open', thread)
  renderToStaticMarkup(h(Capture, { at: 'data-thread-close', of: () => Panel({}) }))
  click()
  await settle()

  expect(
    actionsFor('/conversations/actions/conclude').map((call) => JSON.parse(call.body)),
  ).toEqual([{ args: { ids: [thread] }, conversationId: source }])
  expect(uiState.get('ext.threads.open')).toBe(null)
  // The source gained no entry: nothing was submitted or written to it.
  expect(actionsFor(`/api/conversations/${source}/submit`)).toEqual([])

  uiState.set('ext.conversations.concluded', [thread])
  const line = await inScope(source, entries, h(Line, { core: null, entry: entries[0] }))
  expect(line()).toContain('· closed')
  expect(rowsOf(source)).not.toContain('data-thread-row')
})

it('keeps the panel on the thread when its conclusion fails', async () => {
  state([chat(source), threadOf(thread, 40)])
  root().send('view', view(source))
  uiState.set('ext.threads.open', thread)
  harness.fetch.mockImplementation(async (url, init) =>
    typeof url === 'string' && url.includes('/conversations/actions/conclude')
      ? Response.json({ error: 'The conversation is busy' }, { status: 500 })
      : (server.handle(url as string, init) ?? Response.json({ rev: 1 })),
  )
  renderToStaticMarkup(h(Capture, { at: 'data-thread-close', of: () => Panel({}) }))
  click()
  await settle()
  // The close was asked for, and the thread stays open and in front: a failed close leaves a way back.
  expect(actionsFor('/conversations/actions/conclude')).toHaveLength(1)
  expect(uiState.get('ext.threads.open')).toBe(thread)
  expect(renderToStaticMarkup(h(Panel))).toContain(`data-thread-panel="${thread}"`)
})

it('brings the thread’s source in front from its sidebar row', async () => {
  const other = 7
  state([chat(source), threadOf(thread, 40), chat(other, { title: 'Another chat' })])
  // The page shows another conversation: a thread opens beside its own source, never beside that one.
  root().send('view', view(other))
  renderToStaticMarkup(
    h(Capture, { at: 'data-thread-row', of: () => rows.use(source as never) as ReactNode }),
  )
  click()
  expect(uiState.get('shell.conversation')).toBe(source)
  expect(uiState.get('ext.threads.open')).toBe(thread)
  expect(uiState.get('shell.panel')).toBe('threads')
})

it('leaves a conversation without threads exactly as it was', async () => {
  const entries = [message(40, 'pi.assistant', 'An answer')]
  state([chat(source)])
  const line = await inScope(source, entries, h(Line, { core: null, entry: entries[0] }))
  // Nothing is drawn under the message before a thread exists, and the message row keeps its own actions.
  expect(line()).not.toContain('data-thread-line')
  expect(line()).not.toContain('Thread ·')
  const actions = await inScope(
    source,
    entries,
    h(MessageActions, { entry: entries[0], text: 'An answer', timestamp: 1 }),
  )
  const html = actions()
  expect(html).toContain('data-message-actions="40"')
  expect(html).toContain('Copy message')
  expect(html).toContain('Copy reference to message #40')
  // The message offers to start a thread; nothing says one exists.
  expect(html).toContain('Start a thread')
  expect(html).not.toContain('Open the thread')
})

it('draws a paused thread row with paused and keeps thread rows without an actions menu', () => {
  state([chat(source), threadOf(thread, 40)])
  const idle = rowsOf(source)
  expect(idle).toContain(`data-thread-row="${thread}"`)
  expect(idle).not.toContain('Conversation actions')
  harness.parked.add(thread)
  const paused = rowsOf(source)
  expect(paused).toContain('>paused<')
  harness.parked.delete(thread)
})
