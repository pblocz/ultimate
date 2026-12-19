/**
 * Editing a task from the Backlog surface, in the browser's own code: the Status and Milestone choices in the detail
 * view and the drag of a card between status columns. The suite has no DOM: it renders the surface to a string and
 * drives the controls the render records, with the columns' bounds supplied as data.
 */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { EditTaskAction } from '../../refs.ts'
import type { Board as BoardData, BoardTask, TaskDetail } from '../../refs.ts'

type Recorded = { type: unknown; props: Record<string, unknown> }
type Notice = { level: string; message: string }
type Call = [unknown, Record<string, unknown>]
type Result = {
  subject: string
  ledger: string
  checkout: string
  branch: string
  commit: string | null
}

const state = vi.hoisted(() => ({
  /** Every element the last render created, in order, so a test can reach the control it reads. */
  records: [] as Recorded[],
  /** Component state and refs, by the place that holds them: a render is the only commit this suite has. */
  slots: new Map<string, unknown>(),
  refs: new Map<string, { current: unknown }>(),
  /** `useExtensionUiState`, as the selected task is kept. */
  ui: new Map<string, unknown>(),
  notify: vi.fn<(notice: Notice) => void>(),
  action: vi.fn<(ref: unknown, args: unknown) => Promise<unknown>>(),
  /** The reads the surface asked to run again, by name. */
  refetched: [] as string[],
  board: undefined as BoardData | undefined,
  task: undefined as TaskDetail | undefined,
}))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const key = holder()
    if (!state.slots.has(key))
      state.slots.set(key, typeof initial === 'function' ? (initial as () => unknown)() : initial)
    return [
      state.slots.get(key),
      (next: unknown) => {
        const previous = state.slots.get(key)
        state.slots.set(
          key,
          typeof next === 'function' ? (next as (value: unknown) => unknown)(previous) : next,
        )
      },
    ]
  },
  useRef: (initial: unknown) => {
    const key = holder()
    let ref = state.refs.get(key)
    if (!ref) {
      ref = { current: initial }
      state.refs.set(key, ref)
    }
    return ref
  },
  useEffect: () => {},
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
}))
/**
 * The component and hook a state belongs to, from the call stack: the two frames above the hook. Keying state by the
 * place that holds it keeps it with its component when another view changes how many hooks render before it.
 */
