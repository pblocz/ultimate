import { createElement as h } from 'react'
import type { EffectCallback, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ActionError, Api } from '@/sdk/api.ts'
import { createReads } from '@/sdk/reads.ts'
import type { Store } from '@/sdk/store.ts'
import type { ComposerMode } from '@/sdk'
import { DefinitionsAction } from '@ultimate/ext/subagents/refs.ts'
import type { Definition } from '@ultimate/ext/subagents/refs.ts'
import {
  BranchFolderPicker,
  branchMode,
  hasBranchTool,
  useBranchMode,
  useBranchTarget,
} from '../../branchmode.tsx'
import {
  BranchDefaultsAction,
  BranchFoldersAction,
  StartBranchAction,
} from '@ultimate/ext/lineage/ui.tsx'

const state = vi.hoisted(() => ({
  mode: undefined as string | undefined,
  shown: 3,
  standing: undefined as Record<string, number> | null | undefined,
  profiles: {} as Record<number, { definition?: string }>,
  definitions: [] as {
    name: string
    tools?: string[]
    deferredTools?: string[]
    addTools?: string[]
    denyTools?: string[]
  }[],
  definitionsError: undefined as Error | undefined,
  definitionsPending: false,
  folderList: [] as { path: string; name: string }[],
  defaults: undefined as
    | {
        family: string | null
        model?: { provider: string; modelId: string }
        thinkingLevel?: string
        error?: string
      }
    | undefined,
  error: undefined as Error | undefined,
  select: undefined as ((path: string) => void) | undefined,
  action: vi.fn<Api['action']>(),
  notify: vi.fn<Store['notify']>(),
  reads: undefined as ReturnType<typeof createReads> | undefined,
  effects: [] as EffectCallback[],
  releases: [] as (() => void)[],
  refs: [] as { current: unknown }[],
  nextRef: 0,
}))
const coordinator = 3
const helper = 7
const chat = 9
const store = {
  getState: () => ({ connection: { status: 'open' }, requested: state.shown }),
  subscribe: () => () => {},
  notify: state.notify,
}

// Server rendering has no commit phase. Run the real action hook's effects explicitly and retain its refs across renders.
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
  useEffect: (effect: EffectCallback) => state.effects.push(effect),
  useRef: (initial: unknown) => (state.refs[state.nextRef++] ??= { current: initial }),
}))
vi.mock('@/sdk/client.ts', () => ({
  store: { getState: () => store.getState(), subscribe: () => store.subscribe() },
  reads: {
    get: (...args: Parameters<ReturnType<typeof createReads>['get']>) => state.reads!.get(...args),
  },
}))
vi.mock('@/sdk', async () => {
  const hooks = await import('@/sdk/hooks.ts')
  const subagents = await import('@ultimate/ext/subagents/refs.ts')
  return {
    useAction: hooks.useAction,
    // The point a contract file declares at load; no test renders it.
    definePoint: (point: string) => ({ point }),
    api: { action: state.action },
    cn: (...classes: string[]) => classes.filter(Boolean).join(' '),
    getState: () => store.getState(),
    useComposerMode: () => state.mode,
    useConversation: () => state.shown,
    useDocOf: (conversation: number | undefined, ref: { kind: string }) =>
      ref.kind === subagents.StandingDoc.kind
        ? state.standing
        : ref.kind === subagents.ProfileDoc.kind && conversation !== undefined
          ? state.profiles[conversation]
          : undefined,
    useModels: () => undefined,
    useUltimate: () => ({ switchConversation: () => {} }),
  }
})
vi.mock('@ultimate/ext/subagents/ui.tsx', async () => {
  const subagents = await import('@ultimate/ext/subagents/refs.ts')
  return {
    DefinitionsAction: subagents.DefinitionsAction,
    ProfileDoc: subagents.ProfileDoc,
    StandingDoc: subagents.StandingDoc,
  }
})
// Supply the menu content to server rendering. The preview verifies the real trigger and menu.
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => children,
  DropdownMenuContent: ({ children }: { children: ReactNode }) => children,
  DropdownMenuTrigger: ({ children }: { children: ReactNode }) => children,
  DropdownMenuLabel: ({ children }: { children: ReactNode }) => h('div', null, children),
  DropdownMenuRadioGroup: ({
    children,
    value,
    onValueChange,
  }: {
    children: ReactNode
    value: string
    onValueChange: (path: string) => void
  }) => {
    state.select = onValueChange
    return h('div', { 'data-value': value }, children)
  },
  DropdownMenuRadioItem: ({ children, value }: { children: ReactNode; value: string }) =>
    h('div', { 'data-path': value }, children),
}))

