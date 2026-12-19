/**
 * The board's view of a large ledger, in the browser's own code: the filter row and its count, the six cards a column
 * shows, the counts of the tabs and the headers, and the card with its branch control in the ID row.
 *
 * The suite has no DOM. It renders the surface to a string and drives it as a browser would: the state of each
 * component sits in slots one render fills, and every element a click could reach is recorded as it is created, so its
 * handler can be called. The board read answers at once, since this suite tests the view and not the read layer.
 */
import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Board as BoardData, BoardTask, TaskDetail } from '../../refs.ts'

type Recorded = { type: unknown; props: Record<string, unknown> }

const state = vi.hoisted(() => ({
  /** Every element the last render created, in order, so a test can reach the control it clicks. */
  records: [] as Recorded[],
  /** Component state and refs, by the place that holds them: a render is the only commit this suite has. */
  slots: new Map<string, unknown>(),
  refs: new Map<string, { current: unknown }>(),
  /** `useExtensionUiState`, as the tab keeps it: the chosen tab and the folds outlive a render. */
  ui: new Map<string, unknown>(),
  notify: vi.fn<() => void>(),
  /** The board the surface reads. */
  board: undefined as BoardData | undefined,
  /** The task the detail view reads; no test that does not set it draws the detail body. */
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
    .filter((line) => line.startsWith('at ') && !line.includes('board.test.ts'))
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
    jsxDEV: (type: unknown, props: unknown, key?: unknown, ...rest: unknown[]) => {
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
  api: { action: async () => ({}) },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  Conversation: () => null,
  Dock: ({ children }: { children: ReactNode }) => children,
  Header: ({ children }: { children: ReactNode }) => children,
  StatusLine: () => null,
  defineWebExtension: (extension: unknown) => extension,
  // The point a contract file declares at load; no test renders it.
  definePoint: (point: string) => ({ point }),
  errorMessage: (error: unknown) => String((error as { message?: string })?.message ?? error),
  getState: () => ({ ui: { surface: { id: 'backlog' } }, requested: 1 }),
  // The reads answer at once, so the view has its tasks from the first render.
  useAction: (ref: { name: string }) => ({
    data:
      ref.name === 'board'
        ? { state: 'ready', data: state.board }
        : ref.name === 'task' && state.task
          ? { state: 'ready', data: state.task }
          : undefined,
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
    title: 'Refactor the board filter',
    status: 'To refine',
    type: 'bug',
    priority: 'high',
    labels: ['ui'],
    milestone: 'm-1',
  }),
  made({
    id: 'ULT-2',
    title: 'Add swim lanes to the Backlog board',
    status: 'To refine',
    type: 'enhancement',
    labels: ['ui', 'ledger'],
    milestone: 'm-1',
  }),
  made({
    id: 'ULT-3',
    title: 'Move the ledger skill into the extension',
    status: 'To refine',
    labels: ['backlog'],
    milestone: 'm-1',
  }),
  made({
    id: 'ULT-4',
    title: 'Explore one place for everything unread',
    status: 'To refine',
    labels: ['ui'],
    milestone: 'm-2',
  }),
  made({
    id: 'ULT-5',
    title: 'Preview a file from a conversation',
    status: 'To refine',
    labels: ['feature'],
    milestone: 'm-2',
  }),
  made({ id: 'ULT-6', title: 'Give an extension a better way to list tools', status: 'To refine' }),
  made({
    id: 'ULT-7',
    title: 'Show the diagram controls at the drawing edge',
    status: 'To refine',
    labels: ['ui'],
    milestone: 'm-1',
  }),
  made({
    id: 'ULT-8',
    title: 'Draw long transcripts without a jump',
    status: 'To refine',
    labels: ['ui'],
  }),
  made({
    id: 'ULT-9',
    title: 'Show working or idle for the standing agent',
    status: 'To implement',
    priority: 'high',
    labels: ['sidebar'],
    milestone: 'm-2',
  }),
  made({
    id: 'ULT-10',
    title: 'Mark subtasks and dependencies on a card',
    status: 'In progress',
    labels: ['ui'],
    milestone: 'm-1',
  }),
  made({ id: 'ULT-11', title: 'Record the helper ownership', status: 'Done', milestone: 'm-1' }),
]

const board: BoardData = {
  revision: 'r1',
  statuses: ['To refine', 'To implement', 'In progress', 'Done'],
  types: ['bug', 'feature'],
  tasks,
  milestones: [
    { id: 'm-1', title: 'Backlog extension', done: 0, total: 6 },
    { id: 'm-2', title: 'Conversation improvements', done: 0, total: 3 },
  ],
  workflow: { refine: 'To refine', implement: 'To implement', inProgress: 'In progress' },
}

function render() {
  state.records.length = 0
  return renderToStaticMarkup(h(Surface))
}

function textOf(children: unknown): string {
  if (typeof children === 'string') return children
  if (typeof children === 'number') return String(children)
  if (Array.isArray(children)) return children.map(textOf).join('')
  // The elements a control draws carry their own children, which this render created.
  const element = children as { props?: { children?: unknown } } | null | undefined
  return element?.props ? textOf(element.props.children) : ''
}
/** The one host element that carries this `aria-label`, as a click or a keystroke reaches it. */
function control(label: string) {
  const found = state.records.filter(
    (item) => typeof item.type === 'string' && item.props['aria-label'] === label,
  )
  expect(found, `no single control labelled ${label}`).toHaveLength(1)
  return found[0].props as {
    value?: string
    className?: string
    onChange: (event: { target: { value: string } }) => void
    onKeyDown: (event: { key: string }) => void
  }
}
/** The one button that reads this, which is how the controls without an accessible name are found. */
function button(text: string) {
  const found = state.records.filter(
    (item) => item.type === 'button' && textOf(item.props.children) === text,
  )
  expect(found, `no single button reading ${text}`).toHaveLength(1)
  return found[0].props as { onClick: () => void }
}
/** The cards on screen, by task ID, in the order the board draws them. */
const cards = () =>
  state.records.flatMap((item) =>
    typeof item.props['data-open-task'] === 'string' ? [item.props['data-open-task']] : [],
  )
/** One status column: the number it counts, whatever its cards on screen. */
function column(status: string) {
  const found = state.records.filter(
    (item) => item.type === 'section' && item.props['data-status'] === status,
  )
  expect(found, `no single column for ${status}`).toHaveLength(1)
  return Number(found[0].props['data-count'])
}
/** The status tabs, in the ledger's order, with the tasks each counts and whether it is chosen. */
const tabs = () =>
  state.records.flatMap((item) =>
    item.type === 'button' && item.props.role === 'tab'
      ? [
          {
            status: String(item.props['data-status']),
            count: Number(item.props['data-count']),
            chosen: item.props['aria-selected'] === true,
          },
        ]
      : [],
  )
const field = () => control('Filter tasks')
const milestoneFilter = () => control('Milestone filter')
const sortSelect = () => control('Sort tasks')
/** The options of a select, in the order it lists them. */
function choicesOf(id: string) {
  const found = state.records.filter((item) => item.type === 'select' && item.props.id === id)
  expect(found, `no single select ${id}`).toHaveLength(1)
  type Element = { props: Record<string, unknown> }
  const flatten = (children: unknown): Element[] =>
    Array.isArray(children)
      ? children.flatMap((child) => flatten(child))
      : children && typeof children === 'object'
        ? [children as Element]
        : []
  return flatten(found[0].props.children).map((child) => ({
    value: String(child.props.value),
    name: textOf(child.props.children),
  }))
}
/** Type into the filter field as a person does, and render what the board shows. */
function fillField(text: string) {
  field().onChange({ target: { value: text } })
  return render()
}
/** Choose a milestone, and render what the board shows. */
function chooseMilestone(value: string) {
  milestoneFilter().onChange({ target: { value } })
  return render()
}
/** Choose a sort direction, and render what the board shows. */
function chooseSort(value: string) {
  sortSelect().onChange({ target: { value } })
  return render()
}
/** A board whose task dates differ from the ledger order. */
function datedTasks(): BoardTask[] {
  return [
    made({
      id: 'ULT-1',
      title: 'Old change',
      status: 'To refine',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    }),
    made({
      id: 'ULT-2',
      title: 'New change',
      status: 'To refine',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-05T00:00:00Z',
    }),
    made({
      id: 'ULT-3',
      title: 'Mid change',
      status: 'To refine',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-03T00:00:00Z',
    }),
    made({
      id: 'ULT-4',
      title: 'Older done',
      status: 'Done',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-04T00:00:00Z',
    }),
    made({
      id: 'ULT-5',
      title: 'Newer done',
      status: 'Done',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-06T00:00:00Z',
    }),
  ]
}

beforeEach(() => {
  state.records.length = 0
  state.slots.clear()
  state.refs.clear()
  state.ui.clear()
  state.board = board
  state.task = undefined
  state.notify.mockClear()
})
afterEach(() => {
  state.slots.clear()
  state.refs.clear()
})

it('shows a filter field and a milestone choice above the columns, with the matching tasks against all of them', () => {
  const html = render()
  expect(field().value).toBe('')
  expect(field().value).toBe('')
  expect(milestoneFilter().value).toBe('')
  expect(choicesOf('backlog-filter-milestone')).toEqual([
    { value: '', name: 'All milestones' },
    { value: 'm-1', name: 'Backlog extension' },
    { value: 'm-2', name: 'Conversation improvements' },
    { value: 'none', name: 'No milestone' },
  ])
  expect(html).toContain('11 of 11 tasks')
  expect(fillField('refactor')).toContain('1 of 11 tasks')
})

it('offers a Sort tasks choice after the milestone filter, starting on Newest first', () => {
  const html = render()
  expect(sortSelect().value).toBe('newest')
  expect(String(sortSelect().className)).toContain('w-auto cursor-pointer font-mono')
  expect(choicesOf('backlog-filter-sort')).toEqual([
    { value: 'newest', name: 'Newest first' },
    { value: 'oldest', name: 'Oldest first' },
  ])
  const milestoneAt = html.indexOf('aria-label="Milestone filter"')
  const sortAt = html.indexOf('aria-label="Sort tasks"')
  expect(milestoneAt).toBeGreaterThan(-1)
  expect(sortAt).toBeGreaterThan(milestoneAt)
  expect(sortAt).toBeLessThan(html.indexOf('11 of 11 tasks'))
})

it('lists each column by last change date on a first open, the most recently changed task first', () => {
  state.board = { ...board, tasks: datedTasks() }
  render()
  expect(cards()).toEqual(['ULT-2', 'ULT-3', 'ULT-1', 'ULT-5', 'ULT-4'])
})

it('reverses every column when Oldest first is chosen', () => {
  state.board = { ...board, tasks: datedTasks() }
  render()
  chooseSort('oldest')
  expect(cards()).toEqual(['ULT-1', 'ULT-3', 'ULT-2', 'ULT-4', 'ULT-5'])
})

it('keeps a column that shows all its cards expanded when the sort changes', () => {
  render()
  button('show 2 more').onClick()
  render()
  const refineCards = () => cards().filter((id) => Number(id.split('-')[1]) <= 8)
  expect(refineCards()).toHaveLength(8)
  chooseSort('oldest')
  expect(refineCards()).toHaveLength(8)
  expect(
    state.records.filter(
      (item) => item.type === 'button' && textOf(item.props.children) === 'show 2 more',
    ),
  ).toHaveLength(0)
})

it('sorts a task without a last change date by its creation date', () => {
  state.board = {
    ...board,
    tasks: [
      made({
        id: 'ULT-1',
        title: 'Earlier change',
        status: 'To refine',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-02T00:00:00Z',
      }),
      made({
        id: 'ULT-2',
        title: 'Never changed',
        status: 'To refine',
        createdAt: '2026-01-04T00:00:00Z',
        updatedAt: null,
      }),
      made({
        id: 'ULT-3',
        title: 'Later change',
        status: 'To refine',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-06T00:00:00Z',
      }),
    ],
  }
  render()
  expect(cards()).toEqual(['ULT-3', 'ULT-2', 'ULT-1'])
  chooseSort('oldest')
  expect(cards()).toEqual(['ULT-1', 'ULT-2', 'ULT-3'])
})

it('keeps the chosen sort after the surface closes and opens again', () => {
  state.board = { ...board, tasks: datedTasks() }
  render()
  chooseSort('oldest')
  expect(state.ui.get('sort')).toBe('oldest')
  // Reopen: the component state is new, and the stored UI state of the surface stays.
  state.slots.clear()
  state.refs.clear()
  render()
  expect(sortSelect().value).toBe('oldest')
  expect(cards()).toEqual(['ULT-1', 'ULT-3', 'ULT-2', 'ULT-4', 'ULT-5'])
})

it('applies the filter, the six-card limit and show N more after the chosen order', () => {
  const dates = [
    '2026-01-05T00:00:00Z',
    '2026-01-01T00:00:00Z',
    '2026-01-08T00:00:00Z',
    '2026-01-03T00:00:00Z',
    '2026-01-07T00:00:00Z',
    '2026-01-04T00:00:00Z',
    '2026-01-02T00:00:00Z',
    '2026-01-06T00:00:00Z',
  ]
  state.board = {
    ...board,
    tasks: dates.map((updatedAt, index) =>
      made({
        id: `ULT-${index + 1}`,
        title: `Match ${index + 1}`,
        status: 'To refine',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt,
      }),
    ),
  }
  render()
  fillField('match')
  chooseSort('oldest')
  expect(cards()).toEqual(['ULT-2', 'ULT-7', 'ULT-4', 'ULT-6', 'ULT-1', 'ULT-8'])
  button('show 2 more').onClick()
  render()
  expect(cards()).toEqual([
    'ULT-2',
    'ULT-7',
    'ULT-4',
    'ULT-6',
    'ULT-1',
    'ULT-8',
    'ULT-5',
    'ULT-3',
  ])
})

it('shows only the tasks that hold every word in an ID, a title, a label or a milestone title', () => {
  render()
  expect(cards().slice(0, 6)).toEqual(['ULT-1', 'ULT-2', 'ULT-3', 'ULT-4', 'ULT-5', 'ULT-6'])
  // One word reaches the four places a task carries text.
  fillField('refactor')
  expect(cards()).toEqual(['ULT-1'])
  fillField('ULT-3')
  expect(cards()).toEqual(['ULT-3'])
  fillField('ui')
  expect(cards()).toEqual(['ULT-1', 'ULT-2', 'ULT-4', 'ULT-7', 'ULT-8', 'ULT-10'])
  fillField('conversation')
  expect(cards()).toEqual(['ULT-4', 'ULT-5', 'ULT-9'])
  // Two words must both match, so the second one narrows the board.
  fillField('board filter')
  expect(cards()).toEqual(['ULT-1'])
  // Escape clears the field, and every task is back.
  field().onKeyDown({ key: 'Escape' })
  render()
  expect(field().value).toBe('')
  expect(render()).toContain('11 of 11 tasks')
})

it('offers every milestone and no milestone, and keeps the text when the choice returns to all', () => {
  render()
  expect(chooseMilestone('none')).toBeDefined()
  expect(cards()).toEqual(['ULT-6', 'ULT-8'])
  chooseMilestone('m-2')
  expect(cards()).toEqual(['ULT-4', 'ULT-5', 'ULT-9'])
  // The text stays when the milestone choice goes back to all of them.
  fillField('refactor')
  chooseMilestone('')
  expect(milestoneFilter().value).toBe('')
  expect(field().value).toBe('refactor')
  expect(cards()).toEqual(['ULT-1'])
})

it('shows six cards a column, then the ones it holds back, and counts every matching task', () => {
  render()
  expect(column('To refine')).toBe(8)
  expect(cards().slice(0, 6)).toEqual(['ULT-1', 'ULT-2', 'ULT-3', 'ULT-4', 'ULT-5', 'ULT-6'])
  expect(tabs()).toEqual([
    { status: 'To refine', count: 8, chosen: true },
    { status: 'To implement', count: 1, chosen: false },
    { status: 'In progress', count: 1, chosen: false },
    { status: 'Done', count: 1, chosen: false },
  ])
  button('show 2 more').onClick()
  render()
  expect(cards().filter((id) => Number(id.split('-')[1]) <= 8)).toHaveLength(8)
  expect(column('To refine')).toBe(8)
  // The counts follow the filter, not the cards on screen.
  fillField('conversation')
  expect(column('To refine')).toBe(2)
  expect(tabs().map((tab) => tab.count)).toEqual([2, 1, 0, 0])
  // A filter change returns the column to its first six cards.
  fillField('')
  expect(cards().slice(0, 6)).toEqual(['ULT-1', 'ULT-2', 'ULT-3', 'ULT-4', 'ULT-5', 'ULT-6'])
  expect(
    state.records.filter(
      (item) => item.type === 'button' && textOf(item.props.children) === 'show 2 more',
    ),
  ).toHaveLength(1)
})

it('draws a card as today, with the branch control in its ID row after the priority', () => {
  const html = render()
  const at = html.indexOf('data-open-task="ULT-1"')
  expect(at).toBeGreaterThan(-1)
  // The body of the card ends at its own button, so its parts are inside it, in the order of the mock.
  const body = html.slice(at, html.indexOf('</button>', at))
  expect(body.indexOf('>ULT-1<')).toBeGreaterThan(-1)
  // The type chip precedes the priority, and both follow the ID, as the approved mock draws them.
  expect(body.indexOf('>bug<')).toBeGreaterThan(body.indexOf('>ULT-1<'))
  expect(body.indexOf('>high<')).toBeGreaterThan(body.indexOf('>bug<'))
  expect(body).toContain('Refactor the board filter')
  expect(body).toContain('>ui<')
  expect(body).toContain('0/0')
  expect(body).toContain('Backlog extension')
  // The start control sits after the body, in the same ID row, with a 28 px target.
  const start = html.indexOf('aria-label="Start branch for ULT-1"', at)
  expect(start).toBeGreaterThan(html.indexOf('</button>', at))
  expect(String(control('Start branch for ULT-1').className)).toContain('size-7')
  // A task in a status that starts no branch shows no control.
  expect(
    state.records.filter((item) => item.props['aria-label'] === 'Start branch for ULT-10'),
  ).toHaveLength(0)
})

/** The type chips on screen, by their word, in the order the board draws them. */
const typeChips = () =>
  state.records.flatMap((item) =>
    typeof item.props['data-task-type'] === 'string' ? [item.props['data-task-type']] : [],
  )
/** The one card whose body opens the task details, as a click reaches it. */
function openCard(id: string) {
  const found = state.records.filter((item) => item.props['data-open-task'] === id)
  expect(found, `no single card for ${id}`).toHaveLength(1)
  ;(found[0].props.onClick as () => void)()
}

it('shows a tinted type chip beside the priority, a neutral one for an unmapped type or task, and none without a type', () => {
  state.board = {
    ...board,
    tasks: [
      made({ id: 'ULT-1', title: 'A bug', status: 'To refine', type: 'bug', priority: 'high' }),
      made({ id: 'ULT-2', title: 'A migration', status: 'To refine', type: 'migration' }),
      made({ id: 'ULT-3', title: 'A plain task', status: 'To refine', type: 'task' }),
      made({ id: 'ULT-4', title: 'No type', status: 'To refine' }),
    ],
  }
  render()
  expect(typeChips()).toEqual(['bug', 'migration', 'task'])
  const chip = (word: string) =>
    String(state.records.find((item) => item.props['data-task-type'] === word)?.props.className)
  expect(chip('bug')).toContain('bg-rose-500/10')
  // A type the map does not hold, and `task`, keep the neutral chip of a Medium priority.
  expect(chip('migration')).toContain('border-border/70 text-muted-foreground')
  expect(chip('task')).toContain('border-border/70 text-muted-foreground')
})

it('shows the type chip in the task view header after the status, and none for a task without a type', () => {
  render()
  openCard('ULT-1')
  const html = render()
  expect(html).toContain('Back to board')
  const header = html.slice(html.indexOf('>ULT-1<'), html.indexOf('<h1'))
  expect(header.indexOf('>bug<')).toBeGreaterThan(header.indexOf('>To refine<'))
  expect(header.indexOf('>high<')).toBeGreaterThan(header.indexOf('>bug<'))
  expect(typeChips()).toEqual(['bug'])
  // The task without a type shows no chip in either view.
  state.ui.set('selected', null)
  render()
  openCard('ULT-6')
  render()
  expect(typeChips()).toEqual([])
})

it('prints each comment of a task, in the shape the Backlog CLI returns', () => {
  // The CLI returns one object per comment, with its body, author and time: the detail prints the bodies as text.
  state.task = {
    ...made({ id: 'ULT-1', title: 'Refactor the board filter', status: 'To refine' }),
    description: null,
    acceptanceCriteria: [],
    definitionOfDone: [],
    implementationPlan: null,
    implementationNotes: null,
    comments: [
      {
        index: 1,
        body: 'Landing audit #41 checked 1a2b3c4: passed.\n- Criterion 1: met. Commit a1 ran the test.',
        author: 'landing-audit',
        createdAt: '2026-01-01T00:00:00Z',
      },
      {
        index: 2,
        body: 'Check at phone width.',
        author: 'a person',
        createdAt: '2026-01-02T00:00:00Z',
      },
    ],
    finalSummary: null,
    dependencies: [],
    subtasks: [],
  }
  render()
  openCard('ULT-1')
  const html = render()
  expect(html).toContain('Landing audit #41 checked 1a2b3c4: passed.')
  expect(html).toContain('- Criterion 1: met. Commit a1 ran the test.')
  expect(html).toContain('Check at phone width.')
  expect(html).not.toContain('[object Object]')
})

/** A task detail whose subtasks are the objects the Backlog CLI returns. */
function detailWithSubtasks(subtasks: { id: string; title: string }[]): TaskDetail {
  return {
    ...made({ id: 'ULT-1', title: 'Refactor the board filter', status: 'To refine' }),
    description: null,
    acceptanceCriteria: [],
    definitionOfDone: [],
    implementationPlan: null,
    implementationNotes: null,
    comments: [],
    finalSummary: null,
    dependencies: [],
    subtasks,
  }
}

it('shows each subtask by its ID through the task ID expansion, in one comma-separated line', () => {
  state.task = detailWithSubtasks([
    { id: 'ULT-151.1', title: 'Remove the dead extensions and features' },
    { id: 'ULT-151.2', title: 'Simplify the browser extension to the drive-browser skill' },
    { id: 'ULT-151.3', title: 'Remove unused code, exports and dependencies' },
  ])
  render()
  openCard('ULT-1')
  const html = render()
  expect(html).toContain('Subtasks')
  expect(html).toContain('ULT-151.1, ULT-151.2, ULT-151.3')
  expect(html).not.toContain('[object Object]')
})

it('shows no Subtasks section for a task with no subtasks', () => {
  state.task = detailWithSubtasks([])
  render()
  openCard('ULT-1')
  const html = render()
  expect(html).toContain('Description')
  expect(html).not.toContain('Subtasks')
})