function holder() {
  const frames = (new Error().stack ?? '')
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at ') && !line.includes('edit.test.ts'))
  return frames.slice(0, 2).join(' ')
}
vi.mock('react/jsx-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-runtime')>()
  const jsx = real.jsx as unknown as (...args: unknown[]) => unknown
  const jsxs = real.jsxs as unknown as (...args: unknown[]) => unknown
  return {
    ...real,
    jsx: (type: unknown, props: unknown, key?: unknown) => {
      record(type, props)
      return jsx(type, props, key)
    },
    jsxs: (type: unknown, props: unknown, key?: unknown) => {
      record(type, props)
      return jsxs(type, props, key)
    },
  }
})
vi.mock('react/jsx-dev-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-dev-runtime')>()
  return {
    ...real,
    jsxDEV: (type: unknown, props: unknown, key: unknown, ...rest: unknown[]) => {
      record(type, props)
      return (real.jsxDEV as unknown as (...args: unknown[]) => unknown)(type, props, key, ...rest)
    },
  }
})
vi.mock('@/sdk/client.ts', () => ({
  store: {
    getState: () => ({ connection: { status: 'open' }, requested: 1 }),
    subscribe: () => () => {},
    notify: state.notify,
  },
}))
vi.mock('@/sdk', async () => ({
  api: { action: state.action },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  Conversation: () => null,
  Dock: ({ children }: { children: ReactNode }) => children,
  Header: ({ children }: { children: ReactNode }) => children,
  StatusLine: () => null,
  defineWebExtension: (extension: unknown) => extension,
  // The point a contract file declares at load; no test renders it.
  definePoint: (point: string) => ({ point }),
  errorMessage: (error: unknown) =>
    error instanceof Error
      ? error.message
      : String((error as { message?: unknown } | undefined)?.message ?? error),
  getState: () => ({ ui: { surface: { id: 'backlog' } }, requested: 1 }),
  // The reads answer at once, so the view has its tasks from the first render; a refetch records its name.
  useAction: (ref: { name: string }) => ({
    data:
      ref.name === 'board'
        ? { state: 'ready', data: state.board }
        : ref.name === 'task' && state.task
          ? { state: 'ready', data: state.task }
          : undefined,
    refetch: () => {
      state.refetched.push(ref.name)
    },
  }),
  useExtensionUiState: (key: string, initial: unknown) => [
    state.ui.has(key) ? state.ui.get(key) : initial,
    (value: unknown) => {
      state.ui.set(key, value)
    },
  ],
  useModels: () => undefined,
  provide: () => undefined,
  useDocOf: () => undefined,
  useUltimate: () => ({ surface: 'backlog', switchConversation: () => {}, showSurface: () => {} }),
}))
vi.mock('@ultimate/ext/workspaces/ui.tsx', () => ({ LandingCardAdditions: {} }))
vi.mock('@ultimate/ext/models/ui.tsx', () => ({
  FamilyDot: () => null,
  familyOf: () => undefined,
  modelIdOf: () => undefined,
  runsOn: () => undefined,
  thinkingOf: () => undefined,
  useFamilies: () => undefined,
}))
vi.mock('@/components/ai/message', () => ({
  MessageResponse: ({ children }: { children: ReactNode }) => children,
}))
// The dialogs of this surface are closed in every render of this suite, and a closed dialog draws nothing.
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: ReactNode }) => (open ? children : null),
  DialogContent: ({ children }: { children: ReactNode }) => h('div', null, children),
  DialogTitle: ({ children }: { children: ReactNode }) => h('h2', null, children),
  DialogDescription: ({ children }: { children: ReactNode }) => h('p', null, children),
}))
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: { children: ReactNode }) => children,
  PopoverTrigger: ({ children }: { children: ReactNode }) => children,
  PopoverContent: () => null,
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

Object.assign(globalThis, {
  document: { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} },
  window: new EventTarget(),
})
const extension = (await import('../../web.tsx')).default
const Surface = extension.surfaces![0].component as () => ReactNode

const relations = { subtasks: 0, dependencies: 0, dependenciesDone: 0 }
/** A board task, with every field a test does not name left empty. */
function made(fields: Partial<BoardTask> & Pick<BoardTask, 'id' | 'status' | 'title'>): BoardTask {
  return {
    type: null,
    priority: null,
    labels: [],
    milestone: null,
    acceptanceCriteriaCompleted: 0,
    acceptanceCriteriaCount: 0,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    relations,
    ...fields,
  }
}

const tasks: BoardTask[] = [
  made({
    id: 'ULT-1',
    title: 'Edit a task from the Backlog board',
    status: 'To refine',
    type: 'feature',
    priority: 'medium',
    labels: ['ui'],
    milestone: 'm-1',
  }),
  made({ id: 'ULT-2', title: 'A task with no milestone', status: 'To refine' }),
  made({ id: 'ULT-3', title: 'A task to drag between columns', status: 'To refine' }),
  made({ id: 'ULT-4', title: 'A task already in To implement', status: 'To implement' }),
  made({ id: 'ULT-5', title: 'A finished task', status: 'Done' }),
]

const board: BoardData = {
  revision: 'r1',
  statuses: ['To refine', 'To implement', 'In progress', 'Done'],
  types: ['bug', 'feature'],
  tasks,
  milestones: [
    { id: 'm-0', title: 'Backlog extension', done: 0, total: 2 },
    { id: 'm-1', title: 'Conversation improvements', done: 0, total: 1 },
  ],
  workflow: { refine: 'To refine', implement: 'To implement', inProgress: 'In progress' },
}

/** The detail view's read of a task of the board. */
function detail(id: string, override: Partial<TaskDetail> = {}): TaskDetail {
  const task = tasks.find((item) => item.id === id) ?? tasks[0]
  return {
    ...task,
    description: 'The description.',
    acceptanceCriteria: [],
    definitionOfDone: [],
    implementationPlan: null,
    implementationNotes: null,
    comments: [],
    finalSummary: null,
    dependencies: [],
    subtasks: [],
    ...override,
  }
}

