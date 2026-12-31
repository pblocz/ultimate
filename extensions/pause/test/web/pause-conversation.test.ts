import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { settledState, stateWord } from '@ultimate/lib/message-state.ts'
import { parkedRuns, pausedConversationIds } from '../../parked.ts'
import { ConversationResumeAction, PausedConversationsDoc, StopAllAction } from '../../refs.ts'

const state = vi.hoisted(() => ({
  doc: undefined as Record<string, unknown> | undefined,
  pausedDoc: undefined as
    | { paused?: Record<string, { since: number; tree: number[] }> }
    | undefined,
  pauseState: undefined as Record<string, unknown> | undefined,
  conversationId: undefined as number | undefined,
  shared: undefined as Record<string, unknown> | undefined,
  now: 1_700_000_000_000,
  actions: [] as { ref: unknown; args: unknown }[],
  menuItems: [] as { children?: ReactNode; onSelect?: () => void }[],
  buttons: [] as {
    children?: ReactNode
    onClick?: () => unknown
    props?: Record<string, unknown>
  }[],
}))

vi.mock('@/sdk', () => ({
  api: {
    action: async (ref: unknown, args?: unknown) => {
      state.actions.push({ ref, args })
      return state.pausedDoc
    },
  },
  attention: (renderer: unknown) => renderer,
  Card: ({
    children,
    attention: _attention,
    ...props
  }: { children?: ReactNode } & Record<string, unknown>) =>
    createElement('section', props, children),
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: (error: unknown) => String(error),
  formatDuration: (ms: number) => `${ms}ms`,
  getState: () => ({
    docsOf: {
      1: {
        'pause.state': state.doc,
        'pause.conversations': state.pausedDoc,
      },
    },
    shared: state.shared,
  }),
  ParkedRuns: { point: 'ultimate.parked' },
  provide: (point: { point: string }, use: (input: never) => unknown) => ({
    point: point.point,
    use,
  }),
  useAction: () => ({ data: state.pauseState }),
  useDocOf: (_conversation: number, ref: { kind: string }) =>
    ref.kind === PausedConversationsDoc.kind ? state.pausedDoc : state.doc,
  useNow: () => state.now,
  useTasks: () => undefined,
  useViewport: () => 'desktop',
  useUltimate: () => ({ switchConversation: () => {}, conversationId: state.conversationId }),
}))
vi.mock('@/sdk/client.ts', () => ({ store: { notify: () => {} } }))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  ConversationRef: ({ id }: { id: number }) => createElement('span', null, `#${id}`),
  ConversationRowMenu: { point: 'conversations.row-menu' },
}))
vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    variant: _variant,
    size: _size,
    ...props
  }: { children?: ReactNode; onClick?: () => unknown } & Record<string, unknown>) => {
    state.buttons.push({ children, onClick, props })
    return createElement('button', { ...props, onClick }, children)
  },
}))
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenuItem: ({
    children,
    onSelect,
    ...props
  }: { children?: ReactNode; onSelect?: () => void } & Record<string, unknown>) => {
    state.menuItems.push({ children, onSelect })
    return createElement('button', { ...props, onClick: onSelect }, children)
  },
}))
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: { children?: ReactNode }) => children ?? null,
  PopoverTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
  PopoverContent: ({ children }: { children?: ReactNode }) => createElement('div', null, children),
}))

type Facet = {
  provides: { point: string; use: (input: never) => ReactNode }[]
  slots: {
    'composer.status': ((props: Record<string, never>) => ReactNode)[]
    'composer.actions': { id?: string; component: (props: Record<string, never>) => ReactNode }[]
  }
  commands: {
    id: string
    title: string
    when?: (context: { conversationId?: number }) => boolean
    run: (context: { conversationId?: number }) => unknown
  }[]
}
const facet = async () => (await import('../../web.tsx')).default as unknown as Facet

const paused = (id: number, tree: number[]) => ({
  paused: { [id]: { since: 1_000, tree } },
})

