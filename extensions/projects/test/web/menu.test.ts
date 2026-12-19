import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RunningProject } from '@ultimate/ext/projects/refs.ts'

const shell = vi.hoisted(() => ({
  list: undefined as RunningProject[] | undefined,
  error: undefined as Error | undefined,
  options: {} as Record<string, { every?: number; on?: unknown; onError?: unknown }>,
  opened: [] as string[],
  selects: [] as { text: string; onSelect: () => void }[],
  clicks: new Map<string, (event: unknown) => void>(),
  items: [] as { text: string; onSelect?: () => void }[],
}))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  // Static rendering reads a store's server snapshot; read the page's own, as the browser does.
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
vi.mock('@/sdk', async () => ({
  api: { action: async () => null },
  cn: (await import('cn')).cn,
  defineWebExtension: (definition: unknown) => definition,
  formatKeys: () => [[]],
  useAction: (ref: { name: string }, _args: unknown, options: { every?: number; on?: unknown }) => {
    shell.options[ref.name] = options
    return {
      data: ref.name === 'list' ? shell.list : undefined,
      error: ref.name === 'list' ? shell.error : undefined,
      loading: false,
      refetch: async () => undefined,
    }
  },
  useDialog: () => [false, () => {}],
  useUltimate: () => ({ open: (dialog: string) => shell.opened.push(dialog) }),
  useViewport: () => 'phone',
}))
const textOf = (node: ReactNode): string => {
  if (node === null || node === undefined || node === false || node === true) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (typeof node === 'object' && 'props' in node) {
    return textOf((node as { props: { children?: ReactNode } }).props.children)
  }
  return ''
}
vi.mock('@/components/ui/dropdown-menu', async () => {
  const React = await import('react')
  return {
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
      'data-project'?: string
      [key: string]: unknown
    }) => {
      shell.items.push({ text: textOf(children), onSelect })
      if (asChild) {
        const child = React.Children.only(children) as React.ReactElement<{
          onClick?: (event: unknown) => void
        }>
        const name = props['data-project'] ?? ''
        if (name && typeof child.props.onClick === 'function')
          shell.clicks.set(name, child.props.onClick)
        return React.cloneElement(child as React.ReactElement<Record<string, unknown>>, {
          ...props,
          className,
        })
      }
      return React.createElement(
        'div',
        { ...props, className, onClick: onSelect, 'data-menu-item': '' },
        children,
      )
    },
  }
})

const page = vi.hoisted(() => ({
  visibilityState: 'visible',
  location: { protocol: 'http:', hostname: '127.0.0.1' },
}))
vi.stubGlobal('document', page)
vi.stubGlobal('location', page.location)

const { ProjectsColumn } = await import('@ultimate/ext/projects/menu.tsx')
const { opening, openProject } = await import('@ultimate/ext/projects/rail.tsx')
const { default: extension } = await import('@ultimate/ext/projects/web.tsx')

const render = () => renderToStaticMarkup(createElement(ProjectsColumn))
const text = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const rows = (html: string) =>
  html
    .split(/(?=<[^<]*data-project=")/)
    .slice(1)
    .map((row) => ({
      name: /data-project="([^"]*)"/.exec(row)?.[1],
      html: row,
    }))
const row = (html: string, name: string) => rows(html).find((each) => each.name === name)!
const sidebarColour = (name: string) => {
  let hash = 0
  for (const character of name) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 360
  return `hsl(${190 + (hash % 90)} 55% 58%)`
}
/** The inside of the element whose opening tag carries `marker`. */
function inside(html: string, marker: string) {
  const start = html.indexOf(marker)
  const inner = html.indexOf('>', start) + 1
  let depth = 1
  let at = inner
  while (depth > 0) {
    const nextOpen = html.indexOf('<div', at)
    const nextClose = html.indexOf('</div>', at)
    if (nextClose === -1) break
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth += 1
      at = nextOpen + 4
    } else {
      depth -= 1
      at = nextClose + 6
    }
  }
  return html.slice(inner, at - 6)
}