/** The result a write action resolves with, carrying the commit subject the notice reports. */
function wrote(subject: string, commit = 'abc1234'): Result {
  return { subject, ledger: '/project/backlog', checkout: '/project', branch: 'main', commit }
}

function render() {
  state.records.length = 0
  return renderToStaticMarkup(h(Surface))
}

/** The detail view of a task, as the board opens it. */
function showDetail(id: string, override: Partial<TaskDetail> = {}) {
  state.ui.set('selected', id)
  state.task = detail(id, override)
  return render()
}

function textOf(children: unknown): string {
  if (typeof children === 'string') return children
  if (typeof children === 'number') return String(children)
  if (Array.isArray(children)) return children.map(textOf).join('')
  const element = children as { props?: { children?: unknown } } | null | undefined
  return element?.props ? textOf(element.props.children) : ''
}

/** The one select that carries this `aria-label`, as choosing an option reaches it. */
function select(label: string) {
  const found = state.records.filter(
    (item) => item.type === 'select' && item.props['aria-label'] === label,
  )
  expect(found, `no single select labelled ${label}`).toHaveLength(1)
  return found[0].props as {
    value: string
    disabled?: boolean
    children?: unknown
    onChange: (event: { target: { value: string } }) => void
  }
}

/** The options of a select, in the order it lists them. */
function optionsOf(label: string) {
  const children = select(label).children
  type Element = { props: Record<string, unknown> }
  const flatten = (values: unknown): Element[] =>
    Array.isArray(values)
      ? values.flatMap((value) => flatten(value))
      : values && typeof values === 'object'
        ? [values as Element]
        : []
  return flatten(children).map((child) => ({
    value: String(child.props.value),
    name: textOf(child.props.children),
  }))
}

/** The alerts the last render printed, in order. */
function alerts() {
  return state.records
    .filter((item) => item.type === 'p' && item.props.role === 'alert')
    .map((item) => textOf(item.props.children))
}

const calls = () => state.action.mock.calls as unknown as Call[]
const editCalls = () =>
  calls()
    .filter(([ref]) => ref === EditTaskAction)
    .map(([, args]) => args)
const flush = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(globalThis, { window: new EventTarget() })
  state.slots.clear()
  state.refs.clear()
  state.ui.clear()
  state.refetched.length = 0
  state.board = board
  state.task = undefined
  state.notify.mockClear()
  state.action.mockReset()
})

afterEach(() => {
  state.slots.clear()
  state.refs.clear()
  vi.useRealTimers()
})

it('writes nothing when the chosen status is the recorded one', async () => {
  showDetail('ULT-1')
  select('Status').onChange({ target: { value: 'To refine' } })
  await flush()
  expect(state.action).not.toHaveBeenCalled()
})

it('draws the detail view while its reads are missing', () => {
  state.board = undefined
  state.ui.set('selected', 'ULT-1')
  state.task = undefined
  expect(render()).toContain('Task details will appear here.')
})

it('shows a card milestone the ledger no longer lists as a missing reference', () => {
  state.board = {
    ...board,
    tasks: [
      made({ id: 'ULT-9', title: 'Orphan milestone task', status: 'To refine', milestone: 'm-9' }),
      made({ id: 'ULT-10', title: 'Listed milestone task', status: 'To refine', milestone: 'm-0' }),
    ],
  }
  const html = render()
  expect(html).toContain('title="Milestone m-9 is not in the ledger"')
  const label = (text: string) =>
    state.records.find((item) => item.type === 'span' && textOf(item.props.children) === text)
  expect(String(label('m-9')?.props.className)).toContain('wrap-anywhere')
  expect(String(label('m-9')?.props.className)).toContain('decoration-dashed')
  // The card whose milestone the ledger lists shows the plain reference style.
  expect(String(label('Backlog extension')?.props.className)).not.toContain('decoration-dashed')
})

