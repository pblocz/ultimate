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
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Api } from '@/sdk/api.ts'
import { createReads } from '@/sdk/reads.ts'
import type { Store } from '@/sdk/store.ts'
import type { Board as BoardData, TaskDetail, TaskSummary } from '../../refs.ts'

type Recorded = { type: unknown; props: Record<string, unknown> }
type Call = [{ name: string }, Record<string, unknown>]

const state = vi.hoisted(() => ({
  /** Every element the last render created, in order, so a test can reach the control it clicks. */
  records: [] as Recorded[],
  /** The dialogs of the last render: whether each was open, and how it reports a dismissal. */
  dialogs: [] as { open: boolean; dismiss: (open: boolean) => void }[],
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
    | { models: { provider: string; id: string; available: boolean }[] }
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
  useUltimate: () => ({
    surface: state.surface,
    switchConversation: (id: number) => state.switched.push(id),
    showSurface: (id: string) => state.surfaces.push(id),
  }),
}))
vi.mock('@/components/ai/message', () => ({
  MessageResponse: ({ children }: { children: ReactNode }) => children,
}))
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

const refine: TaskSummary = {
  id: 'ULT-1',
  title: 'Refine the export button',
  status: 'To refine',
  priority: 'high',
  labels: [],
  milestone: null,
  acceptanceCriteriaCompleted: 0,
  acceptanceCriteriaCount: 2,
}
const implement: TaskSummary = {
  ...refine,
  id: 'ULT-2',
  title: 'Build the export button',
  status: 'To implement',
}
const working: TaskSummary = {
  ...refine,
  id: 'ULT-3',
  title: 'Ship the export button',
  status: 'In progress',
}
const closed: TaskSummary = {
  ...refine,
  id: 'ULT-4',
  title: 'Close the export button',
  status: 'Done',
}
const board: BoardData = {
  revision: 'r1',
  statuses: ['To refine', 'To implement', 'In progress', 'Done'],
  tasks: [refine, implement, working, closed],
  milestones: [],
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
  branchDefaults: async (): Promise<unknown> => ({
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
  if (Array.isArray(children)) return children.map(textOf).join('')
  return ''
}
/** The one host control that carries this `aria-label`, as a click reaches it. */
function control(label: string) {
  const found = state.records.filter(
    (item) => typeof item.type === 'string' && item.props['aria-label'] === label,
  )
  expect(found, `no single control labelled ${label}`).toHaveLength(1)
  return found[0].props as { onClick: () => void; disabled?: boolean }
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
const options = () =>
  state.records
    .filter((item) => item.type === 'option')
    .map((item) => ({ value: item.props.value as string, name: textOf(item.props.children) }))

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
  state.models = { models: [{ provider: 'faux', id: 'faux-1', available: true }] }
  state.notify.mockClear()
  Object.assign(answers, {
    board: async () => ({ state: 'ready', data: board }),
    task: async (id: unknown) => ({ state: 'ready', data: detail(id) }),
    location: async () => checkout,
    branchFolders: async () => [root, src, notes],
    branchDefaults: async () => ({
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
  state.models = { models: [{ provider: 'faux', id: 'faux-2', available: false }] }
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
  expect(startCalls()[0]).toEqual({
    text: `Start work on ledger task ${refine.id}.`,
    settings: { task: refine.id },
    path: notes.path,
  })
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
