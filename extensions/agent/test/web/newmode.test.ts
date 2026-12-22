import { createElement as h } from 'react'
import type { EffectCallback } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PinIcon, PlusIcon } from 'lucide-react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ComposerMode, ConversationSummary } from '@/sdk'
import type { FamiliesView } from '@ultimate/ext/models/refs.ts'
import type { ModelTarget } from '@ultimate/ext/models/ui.tsx'
import { composerModes } from '@/app/composer-modes.ts'
import { composerSend } from '@/app/composer-send.ts'

const state = vi.hoisted(() => ({
  requested: undefined as number | undefined,
  shown: undefined as number | undefined,
  conversations: [] as ConversationSummary[],
  standing: undefined as Readonly<Record<string, number>> | null | undefined,
  selectedMode: undefined as string | undefined,
  agent: {} as {
    model?: { provider: string; modelId: string }
    thinkingLevel?: string
  },
  family: null as string | null | undefined,
  families: undefined as FamiliesView | undefined,
  models: undefined as unknown,
  ui: new Map<string, unknown>(),
  effects: [] as EffectCallback[],
  subscribes: [] as ((listener: () => void) => () => void)[],
  action: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  submit: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  create: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  configure: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  switchConversation: vi.fn<(id: number) => void>(),
  calls: [] as string[],
}))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (subscribe: (listener: () => void) => () => void, snapshot: () => unknown) => {
    state.subscribes.push(subscribe)
    return snapshot()
  },
  useEffect: (effect: EffectCallback) => state.effects.push(effect),
}))
vi.mock('../../panel-actions.tsx', () => ({ PanelActions: () => null }))
vi.mock('@ultimate/ext/subagents/ui.tsx', async () => {
  const refs = await import('@ultimate/ext/subagents/refs.ts')
  return { ClearConversationAction: refs.ClearConversationAction, StandingDoc: refs.StandingDoc }
})
vi.mock('@ultimate/ext/models/ui.tsx', async () => {
  const refs = await import('@ultimate/ext/models/refs.ts')
  return {
    FamilyDoc: refs.FamilyDoc,
    ModelTargetPoint: { point: 'models.target' },
  runsOn: (family: { model?: string; follows?: string }) => family.model ?? family.follows,
  thinkingOf: (family: { model?: string; thinking?: string; followsThinking?: string }) =>
    family.thinking ?? (family.model ? undefined : family.followsThinking),
    useFamilies: () => state.families,
  }
})
vi.mock('@/sdk', () => {
  const snapshot = () => ({
    requested: state.requested,
    conversations: state.conversations,
    docsOf: {
      1: state.standing === undefined ? undefined : { 'ultimate.standing-agents': state.standing },
    },
    view: undefined,
    models: state.models,
  })
  const uiState = (key: string, initial: unknown) => {
    if (!state.ui.has(key)) state.ui.set(key, initial)
    const set = (next: unknown) => {
      const previous = state.ui.get(key)
      state.ui.set(
        key,
        typeof next === 'function' ? (next as (value: unknown) => unknown)(previous) : next,
      )
    }
    return [state.ui.get(key), set]
  }
  return {
    api: {
      action: (...args: unknown[]) => state.action(...args),
      submit: (...args: unknown[]) => state.submit(...args),
      createConversation: (...args: unknown[]) => state.create(...args),
      configure: (...args: unknown[]) => state.configure(...args),
    },
    cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
    ComposerModes: { point: 'ultimate.composerModes' },
    Conversation: () => null,
    definePoint: (point: string) => ({ point }),
    defineWebExtension: (facet: unknown) => facet,
    ErrorReport: { point: 'ultimate.errorReport' },
    getConversation: (id?: number) => ({ id: id ?? state.shown, agent: state.agent, loading: false, busy: false }),
    getState: snapshot,
    Header: () => null,
    insertIntoComposer: () => {},
    Panels: () => null,
    provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
    Sidebar: () => null,
    StatusLine: () => null,
    useComposerMode: () => state.selectedMode,
    useConversation: () => ({ id: state.shown, agent: state.agent, loading: false }),
    useConversations: () => state.conversations,
    useDocOf: (conversation: number | undefined, ref: { kind: string }) =>
      ref.kind === 'ultimate.standing-agents'
        ? state.standing
        : ref.kind === 'models.family' && conversation === state.shown
          ? state.family === undefined
            ? undefined
            : { name: state.family }
          : undefined,
    useModels: () => state.models,
    useStore: (select: (value: ReturnType<typeof snapshot>) => unknown) => select(snapshot()),
    useUiState: uiState,
    useUltimate: () => ({ switchConversation: state.switchConversation }),
  }
})