const four: RunningProject[] = [
  { name: 'ulti-agent', url: 'http://127.0.0.1:4747', current: true, busy: 0, waiting: 0 },
  { name: 'workspace', url: 'http://127.0.0.1:4748', current: false, busy: 0, waiting: 1 },
  { name: 'migration-tooling', url: 'http://127.0.0.1:4749', current: false, busy: 2, waiting: 0 },
  { name: 'my-app', url: 'http://127.0.0.1:4750', current: false, busy: 1, waiting: 2 },
]

beforeEach(() => {
  shell.list = four
  shell.error = undefined
  shell.opened = []
  shell.clicks.clear()
  shell.items = []
  page.visibilityState = 'visible'
  page.location.protocol = 'http:'
  page.location.hostname = '127.0.0.1'
})
afterEach(() => openProject(undefined))

it('registers the Projects column in the views.menu slot', () => {
  expect(extension.slots?.['views.menu']).toBe(ProjectsColumn)
})

const rowClasses = (html: string) => (/^<[^>]*class="([^"]*)"/.exec(html)?.[1] ?? '').split(' ')
const swatchClasses = (html: string) =>
  (/<span class="([^"]*)" data-swatch/.exec(html)?.[1] ?? '').split(' ')
const nameClasses = (html: string, name: string) =>
  (new RegExp(`<span class="([^"]*)">${name}</span>`).exec(html)?.[1] ?? '').split(' ')
const glowTag = (html: string) => /<span[^>]*data-glow[^>]*>/.exec(html)?.[0] ?? ''

it('shows one row per project in list order, with its colour, name, port and live state', () => {
  const html = render()
  expect(html).toMatch(
    /<div class="px-2 pt-1 pb-1\.5 text-\[11px\] font-medium tracking-\[0\.08em\] text-muted-foreground uppercase">Projects<\/div>/,
  )
  const shown = rows(html)
  expect(shown.map((each) => each.name)).toEqual(four.map((project) => project.name))
  for (const each of shown) {
    expect(each.html).toContain(`background-color:${sidebarColour(each.name!)}`)
    expect(rowClasses(each.html)).toEqual(
      expect.arrayContaining([
        'h-11',
        'shrink-0',
        'gap-2',
        'rounded-sm',
        'px-2',
        'py-0',
        'text-[13px]',
      ]),
    )
    expect(swatchClasses(each.html)).toEqual(expect.arrayContaining(['relative', 'shrink-0']))
  }
  for (const [index, project] of four.entries()) {
    const port = `:${new URL(project.url).port}`
    expect(text(shown[index].html)).toContain(port)
  }
  const current = row(html, 'ulti-agent')
  expect(current.html).toContain('aria-current="page"')
  expect(rowClasses(current.html)).toEqual(
    expect.arrayContaining(['text-brand', 'focus:text-brand', 'data-[disabled]:opacity-100']),
  )
  expect(swatchClasses(current.html)).toEqual(
    expect.arrayContaining([
      'h-5',
      'w-2',
      'rounded-[3px]',
      'outline-1',
      'outline-offset-2',
      'outline-foreground/45',
    ]),
  )
  expect(swatchClasses(current.html)).not.toContain('rounded-[2px]')
  expect(nameClasses(current.html, 'ulti-agent')).toEqual(
    expect.arrayContaining(['truncate', 'text-[13px]', 'font-medium', 'text-brand']),
  )
  expect(nameClasses(current.html, 'ulti-agent')).not.toContain('text-foreground')
  expect(text(current.html)).toContain('ulti-agent this tab · :4747')
  expect(current.html).not.toContain('text-amber-700 dark:text-amber-300')
  expect(current.html).not.toContain('data-glow')
  expect(current.html).not.toContain('var(--color-warning)')

  for (const name of ['workspace', 'migration-tooling', 'my-app']) {
    const other = row(html, name)
    expect(rowClasses(other.html)).not.toContain('text-brand')
    expect(rowClasses(other.html)).not.toContain('focus:text-brand')
    expect(rowClasses(other.html)).not.toContain('data-[disabled]:opacity-100')
    expect(swatchClasses(other.html)).toEqual(
      expect.arrayContaining(['h-4', 'w-1.5', 'rounded-[2px]']),
    )
    expect(swatchClasses(other.html)).not.toContain('h-5')
    expect(swatchClasses(other.html)).not.toContain('rounded-[3px]')
    expect(nameClasses(other.html, name)).toEqual(
      expect.arrayContaining(['truncate', 'text-[13px]', 'font-medium', 'text-foreground']),
    )
    expect(nameClasses(other.html, name)).not.toContain('text-brand')
  }
  const waiting = row(html, 'workspace')
  expect(waiting.html).toContain('var(--color-warning)')
  expect(text(waiting.html)).toContain('workspace 1 for you · :4748')
  expect(waiting.html).toContain('text-amber-700 dark:text-amber-300')
  expect(waiting.html).not.toContain('data-glow')

  const working = row(html, 'migration-tooling')
  expect(working.html).toContain('data-glow')
  expect(glowTag(working.html)).toContain(
    `style="background-color:${sidebarColour('migration-tooling')}"`,
  )
  expect(text(working.html)).toContain('migration-tooling :4749')
  expect(working.html).not.toContain('var(--color-warning)')

  const secondWaiting = row(html, 'my-app')
  expect(secondWaiting.html).toContain('var(--color-warning)')
  expect(text(secondWaiting.html)).toContain('my-app 2 for you · :4750')
  expect(secondWaiting.html).not.toContain('data-glow')
})

