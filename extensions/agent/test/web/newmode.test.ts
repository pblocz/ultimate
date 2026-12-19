import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ComposerMode, ConversationSummary } from '@/sdk'
import { composerModes } from '@/app/composer-modes.ts'
import { composerSend } from '@/app/composer-send.ts'

const state = vi.hoisted(() => ({
  requested: undefined as number | undefined,
  conversations: [] as ConversationSummary[],
  standing: undefined as Readonly<Record<string, number>> | null | undefined,
  action: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  submit: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  switchConversation: vi.fn<(id: number) => void>(),
  calls: [] as string[],
}))

vi.mock('../../panel-actions.tsx', () => ({ PanelActions: () => null }))
vi.mock('@ultimate/ext/subagents/ui.tsx', async () => {
  const refs = await import('@ultimate/ext/subagents/refs.ts')
  return { ClearConversationAction: refs.ClearConversationAction, StandingDoc: refs.StandingDoc }
})
vi.mock('@/sdk', () => {
  const snapshot = () => ({
    requested: state.requested,
    conversations: state.conversations,
    docsOf: {
      1: state.standing === undefined ? undefined : { 'ultimate.standing-agents': state.standing },
    },
    view: undefined,
  })
  return {
    api: {
      action: (...args: unknown[]) => state.action(...args),
      submit: (...args: unknown[]) => state.submit(...args),
    },
    cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
    ComposerModes: { point: 'ultimate.composerModes' },
    Conversation: () => null,
    defineWebExtension: (facet: unknown) => facet,
    ErrorReport: { point: 'ultimate.errorReport' },
    getConversation: () => ({ busy: false }),
    getState: snapshot,
    Header: () => null,
    insertIntoComposer: () => {},
    Panels: () => null,
    provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
    Sidebar: () => null,
    StatusLine: () => null,
    useConversations: () => state.conversations,
    useStore: (select: (value: ReturnType<typeof snapshot>) => unknown) => select(snapshot()),
    useUltimate: () => ({ switchConversation: state.switchConversation }),
  }
})

const facet = (await import('../../web.tsx')).default
const modeProvision = facet.provides!.find((item) => item.point === 'ultimate.composerModes')!
const clearCommand = facet.commands!.find((command) => command.id === 'agent.clear')!
const { ClearConversationAction } = await import('@ultimate/ext/subagents/refs.ts')
const clearShows = (conversationId: number) => clearCommand.when!({ conversationId } as never)

const chat = (id: number, extra: Partial<ConversationSummary> = {}): ConversationSummary => ({
  id,
  label: 'chat',
  title: `Chat ${id}`,
  busy: false,
  ...extra,
})

function show(
  conversation: number | undefined,
  conversations: ConversationSummary[],
  options: {
    requested?: number
    standing?: Readonly<Record<string, number>> | null
  } = {},
) {
  state.conversations = conversations
  state.requested = options.requested ?? conversation
  state.standing = options.standing
}

function modeOf(conversation: number | undefined) {
  let mode: ComposerMode | undefined
  function Probe() {
    mode = modeProvision.use({ conversation, dock: false } as never) as ComposerMode | undefined
    return null
  }
  renderToStaticMarkup(h(Probe))
  return mode
}

beforeEach(() => {
  state.action.mockReset()
  state.submit.mockReset()
  state.switchConversation.mockReset()
  state.calls.length = 0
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
