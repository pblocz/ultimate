import { createElement } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import { StartBranchAction } from '@ultimate/ext/lineage/ui.tsx'
import { MergeAction, SyncAction } from '../../refs.ts'
import type { MergeOffer, RepoReading, UpstreamState } from '../../refs.ts'
import web, {
  AskDialog,
  Details,
  dismissAsk,
  openAsk,
  Row,
  startBranch,
  syncAll,
  syncRepo,
} from '../../web.tsx'

// The calls the handlers make and the answers the chip polls, with the clock of every render: a test sets them first.
const shell = vi.hoisted(() => ({
  action: vi.fn<(ref: { name: string }, args?: unknown) => Promise<unknown>>(),
  data: undefined as UpstreamState | undefined,
  now: 0,
  openPanel: vi.fn<(id?: string) => void>(),
  showSurface: vi.fn<(id: string) => void>(),
  switchConversation: vi.fn<(id: number) => void>(),
  /** The subscribe the dialog gave React last, so a test can let the store re-render it as a browser does. */
  subscribe: undefined as ((listener: () => void) => () => void) | undefined,
  /** Every element the last render created, in order, so a test can click the control it names. */
  records: [] as { type: unknown; props: Record<string, unknown> }[],
}))

vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  // Server rendering has no store to subscribe to: read each external store's current value, and keep its subscribe.
  useSyncExternalStore: (subscribe: (listener: () => void) => () => void, get: () => unknown) => {
    shell.subscribe = subscribe
    return get()
  },
}))

// Record each element as it is created, through the real runtime: a rendered string has no element to click.
vi.mock('react/jsx-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-runtime')>()
  const record = (type: unknown, props: unknown) => {
    if (props && typeof props === 'object')
      shell.records.push({ type, props: props as Record<string, unknown> })
  }
  type Element = Parameters<typeof real.jsx>[0]
  type Props = Parameters<typeof real.jsx>[1]
  return {
    ...real,
    jsx: (type: Element, props: Props, key?: string) => {
      record(type, props)
      return real.jsx(type, props, key)
    },
    jsxs: (type: Element, props: Props, key?: string) => {
      record(type, props)
      return real.jsxs(type, props, key)
    },
  }
})
vi.mock('react/jsx-dev-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-dev-runtime')>()
  return {
    ...real,
    jsxDEV: (type: unknown, props: unknown, key?: unknown, ...rest: unknown[]) => {
      if (props && typeof props === 'object')
        shell.records.push({ type, props: props as Record<string, unknown> })
      return (real.jsxDEV as unknown as (...args: unknown[]) => unknown)(type, props, key, ...rest)
    },
  }
})

vi.mock('@/sdk', async () => ({
  api: { action: shell.action },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  defineWebExtension: (facet: unknown) => facet,
  // The point a contract file declares at load; no test renders it.
  definePoint: (point: string) => ({ point }),
  errorMessage: (error: unknown) => (error instanceof Error ? error.message : String(error)),
  // The real ago formatter, read against the fixed clock that `useNow` answers.
  formatAgo: (await import('@ultimate/lib/ago.ts')).formatAgo,
  useAction: () => ({ data: shell.data }),
  // The panel's own state, which a click on a row writes.
  useExtensionUiState: () => [undefined, () => {}],
  useNow: () => shell.now,
  useUltimate: () => ({
    openPanel: shell.openPanel,
    showSurface: shell.showSurface,
    switchConversation: shell.switchConversation,
  }),
}))

// Inline the dialog for static rendering: these component tests have no browser portal.
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children?: ReactNode }) => (open ? children : null),
  DialogContent: ({ children }: { children?: ReactNode }) => createElement('div', null, children),
  DialogDescription: ({ children }: { children?: ReactNode }) => createElement('p', null, children),
  DialogTitle: ({ children }: { children?: ReactNode }) => createElement('h2', null, children),
}))

const now = Date.parse('2026-10-19T08:00:00Z')

beforeEach(() => {
  dismissAsk()
  shell.action.mockReset()
  shell.showSurface.mockReset()
  shell.switchConversation.mockReset()
})

/** One repository with every field it does not give of its own. */
const repo = (fields: Partial<RepoReading>): RepoReading => ({
  name: 'alpha',
  path: '/home/u/x',
  ...fields,
})

