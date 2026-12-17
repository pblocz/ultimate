import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  records: [] as unknown[],
  shown: 'agent' as string | undefined,
  open: true,
  shownSurfaces: [] as string[],
  items: new Map<string, () => void>(),
}))

vi.mock('@/components/ui/dropdown-menu', async () => {
  const React = await import('react')
  return {
    DropdownMenu: ({ children }: { children?: ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    DropdownMenuTrigger: ({ children }: { children?: ReactNode }) =>
      React.createElement('div', { 'data-trigger': '' }, children),
    DropdownMenuContent: ({ children, className }: { children?: ReactNode; className?: string }) =>
      state.open ? React.createElement('div', { className, 'data-content': '' }, children) : null,
    DropdownMenuLabel: ({ children, className }: { children?: ReactNode; className?: string }) =>
      React.createElement('div', { className }, children),
    DropdownMenuItem: ({
      children,
      className,
      onSelect,
      asChild,
      ...props
    }: {
      children?: ReactNode
      className?: string
      onSelect?: () => void
      asChild?: boolean
      'data-surface'?: string
      [key: string]: unknown
    }) => {
      const id = props['data-surface'] ?? ''
      if (id && onSelect) state.items.set(id, onSelect)
      if (asChild) {
        const child = React.Children.only(children) as React.ReactElement<Record<string, unknown>>
        return React.cloneElement(child, { ...props, className })
      }
      return React.createElement(
        'div',
        { ...props, className, onClick: onSelect, 'data-item': '' },
        children,
      )
    },
  }
})

vi.mock('../../web/src/sdk/actions.ts', () => ({
  actions: {
    showSurface: (id: string) => {
      state.shownSurfaces.push(id)
    },
  },
  layout: { has: () => false },
  regionOpen: () => false,
}))

vi.mock('../../web/src/sdk/hooks.ts', async () => {
  const React = await import('react')
  return {
    ExtensionNameContext: React.createContext<string | undefined>(undefined),
    useExtensions: () => state.records,
    useStore: (select: (value: { ui: { surface?: { id: string } } }) => unknown) =>
      select({ ui: { surface: state.shown ? { id: state.shown } : undefined } }),
    useSystem: () => ({ project: { root: '/project', name: 'workspace' } }),
  }
})

vi.mock('../../web/src/app/titlebar.tsx', async () => {
  const React = await import('react')
  return {
    Wordmark: () => React.createElement('span', null, 'ULTIMATE'),
    WithProjectLabel: ({ children }: { children: (label: undefined) => ReactNode }) =>
      children(undefined),
  }
})

vi.mock('../../web/src/sdk/client.ts', () => ({
  api: { action: async () => null },
  reads: {},
  registry: { getSnapshot: () => [], subscribe: () => () => {} },
  store: { getState: () => ({}), subscribe: () => () => {} },
  uiState: {},
}))

const { Views } = await import('../../web/src/app/views.tsx')

const Icon = ({ className }: { className?: string }) =>
  createElement('svg', { className, 'data-icon': '' })
const surface = (id: string, title: string, order: number) => ({
  id,
  title,
  icon: Icon,
  order,
  component: () => null,
})
const records = (surfaces: ReturnType<typeof surface>[], slot?: () => ReactNode) => [
  {
    name: 'surfaces',
    version: 1,
    loading: false,
    extension: { surfaces },
  },
  ...(slot
    ? [
        {
          name: 'extra',
          version: 1,
          loading: false,
          extension: { slots: { 'views.menu': slot } },
        },
      ]
    : []),
]

const render = () => renderToStaticMarkup(createElement(Views, { content: { current: null } }))
const surfacesIn = (html: string) =>
  [...html.matchAll(/data-surface="([^"]*)"/g)].map((match) => match[1])
const classesOfSurface = (html: string, id: string) => {
  const tag = new RegExp(`<[^>]*data-surface="${id}"[^>]*>`).exec(html)?.[0] ?? ''
  return (/class="([^"]*)"/.exec(tag)?.[1] ?? '').split(' ')
}
const iconClasses = (html: string) =>
  [...html.matchAll(/<svg class="([^"]*)"[^>]*data-icon=""/g)].map((match) => match[1].split(' '))

beforeEach(() => {
  state.open = true
  state.shown = 'agent'
  state.shownSurfaces = []
  state.items.clear()
  state.records = records([
    surface('agent', 'Agent', 0),
    surface('backlog', 'Backlog', 2),
    surface('inbox', 'Inbox', 1),
  ])
})

it('shows the surfaces as a two-column grid of 44 px tiles in order, marking the shown one', () => {
  state.shown = 'inbox'
  const html = render()
  expect(html).toMatch(/class="[^"]*\bgrid\b[^"]*\bgrid-cols-2\b[^"]*"/)
  expect(surfacesIn(html)).toEqual(['agent', 'inbox', 'backlog'])
  for (const id of ['agent', 'inbox', 'backlog']) {
    expect(classesOfSurface(html, id)).toEqual(
      expect.arrayContaining([
        'h-11',
        'gap-2',
        'rounded-sm',
        'px-2',
        'py-0',
        'text-[13px]',
        'font-medium',
      ]),
    )
  }
  expect(classesOfSurface(html, 'inbox')).toEqual(
    expect.arrayContaining(['bg-accent', 'text-brand', 'focus:text-brand']),
  )
  for (const id of ['agent', 'backlog']) {
    expect(classesOfSurface(html, id)).not.toContain('bg-accent')
    expect(classesOfSurface(html, id)).not.toContain('text-brand')
  }
  const icons = iconClasses(html)
  expect(icons).toHaveLength(3)
  for (const classes of icons)
    expect(classes).toEqual(expect.arrayContaining(['size-4', 'shrink-0']))
  expect(icons[1]).toContain('text-brand')
  expect(icons[0]).toContain('text-muted-foreground')
  expect(icons[2]).toContain('text-muted-foreground')
  expect(html).toMatch(/<div[^>]*aria-current="page"[^>]*data-surface="inbox"/)
  expect(html).not.toContain('data-surface="agent" aria-current')
  expect(html).not.toContain('aria-current="page" data-surface="agent"')
  expect(html).not.toContain('aria-current="page" data-surface="backlog"')
  state.items.get('backlog')?.()
  expect(state.shownSurfaces).toEqual(['backlog'])
})

it('renders the views.menu slot in an empty-hidden column beside the grid only while open', () => {
  state.shown = 'agent'
  state.records = records([surface('agent', 'Agent', 0)], () =>
    createElement('div', { 'data-slot-item': '' }, 'projects'),
  )
  state.open = true
  const open = render()
  const grid = open.indexOf('grid-cols-2')
  const column = open.indexOf('empty:hidden')
  const slot = open.indexOf('data-slot-item')
  expect(grid).toBeGreaterThan(-1)
  expect(column).toBeGreaterThan(grid)
  expect(slot).toBeGreaterThan(column)
  expect(open).toMatch(/class="[^"]*empty:hidden[^"]*"><div data-slot-item=""/)

  state.records = records([surface('agent', 'Agent', 0)], () => null)
  const empty = render()
  expect(empty).toMatch(/class="[^"]*\bempty:hidden\b[^"]*"><\/div>/)

  state.records = records([surface('agent', 'Agent', 0)], () =>
    createElement('div', { 'data-slot-item': '' }, 'projects'),
  )
  state.open = false
  const closed = render()
  expect(closed).not.toContain('data-slot-item')
  expect(closed).not.toContain('grid-cols-2')
})
