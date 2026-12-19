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
  mode2: undefined as ComposerMode | undefined,
  redirect: false,
  redirectSend: vi.fn<(text: string) => Promise<unknown>>(),
  form: undefined as ((event: { preventDefault(): void }) => void) | undefined,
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
vi.mock('@/components/ai/prompt-input', async (original) => {
  const actual = await original<typeof import('@/components/ai/prompt-input')>()
  return {
    ...actual,
    PromptInput: (props: Parameters<typeof actual.PromptInput>[0]) => {
      harness.form = props.onSubmit as typeof harness.form
      return actual.PromptInput(props)
    },
  }
})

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
          to: { placeholder: 'Redirected…', send: (text: string) => harness.redirectSend(text) },
          children: core,
        })
      : core,
}
const facetTwo = {
  provides: [provide(ComposerModes, () => harness.mode2)],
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
  vi.stubGlobal('document', { querySelector: () => null })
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
  harness.mode2 = undefined
  harness.redirect = false
  harness.redirectSend.mockReset()
  harness.redirectSend.mockResolvedValue(undefined)
  harness.form = undefined
  store.show(undefined)
  store.start()
  harness.sources[0].open()
  await registry.setLoaders({
    '/extensions/test-composer/web.tsx': async () => ({ default: facet }),
    '/extensions/test-composer-two/web.tsx': async () => ({ default: facetTwo }),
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

/** Every element the composer renders whose props `match` accepts, the component functions walked by hand. */
function collect(match: (props: Record<string, unknown>, type: unknown) => boolean) {
  const found: ReactElement<Record<string, unknown>>[] = []
  function Capture() {
    const walk = (node: ReactNode) => {
      if (Array.isArray(node)) return node.forEach(walk)
      if (node === null || typeof node !== 'object' || !('props' in node)) return
      const element = node as ReactElement<Record<string, unknown>>
      if (match(element.props, element.type)) found.push(element)
      const type = element.type
      const isClass =
        typeof type === 'function' &&
        !!(type as { prototype?: { isReactComponent?: unknown } }).prototype?.isReactComponent
      if (typeof type === 'function' && !isClass) {
        let rendered: ReactNode
        try {
          rendered = (type as (props: unknown) => ReactNode)(element.props)
        } catch {
          // A component that needs a provider (an image preview's dialog) is not part of what a test collects.
          return
        }
        walk(rendered)
      } else walk(element.props.children as ReactNode)
    }
    walk(h(Composer))
    return null
  }
  renderToStaticMarkup(h(Capture))
  return found
}

function clickOption(id: string | undefined) {
  const name = id ?? 'normal'
  const option = collect((props) => props['data-composer-mode-option'] === name)[0]
  expect(option, `no mode option ${name}`).toBeDefined()
  ;(option.props.onClick as () => void)()
}

function submit() {
  const form = collect((props) => typeof props.onSubmit === 'function')[0]
  expect(form, 'no composer form').toBeDefined()
  ;(form.props.onSubmit as (event: unknown) => void)({ preventDefault() {} })
}

/** Submits from a real React render, so context providers such as ComposerRedirect apply to the handler. */
function submitRendered() {
  harness.form = undefined
  render()
  expect(harness.form, 'no composer form').toBeDefined()
  harness.form!({ preventDefault() {} })
}

function pressTab() {
  const editor = collect((_props, type) => type === 'textarea')[0]
  expect(editor, 'no composer editor').toBeDefined()
  const event = {
    key: 'Tab',
    shiftKey: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    nativeEvent: { isComposing: false },
    isDefaultPrevented: () => false,
    preventDefault() {},
    currentTarget: { getAttribute: () => null },
  }
  ;(editor.props.onKeyDown as (event: unknown) => void)(event)
}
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
  const submitted = harness.fetch.mock.calls.find(
    ([url]) => typeof url === 'string' && url.includes(`/api/conversations/${filled}/submit`),
  )
  expect(JSON.parse(submitted?.[1]?.body as string)).toEqual({ text: 'Hello', images: [] })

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

const failing = (id: string, order: number) =>
  mode({
    id,
    label: 'Failing',
    order,
    send: async () => {
      throw new Error('boom')
    },
  })
const blockedMode = (id: string, order: number) =>
  mode({ id, label: 'Blocked', order, blocked: 'Blocked by the provider' })

it('keeps a failed mode send selected with its error, and choosing another mode by the switch clears it for that mode', async () => {
  const id = 60
  const first = failing('test.fail', 10)
  const second = blockedMode('test.blocked', 20)
  harness.mode = first
  harness.mode2 = second
  show(id)
  fillComposer(id, 'Hello')
  composerModes.offer(id, [second, first])
  composerModes.select(id, first.id)
  submit()
  await Promise.resolve()
  await Promise.resolve()
  const after = render()
  expect(after).toContain('boom')
  expect(after).toContain('data-composer-mode="test.fail"')

  clickOption('test.blocked')
  const chosen = render()
  expect(chosen).not.toContain('boom')
  expect(chosen).toContain('data-composer-mode="test.blocked"')
  expect(chosen).toContain('Blocked by the provider')
})

it('clears a failed mode send error when Tab chooses the next mode', async () => {
  const id = 61
  const first = failing('test.fail', 10)
  const second = blockedMode('test.blocked', 20)
  harness.mode = first
  harness.mode2 = second
  show(id)
  fillComposer(id, 'Hello')
  composerModes.offer(id, [second, first])
  composerModes.select(id, first.id)
  submit()
  await Promise.resolve()
  await Promise.resolve()
  expect(render()).toContain('boom')

  pressTab()
  const chosen = render()
  expect(chosen).not.toContain('boom')
  expect(chosen).toContain('data-composer-mode="test.blocked"')
  expect(chosen).toContain('Blocked by the provider')
})

it('keeps the error when the chosen mode is chosen again', async () => {
  const id = 62
  const first = failing('test.fail', 10)
  harness.mode = first
  show(id)
  fillComposer(id, 'Hello')
  composerModes.offer(id, [first])
  composerModes.select(id, first.id)
  submit()
  await Promise.resolve()
  await Promise.resolve()
  expect(render()).toContain('boom')

  clickOption('test.fail')
  const after = render()
  expect(after).toContain('boom')
  expect(after).toContain('data-composer-mode="test.fail"')
})

it('clears a mode refusal of the draft files when the user chooses Normal', () => {
  const id = 63
  const stored = new Map<string, string>([
    [
      `ultimate.draft.${id}.files`,
      JSON.stringify([
        {
          id: 'f1',
          name: 'notes.txt',
          size: '1 KB',
          mimeType: 'text/plain',
          path: '/tmp/notes.txt',
        },
      ]),
    ],
  ])
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  })
  const branch = mode({ id: 'test.branch', label: 'Branch', order: 10 })
  harness.mode = branch
  show(id)
  composerModes.offer(id, [branch])
  composerModes.select(id, branch.id)
  submit()
  const refused = render()
  expect(refused).toContain('Files stay here: remove them to send to Branch')

  clickOption(undefined)
  const chosen = render()
  expect(chosen).not.toContain('Files stay here')
  expect(chosen).toContain('data-composer-mode="normal"')
})

it('clears the draft and returns to Normal after a chosen mode send succeeds', async () => {
  const id = 64
  const send = vi.fn<ComposerMode['send']>()
  send.mockResolvedValue(undefined)
  const chosen = mode({ id: 'test.ok', label: 'OK', order: 10, send })
  harness.mode = chosen
  show(id)
  fillComposer(id, 'Hello')
  composerModes.offer(id, [chosen])
  composerModes.select(id, chosen.id)
  submit()
  await Promise.resolve()
  await Promise.resolve()
  const html = render()
  expect(html).toContain('data-composer-mode="normal"')
  const editor = collect((_props, type) => type === 'textarea')[0]
  expect(editor.props.value).toBe('')
  expect(send).toHaveBeenCalledWith('Hello', [])
})

/** Wait for the attach and send paths' promises: they settle in microtasks, without a timer. */
async function settled(condition: () => boolean, what: string) {
  for (let turn = 0; turn < 1000; turn++) {
    if (condition()) return
    await Promise.resolve()
  }
  throw new Error(`Timed out waiting for ${what}`)
}
const pathOf = (url: unknown) => (typeof url === 'string' ? url : '')

/** Real browser globals for the attach flow: image decode and the file reader of a pasted image. */
function stubImageReading() {
  vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }))
  class Reader {
    result: string | null = null
    private listeners: (() => void)[] = []
    addEventListener(type: string, listener: () => void) {
      if (type === 'load') this.listeners.push(listener)
    }
    readAsDataURL(file: File) {
      void file
        .arrayBuffer()
        .then((buffer) => {
          this.result = `data:${file.type};base64,${Buffer.from(buffer).toString('base64')}`
          for (const listener of this.listeners) listener()
        })
        .catch(() => {})
    }
  }
  vi.stubGlobal('FileReader', Reader)
}