/** The text of each `data-git-repo` row, in the order of the rows. */
const rows = (html: string) =>
  [...html.matchAll(/<div[^>]*data-git-repo[^>]*>([\s\S]*?)<\/div>/g)].map(([, row]) =>
    row
      .replaceAll(/<[^>]+>/g, ' ')
      .replaceAll(/\s+/g, ' ')
      .trim(),
  )

/** The attributes and the text of each Sync button, in the order of the buttons. */
const syncButtons = (html: string) =>
  [...html.matchAll(/<button([^>]*data-git-sync(?!-all)[^>]*)>([\s\S]*?)<\/button>/g)].map(
    ([, attributes, text]) => ({ attributes, text }),
  )

const details = (repos: RepoReading[]) => {
  shell.now = now
  return renderToStaticMarkup(createElement(Details, { state: { repos } }))
}

const row = (fields: Partial<RepoReading>, syncing = false) => {
  shell.now = now
  return renderToStaticMarkup(
    createElement(Row, { now, onSync: () => {}, repo: repo(fields), syncing }),
  )
}

const ask = {
  name: 'alpha',
  message: 'fatal: Not possible to fast-forward, aborting.',
  path: '/home/u/x',
}

/** The ask the root's overlay shows, or an empty string while no ask is open. */
const askDialog = () => renderToStaticMarkup(createElement(AskDialog))

/** The chip that the web facet puts in the status line. */
const chip = () => {
  const items = web.slots?.['statusline.right'] as
    | { component: ComponentType; order?: number; phone?: boolean }[]
    | undefined
  const component = items?.[0]?.component
  if (!component) throw new Error('the facet puts no component in statusline.right')
  return component
}

const renderChip = (data?: UpstreamState) => {
  shell.now = now
  shell.data = data
  return renderToStaticMarkup(createElement(chip()))
}

it('shows one row per repository: its name, short path, refs, counts and fetch age', () => {
  const html = details([
    repo({ name: 'alpha', path: '/home/u/x', upstream: 'origin/main', ahead: 2, behind: 3 }),
    repo({
      name: 'beta',
      path: '/home/u/beta',
      branch: 'main',
      ahead: 0,
      behind: 0,
      fetchedAt: now - 5 * 60_000,
    }),
  ])
  expect(rows(html)).toEqual([
    'alpha ~/x origin/main 2 ahead · 3 behind Sync',
    'beta ~/beta main in sync fetched 5m ago Sync',
  ])
})

it('shows the branch and the upstream it tracks as an arrow', () => {
  const html = details([
    repo({ name: 'alpha', path: '/Users/u/dev/alpha', branch: 'main', upstream: 'origin/main' }),
  ])
  expect(rows(html)[0]).toContain('main → origin/main')
  expect(rows(html)[0]).toContain('~/dev/alpha')
})

it('shows a repository that is only behind', () => {
  const html = details([repo({ branch: 'main', ahead: 0, behind: 3, fetchedAt: now - 5 * 60_000 })])
  expect(rows(html)[0]).toContain('3 behind')
  expect(rows(html)[0]).toContain('fetched 5m ago')
})

it('shows why a fetch failed instead of its age, and keeps its counts', () => {
  const html = details([
    repo({ branch: 'main', ahead: 1, behind: 2, error: 'could not read from remote' }),
  ])
  expect(rows(html)[0]).toContain('could not read from remote')
  expect(rows(html)[0]).toContain('1 ahead · 2 behind')
  expect(rows(html)[0]).not.toContain('fetched')
})

it('shows a note in place of a count when the repository has none', () => {
  const html = details([repo({ note: 'detached' })])
  expect(rows(html)[0]).toContain('detached')
  expect(rows(html)[0]).not.toMatch(/ahead|behind|in sync/)
})

it('names trackedRepos and the settings file, with no row, when nothing is tracked', () => {
  const html = details([])
  expect(rows(html)).toEqual([])
  expect(html).not.toContain('data-git-repo')
  expect(html).toContain('trackedRepos')
  expect(html).toContain('.ultimate/settings.json')
})

it('offers the fetch button, with a repository tracked or not', () => {
  expect(details([repo({ branch: 'main', ahead: 1, behind: 0 })])).toContain('Fetch now')
  expect(details([])).toContain('Fetch now')
})

