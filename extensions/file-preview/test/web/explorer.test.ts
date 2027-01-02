/**
 * Replay the Files panel without a DOM: record the elements each render makes, press a row or a control, render again,
 * and check the reads the panel asks for and the state it keeps.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { FileRead, FolderList, Root } from '../../refs.ts'

type Element = { type: unknown; props: Record<string, unknown> }
type Stored = { root: string; expanded: string[] }
const state = vi.hoisted(() => ({
  records: [] as Element[],
  hooks: { index: 0, values: new Map<number, unknown>() },
  reads: [] as { name: string; args: unknown; options: Record<string, unknown> }[],
  roots: [] as Root[] | undefined,
  rootsError: undefined as Error | undefined,
  lists: {} as Record<string, FolderList>,
  listErrors: {} as Record<string, Error>,
  uiKey: undefined as string | undefined,
  read: undefined as FileRead | undefined,
  stored: { root: 'conversation', expanded: [] } as Stored,
  open: true,
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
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
// State survives the renders, so pressing a control shows what the next render draws.
vi.mock('react', async (original) => {
  const real = await original<typeof import('react')>()
  return {
    ...real,
    useState: (initial: unknown) => {
      const index = state.hooks.index++
      if (!state.hooks.values.has(index)) state.hooks.values.set(index, initial)
      return [
        state.hooks.values.get(index),
        (value: unknown) =>
          state.hooks.values.set(
            index,
            typeof value === 'function'
              ? (value as (previous: unknown) => unknown)(state.hooks.values.get(index))
              : value,
          ),
      ]
    },
  }
})
vi.mock('@/sdk', async () => ({
  cn: (await import('cn')).cn,
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (extension: unknown) => extension,
  provide: (point: unknown, value: unknown) => ({ point, value }),
  errorMessage: (await import('@/sdk/format.ts')).errorMessage,
  formatBytes: (await import('@/sdk/format.ts')).formatBytes,
  shortenPath: (await import('@/sdk/format.ts')).shortenPath,
  useAction: (ref: { name: string }, args: unknown, options: Record<string, unknown> = {}) => {
    state.reads.push({ name: ref.name, args, options })
    const path = (args as { path?: string } | null)?.path ?? ''
    const data =
      ref.name === 'roots'
        ? state.roots && { roots: state.roots }
        : ref.name === 'list'
          ? state.lists[path]
          : state.read
    const error =
      ref.name === 'roots'
        ? state.rootsError
        : ref.name === 'list'
          ? state.listErrors[path]
          : undefined
    return { data, error, loading: data === undefined, refetch: async () => data }
  },
  useCopy: () => ({ copied: false, copy: () => {} }),
  useExtensionUiState: (key: string) => {
    state.uiKey = key
    return [
      state.stored,
      (next: Stored | ((previous: Stored) => Stored)) => {
        state.stored = typeof next === 'function' ? next(state.stored) : next
      },
    ]
  },
  usePanels: () => ({ open: state.open, active: undefined, tabs: [] }),
}))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: unknown; open: boolean }) =>
    open === undefined || open ? children : null,
  DialogContent: ({ children }: { children: unknown }) => children,
  DialogDescription: () => null,
  DialogTitle: () => null,
}))
// Inline the menu for static rendering: these tests have no browser portal.
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children?: unknown }) => h('div', null, children as never),
  DropdownMenuContent: ({ children }: { children?: unknown }) => h('div', null, children as never),
  DropdownMenuRadioGroup: ({ children }: { children?: unknown }) =>
    h('div', null, children as never),
  DropdownMenuRadioItem: ({ children }: { children?: unknown }) =>
    h('div', null, children as never),
  DropdownMenuTrigger: ({ children }: { children?: unknown }) => children,
}))

const { FilesPanel } = await import('../../explorer.tsx')
const { default: web } = await import('../../web.tsx')

const root = (kind: Root['kind'], path: string, label: string): Root => ({
  kind,
  key: kind === 'folder' ? `folder:${path}` : kind,
  label,
  path,
})
const listed = (path: string, entries: [string, 'folder' | 'file'][], total?: number) => ({
  state: 'listed' as const,
  path,
  entries: entries.map(([name, kind]) => ({ name, kind })),
  total: total ?? entries.length,
})

beforeEach(() => {
  state.hooks.values.clear()
  state.roots = [
    root('conversation', '/w', 'This conversation'),
    root('project', '/p', 'Project'),
    root('system', '/', 'File system'),
  ]
  state.lists = {
    '/w': listed('/w', [
      ['src', 'folder'],
      ['a.md', 'file'],
    ]),
    '/w/src': listed('/w/src', [['b.ts', 'file']]),
    '/p': listed('/p', [['p.txt', 'file']]),
  }
  state.read = undefined
  state.stored = { root: 'conversation', expanded: [] }
  state.open = true
  state.rootsError = undefined
  state.listErrors = {}
})

/** Render the panel once, and answer its HTML. */
const render = () => {
  state.records.length = 0
  state.hooks.index = 0
  state.reads = []
  return renderToStaticMarkup(h(FilesPanel))
}
const rows = () => state.records.filter((item) => item.props['data-files-entry'] !== undefined)
const row = (path: string) => {
  const found = rows().find((item) => item.props['data-files-entry'] === path)
  expect(found, `row ${path}`).toBeDefined()
  return found!
}
const press = (item: Element) => (item.props.onClick as () => void)()
const listsAsked = () =>
  state.reads
    .filter((read) => read.name === 'list')
    .map((read) => (read.args as { path: string }).path)