function images(count: number) {
  return Array.from(
    { length: count },
    (_, index) =>
      new File([new Uint8Array([1, 2, index])], `shot-${index}.png`, { type: 'image/png' }),
  )
}

const previews = () => (render().match(/aria-label="Remove image \d+"/g) ?? []).length
const editorValue = () => collect((_props, type) => type === 'textarea')[0].props.value

async function attachImages(files: File[], count: number) {
  triggerAttach(files)
  await settled(() => previews() === count, `${count} previews`)
}

function triggerAttach(files: File[]) {
  const input = collect((props) => props.type === 'file')[0]
  expect(input, 'no file input').toBeDefined()
  const target = { files, value: '' }
  ;(input.props.onChange as (event: { target: typeof target }) => void)({ target })
}

it('attaches up to 20 images and refuses the 21st with Attach up to 20 images.', async () => {
  const id = 72
  show(id)
  stubImageReading()
  triggerAttach(images(21))
  await settled(() => previews() > 0 && render().includes('Attach up to '), 'the attach limit')
  expect(previews()).toBe(20)
  expect(render()).toContain('Attach up to 20 images.')
})

it('uploads each image in its own request on Send and submits references without image bytes', async () => {
  const id = 73
  show(id)
  stubImageReading()
  const uploads: { data: string; mimeType: string }[] = []
  const submits: unknown[] = []
  harness.fetch.mockImplementation(async (url, init) => {
    const path = pathOf(url)
    if (path.endsWith('/images')) {
      const body = JSON.parse(init?.body as string) as { data: string; mimeType: string }
      uploads.push(body)
      return Response.json({ ref: `ref-${uploads.length}` })
    }
    if (path.endsWith('/submit')) {
      submits.push(JSON.parse(init?.body as string))
      return Response.json({ submissionId: 9 })
    }
    return Response.json({ rev: 1 })
  })
  await attachImages(images(3), 3)
  fillComposer(id, 'Look')
  submit()
  await settled(() => submits.length === 1, 'the submit request')
  expect(uploads).toHaveLength(3)
  expect(uploads.every((upload) => upload.mimeType === 'image/png')).toBe(true)
  expect(submits[0]).toEqual({
    text: 'Look',
    images: [{ ref: 'ref-1' }, { ref: 'ref-2' }, { ref: 'ref-3' }],
  })
  const submitted = JSON.stringify(submits[0])
  for (const upload of uploads) expect(submitted).not.toContain(upload.data)
  expect(harness.fetch.mock.calls.filter(([url]) => pathOf(url).endsWith('/images'))).toHaveLength(
    3,
  )
  expect(harness.fetch.mock.calls.filter(([url]) => pathOf(url).endsWith('/submit'))).toHaveLength(
    1,
  )
})