/** The opening tag of the Sync all button, or undefined while the footer has none. */
const syncAllButton = (html: string) => /<button[^>]*data-git-sync-all[^>]*>/.exec(html)?.[0]

it('offers Sync all before Fetch now, enabled while a row has a count', () => {
  const html = details([repo({ branch: 'main', upstream: 'origin/main', ahead: 1, behind: 0 })])
  const button = syncAllButton(html)
  expect(button).toContain('aria-label="Sync every repository"')
  expect(button).not.toContain('disabled=""')
  expect(html).toContain('Sync all')
  expect(html.indexOf('Sync all')).toBeLessThan(html.indexOf('Fetch now'))
})

it('disables Sync all when no row has a count', () => {
  const html = details([repo({ note: 'detached' })])
  expect(syncAllButton(html)).toContain('disabled=""')
})

it('syncs every row with a count, in the order of the tracked set, and no row without one', async () => {
  const synced: string[] = []
  await syncAll(
    [
      repo({ name: 'alpha', path: '/home/u/x', branch: 'main', ahead: 1, behind: 0 }),
      repo({ name: 'beta', path: '/home/u/beta', note: 'no upstream' }),
      repo({
        name: 'gamma',
        path: '/home/u/z',
        branch: 'main',
        upstream: 'origin/next',
        ahead: 0,
        behind: 2,
      }),
    ],
    async (wanted) => {
      synced.push(wanted.path)
      return false
    },
  )
  expect(synced).toEqual(['/home/u/x', '/home/u/z'])
})

it("stops Sync all at the first failed fast-forward, whose dialog shows Git's message", async () => {
  const refetch = vi.fn<() => Promise<unknown>>(() => Promise.resolve(undefined))
  shell.action.mockResolvedValueOnce({ ask: true, reason: ask.message })
  shell.action.mockResolvedValue({ done: 'Sync complete' })
  await syncAll(
    [
      repo({
        name: 'alpha',
        path: '/home/u/x',
        branch: 'main',
        upstream: 'origin/main',
        ahead: 0,
        behind: 1,
      }),
      repo({
        name: 'beta',
        path: '/home/u/beta',
        branch: 'main',
        upstream: 'origin/main',
        ahead: 1,
        behind: 0,
      }),
    ],
    (wanted) => syncRepo(wanted, refetch),
  )
  expect(shell.action).toHaveBeenCalledTimes(1)
  expect(shell.action).toHaveBeenCalledWith(SyncAction, { path: '/home/u/x' })
  expect(askDialog()).toContain('Not possible to fast-forward')
})

it('carries on after an answer with a reason and no ask', async () => {
  shell.action.mockResolvedValueOnce({ reason: 'the push was rejected' })
  shell.action.mockResolvedValueOnce({ done: 'Sync complete' })
  await syncAll(
    [
      repo({
        name: 'alpha',
        path: '/home/u/x',
        branch: 'main',
        upstream: 'origin/main',
        ahead: 1,
        behind: 0,
      }),
      repo({
        name: 'beta',
        path: '/home/u/beta',
        branch: 'main',
        upstream: 'origin/main',
        ahead: 0,
        behind: 1,
      }),
    ],
    (wanted) => syncRepo(wanted),
  )
  expect(shell.action).toHaveBeenCalledTimes(2)
  expect(shell.action).toHaveBeenLastCalledWith(SyncAction, { path: '/home/u/beta' })
  expect(askDialog()).toBe('')
})

it('puts one item before the others in statusline.right, in the popover on a phone', () => {
  const items = web.slots?.['statusline.right'] as
    | { component: ComponentType; order?: number; phone?: boolean }[]
    | undefined
  expect(items).toHaveLength(1)
  expect(items?.[0]?.order).toBe(-1)
  expect(items?.[0]?.phone).not.toBe(true)
})

it('labels the chip with the sum of the counted repositories and a summary on its mouse-over', () => {
  const html = renderChip({
    repos: [
      repo({ name: 'alpha', ahead: 2, behind: 3 }),
      repo({ name: 'beta', path: '/home/u/beta', ahead: 1, behind: 0 }),
    ],
  })
  expect(html).toContain('<span>3 ahead · 3 behind</span>')
  expect(html).toContain('title="Git: 3 ahead · 3 behind · 2 repositories"')
})