it('shows the root in its header and the entries as rows, with an expanded folder indented below it', () => {
  state.stored = { root: 'conversation', expanded: ['/w/src'] }
  const html = render()
  expect(html).toContain('This conversation')
  // The header shows the root's path beside its label.
  expect(
    state.records.some(
      (item) => item.type === 'span' && item.props.title === '/w' && item.props.children === '/w',
    ),
  ).toBe(true)
  expect(
    rows().map((item) => [item.props['data-files-entry'], item.props['data-files-kind']]),
  ).toEqual([
    ['/w/src', 'folder'],
    ['/w/src/b.ts', 'file'],
    ['/w/a.md', 'file'],
  ])
  const indent = (path: string) => (row(path).props.style as { paddingLeft: number }).paddingLeft
  expect(indent('/w/src')).toBe(10)
  expect(indent('/w/src/b.ts')).toBe(24)
  expect(indent('/w/a.md')).toBe(10)
  expect(row('/w/src').props['aria-expanded']).toBe(true)
  expect(row('/w/src').props.title).toBe('/w/src')
  expect(row('/w/a.md').props.title).toBe('Preview /w/a.md')
  // The picker names the root, and its menu offers every root.
  expect(state.records.some((item) => item.props['aria-label'] === 'Root: This conversation')).toBe(
    true,
  )
  expect(html).toContain('Project')
  expect(html).toContain('File system')
  // The panel keeps its state under its own key.
  expect(state.uiKey).toBe('files')
  // No folder here is capped, so no total line shows.
  expect(html).not.toContain('Showing')
})

it('names a child of the file system root without a doubled slash, and shortens paths under home', () => {
  state.roots = [root('home', '/h', 'Home'), root('system', '/', 'File system')]
  state.stored = { root: 'system', expanded: [] }
  state.lists['/'] = listed('/', [['bin', 'folder']])
  render()
  expect(rows().map((item) => item.props['data-files-entry'])).toEqual(['/bin'])

  state.roots = [root('conversation', '/h/w', 'This conversation'), root('home', '/h', 'Home')]
  state.stored = { root: 'conversation', expanded: [] }
  state.lists['/h/w'] = listed('/h/w', [])
  const html = render()
  // The header and the menu show the path under home with `~`.
  expect(
    state.records.filter((item) => item.type === 'span' && item.props.children === '~/w'),
  ).toHaveLength(2)
  expect(html).not.toContain('>/h/w<')
})

it('shows a line while the roots and the first folder load, and nothing for a deeper folder', () => {
  state.roots = undefined
  expect(render()).toContain('reading the folders…')
  state.roots = [root('conversation', '/w', 'This conversation')]
  state.lists = { '/w': listed('/w', [['src', 'folder']]) }
  state.stored = { root: 'conversation', expanded: ['/w/src'] }
  const html = render()
  expect(html).not.toContain('reading the folder')
  delete state.lists['/w']
  expect(render()).toContain('reading the folder…')
})

it('shows why the roots or a folder could not be read', () => {
  state.rootsError = new Error('roots failed')
  state.roots = undefined
  const html = render()
  expect(html).toContain('roots failed')
  expect(html).not.toContain('reading the folders')

  state.rootsError = undefined
  state.roots = [root('conversation', '/w', 'This conversation')]
  state.listErrors['/w'] = new Error('list failed')
  expect(render()).toContain('Cannot read this folder · list failed')
})

it('says why a folder shows no entries, and how many a capped folder holds', () => {
  state.stored = { root: 'conversation', expanded: ['/w/src', '/w/big'] }
  state.lists['/w'] = listed('/w', [
    ['big', 'folder'],
    ['src', 'folder'],
  ])
  state.lists['/w/src'] = { state: 'unreadable', path: '/w/src' }
  state.lists['/w/big'] = listed('/w/big', [['f0001', 'file']], 1001)
  const html = render()
  expect(html).toContain('Cannot read this folder')
  expect(html).toContain('Showing 1 of 1001 entries')
  expect(html).not.toContain('Showing 2 of 2')
  // A line sits under its folder's entries: one level in, past the chevron.
  const notes = state.records.filter((item) => item.props['data-files-note'] !== undefined)
  expect(notes.map((item) => (item.props.style as { paddingLeft: number }).paddingLeft)).toEqual([
    40, 40,
  ])
})

