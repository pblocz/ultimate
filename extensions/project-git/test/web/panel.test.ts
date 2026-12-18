import { createElement } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Commit, History } from '../../refs.ts'
import { HistoryAction, SyncAction } from '../../refs.ts'
import type { PanelState } from '../../panel.tsx'
import { GitPanel, keptFor } from '../../panel.tsx'
import web, { Details, openHistory, Row, syncRepo } from '../../web.tsx'

// The reads the panel makes, the state it keeps and the calls a click starts: a test sets them first.
const shell = vi.hoisted(() => ({
  action: vi.fn<(ref: { name: string }, args?: unknown) => Promise<unknown>>(),
  data: undefined as History | undefined,
  stored: { path: null, side: 'local' } as PanelState,
  setStored: vi.fn<(state: PanelState) => void>(),
  open: true,
  panel: vi.fn<(id?: string) => void>(),
  reads: [] as { ref: { name: string }; args: unknown; options: unknown }[],
  now: 0,
}))

vi.mock('@/sdk/client', () => ({ store: { notify: () => {} } }))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  // Server rendering has no store to subscribe to: read each external store's current value.
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))

vi.mock('@/sdk', async () => ({
  api: { action: shell.action },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  defineWebExtension: (facet: unknown) => facet,
  // The point a contract file declares at load; no test renders it.
  definePoint: (point: string) => ({ point }),
  errorMessage: (error: unknown) => (error instanceof Error ? error.message : String(error)),
  formatAgo: (await import('@ultimate/lib/ago.ts')).formatAgo,
  useAction: (ref: { name: string }, args: unknown, options: unknown) => {
    shell.reads.push({ ref, args, options })
    return { data: shell.data, refetch: () => Promise.resolve(shell.data) }
  },
  useExtensionUiState: () => [shell.stored, shell.setStored],
  useNow: () => shell.now,
  usePanels: () => ({ open: shell.open, active: undefined, tabs: [] }),
  useUltimate: () => ({ openPanel: shell.panel }),
}))

// The panel's Load more is the one clickable control a static render keeps: its props are captured, so a test presses it.
const buttons = vi.hoisted(() => new Map<string, { onClick?: () => void }>())
vi.mock('@/components/ui/button', () => ({
  Button: (props: { children?: ReactNode; onClick?: () => void } & Record<string, unknown>) => {
    const { children, onClick, ...rest } = props
    const key = Object.keys(rest).find((name) => name.startsWith('data-'))
    if (key) buttons.set(key, { onClick })
    return createElement('button', { ...rest, type: 'button' }, children)
  },
}))

// Inline the menus and the dialog for static rendering: these component tests have no browser portal.
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children?: ReactNode }) => createElement('div', null, children),
  DropdownMenuContent: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
  DropdownMenuRadioGroup: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
  DropdownMenuRadioItem: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
  DropdownMenuTrigger: ({ children }: { children?: ReactNode }) => children,
}))
vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: { children?: ReactNode }) => createElement('div', null, children),
  PopoverContent: ({ children }: { children?: ReactNode }) => createElement('div', null, children),
  PopoverTrigger: ({ children }: { children?: ReactNode }) => children,
}))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: () => null,
  DialogContent: () => null,
  DialogDescription: () => null,
  DialogTitle: () => null,
}))

/** The year of the commits a test shows, so the row prints the date without one. */
const year = new Date().getFullYear()
const day = `${year}-12-08T10:31:00+01:00`

/** One commit with every field a test does not give. */
const commit = (fields: Partial<Commit> = {}): Commit => ({
  sha: 'a'.repeat(40),
  short: 'aaaaaaa',
  parents: [],
  author: 'Pablo Cabeza',
  email: 'pablo@example.test',
  date: day,
  subject: 'Add the Git panel',
  ...fields,
})

/** One answer of the read, with the fields a test does not give. */
const history = (fields: Partial<History> = {}): History => ({
  repos: [{ name: 'src', path: '/home/u/src' }],
  path: '/home/u/src',
  branch: 'main',
  upstream: 'origin/main',
  ref: 'main',
  commits: [commit()],
  page: 50,
  more: false,
  ...fields,
})

/** Render the panel over one answer, on one side, with the reads it makes captured. */
const panel = (
  data: Partial<History> = {},
  { open = true, stored }: { open?: boolean; stored?: PanelState } = {},
) => {
  shell.data = history(data)
  shell.stored = stored ?? { path: null, side: 'local' }
  shell.open = open
  shell.reads = []
  return renderToStaticMarkup(createElement(GitPanel))
}

/** The text of each commit row, in the order of the rows. */
const commitRows = (html: string) =>
  [...html.matchAll(/<li[^>]*data-git-commit[^>]*>([\s\S]*?)<\/li>/g)].map(([, row]) =>
    row
      .replaceAll(/<svg[\s\S]*?<\/svg>/g, ' ')
      .replaceAll(/<[^>]+>/g, ' ')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll(/\s+/g, ' ')
      .trim(),
  )