const root = { path: '/project', name: 'Project root' }
const inside = { path: '/project/src', name: 'src' }
const outside = { path: '/outside/notes', name: '/outside/notes' }
let window = new EventTarget()
let sendFailure: Error | undefined
function settled() {
  return vi.advanceTimersByTimeAsync(0)
}
async function showPicker(mode = state.mode) {
  render(mode)
  await settled()
  render(mode)
  await settled()
  return render(mode)
}
function render(mode = state.mode) {
  state.mode = mode
  state.select = undefined
  state.nextRef = 0
  for (const release of state.releases.splice(0)) release()
  const html = renderToStaticMarkup(h(BranchFolderPicker))
  for (const effect of state.effects.splice(0)) {
    const release = effect()
    if (release) state.releases.push(release)
  }
  return html
}
function resetReads() {
  for (const release of state.releases.splice(0)) release()
  state.effects.length = 0
  state.refs.length = 0
  state.nextRef = 0
  state.reads = createReads({ action: state.action } as unknown as Api, store as unknown as Store)
}
async function offer(options: { conversation?: number; dock?: boolean } = {}) {
  const conversation = options.conversation ?? state.shown
  const read =
    vi.fn<(mode: ComposerMode | undefined, target: ReturnType<typeof useBranchTarget>) => void>()
  function Probe() {
    const mode = useBranchMode({ conversation, dock: options.dock ?? false })
    const target = useBranchTarget(conversation)
    read(mode, target)
    return null
  }
  const pass = () => {
    state.nextRef = state.refs.length
    renderToStaticMarkup(h(Probe))
  }
  pass()
  for (const effect of state.effects.splice(0)) {
    const release = effect()
    if (release) state.releases.push(release)
  }
  await settled()
  pass()
  state.effects.length = 0
  const [mode, target] = read.mock.lastCall!
  return { mode, target }
}
const calls = () => state.action.mock.calls.filter(([ref]) => ref.name === BranchFoldersAction.name)
const definitionsCalls = () =>
  state.action.mock.calls.filter(([ref]) => ref.name === DefinitionsAction.name)