/** A stateful localStorage, so a failed send keeps the draft's text as the browser does. */
function statefulStorage() {
  const stored = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  })
}

it('keeps the draft text and images and shows the error when an image upload fails', async () => {
  const id = 74
  show(id)
  stubImageReading()
  statefulStorage()
  harness.fetch.mockImplementation(async (url) => {
    if (pathOf(url).endsWith('/images'))
      return Response.json({ error: 'Upload failed' }, { status: 500 })
    return Response.json({ submissionId: 9 })
  })
  await attachImages(images(1), 1)
  fillComposer(id, 'Look')
  submit()
  await settled(() => render().includes('Upload failed'), 'the upload error')
  expect(render()).toContain('Upload failed')
  expect(editorValue()).toBe('Look')
  expect(previews()).toBe(1)
  expect(harness.fetch.mock.calls.some(([url]) => pathOf(url).endsWith('/submit'))).toBe(false)
})

it('keeps the draft text and images and shows the error when the submit fails', async () => {
  const id = 75
  show(id)
  stubImageReading()
  statefulStorage()
  let submits = 0
  harness.fetch.mockImplementation(async (url) => {
    if (pathOf(url).endsWith('/images')) return Response.json({ ref: 'ref-1' })
    if (pathOf(url).endsWith('/submit')) {
      submits++
      return Response.json({ error: 'Model refused' }, { status: 400 })
    }
    return Response.json({ rev: 1 })
  })
  await attachImages(images(1), 1)
  fillComposer(id, 'Look')
  submit()
  await settled(() => render().includes('Model refused'), 'the submit error')
  expect(render()).toContain('Model refused')
  expect(editorValue()).toBe('Look')
  expect(previews()).toBe(1)
  expect(submits).toBe(1)
  expect(harness.fetch.mock.calls.filter(([url]) => pathOf(url).endsWith('/images'))).toHaveLength(
    1,
  )
})