it('shows local and remote rows in one flat list, with remote addresses, state and links', () => {
  const local: RunningProject = {
    name: 'ulti-agent',
    url: 'http://127.0.0.1:4747',
    current: true,
    busy: 0,
    waiting: 0,
  }
  const working: RunningProject = {
    name: 'builds',
    url: 'https://builds.tailnet:9443',
    current: false,
    remote: true,
    busy: 1,
    waiting: 0,
  }
  const waiting: RunningProject = {
    name: 'assist',
    url: 'https://laptop.tailnet:8443',
    current: false,
    remote: true,
    busy: 0,
    waiting: 2,
  }
  const offline: RunningProject = {
    name: 'metrics',
    url: 'https://metrics.example.com',
    current: false,
    remote: true,
    offline: true,
  }
  shell.list = [local, working]
  const two = render()
  expect(two).toContain('Projects')
  expect(rows(two).map((each) => each.name)).toEqual(['ulti-agent', 'builds'])
  const other: RunningProject = {
    name: 'workspace',
    url: 'http://127.0.0.1:4748',
    current: false,
    busy: 0,
    waiting: 0,
  }
  shell.list = [local, other, working, waiting, offline]
  const html = render()
  expect(rows(html).map((each) => each.name)).toEqual([
    'ulti-agent',
    'workspace',
    'builds',
    'assist',
    'metrics',
  ])
  const current = row(html, 'ulti-agent')
  expect(current.html).toContain('aria-current="page"')
  expect(text(current.html)).toContain('ulti-agent this tab · :4747')
  expect(current.html).not.toContain('href=')
  for (const name of ['workspace', 'builds', 'assist', 'metrics']) {
    expect(row(html, name).html).not.toContain('aria-current')
  }
  expect(text(row(html, 'workspace').html)).toContain('workspace :4748')
  expect(row(html, 'workspace').html).toContain('href="http://127.0.0.1:4748/"')
  expect(text(row(html, 'builds').html)).toContain('builds builds.tailnet:9443')
  expect(row(html, 'builds').html).toContain('data-glow')
  expect(row(html, 'builds').html).toContain('href="https://builds.tailnet:9443/"')
  expect(swatchClasses(row(html, 'builds').html)).toEqual(
    expect.arrayContaining(['h-4', 'w-1.5', 'rounded-[2px]']),
  )
  expect(swatchClasses(row(html, 'builds').html)).not.toContain('border-dashed')
  const waitingHtml = row(html, 'assist').html
  expect(waitingHtml).toContain('var(--color-warning)')
  expect(text(waitingHtml)).toContain('assist 2 for you · laptop.tailnet:8443')
  expect(waitingHtml).toContain('text-amber-700 dark:text-amber-300')
  expect(waitingHtml).toContain('href="https://laptop.tailnet:8443/"')
  const offlineHtml = row(html, 'metrics').html
  expect(text(offlineHtml)).toContain('metrics offline · metrics.example.com')
  expect(swatchClasses(offlineHtml)).toEqual(
    expect.arrayContaining(['border-dashed', 'bg-transparent']),
  )
  expect(offlineHtml).toContain('background-color:transparent')
  expect(offlineHtml).not.toContain('data-glow')
  expect(offlineHtml).not.toContain('var(--color-warning)')
  expect(offlineHtml).toContain('href="https://metrics.example.com/"')
})

