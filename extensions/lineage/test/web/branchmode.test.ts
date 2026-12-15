import { createElement as h } from 'react'
import type { EffectCallback, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ActionError, Api } from '@/sdk/api.ts'
import { createReads } from '@/sdk/reads.ts'
import type { Store } from '@/sdk/store.ts'
import type { ComposerMode } from '@/sdk'
import {
  BranchFolderPicker,
  branchMode,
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
const store = {
  getState: () => ({ connection: { status: 'open' }, requested: coordinator }),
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
vi.mock('@/sdk', async () => ({
  useAction: (await import('@/sdk/hooks.ts')).useAction,
  // The point a contract file declares at load; no test renders it.
  definePoint: (point: string) => ({ point }),
  api: { action: state.action },
  cn: (...classes: string[]) => classes.filter(Boolean).join(' '),
  getState: () => store.getState(),
  useComposerMode: () => state.mode,
  useConversation: () => coordinator,
  useModels: () => undefined,
  useUltimate: () => ({ switchConversation: () => {} }),
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({ useCoordinator: () => ({ id: coordinator }) }))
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
const window = new EventTarget()
let sendFailure: Error | undefined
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
function branch(options: { conversation?: number; dock?: boolean } = {}) {
  const read =
    vi.fn<(mode: ComposerMode | undefined, target: ReturnType<typeof useBranchTarget>) => void>()
  function Probe() {
    const mode = useBranchMode({
      conversation: options.conversation ?? coordinator,
      dock: options.dock ?? false,
    })
    const target = useBranchTarget(coordinator)
    read(mode, target)
    return null
  }
  // These readers consume the shared snapshots but do not need to commit effects for the send test.
  state.nextRef = state.refs.length
  renderToStaticMarkup(h(Probe))
  state.effects.length = 0
  const [mode, target] = read.mock.lastCall!
  return { mode, target }
}
const calls = () => state.action.mock.calls.filter(([ref]) => ref.name === BranchFoldersAction.name)
const settled = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', window)
  state.reads = createReads({ action: state.action } as unknown as Api, store as unknown as Store)
  state.mode = branchMode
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

it('shows the folder names and the project root by default, only in Branch mode with other folders', async () => {
  render()
  await settled()
  const html = render()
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

it('is offered only in @ultimate’s composer, not in a dock or another conversation, with the branch target defaults', async () => {
  expect(branchMode).toBe('lineage.branch')
  render()
  await settled()
  const read =
    vi.fn<(mode: ComposerMode | undefined, target: ReturnType<typeof useBranchTarget>) => void>()
  function Probe() {
    const mode = useBranchMode({ conversation: coordinator, dock: false })
    const target = useBranchTarget(coordinator)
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
  expect(branch({ dock: true }).mode).toBeUndefined()
  expect(branch({ conversation: coordinator + 1 }).mode).toBeUndefined()
})

it('keeps the folder through model changes and a failed send, then clears it on success', async () => {
  render()
  await settled()
  render()
  state.select!(inside.path)
  branch().target!.chooseFamily('fast')
  branch().target!.chooseThinking('low')
  expect(render()).toContain('Branch folder: src')
  sendFailure = new Error('Could not start')
  await expect(branch().mode!.send('draft')).rejects.toThrow('Could not start')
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
  await branch().mode!.send('draft')
  expect(render()).toContain('Branch folder: Project root')
  state.select!(outside.path)
  expect(render()).toContain('Branch folder: /outside/notes')
  state.select!(root.path)
  expect(render()).toContain('Branch folder: Project root')
  await branch().mode!.send('next draft')
  expect(state.action.mock.lastCall?.[1]).not.toHaveProperty('path')
})

it('refreshes when Branch is chosen again and on window focus', async () => {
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
  render()
  await settled()
  render()
  state.select!(outside.path)
  state.error = Object.assign(new Error('folders must be an object'), {
    status: 500,
  } satisfies Partial<ActionError>)
  window.dispatchEvent(new Event('focus'))
  await settled()
  expect(render()).toContain('folders must be an object')
  expect(state.notify).not.toHaveBeenCalled()
  await branch().mode!.send('use the root')
  expect(state.action.mock.lastCall?.[1]).not.toHaveProperty('path')
})