it('reuses staged references when retrying a failed submit of a 20-image draft', async () => {
  const id = 76
  show(id)
  stubImageReading()
  statefulStorage()
  const uploads: unknown[] = []
  const submits: unknown[] = []
  harness.fetch.mockImplementation(async (url, init) => {
    const path = pathOf(url)
    if (path.endsWith('/images')) {
      uploads.push(JSON.parse(init?.body as string))
      return Response.json({ ref: `ref-${uploads.length}` })
    }
    if (path.endsWith('/submit')) {
      submits.push(JSON.parse(init?.body as string))
      if (submits.length === 1) return Response.json({ error: 'Model refused' }, { status: 400 })
      return Response.json({ submissionId: 9 })
    }
    return Response.json({ rev: 1 })
  })
  await attachImages(images(20), 20)
  fillComposer(id, 'Look')
  submit()
  await settled(() => render().includes('Model refused'), 'the submit error')
  expect(uploads).toHaveLength(20)
  expect(previews()).toBe(20)
  submit()
  await settled(() => submits.length === 2, 'the retried submit')
  expect(uploads).toHaveLength(20)
  expect(submits[1]).toEqual({
    text: 'Look',
    images: Array.from({ length: 20 }, (_, index) => ({ ref: `ref-${index + 1}` })),
  })
  expect(submits[1]).toEqual(submits[0])
})

it('keeps a successful upload reference after a later image upload fails', async () => {
  const id = 77
  show(id)
  stubImageReading()
  statefulStorage()
  const uploads: unknown[] = []
  const submits: unknown[] = []
  harness.fetch.mockImplementation(async (url, init) => {
    const path = pathOf(url)
    if (path.endsWith('/images')) {
      uploads.push(JSON.parse(init?.body as string))
      if (uploads.length === 2) return Response.json({ error: 'Upload failed' }, { status: 500 })
      return Response.json({ ref: `ref-${uploads.length}` })
    }
    if (path.endsWith('/submit')) {
      submits.push(JSON.parse(init?.body as string))
      return Response.json({ submissionId: 9 })
    }
    return Response.json({ rev: 1 })
  })
  await attachImages(images(2), 2)
  fillComposer(id, 'Look')
  submit()
  await settled(() => render().includes('Upload failed'), 'the upload error')
  expect(previews()).toBe(2)
  submit()
  await settled(() => submits.length === 1, 'the retried submit')
  expect(uploads).toHaveLength(3)
  expect(uploads[2]).toEqual(uploads[1])
  expect(submits[0]).toEqual({
    text: 'Look',
    images: [{ ref: 'ref-1' }, { ref: 'ref-3' }],
  })
})