it('offers the task status and its missing milestone when the board read is absent', () => {
  state.board = undefined
  state.ui.set('selected', 'ULT-1')
  state.task = detail('ULT-1')
  render()
  expect(optionsOf('Status')).toEqual([{ value: 'To refine', name: 'To refine' }])
  expect(select('Status').value).toBe('To refine')
  expect(optionsOf('Milestone')).toEqual([
    { value: '', name: 'None' },
    { value: 'm-1', name: 'm-1' },
  ])
  expect(select('Milestone').value).toBe('m-1')
})

it('shows the board statuses as the Status choice, with the task status chosen', () => {
  showDetail('ULT-1')
  expect(select('Status').value).toBe('To refine')
  expect(optionsOf('Status')).toEqual([
    { value: 'To refine', name: 'To refine' },
    { value: 'To implement', name: 'To implement' },
    { value: 'In progress', name: 'In progress' },
    { value: 'Done', name: 'Done' },
  ])
})

it('writes a chosen status at once, reads the board again and shows the commit subject', async () => {
  state.action.mockResolvedValueOnce(wrote('Ledger: edit ULT-1 - status Done'))
  showDetail('ULT-1')
  select('Status').onChange({ target: { value: 'Done' } })
  render()
  expect(select('Status').disabled).toBe(true)
  // Both choices wait while one write runs, so a second choice cannot race the first.
  expect(select('Milestone').disabled).toBe(true)
  await flush()
  render()
  expect(select('Status').disabled).toBe(false)
  expect(select('Milestone').disabled).toBe(false)
  expect(editCalls()).toEqual([{ id: 'ULT-1', status: 'Done' }])
  expect(state.refetched).toEqual(['board'])
  expect(state.notify).toHaveBeenCalledWith(
    expect.objectContaining({
      level: 'info',
      message: expect.stringContaining('Ledger: edit ULT-1 - status Done'),
    }),
  )
})

it('shows the reason under the header and the recorded values when a change fails', async () => {
  state.action.mockRejectedValueOnce(new Error('boom'))
  showDetail('ULT-1')
  select('Status').onChange({ target: { value: 'Done' } })
  await flush()
  let html = render()
  expect(alerts()).toEqual(['boom'])
  expect(html.indexOf('role="alert"')).toBeGreaterThan(-1)
  expect(html.indexOf('role="alert"')).toBeLessThan(html.indexOf('Description'))
  expect(select('Status').value).toBe('To refine')
  state.action.mockRejectedValueOnce(new Error('boom'))
  select('Milestone').onChange({ target: { value: 'm-0' } })
  await flush()
  html = render()
  expect(alerts()).toEqual(['boom', 'boom'])
  expect(html.indexOf('role="alert"')).toBeLessThan(html.indexOf('Description'))
  expect(select('Milestone').value).toBe('m-1')
  expect(select('Status').value).toBe('To refine')
  expect(editCalls()).toEqual([
    { id: 'ULT-1', status: 'Done' },
    { id: 'ULT-1', milestone: 'm-0' },
  ])
})

it('offers None then the board milestones with their IDs and titles, with the task milestone chosen', () => {
  showDetail('ULT-1')
  expect(select('Milestone').value).toBe('m-1')
  expect(optionsOf('Milestone')).toEqual([
    { value: '', name: 'None' },
    { value: 'm-0', name: 'm-0 Backlog extension' },
    { value: 'm-1', name: 'm-1 Conversation improvements' },
  ])
  showDetail('ULT-2')
  expect(select('Milestone').value).toBe('')
  expect(optionsOf('Milestone')).toEqual([
    { value: '', name: 'None' },
    { value: 'm-0', name: 'm-0 Backlog extension' },
    { value: 'm-1', name: 'm-1 Conversation improvements' },
  ])
  // A milestone the ledger no longer lists stays chosen, so choosing None can clear it.
  showDetail('ULT-1', { milestone: 'm-9' })
  expect(select('Milestone').value).toBe('m-9')
  expect(optionsOf('Milestone')).toEqual([
    { value: '', name: 'None' },
    { value: 'm-9', name: 'm-9' },
    { value: 'm-0', name: 'm-0 Backlog extension' },
    { value: 'm-1', name: 'm-1 Conversation improvements' },
  ])
})