it('renders no chip when nothing is tracked', () => {
  expect(renderChip({ repos: [] })).toBe('')
  expect(renderChip()).toBe('')
})

it('offers one Sync on a counted row, and none on a row without a count', () => {
  const html = details([
    repo({
      name: 'alpha',
      path: '/home/u/x',
      branch: 'main',
      upstream: 'origin/main',
      ahead: 1,
      behind: 2,
    }),
    repo({ name: 'beta', path: '/home/u/beta', note: 'no upstream' }),
  ])
  const buttons = syncButtons(html)
  expect(buttons).toHaveLength(1)
  expect(buttons[0]?.text).toBe('Sync')
  expect(rows(html)[0]).toContain('1 ahead · 2 behind')
  expect(rows(html)[1]).not.toContain('Sync')
})

it('disables the Sync of the row whose sync runs, and leaves the other rows clickable', () => {
  const running = syncButtons(
    row({ path: '/home/u/x', branch: 'main', upstream: 'origin/main', ahead: 1, behind: 0 }, true),
  )
  expect(running).toHaveLength(1)
  expect(running[0]?.attributes).toContain('disabled=""')
  expect(running[0]?.text).toBe('Syncing…')

  const idle = syncButtons(row({ path: '/home/u/y', branch: 'main', ahead: 0, behind: 2 }))
  expect(idle[0]?.attributes).not.toContain('disabled=""')
  expect(idle[0]?.text).toBe('Sync')
})

it("shows Git's message in the ask with Start a branch and Not now, and Not now calls nothing", () => {
  openAsk(ask)
  const html = askDialog()
  expect(html).toContain('Not possible to fast-forward')
  expect(html).toContain('alpha')
  expect(html).toContain('Start a branch')
  expect(html).toContain('Not now')

  dismissAsk()
  expect(askDialog()).toBe('')
  expect(shell.action).not.toHaveBeenCalled()
  expect(shell.switchConversation).not.toHaveBeenCalled()
  expect(shell.showSurface).not.toHaveBeenCalled()
})

it('mounts the ask in the root overlay', () => {
  expect(web.slots?.overlay).toEqual([AskDialog])
})

it('syncs one repository, and asks when the pull does not fast-forward', async () => {
  const refetch = vi.fn<() => Promise<unknown>>(() => Promise.resolve(undefined))
  shell.action.mockResolvedValueOnce({ done: 'pulled and pushed' })
  await syncRepo(repo({ branch: 'main', upstream: 'origin/main' }), refetch)
  expect(shell.action).toHaveBeenCalledWith(SyncAction, { path: '/home/u/x' })
  expect(refetch).toHaveBeenCalledOnce()
  expect(askDialog()).toBe('')

  shell.action.mockResolvedValueOnce({ ask: true, reason: ask.message })
  await syncRepo(repo({ branch: 'main', upstream: 'origin/main' }), refetch)
  expect(askDialog()).toContain('Not possible to fast-forward')
})

/** A request whose answer the test gives when it chooses, so a call stays pending until then. */
function deferred<T>() {
  let resolve: (value: T) => void = () => {}
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve: (value: T) => resolve(value) }
}

/** The merge of the failed pull: what the check answers, and the branch the start answers. */
const offer: MergeOffer = {
  prompt: 'Fetch and merge the upstream into this worktree branch.\nFolder: "/work/alpha"',
  title: 'alpha · merge origin/main',
  // The folder the check found, which is not the one the ask was opened on: only the check knows it.
  folder: '/work/alpha',
}

/** The arguments of each call the handlers made, by action name. */
const calls = (name: string) =>
  shell.action.mock.calls.filter(([ref]) => ref.name === name).map(([, args]) => args)

/** The dialog's own Start a branch, as a click reaches it: its props, and the click it holds. */
function startControl() {
  // The dialog's Button and the button element it renders both carry the marker: the click is the dialog's own.
  const found = shell.records.filter(
    (item) => typeof item.type !== 'string' && item.props['data-git-ask-start'] !== undefined,
  )
  expect(found, 'no single control that starts a branch').toHaveLength(1)
  return found[0].props as { onClick: () => void; disabled?: boolean }
}