it('uploads again when a retry follows an expired upload reference', async () => {
  const id = 78
  show(id)
  stubImageReading()
  statefulStorage()
  const uploads: unknown[] = []
  const submits: unknown[] = []
  harness.fetch.mockImplementation(async (url, init) => {
    const path = pathOf(url)
    if (path.endsWith('/images')) {
      uploads.push(JSON.parse(init?.body as string))
      return Response.json({ ref: `ref-${uploads.length}` })
    }
    if (path.endsWith('/submit')) {
      submits.push(JSON.parse(init?.body as string))
      if (submits.length === 1)
        return Response.json({ error: 'Image upload expired' }, { status: 400 })
      return Response.json({ submissionId: 9 })
    }
    return Response.json({ rev: 1 })
  })
  await attachImages(images(1), 1)
  fillComposer(id, 'Look')
  submit()
  await settled(() => render().includes('Image upload expired'), 'the expired error')
  submit()
  await settled(() => submits.length === 2, 'the retried submit')
  expect(uploads).toHaveLength(2)
  expect(submits[1]).toEqual({ text: 'Look', images: [{ ref: 'ref-2' }] })
})

it('uploads again when a retry follows an unknown upload reference', async () => {
  const id = 79
  show(id)
  stubImageReading()
  statefulStorage()
  const uploads: unknown[] = []
  const submits: unknown[] = []
  harness.fetch.mockImplementation(async (url, init) => {
    const path = pathOf(url)
    if (path.endsWith('/images')) {
      uploads.push(JSON.parse(init?.body as string))
      return Response.json({ ref: `ref-${uploads.length}` })
    }
    if (path.endsWith('/submit')) {
      submits.push(JSON.parse(init?.body as string))
      if (submits.length === 1)
        return Response.json({ error: 'Unknown image upload' }, { status: 400 })
      return Response.json({ submissionId: 9 })
    }
    return Response.json({ rev: 1 })
  })
  await attachImages(images(1), 1)
  fillComposer(id, 'Look')
  submit()
  await settled(() => render().includes('Unknown image upload'), 'the unknown error')
  submit()
  await settled(() => submits.length === 2, 'the retried submit')
  expect(uploads).toHaveLength(2)
  expect(submits[1]).toEqual({ text: 'Look', images: [{ ref: 'ref-2' }] })
})

it('uploads attached images and gives a chosen mode the text and references, then clears the draft and returns to Normal', async () => {
  const id = 80
  show(id)
  stubImageReading()
  statefulStorage()
  const uploads: unknown[] = []
  harness.fetch.mockImplementation(async (url, init) => {
    if (pathOf(url).endsWith('/images')) {
      uploads.push(JSON.parse(init?.body as string))
      return Response.json({ ref: `ref-${uploads.length}` })
    }
    return Response.json({ rev: 1 })
  })
  const send = vi.fn<ComposerMode['send']>()
  send.mockResolvedValue(undefined)
  const chosen = mode({ id: 'test.images', label: 'Images', order: 10, send })
  harness.mode = chosen
  await attachImages(images(2), 2)
  fillComposer(id, 'Look')
  composerModes.offer(id, [chosen])
  composerModes.select(id, chosen.id)
  submit()
  await settled(
    () => send.mock.calls.length === 1 && render().includes('data-composer-mode="normal"'),
    'the mode send and Normal mode',
  )
  expect(send).toHaveBeenCalledWith('Look', [{ ref: 'ref-1' }, { ref: 'ref-2' }])
  expect(uploads).toHaveLength(2)
  expect(editorValue()).toBe('')
  expect(previews()).toBe(0)
  expect(render()).toContain('data-composer-mode="normal"')
})

it('passes an attached file to a mode that accepts files and clears its chip on success', async () => {
  const id = 85
  const stored = new Map<string, string>([
    [
      `ultimate.draft.${id}.files`,
      JSON.stringify([
        {
          id: 'f1',
          name: 'notes.txt',
          size: '1 KB',
          mimeType: 'text/plain',
          path: '/tmp/notes.txt',
        },
      ]),
    ],
  ])
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  })
  const send = vi.fn<ComposerMode['send']>()
  send.mockResolvedValue(undefined)
  const chosen = mode({ id: 'test.files', label: 'Files', order: 10, files: true, send })
  harness.mode = chosen
  show(id)
  fillComposer(id, 'Look')
  composerModes.offer(id, [chosen])
  composerModes.select(id, chosen.id)
  expect(render()).toContain('aria-label="Remove notes.txt"')
  submit()
  await settled(
    () => send.mock.calls.length === 1 && render().includes('data-composer-mode="normal"'),
    'the mode send and Normal mode',
  )
  expect(send.mock.calls[0]?.[0]).toBe(
    'Look\n\nAttached file: `notes.txt` (1 KB, text/plain) at `/tmp/notes.txt`',
  )
  expect(render()).not.toContain('data-ui="file-chip"')
  expect(render()).not.toContain('aria-label="Remove notes.txt"')
  expect(editorValue()).toBe('')
})