it('writes a chosen milestone and clears it with None, reading the board after each and showing each subject', async () => {
  state.action.mockResolvedValueOnce(wrote('Ledger: edit ULT-1 - milestone', 'c1'))
  state.action.mockResolvedValueOnce(wrote('Ledger: edit ULT-1 - milestone', 'c2'))
  showDetail('ULT-1')
  select('Milestone').onChange({ target: { value: 'm-0' } })
  await flush()
  expect(editCalls()).toEqual([{ id: 'ULT-1', milestone: 'm-0' }])
  expect(state.refetched).toEqual(['board'])
  expect(state.notify).toHaveBeenCalledTimes(1)
  expect(state.notify).toHaveBeenLastCalledWith(
    expect.objectContaining({
      level: 'info',
      message: expect.stringContaining('Ledger: edit ULT-1 - milestone'),
    }),
  )
  // The board read carries the task's new milestone, and the choice shows it.
  showDetail('ULT-1', { milestone: 'm-0' })
  expect(select('Milestone').value).toBe('m-0')
  select('Milestone').onChange({ target: { value: '' } })
  await flush()
  expect(editCalls()).toEqual([
    { id: 'ULT-1', milestone: 'm-0' },
    { id: 'ULT-1', milestone: null },
  ])
  expect(state.refetched).toEqual(['board', 'board'])
  expect(state.notify).toHaveBeenCalledTimes(2)
  expect(state.notify).toHaveBeenLastCalledWith(
    expect.objectContaining({
      level: 'info',
      message: expect.stringContaining('Ledger: edit ULT-1 - milestone'),
    }),
  )
})

/** A measured rectangle of a column, as the browser reports it. */
type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number }
const box = (left: number, right: number): Rect => ({
  left,
  top: 0,
  right,
  bottom: 400,
  width: right - left,
  height: 400,
})

/** The rectangles of the four columns, as the board lays them out at the wide layout. */
const bounds: Record<string, Rect> = {
  'To refine': box(0, 200),
  'To implement': box(210, 410),
  'In progress': box(420, 620),
  Done: box(630, 830),
}

/**
 * Supply each rendered column its bounds, as the browser measures the column element. A `null` rectangle unregisters
 * the column, as an unmounted element does, and no entry leaves the column without a measured element.
 */
function mountColumns(
  rects: Record<string, Rect | null | undefined> = bounds,
  statuses: string[] = board.statuses,
) {
  for (const status of statuses) {
    const found = state.records.filter(
      (item) => item.type === 'section' && item.props['data-status'] === status,
    )
    expect(found, `no single column for ${status}`).toHaveLength(1)
    const ref = found[0].props.ref
    expect(typeof ref, `no bounds ref on ${status}`).toBe('function')
    const rect = rects[status]
    ;(ref as (element: unknown) => void)(
      rect === null || rect === undefined
        ? null
        : { getBoundingClientRect: () => rect },
    )
  }
}

/** Dispatch a pointer event on the window, where the drag listens for it, and report whether it prevented default. */
function pointer(
  type: 'pointermove' | 'pointerup' | 'pointercancel',
  x: number,
  y: number,
  pointerId = 1,
) {
  let prevented = false
  const event = new Event(type)
  Object.assign(event, {
    clientX: x,
    clientY: y,
    button: 0,
    pointerId,
    preventDefault: () => {
      prevented = true
    },
  })
  window.dispatchEvent(event)
  return prevented
}

/** Press a card at a point, as a finger or a mouse does when it starts a drag. */
function press(
  id: string,
  x: number,
  y: number,
  options: { button?: number; pointerId?: number } = {},
) {
  const found = state.records.filter((item) => item.props['data-open-task'] === id)
  expect(found, `no single card for ${id}`).toHaveLength(1)
  const onPointerDown = found[0].props.onPointerDown as ((event: unknown) => void) | undefined
  expect(typeof onPointerDown, `card ${id} does not start a drag`).toBe('function')
  onPointerDown!({
    button: options.button ?? 0,
    clientX: x,
    clientY: y,
    pointerId: options.pointerId ?? 1,
    preventDefault: () => {},
  })
}

/** The one wrapper of a card on screen. */
function cardOf(id: string) {
  return state.records.find((item) => item.props['data-card'] === id)
}