const facet = (await import('../../web.tsx')).default
const modeProvision = facet.provides!.find((item) => item.point === 'ultimate.composerModes')!
const targetProvision = facet.provides!.find((item) => item.point === 'models.target')!
const clearCommand = facet.commands!.find((command) => command.id === 'agent.clear')!
const { ClearConversationAction } = await import('@ultimate/ext/subagents/refs.ts')
const { setTarget, useCurrentModel } = await import('@ultimate/ext/models/state.tsx')
const clearShows = (conversationId: number) => clearCommand.when!({ conversationId } as never)

const chat = (id: number, extra: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Chat ${id}`,
  busy: false,
  ...extra,
})

const familiesFixture = (): FamiliesView => ({
  families: [
    {
      name: 'lead',
      color: 'orange',
      model: 'anthropic/claude-opus-5-5',
      thinking: 'high',
      builtin: false,
    },
    {
      name: 'fast',
      color: 'amber',
      model: 'openai-codex/gpt-6.1-sol',
      thinking: 'low',
      builtin: true,
    },
  ],
  users: [],
  assign: {},
  from: 'recent',
  errors: [],
})

function show(
  conversation: number | undefined,
  conversations: ConversationSummary[],
  options: {
    requested?: number
    standing?: Readonly<Record<string, number>> | null
  } = {},
) {
  state.shown = conversation
  state.conversations = conversations
  state.requested = options.requested ?? conversation
  state.standing = options.standing
}

function flushEffects() {
  for (const effect of state.effects.splice(0)) effect()
}

function modeOf(conversation: number | undefined) {
  let mode: ComposerMode | undefined
  function Probe() {
    mode = modeProvision.use({ conversation, dock: false } as never) as ComposerMode | undefined
    return null
  }
  renderToStaticMarkup(h(Probe))
  flushEffects()
  return mode
}

function targetOf(conversation: number | undefined): ModelTarget | undefined {
  if (!targetProvision) return undefined
  let target: ModelTarget | undefined
  function Probe() {
    target = targetProvision.use(conversation as never) as ModelTarget | undefined
    return null
  }
  renderToStaticMarkup(h(Probe))
  flushEffects()
  return target
}

function toggle(conversation: number) {
  const mode = modeOf(conversation)!
  mode.control?.key?.toggle?.()
}

const controlHtml = (mode: ComposerMode | undefined) =>
  renderToStaticMarkup(h('div', null, mode?.control?.content))

const pins = () => ((state.ui.get('ext.conversations.pinned') as number[] | undefined) ?? [])

beforeEach(() => {
  state.ui.clear()
  state.action.mockReset()
  state.submit.mockReset()
  state.create.mockReset()
  state.configure.mockReset()
  state.switchConversation.mockReset()
  state.calls.length = 0
  state.effects.length = 0
  state.subscribes.length = 0
  state.shown = undefined
  state.agent = {}
  state.family = undefined
  state.families = undefined
  state.models = undefined
  state.selectedMode = undefined
  setTarget(40, undefined)
  setTarget(41, undefined)
  setTarget(50, undefined)
})

it('offers New on a chat and a current standing agent, before Thread, and nowhere else', () => {
  show(40, [chat(40)])
  const ordinary = modeOf(40)
  expect(ordinary?.id).toBe('agent.new')
  expect(ordinary?.label).toBe('New')
  expect(ordinary?.order).toBeLessThan(10)
  expect(ordinary?.placeholder).toBe('Write a first message, or press ↵ to start empty…')
  expect(ordinary?.hint).toBe('starts a new conversation')
  expect(clearShows(40)).toBe(true)

  show(50, [chat(50, { label: 'agent' })], { standing: { '@ultimate': 50 } })
  const standing = modeOf(50)
  expect(standing?.id).toBe('agent.new')
  expect(standing?.order).toBeLessThan(10)
  expect(clearShows(50)).toBe(true)

  show(51, [chat(51, { label: 'agent' })], { standing: undefined })
  expect(modeOf(51)?.id).toBe('agent.new')
  expect(clearShows(51)).toBe(true)

  show(52, [chat(52, { label: 'agent' })], { standing: null })
  expect(modeOf(52)).toBeUndefined()
  expect(clearShows(52)).toBe(false)

  show(60, [chat(60, { label: 'coordinator', branchOf: { conversationId: 50, at: 1 } })], {
    standing: { '@ultimate': 50 },
  })
  expect(modeOf(60)).toBeUndefined()
  expect(clearShows(60)).toBe(false)

  show(70, [chat(70, { label: 'thread', branchOf: { conversationId: 50, at: 2 } })])
  expect(modeOf(70)).toBeUndefined()

  show(1, [chat(1)])
  expect(modeOf(1)).toBeUndefined()

  show(80, [chat(80, { label: 'agent' }), chat(81, { label: 'agent' })], {
    standing: { '@ultimate': 81 },
  })
  expect(modeOf(80)).toBeUndefined()
  expect(clearShows(80)).toBe(false)

  // Not the shown conversation, not in the list, under a parent, or owned by a task.
  show(40, [chat(40)], { requested: 41 })
  expect(modeOf(40)).toBeUndefined()
  expect(clearShows(40)).toBe(false)
  show(45, [chat(46)])
  expect(modeOf(45)).toBeUndefined()
  expect(clearShows(45)).toBe(false)
  show(47, [chat(47, { parentConversationId: 50 })])
  expect(modeOf(47)).toBeUndefined()
  expect(clearShows(47)).toBe(false)
  show(48, [chat(48, { ownerTaskId: 7 })])
  expect(modeOf(48)).toBeUndefined()
  expect(clearShows(48)).toBe(false)
  expect(modeOf(undefined)).toBeUndefined()
})

it('offers the pin toggle off by default wherever New is offered, with a tooltip that names Alt+P', () => {
  show(40, [chat(40)])
  const ordinary = modeOf(40)
  expect(controlHtml(ordinary)).toContain('aria-checked="false"')
  expect(controlHtml(ordinary)).toContain('Alt+P')
  expect(controlHtml(ordinary)).toContain('bg-muted/60')
  expect(controlHtml(ordinary)).toContain('flex h-5 cursor-pointer')
  expect(ordinary?.control?.key).toMatchObject({ code: 'KeyP', altKey: true })

  show(50, [chat(50, { label: 'agent' })], { standing: { '@ultimate': 50 } })
  const standing = modeOf(50)
  expect(controlHtml(standing)).toContain('aria-checked="false"')
  expect(controlHtml(standing)).toContain('Alt+P')
})

it('notifies pin listeners only when the pin state changes', () => {
  show(40, [chat(40)])
  state.selectedMode = 'agent.new'
  toggle(40)
  const listener = vi.fn<() => void>()
  state.subscribes.length = 0
  modeOf(40)
  const stops = state.subscribes.splice(0).map((subscribe) => subscribe(listener))
  targetOf(40)?.chooseFamily(undefined)
  expect(listener).not.toHaveBeenCalled()
  toggle(40)
  expect(listener).toHaveBeenCalledTimes(1)
  for (const stop of stops) stop()
  toggle(40)
  expect(listener).toHaveBeenCalledTimes(1)
  toggle(40)
})

it('clears the current conversation, submits the draft to the fresh one, and opens it', async () => {
  show(40, [chat(40)])
  const mode = modeOf(40)!
  state.action.mockImplementation(async () => {
    state.calls.push('clear')
    return 99
  })
  state.submit.mockImplementation(async () => {
    state.calls.push('submit')
    return { rev: 1 }
  })
  state.switchConversation.mockImplementation(() => {
    state.calls.push('switch')
  })
  await mode.send('Review the ledger layout', [])
  expect(state.action).toHaveBeenCalledWith(
    ClearConversationAction,
    { id: 40 },
    { conversationId: 40 },
  )
  expect(state.submit).toHaveBeenCalledWith('Review the ledger layout', undefined, 99)
  expect(state.switchConversation).toHaveBeenCalledWith(99)
  expect(state.calls).toEqual(['clear', 'submit', 'switch'])
})

it('does not open the fresh conversation when the user moved away while it cleared', async () => {
  show(40, [chat(40), chat(77)])
  const mode = modeOf(40)!
  state.action.mockImplementation(async () => {
    state.requested = 77
    return 99
  })
  await mode.send('Review the ledger layout', [])
  expect(state.submit).toHaveBeenCalledWith('Review the ledger layout', undefined, 99)
  expect(state.switchConversation).not.toHaveBeenCalled()
})

it('submits the text with uploaded image references to the fresh conversation and keeps the three-argument call without images', async () => {
  show(40, [chat(40)])
  const mode = modeOf(40)!
  const reset = () => {
    state.action.mockClear()
    state.submit.mockClear()
    state.switchConversation.mockClear()
    state.calls.length = 0
    state.action.mockImplementation(async () => {
      state.calls.push('clear')
      return 99
    })
    state.submit.mockImplementation(async () => {
      state.calls.push('submit')
      return { rev: 1 }
    })
    state.switchConversation.mockImplementation(() => {
      state.calls.push('switch')
    })
  }

  reset()
  await mode.send('Review it', [{ ref: 'r1' }])
  expect(state.submit).toHaveBeenCalledWith('Review it', undefined, 99, [{ ref: 'r1' }])
  expect(state.calls).toEqual(['clear', 'submit', 'switch'])

  reset()
  await mode.send('', [{ ref: 'r1' }])
  expect(state.submit).toHaveBeenCalledWith('', undefined, 99, [{ ref: 'r1' }])
  expect(state.calls).toEqual(['clear', 'submit', 'switch'])

  reset()
  await mode.send('Review it', [])
  expect(state.submit.mock.calls[0]).toEqual(['Review it', undefined, 99])
  expect(state.calls).toEqual(['clear', 'submit', 'switch'])
})

it('keeps an empty New Send enabled from a cold start and blocks a New draft without a usable model', () => {
  show(40, [chat(40)])
  const mode = modeOf(40)!
  const modelBlocked = 'No model yet: ⌘K → Log in'

  const cold = composerSend({
    mode,
    target: true,
    empty: true,
    loading: false,
    busy: false,
    modelBlocked,
  })
  expect(cold.shown).toBe(true)
  expect(cold.enabled).toBe(true)
  expect(cold.label).toBe('Start a new conversation')
  expect(cold.title).toBe('Start a new conversation')
  expect(cold.blocked).toBeUndefined()

  const busy = composerSend({
    mode,
    target: true,
    empty: true,
    loading: false,
    busy: true,
    modelBlocked,
  })
  expect(busy.shown).toBe(true)
  expect(busy.enabled).toBe(true)
  expect(busy.label).toBe('Start a new conversation')
  expect(busy.title).toBe('Start a new conversation')

  const draft = composerSend({
    mode,
    target: true,
    empty: false,
    loading: false,
    busy: false,
    modelBlocked,
  })
  expect(draft.enabled).toBe(false)
  expect(draft.blocked).toBe(modelBlocked)
})

it('sends an empty New draft through Clear conversation only and opens the fresh conversation in Normal', async () => {
  show(40, [chat(40)])
  const mode = modeOf(40)!
  composerModes.offer(40, [mode])
  composerModes.select(40, mode.id)
  expect(composerModes.view(40).selected).toBe(mode.id)

  state.action.mockImplementation(async () => {
    state.calls.push('clear')
    return 99
  })
  state.switchConversation.mockImplementation(() => {
    state.calls.push('switch')
  })
  await mode.send('', [])
  expect(state.action).toHaveBeenCalledWith(
    ClearConversationAction,
    { id: 40 },
    { conversationId: 40 },
  )
  expect(state.submit).not.toHaveBeenCalled()
  expect(state.switchConversation).toHaveBeenCalledWith(99)
  expect(state.calls).toEqual(['clear', 'switch'])
  expect(composerModes.view(99).selected).toBeUndefined()
  expect(composerModes.view(99).mode).toBeUndefined()
})

it('rejects with the clear error and stays on the shown conversation when Clear conversation fails', async () => {
  show(40, [chat(40)])
  const mode = modeOf(40)!
  const failure = new Error('Could not clear the conversation')
  state.action.mockRejectedValue(failure)
  await expect(mode.send('Review the ledger layout', [])).rejects.toBe(failure)
  expect(state.submit).not.toHaveBeenCalled()
  expect(state.switchConversation).not.toHaveBeenCalled()
})

it('creates, pins, sends to and opens a pinned ordinary chat as the newest pin on a standing agent, never clearing it', async () => {
  show(50, [chat(50, { label: 'agent' })], { standing: { '@ultimate': 50 } })
  state.agent = { model: { provider: 'faux', modelId: 'model-a' }, thinkingLevel: 'high' }
  state.family = null
  state.selectedMode = 'agent.new'
  toggle(50)
  const mode = modeOf(50)!
  state.create.mockResolvedValue({ id: 99 })
  state.submit.mockResolvedValue({ rev: 1 })
  await mode.send('Review the ledger layout', [{ ref: 'r1' }])

  expect(state.create).toHaveBeenCalledTimes(1)
  expect(state.create.mock.calls[0]?.[0]).not.toHaveProperty('definition')
  expect(state.action).not.toHaveBeenCalled()
  expect(pins()).toEqual([99])
  expect(state.submit).toHaveBeenCalledWith(
    'Review the ledger layout',
    undefined,
    99,
    [{ ref: 'r1' }],
  )
  expect(state.switchConversation).toHaveBeenCalledWith(99)
})

it('does not open the pinned chat when the user moved away while it was created', async () => {
  show(40, [chat(40), chat(77)])
  state.agent = { model: { provider: 'faux', modelId: 'model-a' }, thinkingLevel: 'high' }
  state.family = null
  state.selectedMode = 'agent.new'
  toggle(40)
  const mode = modeOf(40)!
  state.create.mockImplementation(async () => {
    state.requested = 77
    return { id: 99 }
  })
  state.submit.mockResolvedValue({ rev: 1 })
  await mode.send('Hi', [])
  expect(state.create).toHaveBeenCalledTimes(1)
  expect(pins()).toEqual([99])
  expect(state.submit).toHaveBeenCalledWith('Hi', undefined, 99)
  expect(state.switchConversation).not.toHaveBeenCalled()
})

it('creates, pins and opens an empty pinned chat and submits nothing on an empty Send', async () => {
  show(40, [chat(40)])
  state.agent = { model: { provider: 'faux', modelId: 'model-a' }, thinkingLevel: 'high' }
  state.family = null
  state.selectedMode = 'agent.new'
  toggle(40)
  const mode = modeOf(40)!
  state.create.mockResolvedValue({ id: 99 })
  await mode.send('', [])
  expect(state.create).toHaveBeenCalledTimes(1)
  expect(state.submit).not.toHaveBeenCalled()
  expect(pins()).toEqual([99])
  expect(state.switchConversation).toHaveBeenCalledWith(99)
})

it('takes the pinned path on an ordinary chat and leaves the source chat unchanged', async () => {
  show(40, [chat(40)])
  state.agent = { model: { provider: 'faux', modelId: 'base' }, thinkingLevel: 'medium' }
  state.family = null
  state.selectedMode = 'agent.new'
  toggle(40)
  const mode = modeOf(40)!
  state.create.mockResolvedValue({ id: 99 })
  state.submit.mockResolvedValue({ rev: 1 })
  await mode.send('Hi', [])

  expect(state.create).toHaveBeenCalledTimes(1)
  expect(state.create.mock.calls[0]?.[0]).toEqual({
    model: { provider: 'faux', modelId: 'base' },
    thinkingLevel: 'medium',
  })
  expect(state.create.mock.calls[0]?.[0]).not.toHaveProperty('definition')
  expect(pins()).toEqual([99])
  expect(state.submit).toHaveBeenCalledWith('Hi', undefined, 99)
  expect(state.switchConversation).toHaveBeenCalledWith(99)
  expect(state.action).not.toHaveBeenCalled()
  expect(state.configure).not.toHaveBeenCalled()
})

it('starts the new chat on the chosen family and thinking level', async () => {
  state.families = familiesFixture()
  show(40, [chat(40)])
  state.agent = { model: { provider: 'faux', modelId: 'base' }, thinkingLevel: 'high' }
  state.family = 'lead'
  state.selectedMode = 'agent.new'
  toggle(40)
  targetOf(40)?.chooseFamily('fast')
  expect(state.configure).not.toHaveBeenCalled()
  state.create.mockResolvedValue({ id: 99 })
  state.submit.mockResolvedValue({ rev: 1 })
  await modeOf(40)!.send('Hi', [])
  expect(state.create.mock.calls[0]?.[0]).toEqual({ preset: 'fast', thinkingLevel: 'low' })
})

it('shows the chosen family and its thinking level on the model target', () => {
  state.families = familiesFixture()
  show(40, [chat(40)])
  state.agent = { model: { provider: 'faux', modelId: 'base' }, thinkingLevel: 'high' }
  state.family = 'lead'
  state.selectedMode = 'agent.new'
  toggle(40)
  targetOf(40)?.chooseFamily('fast')
  expect(state.configure).not.toHaveBeenCalled()
  expect(targetOf(40)).toMatchObject({
    family: 'fast',
    ref: { provider: 'openai-codex', modelId: 'gpt-6.1-sol' },
    thinking: 'low',
  })
  toggle(40)
})

it('starts the new chat on the source model and thinking level when no family is named', async () => {
  show(41, [chat(41)])
  state.agent = { model: { provider: 'faux', modelId: 'other' }, thinkingLevel: 'medium' }
  state.family = null
  state.selectedMode = 'agent.new'
  toggle(41)
  state.create.mockResolvedValue({ id: 100 })
  state.submit.mockResolvedValue({ rev: 1 })
  await modeOf(41)!.send('Hello', [])
  expect(state.create.mock.calls[0]?.[0]).toEqual({
    model: { provider: 'faux', modelId: 'other' },
    thinkingLevel: 'medium',
  })
})

it('provides a model target for the new pinned chat while the toggle is on, and a change configures nothing', () => {
  show(40, [chat(40)])
  state.agent = { model: { provider: 'faux', modelId: 'base' }, thinkingLevel: 'high' }
  state.family = 'lead'
  state.families = familiesFixture()

  expect(targetOf(40)).toBeUndefined()
  state.selectedMode = 'agent.new'
  expect(targetOf(40)).toBeUndefined()
  toggle(40)
  const target = targetOf(40)!
  expect(target).toMatchObject({
    label: 'the new pinned chat',
    defaultLabel: expect.stringContaining('conversation'),
    family: 'lead',
    ref: { provider: 'faux', modelId: 'base' },
    thinking: 'high',
  })

  setTarget(40, target)
  const read = vi.fn<(current: ReturnType<typeof useCurrentModel>) => void>()
  function Controls() {
    read(useCurrentModel())
    return null
  }
  renderToStaticMarkup(h(Controls))
  const current = read.mock.lastCall![0]
  expect(current.family).toBe('lead')
  expect(current.thinking).toBe('high')
  expect(current.ref).toEqual({ provider: 'faux', modelId: 'base' })
  expect(current.override?.label).toBe('the new pinned chat')

  current.override!.chooseThinking('low')
  expect(state.configure).not.toHaveBeenCalled()
  const next = targetOf(40)!
  expect(next.thinking).toBe('low')
  setTarget(40, next)
  renderToStaticMarkup(h(Controls))
  expect(read.mock.lastCall![0].thinking).toBe('low')
  expect(state.configure).not.toHaveBeenCalled()
  expect(modeOf(40)?.control?.key).toMatchObject({ code: 'KeyP', altKey: true })
  toggle(40)
})

it('starts the target at the shown conversation when no family is recorded, and at the chosen family when families load later', () => {
  show(40, [chat(40)])
  state.agent = { model: { provider: 'faux', modelId: 'base' }, thinkingLevel: 'high' }
  state.selectedMode = 'agent.new'
  toggle(40)
  const base = targetOf(40)
  expect(base).toMatchObject({
    family: null,
    ref: { provider: 'faux', modelId: 'base' },
    thinking: 'high',
  })
  expect(targetOf(undefined)).toBeUndefined()

  base!.chooseFamily('fast')
  expect(targetOf(40)).toMatchObject({
    family: 'fast',
    ref: { provider: 'faux', modelId: 'base' },
    thinking: 'high',
  })

  state.selectedMode = 'other'
  expect(targetOf(40)).toBeUndefined()
  state.selectedMode = undefined
  expect(targetOf(40)).toBeUndefined()
  state.selectedMode = 'agent.new'
  expect(targetOf(40)).toBeDefined()
  toggle(40)
})

it('falls back to the shown model and thinking for a chosen family without a model or thinking', () => {
  state.families = {
    families: [{ name: 'bare', color: 'slate', builtin: true }],
    users: [],
    assign: {},
    from: 'recent',
    errors: [],
  }
  show(41, [chat(41)])
  state.agent = { model: { provider: 'faux', modelId: 'base' }, thinkingLevel: 'medium' }
  state.selectedMode = 'agent.new'
  toggle(41)
  targetOf(41)?.chooseFamily('bare')
  expect(targetOf(41)).toMatchObject({
    family: 'bare',
    ref: { provider: 'faux', modelId: 'base' },
    thinking: 'medium',
  })
  toggle(41)
})

it('changes the hint, placeholder and empty-send label and icon with the pin toggle', () => {
  show(40, [chat(40)])
  state.selectedMode = 'agent.new'
  const off = modeOf(40)!
  expect(off.hint).toBe('starts a new conversation')
  expect(off.placeholder).toBe('Write a first message, or press ↵ to start empty…')
  expect(off.emptySend).toEqual({ label: 'Start a new conversation', icon: PlusIcon })
  toggle(40)
  const on = modeOf(40)!
  expect(on.hint).toBe('starts a pinned conversation')
  expect(on.placeholder).toBe(
    'Write a first message, or press ↵ to start an empty pinned conversation…',
  )
  expect(on.emptySend).toEqual({ label: 'Start a pinned conversation', icon: PinIcon })
  expect(controlHtml(on)).toContain('aria-checked="true"')
  expect(controlHtml(on)).toContain('bg-background text-brand shadow-xs ring-1 ring-brand/40')
  toggle(40)
})

it('turns the pin toggle off after a successful Send', async () => {
  show(40, [chat(40)])
  state.agent = { model: { provider: 'faux', modelId: 'base' }, thinkingLevel: 'high' }
  state.family = null
  state.selectedMode = 'agent.new'
  toggle(40)
  const before = modeOf(40)!.hint
  state.create.mockResolvedValue({ id: 99 })
  state.submit.mockResolvedValue({ rev: 1 })
  await modeOf(40)!.send('Hi', [])
  const after = modeOf(40)!.hint
  expect([before, after]).toEqual([
    'starts a pinned conversation',
    'starts a new conversation',
  ])
  expect(controlHtml(modeOf(40))).toContain('aria-checked="false"')
  expect(targetOf(40)).toBeUndefined()
})

it('turns the pin toggle off when the user leaves New', () => {
  show(40, [chat(40)])
  state.agent = { model: { provider: 'faux', modelId: 'base' }, thinkingLevel: 'high' }
  state.family = null
  state.selectedMode = 'agent.new'
  toggle(40)
  const before = modeOf(40)!.hint
  state.selectedMode = undefined
  modeOf(40)
  state.selectedMode = 'agent.new'
  const after = modeOf(40)!.hint
  expect([before, after]).toEqual([
    'starts a pinned conversation',
    'starts a new conversation',
  ])
})

it('keeps the pin toggle on and writes no pin when creating the pinned chat fails', async () => {
  show(40, [chat(40)])
  state.agent = { model: { provider: 'faux', modelId: 'base' }, thinkingLevel: 'high' }
  state.family = null
  state.selectedMode = 'agent.new'
  toggle(40)
  state.create.mockRejectedValueOnce(new Error('Could not create the conversation'))
  await expect(modeOf(40)!.send('Keep me', [])).rejects.toThrow(
    'Could not create the conversation',
  )
  expect(pins()).toEqual([])
  expect(modeOf(40)!.hint).toBe('starts a pinned conversation')
  expect(state.switchConversation).not.toHaveBeenCalled()
  toggle(40)
})

it('keeps the pin toggle on with the created chat pinned when the submit fails', async () => {
  show(40, [chat(40)])
  state.agent = { model: { provider: 'faux', modelId: 'base' }, thinkingLevel: 'high' }
  state.family = null
  state.selectedMode = 'agent.new'
  toggle(40)
  state.create.mockResolvedValue({ id: 99 })
  state.submit.mockRejectedValueOnce(new Error('Could not send the message'))
  await expect(modeOf(40)!.send('Keep me', [])).rejects.toThrow('Could not send the message')
  expect(pins()).toEqual([99])
  expect(modeOf(40)!.hint).toBe('starts a pinned conversation')
  expect(state.switchConversation).not.toHaveBeenCalled()
  toggle(40)
})

it('clears the conversation when the pin toggle is turned on and off again before Send', async () => {
  show(40, [chat(40)])
  state.selectedMode = 'agent.new'
  toggle(40)
  expect(modeOf(40)!.hint).toBe('starts a pinned conversation')
  toggle(40)
  expect(modeOf(40)!.hint).toBe('starts a new conversation')
  state.action.mockResolvedValue(99)
  await modeOf(40)!.send('Hello', [])
  expect(state.action).toHaveBeenCalledWith(
    ClearConversationAction,
    { id: 40 },
    { conversationId: 40 },
  )
  expect(state.create).not.toHaveBeenCalled()
})
