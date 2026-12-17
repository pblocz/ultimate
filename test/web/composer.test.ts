import { createElement as h } from 'react'
import type { EffectCallback, ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type {
  ConversationSummary,
  ModelsResponse,
  StreamedView,
} from '@ultimate/shared/protocol.ts'
import type { ComposerMode } from '../../web/src/sdk/types.ts'
import { FakeSource, fakeSubscriptions } from '@ultimate/test/web/fake-source.ts'

// The composer as the app mounts it: the real store, the real composer and a test mode provider.
const harness = vi.hoisted(() => ({
  sources: [] as FakeSource[],
  effects: [] as EffectCallback[],
  fetch: vi.fn<typeof fetch>(),
  mode: undefined as ComposerMode | undefined,
  redirect: false,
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

import { Composer, ComposerRedirect, fillComposer } from '@/app/composer.tsx'
import { composerModes } from '@/app/composer-modes.ts'
import { registry, store } from '@/sdk/client.ts'
import { ComposerModes, provide } from '@/sdk/types.ts'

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
const facet = {
  provides: [provide(ComposerModes, () => harness.mode)],
  composer: ({ core }: { core: ReactNode; dock?: boolean }) =>
    harness.redirect
      ? h(ComposerRedirect, {
          to: { placeholder: 'Redirected…', send: async () => {} },
          children: core,
        })
      : core,
}
const SendIcon = () => h('span', { 'data-send-icon': '' })
const mode = (overrides: Partial<ComposerMode> = {}): ComposerMode => ({
  id: 'test.mode',
  label: 'Mode',
  placeholder: 'Write something…',
  hint: 'sends elsewhere',
  send: async () => {},
  ...overrides,
})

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
      Response.json(url === '/api/models' ? modelList : { rev: 1 }),
  )
  harness.sources.length = 0
  server.subscriptions.length = 0
  harness.effects.length = 0
  harness.mode = undefined
  harness.redirect = false
  store.show(undefined)
  store.start()
  harness.sources[0].open()
  await registry.setLoaders({
    '/extensions/test-composer/web.tsx': async () => ({ default: facet }),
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

const root = () => server.of(undefined)!
const chat = (id: number): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Chat ${id}`,
  busy: false,
})
const show = (id: number, options: { model?: object; live?: object; entries?: unknown[] } = {}) => {
  harness.sources.at(-1)!.send('conversations', [chat(id)])
  root().send('view', {
    conversation: { id },
    entries: options.entries ?? [],
    docs: {
      'pi.agent':
        options.model === undefined
          ? { model: { provider: 'faux', modelId: 'main-model' }, thinkingLevel: 'off' }
          : options.model,
      ...(options.live ? { 'pi.live': options.live } : {}),
    },
  } as unknown as StreamedView)
}

function render() {
  return renderToStaticMarkup(h(Composer))
}
const settle = render
const buttonTag = (html: string, label: string) => {
  const match = new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`).exec(html)
  expect(match, `no button labelled ${label}`).not.toBeNull()
  return match![0]
}

it('shows the empty New Send as enabled with its label, title and icon without a usable model', () => {
  const id = 40
  const newMode = mode({
    id: 'agent.new',
    label: 'New',
    icon: SendIcon,
    placeholder: 'Write a first message, or press ↵ to start empty…',
    hint: 'starts a new conversation',
    emptySend: { label: 'Start a new conversation', icon: SendIcon },
  })
  harness.mode = newMode
  show(id, { model: {} })
  fillComposer(id, '')
  composerModes.offer(id, [newMode])
  composerModes.select(id, newMode.id)
  const html = settle()
  expect(html).toContain('data-composer-mode="agent.new"')
  expect(html).toContain('Write a first message, or press ↵ to start empty…')
  expect(html).toContain('data-send-icon')
  expect(html).not.toContain('No model yet')
  const button = buttonTag(html, 'Start a new conversation')
  expect(button).toContain('title="Start a new conversation"')
  expect(button).not.toContain(' disabled=')
})

it('disables an empty Normal Send with a missing model, shows the model error in red, and shows no error with a usable model', () => {
  const id = 41
  show(id, { model: {} })
  fillComposer(id, '')
  const blocked = settle()
  expect(blocked).toContain('No model yet')
  expect(blocked).toContain('text-error')
  expect(buttonTag(blocked, 'Send')).toContain(' disabled=')

  const ready = 42
  show(ready)
  fillComposer(ready, '')
  const idle = settle()
  expect(idle).not.toContain('text-error')
  expect(idle).toContain('text-muted-foreground/70')
  expect(buttonTag(idle, 'Send')).toContain(' disabled=')
})

it('titles Send as steering while busy in Normal and as sending when a mode takes the draft', () => {
  const busy = 43
  show(busy, { live: { run: { id: 1 } } })
  fillComposer(busy, 'Hello')
  expect(buttonTag(render(), 'Send')).toContain('title="Steer (Enter)"')

  const elsewhere = 44
  const target = mode({ id: 'test.target', label: 'Target' })
  harness.mode = target
  show(elsewhere, { live: { run: { id: 1 } } })
  fillComposer(elsewhere, 'Hello')
  composerModes.offer(elsewhere, [target])
  composerModes.select(elsewhere, target.id)
  expect(buttonTag(render(), 'Send')).toContain('title="Send (Enter)"')
})

it('submits a Normal draft when the form is submitted and sends nothing for an empty draft', async () => {
  const capture = (at: string): ReactElement<Record<string, unknown>> | null => {
    let found: ReactElement<Record<string, unknown>> | null = null
    function Capture() {
      const walk = (node: ReactNode) => {
        if (found || Array.isArray(node)) {
          if (Array.isArray(node)) node.forEach(walk)
          return
        }
        if (node === null || typeof node !== 'object' || !('props' in node)) return
        const element = node as ReactElement<Record<string, unknown>>
        if (element.props[at] !== undefined) {
          found = element
          return
        }
        const type = element.type
        const isClass =
          typeof type === 'function' &&
          !!(type as { prototype?: { isReactComponent?: unknown } }).prototype?.isReactComponent
        if (typeof type === 'function' && !isClass)
          walk((type as (props: unknown) => ReactNode)(element.props))
        else walk(element.props.children as ReactNode)
      }
      walk(h(Composer))
      return null
    }
    renderToStaticMarkup(h(Capture))
    return found
  }
  const submits = (url: string) =>
    harness.fetch.mock.calls.filter(
      ([called]) => typeof called === 'string' && called.includes(url),
    ).length

  const filled = 46
  show(filled)
  fillComposer(filled, 'Hello')
  const filledForm = capture('onSubmit')
  expect(filledForm, 'no composer form').not.toBeNull()
  ;(filledForm!.props.onSubmit as (event: unknown) => void)({ preventDefault() {} })
  await Promise.resolve()
  expect(submits(`/api/conversations/${filled}/submit`)).toBe(1)

  const empty = 47
  show(empty)
  fillComposer(empty, '')
  const emptyForm = capture('onSubmit')
  expect(emptyForm, 'no composer form').not.toBeNull()
  ;(emptyForm!.props.onSubmit as (event: unknown) => void)({ preventDefault() {} })
  await Promise.resolve()
  expect(submits(`/api/conversations/${empty}/submit`)).toBe(0)
})

it('blocks Send when the chosen mode is gone, and hides the mode switch under a redirect', () => {
  const id = 45
  show(id, { model: {} })
  fillComposer(id, 'Hello')
  const gone = mode({ id: 'test.gone', label: 'Gone' })
  harness.mode = undefined
  composerModes.offer(id, [gone])
  composerModes.select(id, gone.id)
  // The provider goes away, as the ModeSwitch effect reports after a render.
  composerModes.offer(id, [])
  const blocked = render()
  expect(blocked).toContain('Gone is not available here: choose where to send')
  expect(blocked).toContain('text-error')
  expect(buttonTag(blocked, 'Send')).toMatch(/\sdisabled=/)

  harness.redirect = true
  show(id)
  const redirected = render()
  expect(redirected).not.toContain('Gone is not available here')
  expect(redirected).toContain('placeholder="Redirected…"')
  expect(redirected).not.toContain('data-ui="composer-modes"')
})