/** The one read the panel made. */
const read = () => {
  const made = shell.reads.filter((one) => one.ref.name === 'history')
  expect(made).toHaveLength(1)
  return made[0]
}

beforeEach(() => {
  shell.action.mockReset()
  shell.setStored.mockReset()
  shell.panel.mockReset()
  shell.stored = { path: null, side: 'local' }
  shell.open = true
  shell.now = Date.parse(`${year}-12-20T09:00:00Z`)
  buttons.clear()
})

it('adds one Git tab to the panel row, and a command that opens it', async () => {
  const panels = web.panels ?? []
  expect(panels).toHaveLength(1)
  expect(panels[0]).toMatchObject({ id: 'git', title: 'Git' })
  expect(panels[0]?.component).toBe(GitPanel)
  const command = web.commands?.find((one) => one.id === 'project-git.open')
  if (!command) throw new Error('the facet adds no command that opens the Git panel')
  expect(command.title).toBe('Show Git history')
  await command.run({ openPanel: shell.panel } as unknown as Parameters<typeof command.run>[0])
  expect(shell.panel).toHaveBeenCalledWith('git')
})

it('opens the panel on the Local side of the row a click names, and leaves Sync its own click', async () => {
  // The row carries both targets: its own part opens the commits, its Sync button syncs.
  shell.now = Date.parse(`${year}-12-20T09:00:00Z`)
  const html = renderToStaticMarkup(
    createElement(Details, {
      onOpen: openHistory(shell.panel, shell.setStored),
      state: {
        repos: [
          {
            name: 'src',
            path: '/home/u/src',
            branch: 'main',
            upstream: 'origin/main',
            ahead: 3,
            behind: 0,
          },
        ],
      },
    }),
  )
  expect(html).toContain('data-git-open')
  expect(html).toContain('data-git-sync')

  openHistory(shell.panel, shell.setStored)({ name: 'src', path: '/home/u/src' })
  expect(shell.setStored).toHaveBeenCalledWith({ path: '/home/u/src', side: 'local' })
  expect(shell.panel).toHaveBeenCalledWith('git')

  shell.action.mockResolvedValue({ done: 'Sync complete' })
  await syncRepo({ name: 'src', path: '/home/u/src', branch: 'main', ahead: 3, behind: 0 })
  expect(shell.action).toHaveBeenCalledWith(SyncAction, { path: '/home/u/src' })
  // The Sync of the row did not move the panel to another repository.
  expect(shell.setStored).toHaveBeenCalledTimes(1)
})

it('reads the log of the stored side every 30 seconds while the panel is open', () => {
  panel({}, { stored: { path: '/home/u/src', side: 'remote', count: 100 } })

  const made = read()
  expect(made.ref.name).toBe(HistoryAction.name)
  expect(made.args).toEqual({ path: '/home/u/src', side: 'remote', count: 100 })
  expect(made.options).toMatchObject({ every: 30_000, enabled: true })
})

it('reads nothing while the panel is closed, also in the overlay a phone keeps mounted', () => {
  panel({}, { open: false })
  expect(read().options).toMatchObject({ enabled: false })

  // A phone overlay that was opened once and then closed keeps the panel mounted, and the read stays off.
  panel({}, { open: true })
  expect(read().options).toMatchObject({ enabled: true })
  panel({}, { open: false })
  expect(read().options).toMatchObject({ enabled: false })
})

it('shows a commit as its subject, short hash, author with email and date, with its full time on the row', () => {
  const html = panel({
    commits: [
      commit({ subject: 'Add the Git panel', short: '7b2e901' }),
      commit({ sha: 'b'.repeat(40), short: 'd0318cd', date: '2019-03-04T08:00:00+01:00' }),
    ],
  })
  const label = new Date(day).toLocaleDateString(undefined, { month: 'short', day: '2-digit' })
  // The hash and the date come before the author, so a narrow row truncates the email and not the date.
  expect(commitRows(html)[0]).toBe(
    `Add the Git panel 7b2e901 · ${label} · Pablo Cabeza <pablo@example.test>`,
  )
  // A commit of another year says which one.
  expect(commitRows(html)[1]).toContain(
    new Date('2019-03-04T08:00:00+01:00').toLocaleDateString(undefined, {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    }),
  )
  expect(html).toContain(`title="${new Date(day).toLocaleString()}"`)
})

it('marks the commits that only one side has', () => {
  const local = panel({
    commits: [commit({ unshared: true }), commit({ sha: 'b'.repeat(40) })],
  })
  // The dot of a commit the upstream lacks is violet; the next one keeps its lane's colour.
  expect(local).toContain('bg-brand')
  expect(local).not.toContain('bg-warning')

  const remote = panel(
    { ref: 'origin/main', commits: [commit({ unshared: true })] },
    { stored: { path: null, side: 'remote' } },
  )
  expect(remote).toContain('bg-warning')
})