/** The one column section of a status. */
function columnOf(status: string) {
  return state.records.find(
    (item) => item.type === 'section' && item.props['data-status'] === status,
  )
}

it('writes the status of the column a dragged card drops on and ignores a release on its own column or outside', async () => {
  state.action.mockResolvedValueOnce(wrote('Ledger: edit ULT-3 - status To implement'))
  const start = render()
  expect(start).not.toContain('Drop to move')
  // The card classes the drag draws change keep their base look.
  expect(String(cardOf('ULT-2')?.props.className)).toContain('group/card')
  expect(
    String(
      state.records.find((item) => item.props['data-open-task'] === 'ULT-2')?.props.className,
    ),
  ).toContain('block w-full')
  expect(String(columnOf('To refine')?.props.className)).toContain('rounded-lg')
  mountColumns()
  press('ULT-3', 100, 100)
  expect(pointer('pointermove', 300, 150)).toBe(true)
  const mid = render()
  expect(mid.match(/Drop to move/g)).toHaveLength(1)
  expect(mid).toContain('Drop to move to To implement')
  expect(String(cardOf('ULT-3')?.props.className)).toContain('opacity-40')
  expect(String(cardOf('ULT-2')?.props.className)).not.toContain('opacity-40')
  expect(String(columnOf('To implement')?.props.className)).toContain('border-brand')
  expect(String(columnOf('To refine')?.props.className)).toContain('border-border/70')
  const ghost = state.records.find((item) => item.props['data-drag-card'] === 'ULT-3')
  expect(ghost?.props.style).toEqual({ left: 310, top: 160 })
  expect(String(ghost?.props.className)).toContain('rotate-2')
  expect(String(ghost?.props.className)).toContain('shadow-xl')
  pointer('pointerup', 300, 150)
  await flush()
  expect(editCalls()).toEqual([{ id: 'ULT-3', status: 'To implement' }])
  expect(state.refetched).toEqual(['board'])
  expect(state.notify).toHaveBeenCalledWith(
    expect.objectContaining({
      level: 'info',
      message: expect.stringContaining('Ledger: edit ULT-3 - status To implement'),
    }),
  )
  // After the drop the ghost and the hint are gone, and a stray pointer event writes nothing.
  const after = render()
  expect(after).not.toContain('data-drag-card')
  expect(after).not.toContain('Drop to move')
  pointer('pointermove', 300, 150)
  pointer('pointerup', 300, 150)
  await flush()
  expect(editCalls()).toHaveLength(1)
  // The click the browser sends after the drop does not open the task details, and the next click does.
  const card = state.records.find((item) => item.props['data-open-task'] === 'ULT-3')
  ;(card!.props.onClick as () => void)()
  expect(state.ui.get('selected') ?? null).toBeNull()
  ;(card!.props.onClick as () => void)()
  expect(state.ui.get('selected')).toBe('ULT-3')
  state.ui.set('selected', null)
  // The listeners of the finished drag left the window: a stray cancel does not suppress the next click.
  pointer('pointercancel', 300, 150)
  render()
  const next = state.records.find((item) => item.props['data-open-task'] === 'ULT-3')
  ;(next!.props.onClick as () => void)()
  expect(state.ui.get('selected')).toBe('ULT-3')
  state.ui.set('selected', null)
  // Releasing a dragged card on its own column writes nothing.
  render()
  mountColumns()
  press('ULT-3', 100, 100)
  pointer('pointermove', 60, 80)
  pointer('pointerup', 60, 80)
  await flush()
  expect(editCalls()).toHaveLength(1)
  // Releasing a dragged card outside every column writes nothing either.
  for (const [x, y] of [
    [900, 150],
    [300, 500],
    [900, 500],
    [300, -10],
  ]) {
    render()
    mountColumns()
    press('ULT-3', 100, 100)
    pointer('pointermove', x, y)
    pointer('pointerup', x, y)
    await flush()
  }
  expect(editCalls()).toHaveLength(1)
  expect(state.refetched).toEqual(['board'])
  expect(state.notify).toHaveBeenCalledTimes(1)
  // A press that releases where it started opens the task, even after a drag that never sent a click.
  render()
  mountColumns()
  press('ULT-3', 100, 100)
  pointer('pointerup', 100, 100)
  const current = state.records.find((item) => item.props['data-open-task'] === 'ULT-3')
  ;(current!.props.onClick as () => void)()
  expect(state.ui.get('selected')).toBe('ULT-3')
})

