import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { settledState, stateWord } from '@ultimate/lib/message-state.ts'
import { parkedRuns, pausedConversationIds } from '../../parked.ts'
import {
  ConversationResumeAction,
  PausedConversationsDoc,
  PauseAction,
  PlayAction,
  StopAllAction,
} from '../../refs.ts'

const state = vi.hoisted(() => ({
  doc: undefined as Record<string, unknown> | undefined,
  pausedDoc: undefined as
    | { paused?: Record<string, { since: number; tree: number[] }> }
    | undefined,
  pauseState: undefined as Record<string, unknown> | undefined,
  conversationId: undefined as number | undefined,
  shared: undefined as Record<string, unknown> | undefined,
  viewport: 'desktop' as 'desktop' | 'phone',
  tasks: undefined as unknown,
  docsOf: undefined as Record<string, unknown> | undefined,
  now: 1_700_000_000_000,
  actions: [] as { ref: unknown; args: unknown }[],
  actionFail: false,
  notifies: [] as { level: string; message: string }[],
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
      if (state.actionFail) throw new Error('action failed')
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
    docsOf: state.docsOf ?? {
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
  useTasks: () => state.tasks,
  useViewport: () => state.viewport,
  useUltimate: () => ({ switchConversation: () => {}, conversationId: state.conversationId }),
}))
vi.mock('@/sdk/client.ts', () => ({
  store: { notify: (notice: { level: string; message: string }) => state.notifies.push(notice) },
}))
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
  provides: { point: string; use: (input: never) => unknown }[]
  composer?: (props: { core: ReactNode; dock?: boolean }) => ReactNode
  slots: {
    'composer.status': ((props: Record<string, never>) => ReactNode)[]
    'composer.actions': { id?: string; component: (props: Record<string, never>) => ReactNode }[]
  }
  commands: {
    id: string
    title: string
    group?: string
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
  expect(F.provides.map((item) => item.point)).toEqual([
    'ultimate.parked',
    'conversations.row-menu',
  ])
  expect(F.composer).toEqual(expect.any(Function))
  expect(F.slots['composer.actions']).toMatchObject([{ id: 'pause.resume' }])
  expect(F.commands.map((item) => [item.id, item.title, item.group])).toEqual([
    ['pause.pause', 'Pause: stop starting new work', 'Ultimate'],
    ['pause.play', 'Play: continue paused work', 'Ultimate'],
    ['pause.stop-conversation', 'Stop all and pause conversation', 'Ultimate'],
    ['pause.stop-thread', 'Stop all and pause thread', 'Ultimate'],
  ])
  const rowMenu = F.provides.find((item) => item.point === 'conversations.row-menu')!
  let captured: { top?: ReactNode; items?: ReactNode } = {}
  function Probe({ id }: { id: number }) {
    const item = rowMenu.use(id as never) as { top?: ReactNode; items?: ReactNode }
    captured = item
    return createElement('div', null, item.top, item.items)
  }
  state.pausedDoc = undefined
  state.menuItems = []
  state.actions = []
  state.notifies = []
  state.actionFail = false
  const running = renderToStaticMarkup(createElement(Probe, { id: 5 }))
  expect(running).toContain('Stop all and pause')
  expect(running).not.toContain('>Resume<')
  expect((captured.items as { key?: string }).key).toBe('pause-menu-5')
  state.menuItems.at(-1)!.onSelect!()
  expect(state.actions.at(-1)).toMatchObject({ ref: StopAllAction, args: { id: 5 } })

  state.pausedDoc = paused(5, [5])
  state.menuItems = []
  const pausedRow = renderToStaticMarkup(createElement(Probe, { id: 5 }))
  expect(pausedRow).toContain('Resume')
  expect(pausedRow).not.toContain('Stop all and pause')
  expect((captured.top as { key?: string }).key).toBe('pause-menu-5')
  state.menuItems.at(-1)!.onSelect!()
  expect(state.actions.at(-1)).toMatchObject({ ref: ConversationResumeAction, args: { id: 5 } })

  // A failed action notifies once; the palette hides a paused target.
  const conversation = F.commands.find((item) => item.id === 'pause.stop-conversation')!
  expect(conversation.when!({ conversationId: 5 })).toBe(false)
  state.actionFail = true
  state.menuItems.at(-1)!.onSelect!()
  await Promise.resolve()
  expect(state.notifies).toEqual([{ level: 'error', message: 'Error: action failed' }])
  state.actionFail = false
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

it('notifies when the row menu action fails and parks paused conversations in useParked', async () => {
  const F = await facet()
  const rowMenu = F.provides.find((item) => item.point === 'conversations.row-menu')!
  function RowProbe({ id }: { id: number }) {
    const item = rowMenu.use(id as never) as { top?: ReactNode; items?: ReactNode }
    return createElement('div', null, item.top, item.items)
  }
  state.pausedDoc = undefined
  state.menuItems = []
  state.notifies = []
  state.actionFail = true
  renderToStaticMarkup(createElement(RowProbe, { id: 5 }))
  state.menuItems.at(-1)!.onSelect!()
  await Promise.resolve()
  expect(state.notifies).toEqual([{ level: 'error', message: 'Error: action failed' }])
  state.actionFail = false

  const parked = F.provides.find((item) => item.point === 'ultimate.parked')!
  function ParkedProbe() {
    return createElement(
      'span',
      null,
      [...(parked.use(null as never) as ReadonlySet<number>)].toSorted((a, b) => a - b).join(','),
    )
  }
  state.pausedDoc = paused(5, [5, 8])
  state.doc = undefined
  state.tasks = undefined
  expect(renderToStaticMarkup(createElement(ParkedProbe))).toContain('>5<')
  state.doc = { paused: true }
  state.tasks = {
    tasks: { 1: { conversationId: 6, background: false, state: { status: 'pending' } } },
  }
  const both = renderToStaticMarkup(createElement(ParkedProbe))
  expect(both).toContain('5,6')
})

it('shows the strip on desktop and below the composer on a phone, and the host hint while the host pauses', async () => {
  const F = await facet()
  const Hint = F.slots['composer.status'][0]
  const Wrapper = F.composer!
  state.conversationId = 5
  state.doc = undefined
  state.pausedDoc = paused(5, [5])
  state.viewport = 'desktop'
  expect(renderToStaticMarkup(createElement(Hint, {}))).toContain(
    'Paused — your message waits until you resume',
  )
  state.viewport = 'phone'
  expect(renderToStaticMarkup(createElement(Hint, {}))).toBe('')
  expect(renderToStaticMarkup(createElement(Wrapper, { core: 'core' }))).toContain(
    'Paused — your message waits until you resume',
  )
  expect(renderToStaticMarkup(createElement(Wrapper, { core: 'core', dock: true }))).toContain(
    'data-pause-strip',
  )
  state.pausedDoc = paused(9, [9])
  expect(renderToStaticMarkup(createElement(Wrapper, { core: 'core' }))).toBe('core')
  state.pausedDoc = paused(5, [5])
  state.viewport = 'phone'
  state.conversationId = undefined
  expect(renderToStaticMarkup(createElement(Wrapper, { core: 'core' }))).toBe('core')
  state.viewport = 'desktop'
  state.conversationId = 5
  expect(renderToStaticMarkup(createElement(Wrapper, { core: 'core' }))).toBe('core')
  state.doc = { paused: true }
  state.pausedDoc = undefined
  expect(renderToStaticMarkup(createElement(Hint, {}))).toContain(
    'Paused — your message runs on Play',
  )
  state.viewport = 'phone'
  expect(renderToStaticMarkup(createElement(Hint, {}))).toContain(
    'Paused — your message runs on Play',
  )
  state.conversationId = undefined
  state.viewport = 'desktop'
  const Resume = F.slots['composer.actions'].find((item) => item.id === 'pause.resume')!.component
  state.pausedDoc = paused(5, [5])
  expect(renderToStaticMarkup(createElement(Resume, {}))).toBe('')
})

it('names its palette commands, keeps Pause and Play as before, and hides the thread item without a number', async () => {
  const F = await facet()
  state.actionFail = false
  state.pausedDoc = undefined
  expect(F.commands.map((command) => [command.id, command.group])).toEqual([
    ['pause.pause', 'Ultimate'],
    ['pause.play', 'Ultimate'],
    ['pause.stop-conversation', 'Ultimate'],
    ['pause.stop-thread', 'Ultimate'],
  ])
  const byId = (id: string) => F.commands.find((command) => command.id === id)!
  state.doc = undefined
  expect(byId('pause.pause').when!({})).toBe(true)
  expect(byId('pause.play').when!({})).toBe(false)
  state.actions = []
  await byId('pause.pause').run({})
  expect(state.actions.at(-1)).toMatchObject({ ref: PauseAction })
  state.doc = { paused: true }
  expect(byId('pause.pause').when!({})).toBe(false)
  expect(byId('pause.play').when!({})).toBe(true)
  await byId('pause.play').run({})
  expect(state.actions.at(-1)).toMatchObject({ ref: PlayAction })
  const conversation = byId('pause.stop-conversation')
  expect(conversation.when!({})).toBe(false)
  state.docsOf = {}
  expect(conversation.when!({ conversationId: 5 })).toBe(true)
  state.docsOf = undefined
  expect(conversation.run({})).toBeUndefined()
  const thread = byId('pause.stop-thread')
  state.shared = { 'ext.threads.open': '9' }
  expect(thread.when!({})).toBe(false)
  expect(thread.run({})).toBeUndefined()
})