it('names the ref of the side, with the count that only that side has', () => {
  const local = panel({ ahead: 3 })
  expect(local).toContain('main → origin/main')
  expect(local).toContain('3 ahead')
  const remote = panel(
    { ref: 'origin/main', behind: 2 },
    { stored: { path: null, side: 'remote' } },
  )
  expect(remote).toContain('origin/main')
  expect(remote).toContain('2 behind')
})

it('names the reason a side lists nothing', () => {
  const html = panel(
    {
      ref: undefined,
      commits: [],
      note: 'The branch main tracks no upstream branch, so there is nothing to compare.',
    },
    { stored: { path: null, side: 'remote' } },
  )
  expect(html).toContain('tracks no upstream branch')
})

it('reads the next page when Load more is pressed', () => {
  const commits = Array.from({ length: 50 }, (_, index) =>
    commit({ sha: `${index}`.padStart(40, 'a'), short: `a${index}` }),
  )
  const html = panel({ commits, more: true })
  expect(html).toContain('data-git-more')
  buttons.get('data-git-more')?.onClick?.()
  // One page is 50 commits, however many the list already holds: the count grows by 50 each time.
  expect(shell.setStored).toHaveBeenCalledWith({ path: null, side: 'local', count: 100 })
})

it('adds one page to the count, whatever the last read asked for', () => {
  const commits = Array.from({ length: 100 }, (_, index) =>
    commit({ sha: `${index}`.padStart(40, 'a'), short: `a${index}` }),
  )
  panel({ commits, more: true, page: 50 })
  buttons.get('data-git-more')?.onClick?.()
  expect(shell.setStored).toHaveBeenCalledWith({ path: null, side: 'local', count: 150 })
})

it('keeps the list of the same repository and side while the next page arrives', () => {
  const answer = history()
  expect(keptFor({ path: null, side: 'local', data: answer }, { path: null, side: 'local' })).toBe(
    answer,
  )
  expect(keptFor({ path: null, side: 'local', data: answer }, { path: null, side: 'remote' })).toBe(
    undefined,
  )
  expect(
    keptFor({ path: '/home/u/src', side: 'local', data: answer }, { path: null, side: 'local' }),
  ).toBe(undefined)
  expect(keptFor(undefined, { path: null, side: 'local' })).toBe(undefined)
})

it('names the reason that nothing can be listed at all', () => {
  expect(panel({ repos: [], path: undefined, empty: 'no-tracked', commits: [] })).toContain(
    'trackedRepos',
  )
  expect(panel({ repos: [], path: undefined, empty: 'no-tracked' })).toContain(
    '.ultimate/settings.json',
  )
  expect(panel({ empty: 'no-commits', commits: [] })).toContain('no commit yet')
  expect(panel({ empty: 'not-a-repository', commits: [] })).toContain(
    'Git does not find a repository',
  )
})

it('draws one repository as a plain line, and more than one as a menu that opens nothing by itself', () => {
  const one = panel({})
  expect(one).toContain('data-git-repo-line')
  expect(one).not.toContain('data-git-repo-pick')

  const two = panel({
    repos: [
      { name: 'src', path: '/home/u/src' },
      { name: 'api', path: '/home/u/api' },
    ],
  })
  expect(two).toContain('data-git-repo-pick')
  expect(two).toContain('api')
})

it('leaves the drawing of a merge to the lanes of the page', () => {
  const html = panel({
    commits: [
      commit({ sha: 'c'.repeat(40), short: 'ccccccc', parents: ['a'.repeat(40), 'b'.repeat(40)] }),
      commit({ sha: 'a'.repeat(40), parents: ['b'.repeat(40)] }),
      commit({ sha: 'b'.repeat(40), parents: [] }),
    ],
  })
  // A merge opens a second lane, which the last commit closes.
  expect(html.match(/data-git-commit/g)).toHaveLength(3)
  expect(html).toContain('width:23px')
  expect(html).toContain('stroke-emerald-500')
  expect(html).toContain('stroke-sky-500')
  // The dot is a round span, not a circle of a drawing that fills its row.
  expect(html).toContain('bg-emerald-500')
  expect(html).not.toContain('<circle')
})

it('renders a row of the chip on its own, with the Sync it keeps', () => {
  const html = renderToStaticMarkup(
    createElement(Row, {
      now: shell.now,
      onOpen: () => {},
      onSync: () => {},
      repo: { name: 'src', path: '/home/u/src', branch: 'main', ahead: 1, behind: 0 },
      syncing: false,
    }),
  )
  expect(html).toContain('data-git-open')
  expect(html).toContain('data-git-sync')
  expect(html).toContain('1 ahead')
})

/** The components the facet contributes, by slot. */
const contributed = (slot: 'statusline.right' | 'overlay') =>
  (web.slots?.[slot] as { component: ComponentType }[] | undefined)?.map((one) => one.component)

it('keeps the chip and its ask where they were, and adds no other slot', () => {
  expect(contributed('statusline.right')).toHaveLength(1)
  expect(contributed('overlay')).toHaveLength(1)
  expect(Object.keys(web.slots ?? {})).toEqual(['statusline.right', 'overlay'])
})