it('drops a card on a column edge, not in a gap, nor on a column without measured bounds', async () => {
  state.action.mockResolvedValue(wrote('Ledger: edit ULT-3 - status To implement'))
  render()
  mountColumns()
  // The gap between To refine and To implement holds no column.
  press('ULT-3', 100, 100)
  pointer('pointermove', 205, 150)
  pointer('pointerup', 205, 150)
  await flush()
  expect(editCalls()).toEqual([])
  // The top-left and bottom-right corners of To implement are inside it.
  press('ULT-3', 100, 100)
  pointer('pointermove', 210, 0)
  pointer('pointerup', 210, 0)
  await flush()
  expect(editCalls()).toHaveLength(1)
  press('ULT-3', 100, 100)
  pointer('pointermove', 410, 400)
  pointer('pointerup', 410, 400)
  await flush()
  expect(editCalls()).toHaveLength(2)
  // A returned column with no width takes no drop.
  render()
  mountColumns({ ...bounds, 'To implement': { ...box(210, 410), right: 210, width: 0 } })
  press('ULT-3', 100, 100)
  pointer('pointermove', 210, 150)
  pointer('pointerup', 210, 150)
  await flush()
  expect(editCalls()).toHaveLength(2)
  // A column with no height takes no drop either.
  render()
  mountColumns({ ...bounds, 'To implement': { ...box(210, 410), bottom: 0, height: 0 } })
  press('ULT-3', 100, 100)
  pointer('pointermove', 300, 0)
  pointer('pointerup', 300, 0)
  await flush()
  expect(editCalls()).toHaveLength(2)
  // A column with no measured element takes no drop either.
  render()
  mountColumns({ ...bounds, 'To implement': null })
  press('ULT-3', 100, 100)
  pointer('pointermove', 300, 150)
  pointer('pointerup', 300, 150)
  await flush()
  expect(editCalls()).toHaveLength(2)
})

it('offers no drag on the phone layout, where one column is shown', () => {
  render()
  mountColumns({ 'To refine': bounds['To refine'] }, ['To refine'])
  press('ULT-3', 100, 100)
  pointer('pointermove', 150, 150)
  expect(render()).not.toContain('data-drag-card')
  pointer('pointerup', 150, 150)
  expect(editCalls()).toEqual([])
})

it('drags cards on a board with two status columns', async () => {
  state.board = {
    ...board,
    statuses: ['To refine', 'To implement'],
    tasks: tasks.filter(
      (task) => task.status === 'To refine' || task.status === 'To implement',
    ),
  }
  state.action.mockResolvedValueOnce(wrote('Ledger: edit ULT-3 - status To implement'))
  render()
  mountColumns(
    { 'To refine': bounds['To refine'], 'To implement': bounds['To implement'] },
    ['To refine', 'To implement'],
  )
  press('ULT-3', 100, 100)
  pointer('pointermove', 300, 150)
  pointer('pointerup', 300, 150)
  await flush()
  expect(editCalls()).toEqual([{ id: 'ULT-3', status: 'To implement' }])
})

it('accepts a drop on a folded column strip and shows no hint there', async () => {
  state.ui.set('folded', ['To implement'])
  state.action.mockResolvedValueOnce(wrote('Ledger: edit ULT-3 - status To implement'))
  render()
  mountColumns()
  press('ULT-3', 100, 100)
  pointer('pointermove', 300, 150)
  const mid = render()
  expect(mid).not.toContain('Drop to move to To implement')
  expect(String(columnOf('To implement')?.props.className)).toContain('border-brand')
  pointer('pointerup', 300, 150)
  await flush()
  expect(editCalls()).toEqual([{ id: 'ULT-3', status: 'To implement' }])
})