it('renders nothing with zero or one project, and both rows with two', () => {
  shell.list = []
  expect(render()).toBe('')
  shell.list = [four[0]]
  expect(render()).toBe('')
  shell.list = four.slice(0, 2)
  expect(rows(render()).map((each) => each.name)).toEqual(['ulti-agent', 'workspace'])
})

it('links other projects with the target rule and leaves the current one unlinked', () => {
  const loopback = render()
  expect(row(loopback, 'workspace').html).toContain('href="http://127.0.0.1:4748/"')
  expect(row(loopback, 'migration-tooling').html).toContain('href="http://127.0.0.1:4749/"')
  expect(row(loopback, 'ulti-agent').html).not.toContain('<a')
  expect(row(loopback, 'ulti-agent').html).not.toContain('href=')

  page.location.hostname = '192.0.2.10'
  const remote = render()
  expect(row(remote, 'workspace').html).toContain('href="http://192.0.2.10:4748/"')
  expect(row(remote, 'migration-tooling').html).toContain('href="http://192.0.2.10:4749/"')
  expect(row(remote, 'ulti-agent').html).not.toContain('<a')

  expect(opening()).toBeUndefined()
  shell.clicks.get('workspace')?.({
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
  })
  expect(opening()).toBe('http://127.0.0.1:4748')
})

it('opens the picker from the Go to project row', () => {
  render()
  const go = shell.items.find((item) => item.text.includes('Go to project…'))
  expect(go?.onSelect).toBeTypeOf('function')
  go?.onSelect?.()
  expect(shell.opened).toEqual(['projects.picker'])
})

it('reads the list every 4 s only while the page is visible', () => {
  render()
  expect(shell.options.list.onError).toBeTypeOf('function')
  expect(shell.options.list).toMatchObject({ every: 4_000, on: true })
  page.visibilityState = 'hidden'
  render()
  expect(shell.options.list).toMatchObject({ every: undefined, on: false })
})

it('renders nothing until the first answer, and the failure text when the first read fails', () => {
  shell.list = undefined
  expect(render()).toBe('')
  shell.error = new Error('down')
  expect(text(render())).toContain('Could not read the projects.')
  shell.list = four
  expect(rows(render())).toHaveLength(4)
})

it('scrolls the rows at most 176 px high and keeps the Go row outside', () => {
  shell.list = Array.from({ length: 12 }, (_, index) => ({
    name: `project-${index}`,
    url: `http://127.0.0.1:${4800 + index}`,
    current: index === 0,
    busy: 0,
    waiting: 0,
  }))
  const html = render()
  const marker = 'data-projects-rows=""'
  expect(html).toContain(marker)
  const classes = /class="([^"]*)"[^>]*data-projects-rows/.exec(html)?.[1].split(' ') ?? []
  expect(classes).toEqual(expect.arrayContaining(['max-h-44', 'overflow-y-auto']))
  const scrolled = inside(html, marker)
  expect([...scrolled.matchAll(/data-project="([^"]*)"/g)].map((match) => match[1])).toEqual(
    Array.from({ length: 12 }, (_, index) => `project-${index}`),
  )
  expect(scrolled).not.toContain('Go to project…')
  expect(html.slice(html.indexOf(marker))).toContain('Go to project…')
})