it('offers Stop all and pause in the row menu, and Resume while paused, each calling its action', async () => {
  const F = await facet()
  const rowMenu = F.provides.find((item) => item.point === 'conversations.row-menu')!
  function Probe({ id }: { id: number }) {
    const item = rowMenu.use(id as never) as { top?: ReactNode; items?: ReactNode }
    return createElement('div', null, item.top, item.items)
  }
  state.pausedDoc = undefined
  state.menuItems = []
  state.actions = []
  const running = renderToStaticMarkup(createElement(Probe, { id: 5 }))
  expect(running).toContain('Stop all and pause')
  expect(running).not.toContain('>Resume<')
  state.menuItems.at(-1)!.onSelect!()
  expect(state.actions.at(-1)).toMatchObject({ ref: StopAllAction, args: { id: 5 } })

  state.pausedDoc = paused(5, [5])
  state.menuItems = []
  const pausedRow = renderToStaticMarkup(createElement(Probe, { id: 5 }))
  expect(pausedRow).toContain('Resume')
  expect(pausedRow).not.toContain('Stop all and pause')
  state.menuItems.at(-1)!.onSelect!()
  expect(state.actions.at(-1)).toMatchObject({ ref: ConversationResumeAction, args: { id: 5 } })
})

it('parks paused conversations in the parked set, and says the paused tooltip', () => {
  const doc = paused(7, [7, 8])
  expect([...pausedConversationIds(doc)]).toEqual([7])
  expect([...parkedRuns(undefined, false, doc)]).toEqual([7])
  expect([...parkedRuns(undefined, true, doc)]).toEqual([7])
  expect(settledState.paused.label).toBe('Paused: nothing runs until you resume')
  expect(stateWord('paused')).toBe('paused')
})

it('shows the paused strip with its Resume button on a paused conversation', async () => {
  const F = await facet()
  const Hint = F.slots['composer.status'][0]
  state.doc = undefined
  state.pausedDoc = undefined
  state.conversationId = 5
  state.buttons = []
  expect(renderToStaticMarkup(createElement(Hint, {}))).toBe('')
  state.pausedDoc = paused(5, [5])
  const html = renderToStaticMarkup(createElement(Hint, {}))
  expect(html).toContain('Paused — your message waits until you resume')
  const button = state.buttons.find((item) => item.props?.['data-pause-resume'] === 'strip')!
  expect(button.children).toBeDefined()
  state.actions = []
  await button.onClick!()
  expect(state.actions.at(-1)).toMatchObject({ ref: ConversationResumeAction, args: { id: 5 } })
})

it('puts Resume beside Send on a paused conversation and resumes it', async () => {
  const F = await facet()
  const Resume = F.slots['composer.actions'].find((item) => item.id === 'pause.resume')!.component
  state.pausedDoc = paused(5, [5])
  state.conversationId = 5
  state.buttons = []
  state.actions = []
  const html = renderToStaticMarkup(createElement(Resume, {}))
  expect(html).toContain('Resume')
  expect(html).toContain('data-pause-resume="composer"')
  const button = state.buttons.find((item) => item.props?.['data-pause-resume'] === 'composer')!
  await button.onClick!()
  expect(state.actions.at(-1)).toMatchObject({ ref: ConversationResumeAction, args: { id: 5 } })
  state.pausedDoc = paused(9, [9])
  expect(renderToStaticMarkup(createElement(Resume, {}))).toBe('')
})

it('offers the kill switch in the palette for the shown conversation and the open thread', async () => {
  const F = await facet()
  const conversation = F.commands.find(
    (command) => command.title === 'Stop all and pause conversation',
  )!
  const thread = F.commands.find((command) => command.title === 'Stop all and pause thread')!
  state.pausedDoc = undefined
  state.shared = undefined
  expect(conversation.when!({ conversationId: 5 })).toBe(true)
  expect(conversation.when!({ conversationId: undefined })).toBe(false)
  state.actions = []
  await conversation.run({ conversationId: 5 })
  expect(state.actions.at(-1)).toMatchObject({ ref: StopAllAction, args: { id: 5 } })
  state.pausedDoc = paused(5, [5])
  expect(conversation.when!({ conversationId: 5 })).toBe(false)

  state.pausedDoc = undefined
  expect(thread.when!({})).toBe(false)
  state.shared = { 'ext.threads.open': 9 }
  expect(thread.when!({})).toBe(true)
  state.actions = []
  await thread.run({})
  expect(state.actions.at(-1)).toMatchObject({ ref: StopAllAction, args: { id: 9 } })
  state.pausedDoc = paused(9, [9])
  expect(thread.when!({})).toBe(false)
})
