/**
 * The Board's Start branch flow, in the browser's own code: the two entry points, the one dialog they open, the folder
 * and model checks it waits for, and the request it sends or refuses to send.
 *
 * The suite has no DOM. It renders the surface to a string and drives it as a browser would: the state of each
 * component sits in slots one render fills, and every element a click could reach is recorded as it is created, so its
 * handler can be called. The dialog's reads go through the real read layer (`createReads`), so a held request is a read
 * that has not settled.
 */
import { createElement as h } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { BrainIcon, CheckIcon, CpuIcon } from 'lucide-react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Api } from '@/sdk/api.ts'
import { createReads } from '@/sdk/reads.ts'
import type { Store } from '@/sdk/store.ts'
import { FamilyDot } from '@ultimate/ext/models/families.tsx'
import type { Board as BoardData, BoardTask, TaskDetail } from '../../refs.ts'

type Recorded = { type: unknown; props: Record<string, unknown> }
type Call = [{ name: string }, Record<string, unknown>]

const state = vi.hoisted(() => ({
  /** Every element the last render created, in order, so a test can reach the control it clicks. */
  records: [] as Recorded[],
  /** The dialogs of the last render: whether each was open, and how it reports a dismissal. */
  dialogs: [] as { open: boolean; dismiss: (open: boolean) => void }[],
  /** The two triggers of the last render, with the click the popover gives each one. */
  triggers: [] as { label: string; onClick: () => void }[],
  /** Component state and refs, by the place that holds them: a render is the only commit this suite has. */
  slots: new Map<string, unknown>(),
  refs: new Map<string, { current: unknown }>(),
  effects: [] as (() => void | (() => void))[],
  releases: [] as (() => void)[],
  /** `useExtensionUiState`, as the tab keeps it: the selected task outlives a render. */
  ui: new Map<string, unknown>(),
  action: vi.fn<Api['action']>(),
  reads: undefined as ReturnType<typeof createReads> | undefined,
  /** The surface on screen: a start that resolves after the user left must not pull them back. */
  surface: 'backlog' as string | undefined,
  switched: [] as number[],
  surfaces: [] as string[],
  models: undefined as
    | {
        models: {
          provider: string
          id: string
          available: boolean
          reasoning: boolean
          thinkingLevels: string[]
        }[]
      }
    | undefined,
  /** The families the page holds: undefined until the models extension has them. */
  families: undefined as
    | { families: { name: string; color: string; model?: string; follows?: string }[] }
    | undefined,
  notify: vi.fn<() => void>(),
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
  useEffect: (effect: () => void | (() => void)) => {
    state.effects.push(effect)
  },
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
    .filter((line) => line.startsWith('at ') && !line.includes('branch-start.test.ts'))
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
  reads: {
    get: (...args: Parameters<ReturnType<typeof createReads>['get']>) => state.reads!.get(...args),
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
      : String((error as { message?: string } | undefined)?.message ?? error),
  getState: () => ({
    ui: { surface: state.surface === undefined ? undefined : { id: state.surface } },
    requested: 1,
  }),
  // The real hook, so the dialog's reads answer like every other read of the page.
  useAction: (await import('@/sdk/hooks.ts')).useAction,
  useExtensionUiState: (key: string, initial: unknown) => [
    state.ui.has(key) ? state.ui.get(key) : initial,
    (value: unknown) => {
      state.ui.set(key, value)
    },
  ],
  useModels: () => state.models,
  // The landing card addition is not part of this flow.
  provide: () => undefined,
  useDocOf: () => undefined,
  useUltimate: () => ({
    surface: state.surface,
    switchConversation: (id: number) => state.switched.push(id),
    showSurface: (id: string) => state.surfaces.push(id),
  }),
}))
vi.mock('@ultimate/ext/workspaces/ui.tsx', () => ({ LandingCardAdditions: {} }))
vi.mock('@ultimate/ext/models/ui.tsx', async () => {
  // The extension's real family pieces, so the list, its order, its titles and its dots stay the models extension's own.
  const families = await import('@ultimate/ext/models/families.tsx')
  // The families reach a page as one shared copy: this case gives the dialog the ones it should offer.
  return {
    FamilyDot: families.FamilyDot,
    familyOf: families.familyOf,
    modelIdOf: families.modelIdOf,
    runsOn: families.runsOn,
    thinkingOf: families.thinkingOf,
    useFamilies: () => state.families,
  }
})
vi.mock('@/components/ai/message', () => ({
  MessageResponse: ({ children }: { children: ReactNode }) => children,
}))
// The lists the two controls open: the popover hands its trigger the click a person gives it, and draws its content
// only while it is open, so a closed list creates no rows.
vi.mock('@/components/ui/popover', async () => {
  const { cloneElement, createContext, createElement, useContext } = await import('react')
  const Shown = createContext<{ open: boolean; set: (next: boolean) => void }>({
    open: false,
    set: () => {},
  })
  return {
    Popover: ({
      open,
      onOpenChange,
      children,
    }: {
      open?: boolean
      onOpenChange?: (open: boolean) => void
      children: ReactNode
    }) =>
      createElement(
        Shown.Provider,
        { value: { open: Boolean(open), set: (next: boolean) => onOpenChange?.(next) } },
        children,
      ),
    PopoverTrigger: ({ children }: { children: ReactElement<Record<string, unknown>> }) => {
      const { open, set } = useContext(Shown)
      const onClick = () => set(!open)
      state.triggers.push({
        label: String(children.props['aria-label']),
        onClick,
      })
      return cloneElement(children, { onClick })
    },
    PopoverContent: ({ children }: { children: ReactNode }) =>
      useContext(Shown).open ? createElement('div', { 'data-popover': '' }, children) : null,
  }
})
// The dialog's portal needs a DOM: render its body where it stands, and keep the dismissal it reports.
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({
    open,
    onOpenChange,
    children,
  }: {
    open: boolean
    onOpenChange: (open: boolean) => void
    children: ReactNode
  }) => {
    state.dialogs.push({ open, dismiss: onOpenChange })
    return open ? children : null
  },
  DialogContent: ({ children }: { children: ReactNode }) =>
    h('div', { 'data-dialog': '' }, children),
  DialogTitle: ({ children }: { children: ReactNode }) => h('h2', null, children),
  DialogDescription: ({ children }: { children: ReactNode }) => h('p', null, children),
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
const refine: BoardTask = {
  id: 'ULT-1',
  title: 'Refine the export button',
  status: 'To refine',
  type: 'enhancement',
  priority: 'high',
  labels: [],
  milestone: null,
  acceptanceCriteriaCompleted: 0,
  acceptanceCriteriaCount: 2,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  relations,
}
const implement: BoardTask = {
  ...refine,
  id: 'ULT-2',
  title: 'Build the export button',
  status: 'To implement',
}
const working: BoardTask = {
  ...refine,
  id: 'ULT-3',
  title: 'Ship the export button',
  status: 'In progress',
}
const closed: BoardTask = {
  ...refine,
  id: 'ULT-4',
  title: 'Close the export button',
  status: 'Done',
}
const board: BoardData = {
  revision: 'r1',
  statuses: ['To refine', 'To implement', 'In progress', 'Done'],
  types: ['bug', 'feature'],
  tasks: [refine, implement, working, closed],
  milestones: [],
  workflow: { refine: 'To refine', implement: 'To implement', inProgress: 'In progress' },
}
const detail = (id: unknown): TaskDetail => ({
  ...(board.tasks.find((task) => task.id === id) ?? refine),
  description: 'The description.',
  acceptanceCriteria: [],
  definitionOfDone: [],
  implementationPlan: null,
  implementationNotes: null,
  comments: [],
  finalSummary: null,
  dependencies: [],
  subtasks: [],
})
const root = { path: '/project', name: 'Project root' }
const src = { path: '/project/src', name: 'src' }
const notes = { path: '/project/notes', name: 'notes' }
const checkout = { ledger: '/project/planning/backlog', checkout: src.path, branch: 'main' }
/** The families the page holds, out of alphabetical order so the list proves the families order: the default one
 * follows Pi's model, and the last one runs no model at all. */
const familyList = {
  families: [
    { name: 'review', color: 'violet', model: 'faux/faux-3', thinking: 'high' },
    { name: 'default', color: 'sky', follows: 'openai/faux-0' },
    { name: 'unused', color: 'amber' },
  ],
}
const levels = ['off', 'minimal', 'low', 'medium', 'high']
const model = (
  fields: Partial<{
    provider: string
    id: string
    available: boolean
    reasoning: boolean
    thinkingLevels: string[]
  }> = {},
) => ({
  provider: 'faux',
  id: 'faux-1',
  available: true,
  reasoning: true,
  thinkingLevels: levels,
  ...fields,
})

/** A request whose answer the test gives when it chooses, so a read stays pending until then. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve: (value: T) => resolve(value) }
}

/** What each read answers; a test replaces one of these to hold it, fail it or change what it says. */
const answers = {
  board: async (): Promise<unknown> => ({ state: 'ready', data: board }),
  task: async (id: unknown): Promise<unknown> => ({ state: 'ready', data: detail(id) }),
  location: async (): Promise<unknown> => checkout,
  branchFolders: async (): Promise<unknown> => [root, src, notes],
  branchDefaults: async (_args?: unknown): Promise<unknown> => ({
    family: 'default',
    model: { provider: 'faux', modelId: 'faux-1' },
  }),
  startBranch: async (): Promise<unknown> => ({ id: 12 }),
}
const calls = () => state.action.mock.calls as unknown as Call[]
const startCalls = () =>
  calls().filter(([ref]) => ref.name === 'startBranch').map(([, args]) => args)

function render() {
  state.records.length = 0
  state.dialogs.length = 0
  state.triggers.length = 0
  const html = renderToStaticMarkup(h(Surface))
  for (const effect of state.effects.splice(0)) {
    const release = effect()
    if (typeof release === 'function') state.releases.push(release)
  }
  return html
}
const settled = () => vi.advanceTimersByTimeAsync(0)
/**
 * A page that has read nothing yet. A read keeps its last answer for two seconds and serves a mounting reader with it,
 * so a test that changes what a read answers asks again on a fresh layer, even a few milliseconds later.
 */
function newReads() {
  state.reads = createReads({ action: state.action } as unknown as Api, {
    getState: () => ({ connection: { status: 'open' }, requested: 1 }),
    subscribe: () => () => {},
    notify: state.notify,
  } as unknown as Store)
}
/** Forget every component's state, as reloading the page does; the tab's own `ui` state stays. */
function remount() {
  state.slots.clear()
  state.refs.clear()
}

function textOf(children: unknown): string {
  if (typeof children === 'string') return children
  if (typeof children === 'number') return String(children)
  if (Array.isArray(children)) return children.map(textOf).join('')
  // The elements a control draws carry their own children, which this render created.
  const element = children as { props?: { children?: unknown } } | null | undefined
  return element?.props ? textOf(element.props.children) : ''
}
/** The one host control that carries this `aria-label`, as a click reaches it. */
function control(label: string) {
  const found = state.records.filter(
    (item) => typeof item.type === 'string' && item.props['aria-label'] === label,
  )
  expect(found, `no single control labelled ${label}`).toHaveLength(1)
  return found[0].props as { onClick: () => void; disabled?: boolean } & Record<string, unknown>
}
/** The elements a control draws, in the order it draws them: a row's check, its dot and its two texts. */
function parts(props: Record<string, unknown>) {
  const flatten = (children: unknown): Recorded[] =>
    Array.isArray(children)
      ? children.flatMap((child) => flatten(child))
      : children && typeof children === 'object'
        ? [children as Recorded]
        : []
  return flatten(props.children)
}
/** The click the popover gives one of the two controls, which is how a person opens its list. */
function trigger(label: string) {
  const found = state.triggers.filter((item) => item.label === label)
  expect(found, `no single trigger labelled ${label}`).toHaveLength(1)
  return found[0].onClick
}
/** Open one of the two lists, then render what the dialog shows with it open. */
function openList(label: string) {
  trigger(label)()
  return render()
}
/** The rows of an open list, by the marker each carries, in the order the list shows them. */
function rows(marker: 'data-family' | 'data-level') {
  return state.records.filter(
    (item) => item.type === 'button' && typeof item.props[marker] === 'string',
  )
}
/** The one button that reads this, which is how the dialog's own controls are named. */
function button(text: string) {
  const found = state.records.filter(
    (item) => item.type === 'button' && textOf(item.props.children) === text,
  )
  expect(found, `no single button reading ${text}`).toHaveLength(1)
  return found[0].props as { onClick: () => void; disabled?: boolean }
}
/** The card of the task whose body opens its details. */
function card(id: string) {
  const found = state.records.filter((item) => item.props['data-open-task'] === id)
  expect(found, `no single card for ${id}`).toHaveLength(1)
  return found[0].props as { onClick: () => void }
}
/** The open dialog, as the browser reports a dismissal of it (Escape, or a click outside). */
function openDialogs() {
  return state.dialogs.filter((dialog) => dialog.open)
}
function select() {
  const found = state.records.filter(
    (item) => item.type === 'select' && item.props.id === 'backlog-start-branch-folder',
  )
  expect(found, 'no folder picker').toHaveLength(1)
  return found[0].props as {
    value: string
    disabled?: boolean
    onChange: (event: { target: { value: string } }) => void
  }
}
/** The Extra instructions text area, as a person reaches it. */
function extra() {
  const found = state.records.filter(
    (item) => item.type === 'textarea' && item.props.id === 'backlog-start-branch-extra',
  )
  expect(found, 'no Extra instructions field').toHaveLength(1)
  return found[0].props as {
    value: string
    rows?: number
    className?: string
    onChange: (event: { target: { value: string } }) => void
  }
}
/** The options of the folder select, as it lists them: a select's children are its options. */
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
const options = () => choicesOf('backlog-start-branch-folder')
const defaultsCalls = () =>
  calls().filter(([ref]) => ref.name === 'branchDefaults').map(([, args]) => args)
/** The dots a family draws, as the background colors the page rendered. */
function dotColors() {
  return state.records
    .filter((item) => item.type === 'span' && item.props['aria-hidden'] === true)
    .map((item) => String((item.props.style as { backgroundColor?: string }).backgroundColor))
}

/** Render, let every read answer, render what the page shows once they have, and let that answer land too. */
async function draw() {
  render()
  await settled()
  const html = render()
  await settled()
  return html
}

/** Open the Start branch dialog of `task` from its card, on a page whose reads have not answered it yet. */
async function openStart(task: string) {
  newReads()
  await draw()
  control(`Start branch for ${task}`).onClick()
  await draw()
}

/**
 * Choose a row of an open list, then let the read its change starts answer and render what the dialog shows: a change
 * renders first, and its read answers after it.
 */
async function choose(label: string, marker: 'data-family' | 'data-level', value: string) {
  openList(label)
  const row = rows(marker).find((item) => item.props[marker] === value)
  expect(row, `no row ${value} in the list of ${label}`).toBeDefined()
  ;(row!.props.onClick as () => void)()
  render()
  await settled()
  return render()
}

beforeEach(() => {
  vi.useFakeTimers()
  for (const release of state.releases.splice(0)) release()
  // Each read layer listens for the window's focus: a fresh window keeps this test's listeners off the next one's.
  Object.assign(globalThis, { window: new EventTarget() })
  state.slots.clear()
  state.refs.clear()
  state.ui.clear()
  state.surface = 'backlog'
  state.switched = []
  state.surfaces = []
  state.models = { models: [model(), model({ id: 'faux-3' })] }
  state.families = familyList
  state.notify.mockClear()
  Object.assign(answers, {
    board: async () => ({ state: 'ready', data: board }),
    task: async (id: unknown) => ({ state: 'ready', data: detail(id) }),
    location: async () => checkout,
    branchFolders: async () => [root, src, notes],
    branchDefaults: async (_args?: unknown) => ({
      family: 'default',
      model: { provider: 'faux', modelId: 'faux-1' },
    }),
    startBranch: async () => ({ id: 12 }),
  })
  state.action.mockReset()
  state.action.mockImplementation(async (ref, args) => {
    const answer = answers[(ref as { name: string }).name as keyof typeof answers]
    if (!answer) throw new Error(`Unexpected call ${(ref as { name: string }).name}`)
    return answer(args)
  })
  newReads()
})
afterEach(() => {
  for (const release of state.releases.splice(0)) release()
  state.slots.clear()
  state.refs.clear()
  vi.useRealTimers()
})

it('offers Start branch on To refine and To implement only, on the card and in the task details', async () => {
  await draw()
  control(`Start branch for ${refine.id}`)
  control(`Start branch for ${implement.id}`)
  // Both allowed statuses offer it in the details too.
  for (const task of [refine, implement]) {
    card(task.id).onClick()
    const html = await draw()
    expect(html).toContain('Back to board')
    control(`Start branch for ${task.id}`)
    state.ui.set('selected', null)
    await draw()
  }
  // A task in In progress or Done has no branch to start: neither view offers one.
  for (const task of [working, closed]) {
    expect(
      state.records.filter((item) => item.props['aria-label'] === `Start branch for ${task.id}`),
    ).toHaveLength(0)
    card(task.id).onClick()
    const html = await draw()
    expect(html).toContain('Back to board')
    expect(
      state.records.filter((item) => item.props['aria-label'] === `Start branch for ${task.id}`),
    ).toHaveLength(0)
    state.ui.set('selected', null)
    await draw()
  }
})

it('opens one dialog from a card and from task details, naming the task and both branch kinds', async () => {
  await openStart(refine.id)
  const fromCard = render()
  expect(fromCard).toContain('Refine the export button')
  expect(fromCard).toContain('refinement branch')
  expect(fromCard).toContain('implementation branch')
  expect(fromCard).toContain('The status the ledger holds decides which branch starts.')
  button('Cancel').onClick()
  render()

  card(implement.id).onClick()
  render()
  expect(render()).toContain('Back to board')
  control(`Start branch for ${implement.id}`).onClick()
  const fromDetails = render()
  expect(fromDetails).toContain('Build the export button')
  expect(fromDetails).toContain('refinement branch')
  expect(fromDetails).toContain('implementation branch')
  expect(openDialogs()).toHaveLength(1)
})

it('follows the workflow statuses of the board: the button moves and the dialog names them', async () => {
  // A project whose `backlog.workflow` renames the statuses: `Idea` and `Ready` start branches, `Doing` is in progress.
  const renamed: BoardData = {
    ...board,
    statuses: ['Idea', 'Ready', 'Doing', 'To refine'],
    tasks: [
      { ...refine, status: 'Idea' },
      { ...implement, status: 'Ready' },
      { ...working, status: 'Doing' },
      // The default name is a status like any other here: it starts nothing.
      { ...closed, status: 'To refine' },
    ],
    workflow: { refine: 'Idea', implement: 'Ready', inProgress: 'Doing' },
  }
  answers.board = async () => ({ state: 'ready', data: renamed })
  answers.task = async (id: unknown) => ({
    state: 'ready',
    data: { ...detail(id), ...renamed.tasks.find((task) => task.id === id) },
  })
  await draw()
  control(`Start branch for ${refine.id}`)
  control(`Start branch for ${implement.id}`)
  for (const task of [working, closed]) {
    expect(
      state.records.filter((item) => item.props['aria-label'] === `Start branch for ${task.id}`),
    ).toHaveLength(0)
    card(task.id).onClick()
    await draw()
    expect(
      state.records.filter((item) => item.props['aria-label'] === `Start branch for ${task.id}`),
    ).toHaveLength(0)
    state.ui.set('selected', null)
    await draw()
  }
  card(implement.id).onClick()
  await draw()
  control(`Start branch for ${implement.id}`).onClick()
  const dialog = render()
  const terms = state.records
    .filter((item) => item.type === 'dt')
    .map((item) => textOf(item.props.children))
  expect(terms).toEqual(['Idea', 'Ready'])
  expect(dialog).toContain('moves it to Doing.')
  expect(dialog).not.toContain('In progress')
})

it('keeps a card body opening the task details, without a dialog or a start', async () => {
  await draw()
  card(refine.id).onClick()
  const html = await draw()
  expect(html).toContain('Back to board')
  expect(html).toContain('Refine the export button')
  expect(html).not.toContain('data-dialog')
  expect(openDialogs()).toHaveLength(0)
  expect(startCalls()).toHaveLength(0)
})

it('sends a start only from the dialog Start, never from Cancel or a dismissal', async () => {
  await openStart(refine.id)
  button('Cancel').onClick()
  render()
  expect(openDialogs()).toHaveLength(0)
  await openStart(refine.id)
  openDialogs()[0].dismiss(false)
  render()
  expect(openDialogs()).toHaveLength(0)
  expect(startCalls()).toHaveLength(0)
  await openStart(refine.id)
  button('Start').onClick()
  await settled()
  expect(startCalls()).toHaveLength(1)
})

it('holds Start until the folder list and the ledger checkout are both read', async () => {
  // Each read is held alone in turn: the dialog allows no start until both have answered.
  const location = deferred<unknown>()
  answers.location = () => location.promise
  await openStart(refine.id)
  expect(button('Start').disabled).toBe(true)
  expect(select().disabled).toBe(true)
  expect(render()).toContain('Reading the folders…')
  location.resolve(checkout)
  await settled()
  render()
  answers.location = async () => checkout

  const folders = deferred<unknown>()
  answers.branchFolders = () => folders.promise
  await openStart(implement.id)
  expect(button('Start').disabled).toBe(true)
  expect(select().disabled).toBe(true)
  folders.resolve([root, src, notes])
  await settled()
  render()
  expect(button('Start').disabled).toBe(false)
})

it('starts in the ledger checkout when the folder list holds it, else in the project root', async () => {
  await openStart(refine.id)
  expect(select().value).toBe(src.path)
  button('Start').onClick()
  await settled()
  expect(startCalls()[0]).toMatchObject({ path: src.path })
  // A checkout the folder list does not hold leaves the project root, which a start omits.
  answers.location = async () => ({
    ledger: '/elsewhere/backlog',
    checkout: '/elsewhere',
    branch: 'main',
  })
  await openStart(implement.id)
  expect(select().value).toBe(root.path)
  button('Start').onClick()
  await settled()
  expect(startCalls()[1]).not.toHaveProperty('path')
})

it('follows the current folder list: names, order, a refresh, a kept choice, a fresh opening', async () => {
  await openStart(refine.id)
  expect(options()).toEqual(
    [root, src, notes].map((folder) => ({ value: folder.path, name: folder.name })),
  )
  select().onChange({ target: { value: notes.path } })
  render()
  expect(select().value).toBe(notes.path)
  // The list is read again when the window takes the focus, and a folder still listed stays chosen.
  answers.branchFolders = async () => [root, notes]
  window.dispatchEvent(new Event('focus'))
  await settled()
  render()
  expect(options().map((option) => option.name)).toEqual(['Project root', 'notes'])
  expect(select().value).toBe(notes.path)
  // Closing drops what the dialog held, as the remount of a real dialog does.
  answers.branchFolders = async () => [root, src, notes]
  button('Cancel').onClick()
  render()
  remount()
  await openStart(refine.id)
  expect(select().value).toBe(src.path)
})

it('names a failed folder list and keeps the project root available', async () => {
  answers.branchFolders = async () => {
    throw Object.assign(new Error('folders must be an object'), { status: 500 })
  }
  await openStart(refine.id)
  const html = render()
  expect(html).toContain('folders must be an object')
  expect(html).toContain('The branch starts at the project root.')
  expect(options()).toEqual([{ value: '', name: 'Project root' }])
  expect(state.notify).not.toHaveBeenCalled()
  expect(button('Start').disabled).toBe(false)
  button('Start').onClick()
  await settled()
  expect(startCalls()[0]).not.toHaveProperty('path')
})

it('blocks Start exactly where the composer check blocks it', async () => {
  const defaults = deferred<unknown>()
  answers.branchDefaults = () => defaults.promise
  await openStart(refine.id)
  expect(render()).toContain('Reading the coordinator’s settings…')
  expect(button('Start').disabled).toBe(true)
  defaults.resolve({ family: 'default', model: { provider: 'faux', modelId: 'faux-1' } })
  await settled()
  render()
  expect(button('Start').disabled).toBe(false)

  answers.branchDefaults = async () => ({ family: null })
  await openStart(implement.id)
  expect(render()).toContain('No model for the branch: pick a model family')

  answers.branchDefaults = async () => ({
    family: 'default',
    model: { provider: 'faux', modelId: 'faux-2' },
  })
  state.models = { models: [model({ id: 'faux-2', available: false })] }
  await openStart(refine.id)
  expect(render()).toContain('faux/faux-2 is not available. Log in to faux.')

  answers.branchDefaults = async () => ({ family: null, error: 'No conversation tree root' })
  await openStart(implement.id)
  expect(render()).toContain('No conversation tree root')
  expect(button('Start').disabled).toBe(true)
})

it('sends the agreed request: the task text, its ID as the task setting, the shown folder, no starter', async () => {
  await openStart(refine.id)
  select().onChange({ target: { value: notes.path } })
  render()
  expect(select().value).toBe(notes.path)
  button('Start').onClick()
  await settled()
  expect(calls().filter(([ref]) => ref.name === 'startBranch')).toHaveLength(1)
  // The dialog starts the branch through its one owner.
  expect(calls().find(([ref]) => ref.name === 'startBranch')![0]).toMatchObject({
    extension: 'lineage',
  })
  expect(startCalls()[0]).toEqual({
    text: `Start work on ledger task ${refine.id}.`,
    settings: { task: refine.id },
    path: notes.path,
  })
})

it('shows an empty Extra instructions text area labelled below the Model controls', async () => {
  await openStart(refine.id)
  const labels = state.records.filter(
    (item) => item.type === 'label' && item.props.htmlFor === 'backlog-start-branch-extra',
  )
  expect(labels).toHaveLength(1)
  expect(textOf(labels[0].props.children)).toBe('Extra instructions (optional)')
  expect(extra().value).toBe('')
  expect(extra().rows).toBe(3)
  // The field wears the New task description's look: three rows tall, with vertical resize.
  expect(String(extra().className)).toContain('h-auto min-h-16 resize-y py-2 leading-relaxed')
  const order = state.records.map((item) => item.props['aria-labelledby'] ?? item.props.id)
  expect(order.indexOf('backlog-start-branch-model')).toBeLessThan(
    order.indexOf('backlog-start-branch-extra'),
  )
})

it('starts each opening with an empty Extra instructions field', async () => {
  await openStart(refine.id)
  extra().onChange({ target: { value: 'Check it before implementation.' } })
  render()
  expect(extra().value).toBe('Check it before implementation.')
  button('Cancel').onClick()
  render()
  remount()
  await openStart(refine.id)
  expect(extra().value).toBe('')
})

it('sends only the start sentence when Extra instructions holds no text or only whitespace', async () => {
  await openStart(refine.id)
  extra().onChange({ target: { value: ' \n\n  ' } })
  render()
  button('Start').onClick()
  await settled()
  expect(startCalls()).toHaveLength(1)
  expect(startCalls()[0]).toEqual({
    text: `Start work on ledger task ${refine.id}.`,
    settings: { task: refine.id },
    path: src.path,
  })
})

it('appends the trimmed Extra instructions after a blank line, keeping inner line breaks', async () => {
  await openStart(refine.id)
  extra().onChange({
    target: {
      value: '  The task may have drifted since it was refined.\nCheck it against the code first.  ',
    },
  })
  render()
  button('Start').onClick()
  await settled()
  expect(startCalls()).toHaveLength(1)
  expect(startCalls()[0].text).toBe(
    `Start work on ledger task ${refine.id}.\n\nThe task may have drifted since it was refined.\nCheck it against the code first.`,
  )
})

it('keeps the typed Extra instructions when the start fails', async () => {
  answers.startBranch = async () => {
    throw new Error('the branch failed to start')
  }
  await openStart(refine.id)
  extra().onChange({ target: { value: 'Check it before implementation.' } })
  render()
  button('Start').onClick()
  await settled()
  const html = render()
  expect(html).toContain('the branch failed to start')
  expect(extra().value).toBe('Check it before implementation.')
})

it('stays open while the start runs, and sends one request however often Start is pressed', async () => {
  const start = deferred<unknown>()
  answers.startBranch = () => start.promise
  await openStart(refine.id)
  button('Start').onClick()
  render()
  // Escape and a click outside both reach the dialog as one dismissal.
  expect(button('Cancel').disabled).toBe(true)
  openDialogs()[0].dismiss(false)
  render()
  expect(openDialogs()).toHaveLength(1)
  button('Start').onClick()
  render()
  button('Start').onClick()
  render()
  expect(startCalls()).toHaveLength(1)
  start.resolve({ id: 12 })
  await settled()
  render()
  expect(openDialogs()).toHaveLength(0)
  expect(state.switched).toEqual([12])
})

it('shows why a start failed, keeps a folder the list still holds, and sends again on the next Start', async () => {
  answers.startBranch = async () => {
    throw new Error(
      'Branch #12 started, but its first input is not confirmed yet: open it from the sidebar instead of sending again',
    )
  }
  await openStart(refine.id)
  select().onChange({ target: { value: notes.path } })
  render()
  button('Start').onClick()
  await settled()
  const html = render()
  expect(html).toContain('open it from the sidebar instead of sending again')
  expect(state.notify).not.toHaveBeenCalled()
  expect(select().value).toBe(notes.path)
  expect(button('Start').disabled).toBe(false)
  button('Start').onClick()
  await settled()
  expect(startCalls()).toHaveLength(2)
})

it('opens the started branch, unless the user went to another surface meanwhile', async () => {
  await openStart(refine.id)
  button('Start').onClick()
  await settled()
  render()
  expect(state.switched).toEqual([12])
  expect(state.surfaces).toEqual(['agent'])
  expect(openDialogs()).toHaveLength(0)

  const start = deferred<unknown>()
  answers.startBranch = () => start.promise
  state.switched = []
  state.surfaces = []
  await openStart(implement.id)
  button('Start').onClick()
  // The user leaves the Board while the branch is starting.
  state.surface = 'agent'
  start.resolve({ id: 13 })
  await settled()
  render()
  expect(state.switched).toEqual([])
  expect(state.surfaces).toEqual([])
  expect(openDialogs()).toHaveLength(0)
})

/** What the defaults answer says for the family and level it was asked about, as the composer's own read does. */
function answerChoices(args: unknown) {
  const { family, thinkingLevel } = (args ?? {}) as { family?: string; thinkingLevel?: string }
  if (family === 'review')
    return { family, model: { provider: 'faux', modelId: 'faux-3' }, thinkingLevel: 'medium' }
  return {
    family: family ?? 'default',
    model: { provider: 'faux', modelId: 'faux-1' },
    ...(thinkingLevel ? { thinkingLevel } : {}),
  }
}

it('shows the family the answer resolves to, with the composer’s dot and text, in place of the two selects', async () => {
  const defaults = deferred<unknown>()
  answers.branchDefaults = () => defaults.promise
  await openStart(refine.id)
  // Before the first answer: both controls are disabled and name what they wait for.
  expect([control('Model family').disabled, control('Thinking').disabled]).toEqual([true, true])
  expect(textOf(control('Model family').children)).toBe('model…')
  expect(textOf(control('Thinking').children)).toBe('thinking…')
  // One label names both controls, as the user asked on the preview round.
  expect(
    state.records.filter((item) => item.type === 'span' && textOf(item.props.children) === 'Model'),
  ).toHaveLength(1)
  // No native select offers the family or the level.
  expect(
    state.records.filter(
      (item) =>
        item.type === 'select' &&
        ['backlog-start-branch-family', 'backlog-start-branch-thinking'].includes(
          String(item.props.id),
        ),
    ),
  ).toHaveLength(0)
  defaults.resolve({ family: 'default', model: { provider: 'faux', modelId: 'faux-1' } })
  await settled()
  render()
  // The trigger reads what the composer's model button reads, and holds that family's dot.
  expect(control('Model family').disabled).toBe(false)
  expect(textOf(control('Model family').children)).toBe('Default (faux/faux-1)')
  expect(dotColors()).toEqual(['#38bdf8'])
})

it('lists Coordinator default, then each family that runs a model, in the families order, checking the resolved one', async () => {
  await openStart(refine.id)
  openList('Model family')
  expect(rows('data-family').map((row) => row.props['data-family'])).toEqual(['', 'review', 'default'])
  // Each family row holds its color dot, its title, and the model and level it runs.
  const review = rows('data-family').find((row) => row.props['data-family'] === 'review')!
  expect(parts(review.props).find((item) => item.type === FamilyDot)?.props.color).toBe('violet')
  expect(textOf(review.props.children)).toContain('Review')
  expect(textOf(review.props.children)).toContain('faux-3 · high')
  // The list checks the row of the family the answer resolves to, and only that row.
  expect(rows('data-family').map((row) => row.props['aria-pressed'])).toEqual([
    undefined,
    false,
    true,
  ])
  expect(
    rows('data-family')
      .slice(1)
      .map((row) =>
        String(parts(row.props).find((item) => item.type === CheckIcon)!.props.className),
      ),
  ).toEqual(['size-3.5 opacity-0', 'size-3.5 text-brand'])
})

it('shows the bare model when the page holds no families, and no model at all when the answer has none', async () => {
  state.families = undefined
  await openStart(refine.id)
  // The trigger names the model behind the answer, and its list offers the coordinator default only.
  expect(textOf(control('Model family').children)).toBe('faux/faux-1')
  expect(parts(control('Model family')).map((item) => item.type)).toContain(CpuIcon)
  openList('Model family')
  expect(rows('data-family').map((row) => row.props['data-family'])).toEqual([''])
  // No family and no model: the trigger says so, in the composer's warning color.
  answers.branchDefaults = async () => ({ family: null, error: 'No conversation tree root' })
  remount()
  await openStart(implement.id)
  expect(textOf(control('Model family').children)).toBe('no model')
  expect(parts(control('Model family')).map((item) => item.type)).toContain(CpuIcon)
})

it('offers the level the answer holds, colors the brain unless the level is off, and no level for a model without reasoning', async () => {
  answers.branchDefaults = async () => ({
    family: 'default',
    model: { provider: 'faux', modelId: 'faux-1' },
    thinkingLevel: 'low',
  })
  await openStart(refine.id)
  expect(textOf(control('Thinking').children)).toBe('low')
  const brain = () =>
    String(parts(control('Thinking')).find((item) => item.type === BrainIcon)!.props.className)
  expect(brain()).toBe('size-3.5 shrink-0 text-brand')
  // The list offers the resolved model's levels, checking the one the answer holds.
  openList('Thinking')
  expect(rows('data-level').map((row) => row.props['data-level'])).toEqual(levels)
  expect(
    rows('data-level')
      .filter((row) => row.props['aria-pressed'] === true)
      .map((row) => row.props['data-level']),
  ).toEqual(['low'])
  // A level of off leaves the brain muted.
  answers.branchDefaults = async () => ({
    family: 'default',
    model: { provider: 'faux', modelId: 'faux-1' },
  })
  remount()
  await openStart(implement.id)
  expect(textOf(control('Thinking').children)).toBe('off')
  expect(brain()).toBe('size-3.5 shrink-0')
  // A model that does not reason has no level to choose.
  state.models = { models: [model({ reasoning: false })] }
  remount()
  await openStart(refine.id)
  expect(state.records.filter((item) => item.props['aria-label'] === 'Thinking')).toHaveLength(0)
})

it('reads the defaults again on each change: a family clears the level, a level keeps the family', async () => {
  answers.branchDefaults = async (args) => answerChoices(args)
  await openStart(refine.id)
  await choose('Model family', 'data-family', 'review')
  expect(defaultsCalls().at(-1)).toEqual({ family: 'review' })
  expect(textOf(control('Model family').children)).toBe('Review (faux/faux-3)')
  expect(textOf(control('Thinking').children)).toBe('medium')
  await choose('Thinking', 'data-level', 'high')
  expect(defaultsCalls().at(-1)).toEqual({ family: 'review', thinkingLevel: 'high' })
  // Back to the coordinator default drops the level the family brought, so the dialog holds that answer again.
  await choose('Model family', 'data-family', '')
  expect(textOf(control('Model family').children)).toBe('Default (faux/faux-1)')
  expect(textOf(control('Thinking').children)).toBe('off')
  expect(defaultsCalls()).toContainEqual({ family: 'review', thinkingLevel: 'high' })
})

it('holds Start while a changed choice is read, keeps the family at another choice, and sends both it shows', async () => {
  const held = deferred<unknown>()
  answers.branchDefaults = async (args) =>
    (args as { family?: string }).family === 'review' ? held.promise : answerChoices(args)
  await openStart(refine.id)
  const waiting = await choose('Model family', 'data-family', 'review')
  expect(waiting).toContain('Reading the coordinator’s settings…')
  expect(button('Start').disabled).toBe(true)
  // The controls stay as the last answer showed them: the family takes another choice, the level none until the
  // answer for the family just chosen is here.
  expect(textOf(control('Model family').children)).toBe('Default (faux/faux-1)')
  expect(control('Model family').disabled).toBe(false)
  expect(textOf(control('Thinking').children)).toBe('off')
  expect(control('Thinking').disabled).toBe(true)
  held.resolve({
    family: 'review',
    model: { provider: 'faux', modelId: 'faux-3' },
    thinkingLevel: 'medium',
  })
  await settled()
  render()
  expect(button('Start').disabled).toBe(false)
  await choose('Thinking', 'data-level', 'high')
  button('Start').onClick()
  await settled()
  expect(startCalls()[0]).toMatchObject({ family: 'review', thinkingLevel: 'high' })
})

it('sends the family and the level it shows, and leaves out each one not chosen', async () => {
  answers.branchDefaults = async (args) => answerChoices(args)
  await openStart(refine.id)
  // Neither chosen: the coordinator's own family and level start the branch.
  button('Start').onClick()
  await settled()
  expect(startCalls()[0]).not.toHaveProperty('family')
  expect(startCalls()[0]).not.toHaveProperty('thinkingLevel')

  remount()
  await openStart(implement.id)
  await choose('Model family', 'data-family', 'review')
  await choose('Thinking', 'data-level', 'high')
  button('Start').onClick()
  await settled()
  expect(startCalls()[1]).toMatchObject({ family: 'review', thinkingLevel: 'high' })
})

it('names the reason a family without a login gives, and starts on a family that has one', async () => {
  answers.branchDefaults = async (args) => {
    if ((args as { family?: string }).family !== 'review') return answerChoices(args)
    return {
      family: 'review',
      error: 'No login for faux/faux-3 (family review). Families: default, review',
    }
  }
  await openStart(refine.id)
  expect(await choose('Model family', 'data-family', 'review')).toContain(
    'No login for faux/faux-3 (family review).',
  )
  expect(button('Start').disabled).toBe(true)
  await choose('Model family', 'data-family', '')
  expect(button('Start').disabled).toBe(false)
})