it('expands a folder on a click and collapses it on a second, and keeps the expanded folders', () => {
  state.stored = { root: 'conversation', expanded: ['/p'] }
  render()
  expect(listsAsked()).toEqual(['/w'])
  press(row('/w/src'))
  expect(state.stored.expanded).toEqual(['/p', '/w/src'])
  render()
  expect(listsAsked()).toEqual(['/w', '/w/src'])
  press(row('/w/src'))
  // Only the pressed folder closes; another open folder stays open.
  expect(state.stored.expanded).toEqual(['/p'])
  render()
  expect(listsAsked()).toEqual(['/w'])
})

it('opens the preview of a file for its absolute path, named relative to the root', () => {
  state.stored = { root: 'conversation', expanded: ['/w/src'] }
  render()
  expect(state.reads.some((read) => read.name === 'read')).toBe(false)
  press(row('/w/src/b.ts'))
  state.read = {
    state: 'text',
    path: '/w/src/b.ts',
    text: 'one\n',
    size: 4,
    handle: 'a'.repeat(32),
  }
  render()
  expect(state.reads.filter((read) => read.name === 'read').map((read) => read.args)).toEqual([
    { path: '/w/src/b.ts' },
  ])
  // The dialog's header names the file relative to the root, and keeps the full path as its title.
  expect(
    state.records.some(
      (item) =>
        item.type === 'span' &&
        item.props.children === 'src/b.ts' &&
        item.props.title === '/w/src/b.ts',
    ),
  ).toBe(true)

  // The dialog's close control closes it again.
  const close = state.records.find((item) => item.props['aria-label'] === 'Close the preview')
  expect(close, 'close control').toBeDefined()
  press(close!)
  render()
  expect(state.reads.some((read) => read.name === 'read')).toBe(false)
})

it('shows the picked root, follows the shown conversation, and falls back to the first root', () => {
  render()
  const group = state.records.find((item) => typeof item.props.onValueChange === 'function')
  expect(group, 'root picker').toBeDefined()
  ;(group!.props.onValueChange as (key: string) => void)('project')
  expect(state.stored.root).toBe('project')
  render()
  expect(listsAsked()).toEqual(['/p'])

  // `This conversation` is stored as its kind, so another shown conversation shows its own folder.
  state.stored = { root: 'conversation', expanded: [] }
  state.roots = [
    root('conversation', '/other', 'This conversation'),
    root('system', '/', 'File system'),
  ]
  state.lists['/other'] = listed('/other', [])
  render()
  expect(listsAsked()).toEqual(['/other'])

  // A stored root that the answer lacks, as `Project` when the conversation works in the project root, shows the first.
  state.stored = { root: 'project', expanded: [] }
  render()
  expect(listsAsked()).toEqual(['/other'])
})

it('reads each shown folder every 10 seconds only while the panel is open, and again at once on refresh', () => {
  state.stored = { root: 'conversation', expanded: ['/w/src'] }
  state.open = false
  render()
  for (const read of state.reads) expect(read.options).toMatchObject({ enabled: false })

  state.open = true
  render()
  const lists = state.reads.filter((read) => read.name === 'list')
  expect(lists).toHaveLength(2)
  for (const read of lists) expect(read.options).toMatchObject({ enabled: true, every: 10_000 })
  const before = lists.map((read) => read.options.on)

  const refresh = state.records.find((item) => item.props['aria-label'] === 'Refresh the files')
  expect(refresh, 'refresh control').toBeDefined()
  press(refresh!)
  render()
  // A changed `on` makes each read ask again at once.
  const after = state.reads.filter((read) => read.name === 'list').map((read) => read.options.on)
  expect(after).toHaveLength(2)
  after.forEach((on, index) => expect(on).not.toEqual(before[index]))
})

it('adds a Files tab after the Git tab, and a palette command that opens it', async () => {
  const facet = web as unknown as {
    panels: { id: string; title: string; icon: unknown; order?: number }[]
    commands: {
      id: string
      title: string
      run: (context: { openPanel: (id: string) => void }) => void
    }[]
  }
  const panel = facet.panels.find((one) => one.id === 'files')
  expect(panel).toMatchObject({ title: 'Files' })
  expect(panel?.icon).toBe((await import('lucide-react')).FolderIcon)
  // The Git panel's order is 2.6.
  expect(panel!.order!).toBeGreaterThan(2.6)
  const command = facet.commands.find((one) => one.title === 'Show files')
  expect(command, 'Show files command').toBeDefined()
  const opened: string[] = []
  command!.run({ openPanel: (id) => opened.push(id) })
  expect(opened).toEqual(['files'])
})