it('starts the branch the check offers, and opens it', async () => {
  const check = deferred<MergeOffer>()
  shell.action.mockReturnValueOnce(check.promise)
  shell.action.mockResolvedValueOnce({ id: 42 })
  openAsk(ask)

  const started = startBranch(ask, shell)
  // The start waits for the check: nothing is sent while it is pending.
  await Promise.resolve()
  expect(calls(MergeAction.name)).toEqual([{ path: '/home/u/x' }])
  expect(calls(StartBranchAction.name)).toEqual([])

  check.resolve(offer)
  await started
  expect(calls(StartBranchAction.name)).toEqual([
    { text: offer.prompt, title: offer.title, path: offer.folder, isolated: true },
  ])
  expect(calls(StartBranchAction.name)[0]).not.toHaveProperty('starter')
  expect(shell.switchConversation).toHaveBeenCalledWith(42)
  expect(shell.showSurface).toHaveBeenCalledWith('agent')
  expect(askDialog()).toBe('')
})

it('keeps the ask open with the reason the check refuses with, switching no conversation', async () => {
  shell.action.mockRejectedValueOnce(new Error('The Git refs changed. Run Sync again.'))
  openAsk(ask)
  const failure = await startBranch(ask, shell)
  expect(failure).toBe('The Git refs changed. Run Sync again.')
  expect(calls(StartBranchAction.name)).toEqual([])
  expect(shell.switchConversation).not.toHaveBeenCalled()
  expect(shell.showSurface).not.toHaveBeenCalled()
  expect(askDialog()).toContain('The Git refs changed. Run Sync again.')
})

it('keeps the ask open with the reason the start refuses with, switching no conversation', async () => {
  shell.action.mockResolvedValueOnce(offer)
  shell.action.mockRejectedValueOnce(new Error('Worktree isolation is not available'))
  openAsk(ask)
  const failure = await startBranch(ask, shell)
  expect(failure).toBe('Worktree isolation is not available')
  expect(shell.switchConversation).not.toHaveBeenCalled()
  expect(shell.showSurface).not.toHaveBeenCalled()
  const html = askDialog()
  expect(html).toContain('Worktree isolation is not available')
  expect(html).toContain('Start a branch')
})

it('sends no second start when Start a branch is clicked again while the check is pending', async () => {
  const check = deferred<MergeOffer>()
  shell.action.mockReturnValueOnce(check.promise)
  shell.action.mockResolvedValueOnce({ id: 42 })
  openAsk(ask)
  shell.records.length = 0
  askDialog()
  const control = startControl()
  expect(control.disabled).not.toBe(true)
  // The button is not re-rendered between the two clicks: only the start's own guard can tell them apart.
  control.onClick()
  control.onClick()
  // Nothing more is sent while the check runs.
  expect(calls(MergeAction.name)).toHaveLength(1)
  expect(calls(StartBranchAction.name)).toHaveLength(0)
  // The dialog renders both controls disabled while the start runs.
  shell.records.length = 0
  askDialog()
  expect(startControl().disabled).toBe(true)
  check.resolve(offer)
  await Promise.resolve()
  await Promise.resolve()
  expect(calls(MergeAction.name)).toHaveLength(1)
  expect(calls(StartBranchAction.name)).toHaveLength(1)
  expect(shell.switchConversation).toHaveBeenCalledExactlyOnceWith(42)
})

it('disables its controls from the click that starts to the answer it gives', async () => {
  shell.action.mockResolvedValueOnce(offer)
  shell.action.mockRejectedValueOnce(new Error('Worktree isolation is not available'))
  openAsk(ask)
  // A browser draws the dialog again on each store change: this records what it draws, in order.
  const states: boolean[] = []
  const draw = () => {
    shell.records.length = 0
    askDialog()
    states.push(startControl().disabled === true)
  }
  draw()
  const click = startControl().onClick
  const stop = shell.subscribe!(() => draw())
  try {
    click()
    // The check answers, then the start refuses: both notify, and the last one re-enables the controls.
    for (let turn = 0; turn < 8; turn++) await Promise.resolve()
  } finally {
    stop()
  }
  expect(states).toEqual([false, true, true, false])
})