it('keeps the mode draft and chosen mode and shows the error when an image upload fails before the mode send', async () => {
  const id = 81
  show(id)
  stubImageReading()
  statefulStorage()
  harness.fetch.mockImplementation(async (url) => {
    if (pathOf(url).endsWith('/images'))
      return Response.json({ error: 'Upload failed' }, { status: 500 })
    return Response.json({ rev: 1 })
  })
  const send = vi.fn<ComposerMode['send']>()
  const chosen = mode({ id: 'test.upload-fail', label: 'Upload fail', order: 10, send })
  harness.mode = chosen
  await attachImages(images(1), 1)
  fillComposer(id, 'Look')
  composerModes.offer(id, [chosen])
  composerModes.select(id, chosen.id)
  submit()
  await settled(() => render().includes('Upload failed'), 'the upload error')
  expect(render()).toContain('Upload failed')
  expect(editorValue()).toBe('Look')
  expect(previews()).toBe(1)
  expect(render()).toContain('data-composer-mode="test.upload-fail"')
  expect(send).not.toHaveBeenCalled()
})

it('keeps the mode draft and uploaded references for a retry after the mode send fails', async () => {
  const id = 82
  show(id)
  stubImageReading()
  statefulStorage()
  const uploads: unknown[] = []
  harness.fetch.mockImplementation(async (url, init) => {
    if (pathOf(url).endsWith('/images')) {
      uploads.push(JSON.parse(init?.body as string))
      return Response.json({ ref: `ref-${uploads.length}` })
    }
    return Response.json({ rev: 1 })
  })
  const send = vi.fn<ComposerMode['send']>()
  send.mockRejectedValueOnce(new Error('Could not send')).mockResolvedValueOnce(undefined)
  const chosen = mode({ id: 'test.retry', label: 'Retry', order: 10, send })
  harness.mode = chosen
  await attachImages(images(2), 2)
  fillComposer(id, 'Look')
  composerModes.offer(id, [chosen])
  composerModes.select(id, chosen.id)
  submit()
  await settled(() => render().includes('Could not send'), 'the mode send error')
  expect(render()).toContain('Could not send')
  expect(editorValue()).toBe('Look')
  expect(previews()).toBe(2)
  expect(render()).toContain('data-composer-mode="test.retry"')
  expect(uploads).toHaveLength(2)
  expect(send).toHaveBeenNthCalledWith(1, 'Look', [{ ref: 'ref-1' }, { ref: 'ref-2' }])

  submit()
  await settled(() => send.mock.calls.length === 2, 'the retried mode send')
  expect(send).toHaveBeenNthCalledWith(2, 'Look', [{ ref: 'ref-1' }, { ref: 'ref-2' }])
  expect(uploads).toHaveLength(2)
})

it('refuses an image draft before a legacy redirect target sends', async () => {
  const id = 83
  harness.redirect = true
  show(id)
  stubImageReading()
  statefulStorage()
  await attachImages(images(1), 1)
  fillComposer(id, 'Look')
  submitRendered()
  await settled(() => render().includes('Images stay here'), 'the redirect refusal')
  expect(render()).toContain('Images stay here: remove them to send elsewhere')
  expect(editorValue()).toBe('Look')
  expect(previews()).toBe(1)
  expect(harness.redirectSend).not.toHaveBeenCalled()
})

it('sends a text-only draft to a legacy redirect target and clears it', async () => {
  const id = 84
  harness.redirect = true
  show(id)
  statefulStorage()
  fillComposer(id, 'Look')
  submitRendered()
  await settled(() => harness.redirectSend.mock.calls.length === 1, 'the redirect send')
  expect(harness.redirectSend).toHaveBeenCalledWith('Look')
  expect(editorValue()).toBe('')
})