beforeEach(() => {
  vi.useFakeTimers()
  window = new EventTarget()
  vi.stubGlobal('window', window)
  state.reads = createReads({ action: state.action } as unknown as Api, store as unknown as Store)
  state.mode = branchMode
  state.shown = coordinator
  state.standing = { ultimate: coordinator }
  state.profiles = { [coordinator]: { definition: 'ultimate' } }
  state.definitions = [{ name: 'ultimate', deferredTools: ['branch'] }]
  state.definitionsError = undefined
  state.definitionsPending = false
  state.folderList = [root, inside, outside]
  state.defaults = {
    family: 'lead',
    model: { provider: 'faux', modelId: 'faux-2' },
    thinkingLevel: 'high',
  }
  state.error = undefined
  sendFailure = undefined
  state.notify.mockClear()
  state.action.mockReset()
  state.action.mockImplementation(async (ref) => {
    if (ref.name === DefinitionsAction.name) {
      if (state.definitionsPending) return new Promise<never>(() => {})
      if (state.definitionsError) throw state.definitionsError
      return { definitions: state.definitions }
    }
    if (ref.name === BranchFoldersAction.name) {
      if (state.error) throw state.error
      return state.folderList
    }
    if (ref.name === BranchDefaultsAction.name) return state.defaults
    if (ref.name === StartBranchAction.name) {
      if (sendFailure) throw sendFailure
      return { id: 10 }
    }
    return {}
  })
})
afterEach(() => {
  for (const release of state.releases.splice(0)) release()
  state.refs.length = 0
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('gives a definition the branch tool only when it names branch and does not deny it', () => {
  const definition = (extra: Partial<Definition> = {}): Definition => ({
    name: 'worker',
    description: '',
    path: '/agents/worker.md',
    source: 'builtin',
    ...extra,
  })
  expect(hasBranchTool(definition({ tools: ['branch'] }))).toBe(true)
  expect(hasBranchTool(definition({ deferredTools: ['branch'] }))).toBe(true)
  expect(hasBranchTool(definition({ addTools: ['branch'] }))).toBe(true)
  expect(hasBranchTool(definition({ tools: ['branch'], denyTools: ['branch'] }))).toBe(false)
  expect(hasBranchTool(definition({ denyTools: ['branch'] }))).toBe(false)
  expect(hasBranchTool(definition({ tools: ['read'], deferredTools: ['remember'] }))).toBe(false)
  expect(hasBranchTool(definition())).toBe(false)
})

it('offers Branch mode to a standing agent that is not the coordinator when its definition has branch', async () => {
  state.shown = helper
  state.standing = { ultimate: coordinator, helper }
  state.profiles = {
    [coordinator]: { definition: 'ultimate' },
    [helper]: { definition: 'helper' },
  }
  state.definitions = [
    { name: 'ultimate', deferredTools: ['branch'] },
    { name: 'helper', deferredTools: ['branch'] },
  ]
  const { mode } = await offer({ conversation: helper })
  expect(mode).toMatchObject({ id: 'lineage.branch', label: 'Branch', order: 20 })
})

it('offers no Branch mode to the coordinator when its definition denies branch or does not name it', async () => {
  state.definitions = [{ name: 'ultimate', deferredTools: ['branch'], denyTools: ['branch'] }]
  expect((await offer({ conversation: coordinator })).mode).toBeUndefined()
  resetReads()
  state.definitions = [{ name: 'ultimate', tools: ['read'], deferredTools: ['remember'] }]
  expect((await offer({ conversation: coordinator })).mode).toBeUndefined()
})

it('offers no Branch mode when the standing index is absent', async () => {
  state.shown = helper
  state.standing = undefined
  state.profiles = { [helper]: { definition: 'helper' } }
  state.definitions = [{ name: 'helper', deferredTools: ['branch'] }]
  expect((await offer({ conversation: helper })).mode).toBeUndefined()
})

it('offers no Branch mode when a standing agent has no profile definition', async () => {
  state.shown = helper
  state.standing = { ultimate: coordinator, helper }
  state.profiles = { [helper]: {} }
  state.definitions = [{ name: 'ultimate', deferredTools: ['branch'] }]
  expect((await offer({ conversation: helper })).mode).toBeUndefined()
  resetReads()
  state.profiles = {}
  expect((await offer({ conversation: helper })).mode).toBeUndefined()
})

it('offers no Branch mode while the definitions read has no result or fails', async () => {
  state.standing = { ultimate: coordinator, helper, review: 8 }
  state.profiles = {
    [coordinator]: { definition: 'ultimate' },
    [helper]: { definition: 'helper' },
    8: { definition: 'review' },
  }
  state.definitions = [
    { name: 'helper', deferredTools: ['branch'] },
    { name: 'review', deferredTools: ['branch'] },
  ]
  state.shown = helper
  state.definitionsPending = true
  expect((await offer({ conversation: helper })).mode).toBeUndefined()
  state.shown = 8
  state.definitionsPending = false
  state.definitionsError = new Error('definitions failed')
  expect((await offer({ conversation: 8 })).mode).toBeUndefined()
  expect(definitionsCalls().length).toBeGreaterThan(0)
})

it('does not read definitions for a composer outside the standing agents', async () => {
  state.shown = chat
  state.profiles = { [chat]: { definition: 'helper' } }
  state.definitions = [{ name: 'helper', deferredTools: ['branch'] }]
  render()
  await settled()
  expect(render()).toBe('')
  expect((await offer({ conversation: chat })).mode).toBeUndefined()
  expect(definitionsCalls()).toHaveLength(0)
})

it('shows the folder picker and starts the branch for a standing agent that is not the coordinator', async () => {
  state.shown = helper
  state.standing = { ultimate: coordinator, helper }
  state.profiles = {
    [coordinator]: { definition: 'ultimate' },
    [helper]: { definition: 'helper' },
  }
  state.definitions = [
    { name: 'ultimate', deferredTools: ['branch'] },
    { name: 'helper', deferredTools: ['branch'] },
  ]
  expect(await showPicker()).toContain('Branch folder: Project root')
  const { mode } = await offer({ conversation: helper })
  await mode!.send('draft', [])
  expect(state.action).toHaveBeenLastCalledWith(
    StartBranchAction,
    expect.objectContaining({ text: 'draft', starter: helper }),
    { conversationId: helper },
  )
})

it('keeps Branch mode in @ultimate’s coordinator conversation when its ultimate definition has branch', async () => {
  expect(branchMode).toBe('lineage.branch')
  const { mode, target } = await offer({ conversation: coordinator })
  expect(mode).toMatchObject({ id: 'lineage.branch', label: 'Branch', order: 20 })
  expect(mode!.blocked).toBeUndefined()
  // The model and thinking level come from lineage.branchDefaults, not the conversation’s own.
  expect(target).toMatchObject({
    ref: { provider: 'faux', modelId: 'faux-2' },
    thinking: 'high',
    family: 'lead',
    loading: false,
  })
  expect(
    state.action.mock.calls.some(
      ([ref, args]) =>
        ref.name === BranchDefaultsAction.name &&
        (args as { family?: string; thinkingLevel?: string })?.family === undefined,
    ),
  ).toBe(true)
})

it('offers no Branch mode in a docked composer or to a conversation outside the standing index', async () => {
  state.standing = { ultimate: coordinator, helper }
  state.profiles = {
    [coordinator]: { definition: 'ultimate' },
    [helper]: { definition: 'helper' },
    [chat]: { definition: 'helper' },
  }
  state.definitions = [
    { name: 'ultimate', deferredTools: ['branch'] },
    { name: 'helper', deferredTools: ['branch'] },
  ]
  state.shown = helper
  expect((await offer({ conversation: helper, dock: true })).mode).toBeUndefined()
  state.shown = chat
  expect((await offer({ conversation: chat })).mode).toBeUndefined()
})

it('shows the folder names and the project root by default, only in Branch mode with other folders', async () => {
  const html = await showPicker()
  expect(html).toContain('Branch folder: Project root')
  expect(html).toContain('data-value="/project"')
  expect(html).toContain('>src<')
  expect(html).toContain('>/outside/notes<')
  expect(render('threads')).toBe('')
  state.mode = undefined
  expect(render()).toBe('')
  state.folderList = [root]
  render(branchMode)
  await settled()
  expect(render()).toBe('')
})

it('keeps the folder through model changes and a failed send, then clears it on success', async () => {
  await showPicker()
  state.select!(inside.path)
  ;(await offer()).target!.chooseFamily('fast')
  ;(await offer()).target!.chooseThinking('low')
  expect(render()).toContain('Branch folder: src')
  sendFailure = new Error('Could not start')
  await expect((await offer()).mode!.send('draft', [])).rejects.toThrow('Could not start')
  expect(state.action).toHaveBeenLastCalledWith(
    StartBranchAction,
    {
      text: 'draft',
      starter: coordinator,
      path: inside.path,
      family: 'fast',
      thinkingLevel: 'low',
    },
    { conversationId: coordinator },
  )
  // The composer starts the branch through its one owner.
  expect(state.action.mock.lastCall?.[0]).toMatchObject({
    extension: 'lineage',
    name: 'startBranch',
  })
  expect(render()).toContain('Branch folder: src')
  sendFailure = undefined
  await (await offer()).mode!.send('draft', [])
  expect(render()).toContain('Branch folder: Project root')
  state.select!(outside.path)
  expect(render()).toContain('Branch folder: /outside/notes')
  state.select!(root.path)
  expect(render()).toContain('Branch folder: Project root')
  await (await offer()).mode!.send('next draft', [])
  expect(state.action.mock.lastCall?.[1]).not.toHaveProperty('path')
})

it('refreshes when Branch is chosen again and on window focus', async () => {
  render()
  await settled()
  render()
  await settled()
  expect(calls()).toHaveLength(1)
  render('threads')
  window.dispatchEvent(new Event('focus'))
  await settled()
  expect(calls()).toHaveLength(1)
  render(branchMode)
  await settled()
  expect(calls()).toHaveLength(2)
  window.dispatchEvent(new Event('focus'))
  await settled()
  expect(calls()).toHaveLength(3)
})

it('shows the folder error without a notice and sends to the project root', async () => {
  await showPicker()
  state.select!(outside.path)
  state.error = Object.assign(new Error('folders must be an object'), {
    status: 500,
  } satisfies Partial<ActionError>)
  window.dispatchEvent(new Event('focus'))
  await settled()
  expect(render()).toContain('folders must be an object')
  expect(state.notify).not.toHaveBeenCalled()
  await (await offer()).mode!.send('use the root', [])
  expect(state.action.mock.lastCall?.[1]).not.toHaveProperty('path')
})

it('passes uploaded image references and the branch choices to startBranch, omits images without references, and refuses empty text with images', async () => {
  await showPicker()
  state.select!(inside.path)
  ;(await offer()).target!.chooseFamily('fast')
  ;(await offer()).target!.chooseThinking('low')
  const { mode } = await offer()

  sendFailure = new Error('Write what the branch should do')
  await expect(mode!.send('', [{ ref: 'r1' }])).rejects.toThrow('Write what the branch should do')
  expect(state.action).toHaveBeenLastCalledWith(
    StartBranchAction,
    {
      text: '',
      starter: coordinator,
      path: inside.path,
      family: 'fast',
      thinkingLevel: 'low',
    },
    { conversationId: coordinator, images: [{ ref: 'r1' }] },
  )

  sendFailure = undefined
  await mode!.send('draft', [{ ref: 'r1' }])
  expect(state.action).toHaveBeenLastCalledWith(
    StartBranchAction,
    {
      text: 'draft',
      starter: coordinator,
      path: inside.path,
      family: 'fast',
      thinkingLevel: 'low',
    },
    { conversationId: coordinator, images: [{ ref: 'r1' }] },
  )

  await mode!.send('plain draft', [])
  const [, args, options] = state.action.mock.lastCall!
  expect(args).toMatchObject({ text: 'plain draft', starter: coordinator })
  expect(options).toEqual({ conversationId: coordinator })
  expect(options).not.toHaveProperty('images')
})