it('starts a drag only after the pointer moves past the threshold, and keeps dragging when it returns', async () => {
  render()
  mountColumns()
  press('ULT-3', 100, 100)
  pointer('pointermove', 103, 100)
  expect(render()).not.toContain('data-drag-card')
  pointer('pointerup', 103, 100)
  const card = state.records.find((item) => item.props['data-open-task'] === 'ULT-3')
  ;(card!.props.onClick as () => void)()
  expect(state.ui.get('selected')).toBe('ULT-3')
  state.ui.set('selected', null)
  render()
  mountColumns()
  press('ULT-3', 100, 100)
  pointer('pointermove', 104, 100)
  expect(render()).toContain('data-drag-card')
  pointer('pointermove', 101, 100)
  render()
  const ghost = state.records.find((item) => item.props['data-drag-card'] === 'ULT-3')
  expect(ghost?.props.style).toEqual({ left: 111, top: 110 })
  pointer('pointerup', 101, 100)
  await flush()
  expect(editCalls()).toEqual([])
})

it('follows only the pointer that started the drag', async () => {
  state.action.mockResolvedValueOnce(wrote('Ledger: edit ULT-3 - status To implement'))
  render()
  mountColumns()
  press('ULT-3', 100, 100, { pointerId: 1 })
  pointer('pointermove', 300, 150, 2)
  expect(render()).not.toContain('data-drag-card')
  pointer('pointerup', 300, 150, 2)
  pointer('pointercancel', 300, 150, 2)
  await flush()
  expect(editCalls()).toEqual([])
  expect(render()).not.toContain('data-drag-card')
  pointer('pointermove', 300, 150, 1)
  expect(render()).toContain('data-drag-card')
  pointer('pointerup', 300, 150, 1)
  await flush()
  expect(editCalls()).toEqual([{ id: 'ULT-3', status: 'To implement' }])
})

it('starts no drag from a button other than the primary one', () => {
  render()
  mountColumns()
  press('ULT-3', 100, 100, { button: 2 })
  pointer('pointermove', 300, 150)
  pointer('pointerup', 300, 150)
  expect(render()).not.toContain('data-drag-card')
  expect(editCalls()).toEqual([])
})

it('cancels a drag without writing when the pointer is cancelled', async () => {
  render()
  mountColumns()
  press('ULT-3', 100, 100)
  pointer('pointermove', 300, 150)
  expect(render()).toContain('data-drag-card')
  pointer('pointercancel', 300, 150)
  expect(render()).not.toContain('data-drag-card')
  // The cancelled drag left the window, so a stray move does not bring the ghost back.
  pointer('pointermove', 300, 150)
  expect(render()).not.toContain('data-drag-card')
  // A pointer up after the cancel writes nothing, and the click does not open the task.
  pointer('pointerup', 300, 150)
  await flush()
  expect(editCalls()).toEqual([])
  expect(state.refetched).toEqual([])
  const card = state.records.find((item) => item.props['data-open-task'] === 'ULT-3')
  ;(card!.props.onClick as () => void)()
  expect(state.ui.get('selected') ?? null).toBeNull()
  // The cancel listener left the window too: a second cancel does not suppress the next click.
  pointer('pointercancel', 300, 150)
  render()
  const again = state.records.find((item) => item.props['data-open-task'] === 'ULT-3')
  ;(again!.props.onClick as () => void)()
  expect(state.ui.get('selected')).toBe('ULT-3')
})

it('a press cancelled before it moves still opens the card when clicked', () => {
  render()
  mountColumns()
  press('ULT-3', 100, 100)
  pointer('pointercancel', 100, 100)
  render()
  const card = state.records.find((item) => item.props['data-open-task'] === 'ULT-3')
  ;(card!.props.onClick as () => void)()
  expect(state.ui.get('selected')).toBe('ULT-3')
})

it('shows a failed drag in an error notice and starts no refresh', async () => {
  state.action.mockRejectedValueOnce(new Error('boom'))
  render()
  mountColumns()
  press('ULT-3', 100, 100)
  pointer('pointermove', 300, 150)
  pointer('pointerup', 300, 150)
  await flush()
  expect(state.notify).toHaveBeenCalledWith({ level: 'error', message: 'boom' })
  expect(state.notify).toHaveBeenCalledTimes(1)
  expect(state.refetched).toEqual([])
})
