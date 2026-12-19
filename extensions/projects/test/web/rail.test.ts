import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RunningProject } from '@ultimate/ext/projects/refs.ts'

const shell = vi.hoisted(() => ({
  viewport: 'desktop' as 'phone' | 'tablet' | 'desktop',
  list: undefined as RunningProject[] | undefined,
  pin: { pinned: false } as { pinned: boolean } | undefined,
  options: {} as Record<string, { every?: number; on?: unknown; onError?: unknown }>,
  action: (async () => ({ pinned: true })) as (ref: unknown, args: unknown) => Promise<unknown>,
}))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  // Static rendering reads a store's server snapshot; read the page's own, as the browser does.
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
vi.mock('@/sdk', async () => ({
  api: { action: (ref: unknown, args: unknown) => shell.action(ref, args) },
  cn: (await import('cn')).cn,
  useAction: (
    ref: { name: string },
    _args: unknown,
    options: { every?: number; on?: unknown; onError?: unknown },
  ) => {
    shell.options[ref.name] = options
    return {
      data: ref.name === 'list' ? shell.list : shell.pin,
      loading: false,
      refetch: async () => undefined,
    }
  },
  useViewport: () => shell.viewport,
}))
vi.stubGlobal('location', { protocol: 'http:', hostname: '127.0.0.1' })
const page = vi.hoisted(() => ({ visibilityState: 'visible' }))
vi.stubGlobal('document', page)
const { OpeningBar, Rail, openOnPlainClick, openProject, opening, pressPin, watchRestore } =
  await import('@ultimate/ext/projects/rail.tsx')

const render = () => renderToStaticMarkup(createElement(Rail))
const text = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')
/** Each row's markup, from its `data-project` to the next row's. */
const rows = (html: string) =>
  html
    .split(/(?=<[^<]*data-project=")/)
    .slice(1)
    .map((row) => ({
      name: /data-project="([^"]*)"/.exec(row)?.[1],
      title: /title="([^"]*)"/.exec(row)?.[1],
      html: row,
    }))
const row = (html: string, name: string) => rows(html).find((each) => each.name === name)!
/** The classes of a row's swatch. */
const swatch = (html: string) =>
  (/<span class="([^"]*)" data-swatch/.exec(html)?.[1] ?? '').split(' ')
/** The classes of a row's brand bar on the rail's edge. */
const edge = (html: string) =>
  (/<span class="(absolute -left-1\.5[^"]*)"/.exec(html)?.[1] ?? '').split(' ')
/** The sidebar header's colour rule, `projectSwatch` in extensions/lineage/sidebar.tsx. */
function sidebarColour(name: string) {
  let hash = 0
  for (const character of name) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 360
  return `hsl(${190 + (hash % 90)} 55% 58%)`
}

const four: RunningProject[] = [
  { name: 'ulti-agent', url: 'http://127.0.0.1:4747', current: true, busy: 0, waiting: 0 },
  { name: 'workspace', url: 'http://127.0.0.1:4748', current: false, busy: 0, waiting: 1 },
  { name: 'migration-tooling', url: 'http://127.0.0.1:4749', current: false, busy: 2, waiting: 0 },
  { name: 'my-app', url: 'http://127.0.0.1:4750', current: false, busy: 1, waiting: 2 },
]

beforeEach(() => {
  shell.viewport = 'desktop'
  shell.list = four
  shell.pin = { pinned: false }
  page.visibilityState = 'visible'
})
afterEach(() => {
  openProject(undefined)
  vi.useRealTimers()
})

it('renders nothing with fewer than two projects', () => {
  shell.list = [four[0]]
  expect(render()).toBe('')
  shell.list = undefined
  expect(render()).toBe('')
  shell.list = four.slice(0, 2)
  expect(rows(render()).map((each) => each.name)).toEqual(['ulti-agent', 'workspace'])
})

it('renders nothing on a phone', () => {
  shell.viewport = 'phone'
  expect(render()).toBe('')
})

it('shows one swatch per project in list order, in the sidebar colour, with its live state', () => {
  const html = render()
  const shown = rows(html)
  expect(shown.map((each) => each.name)).toEqual(four.map((project) => project.name))
  for (const each of shown)
    expect(each.html).toContain(`background-color:${sidebarColour(each.name!)}`)
  const [current, waiting] = shown
  expect(current.html).toContain('aria-current="page"')
  expect(shown.slice(1).every((each) => !each.html.includes('aria-current'))).toBe(true)
  const ring = 'var(--color-warning)'
  const glow = 'data-glow'
  expect(shown.map((each) => each.html.includes(ring))).toEqual([false, true, false, true])
  expect(shown.map((each) => each.html.includes(glow))).toEqual([false, false, true, false])
  expect(row(html, 'migration-tooling').html).toContain(
    `data-glow="true" style="background-color:${sidebarColour('migration-tooling')}"`,
  )
  // Only this project's row has the brand bar on the edge.
  expect(edge(current.html)).toEqual(expect.arrayContaining(['h-6', 'bg-brand']))
  expect(edge(waiting.html)).toEqual(expect.arrayContaining(['h-0']))
  expect(edge(waiting.html)).not.toContain('bg-brand')
  // This project's swatch is wider and ringed; the others are narrow and faded until hover.
  expect(swatch(current.html)).toEqual(expect.arrayContaining(['w-5', 'outline-1']))
  expect(swatch(current.html)).not.toContain('opacity-70')
  // A project with live state shows in full colour, so its ring or glow reads.
  expect(swatch(waiting.html)).toEqual(expect.arrayContaining(['w-3', 'opacity-100']))
  expect(swatch(waiting.html)).not.toContain('outline-1')
  shell.list = [four[0], { ...four[1], waiting: 0 }]
  expect(swatch(row(render(), 'workspace').html)).toContain('opacity-70')
  expect(shown.map((each) => each.title)).toEqual([
    'ulti-agent · :4747 · this tab',
    'workspace · :4748 · 1 for you',
    'migration-tooling · :4749 · working',
    'my-app · :4750 · 2 for you',
  ])
  // Collapsed, the rail shows no names, and the footer's amber dot says that something waits.
  expect(html).not.toContain('data-wide')
  expect(text(html)).not.toContain('workspace')
  expect(html).toContain('data-waiting-dot')
})

it('shows no amber while nothing waits', () => {
  shell.pin = { pinned: true }
  shell.list = [four[0], { ...four[2], busy: 1 }, { ...four[3], busy: 2, waiting: 0 }]
  const html = render()
  expect(html).not.toContain('data-waiting-dot')
  expect(html).not.toContain('amber')
  expect(text(html)).toContain('0 for you · 2 working')
})

it('shows the header, each name and port, the waiting count and the footer sum when open', () => {
  shell.pin = { pinned: true }
  shell.list = [four[0], four[1], { ...four[2], busy: 1 }, { ...four[3], waiting: 0, busy: 3 }]
  const html = render()
  expect(html).toContain('data-wide')
  const words = text(html)
  expect(words).toContain('Projects 4')
  expect(words).toContain('workspace :4748 1')
  expect(words).toContain('migration-tooling :4749 my-app')
  expect(words).toContain('1 for you · 2 working')
  expect(html).toMatch(/text-amber-700 dark:text-amber-300">1(<!-- -->)? for you/)
  expect(html).toContain('aria-label="Unpin the projects rail" aria-pressed="true"')
  // The open rail marks this project's row; another row lights up only on hover.
  const rowClass = (name: string) =>
    (/class="([^"]*)"/.exec(row(html, name).html)?.[1] ?? '').split(' ')
  expect(rowClass('ulti-agent')).toContain('bg-sidebar-accent')
  expect(rowClass('workspace')).not.toContain('bg-sidebar-accent')
  expect(rowClass('workspace')).toContain('hover:bg-sidebar-accent/50')
  expect(row(html, 'ulti-agent').html).toContain('font-semibold text-foreground">ulti-agent')
  expect(row(html, 'workspace').html).toContain('text-foreground/85">workspace')
  // A row links to the project's own page; this project's row has no link.
  expect(html).toContain('href="http://127.0.0.1:4748/"')
  expect(html).not.toContain('href="http://127.0.0.1:4747/"')
})

it('shows local and remote rows in one flat list, local first, with the remote address on the second line', () => {
  shell.pin = { pinned: true }
  const local: RunningProject = {
    name: 'ulti-agent',
    url: 'http://127.0.0.1:4747',
    current: true,
    busy: 0,
    waiting: 0,
  }
  const remote: RunningProject = {
    name: 'assist',
    url: 'https://laptop.tailnet:8443',
    current: false,
    remote: true,
    busy: 0,
    waiting: 0,
  }
  shell.list = [local, remote]
  const two = render()
  expect(rows(two).map((each) => each.name)).toEqual(['ulti-agent', 'assist'])
  expect(text(row(two, 'ulti-agent').html)).toContain('ulti-agent :4747')
  expect(text(row(two, 'assist').html)).toContain('assist laptop.tailnet:8443')
  expect(row(two, 'assist').title).toBe('assist · laptop.tailnet:8443')
  const other: RunningProject = {
    name: 'workspace',
    url: 'http://127.0.0.1:4748',
    current: false,
    busy: 0,
    waiting: 0,
  }
  shell.list = [local, other, remote]
  const mixed = render()
  expect(rows(mixed).map((each) => each.name)).toEqual(['ulti-agent', 'workspace', 'assist'])
  shell.list = [local, { ...remote, name: 'metrics', url: 'https://metrics.example.com' }]
  expect(text(render())).toContain('metrics metrics.example.com')
  expect(row(mixed, 'ulti-agent').html).toContain('aria-current="page"')
  expect(edge(row(mixed, 'ulti-agent').html)).toEqual(expect.arrayContaining(['h-6', 'bg-brand']))
  for (const name of ['workspace', 'assist']) {
    expect(row(mixed, name).html).not.toContain('aria-current')
    expect(edge(row(mixed, name).html)).not.toContain('bg-brand')
  }
})

it('shows remote waiting, working and offline state in the rail and includes remote rows in the footer totals', () => {
  shell.pin = { pinned: true }
  const local: RunningProject = {
    name: 'ulti-agent',
    url: 'http://127.0.0.1:4747',
    current: true,
    busy: 0,
    waiting: 0,
  }
  shell.list = [
    local,
    {
      name: 'assist',
      url: 'https://laptop.tailnet:8443',
      current: false,
      remote: true,
      busy: 0,
      waiting: 2,
    },
    {
      name: 'builds',
      url: 'https://builds.tailnet:9443',
      current: false,
      remote: true,
      busy: 1,
      waiting: 0,
    },
    {
      name: 'metrics',
      url: 'https://metrics.example.com',
      current: false,
      remote: true,
      offline: true,
    },
  ]
  const html = render()
  const waiting = row(html, 'assist')
  expect(waiting.html).toContain('var(--color-warning)')
  expect(waiting.html).toMatch(/text-amber-700[^"]*dark:text-amber-300">2/)
  expect(text(waiting.html)).toContain('assist laptop.tailnet:8443 2')
  const working = row(html, 'builds')
  expect(working.html).toContain('data-glow')
  expect(swatch(working.html)).not.toContain('border-dashed')
  const offline = row(html, 'metrics')
  expect(swatch(offline.html)).toEqual(expect.arrayContaining(['border-dashed', 'bg-transparent']))
  expect(offline.html).toContain('background-color:transparent')
  expect(offline.html).toContain('href="https://metrics.example.com/"')
  expect(text(offline.html)).toContain('offline · metrics.example.com')
  expect(offline.title).toBe('metrics · offline · metrics.example.com')
  expect(text(html)).toContain('2 for you · 1 working')
  expect(row(html, 'ulti-agent').html).toContain('aria-current="page"')
  for (const name of ['assist', 'builds', 'metrics']) {
    expect(row(html, name).html).not.toContain('aria-current')
    expect(swatch(row(html, name).html)).not.toContain('outline-1')
  }
  expect(offline.html).not.toContain('data-glow')
  expect(offline.html).not.toContain('var(--color-warning)')
})

it('stays collapsed until the shared pin is read', () => {
  shell.pin = undefined
  expect(render()).not.toContain('data-wide')
})

it('keeps the pinned rail beside the app, and the collapsed one over it', () => {
  // The outer box takes the rail's width in the layout: 272 px pinned, the 56 px column otherwise.
  const outer = () => /^<div class="([^"]*)"/.exec(render())?.[1].split(' ')
  expect(outer()).toEqual(['relative', 'shrink-0', 'w-14'])
  shell.pin = { pinned: true }
  expect(outer()).toEqual(['relative', 'shrink-0', 'w-68'])
})

it('polls every 4 s only while the tab is visible', () => {
  render()
  // A failed poll stays quiet: the rail keeps its last answer.
  expect(shell.options.list.onError).toBeTypeOf('function')
  expect(shell.options.pin.onError).toBeTypeOf('function')
  expect(shell.options.list).toMatchObject({ every: 4_000, on: true })
  expect(shell.options.pin).toMatchObject({ every: 30_000, on: true })
  page.visibilityState = 'hidden'
  render()
  expect(shell.options.list).toMatchObject({ every: undefined, on: false })
  expect(shell.options.pin).toMatchObject({ every: undefined, on: false })
})

it('shows "opening…" on the clicked row', () => {
  shell.pin = { pinned: true }
  openProject('http://127.0.0.1:4748')
  const workspace = row(render(), 'workspace')
  expect(text(workspace.html)).toContain('opening…')
  expect(workspace.title).toBe('workspace · :4748 · 1 for you · opening')
  // The swatch and the edge bar both pulse, and the edge bar shows as on this project's row.
  expect(workspace.html.match(/animate-pulse-dot/g)).toHaveLength(2)
  expect(edge(workspace.html)).toEqual(expect.arrayContaining(['h-6', 'bg-brand']))
  expect(swatch(workspace.html)).toContain('w-5')
  expect(row(render(), 'my-app').html).not.toContain('animate-pulse-dot')
})

it('shows the opening bar only while a project opens', () => {
  expect(renderToStaticMarkup(createElement(OpeningBar))).toBe('')
  openProject('http://127.0.0.1:4748')
  expect(renderToStaticMarkup(createElement(OpeningBar))).toContain('animate-sweep')
})

it('opens on a plain left click only', () => {
  const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false }
  for (const modified of [
    { button: 1 },
    { metaKey: true },
    { ctrlKey: true },
    { shiftKey: true },
    { altKey: true },
  ]) {
    openOnPlainClick({ ...click, ...modified }, 'http://127.0.0.1:4748')
    expect(opening()).toBeUndefined()
  }
  openOnPlainClick(click, 'http://127.0.0.1:4748')
  expect(opening()).toBe('http://127.0.0.1:4748')
})

it('clears the opening state when Back restores the page', () => {
  const restored = new EventTarget()
  const stop = watchRestore(restored)
  openProject('http://127.0.0.1:4748')
  restored.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: false }))
  expect(opening()).toBe('http://127.0.0.1:4748')
  restored.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
  expect(opening()).toBeUndefined()
  stop()
  openProject('http://127.0.0.1:4748')
  restored.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
  expect(opening()).toBe('http://127.0.0.1:4748')
})

it('clears the opening state 15 s after the latest click', () => {
  vi.useFakeTimers()
  openProject('http://127.0.0.1:4748')
  vi.advanceTimersByTime(10_000)
  openProject('http://127.0.0.1:4749')
  vi.advanceTimersByTime(10_000)
  expect(opening()).toBe('http://127.0.0.1:4749')
  vi.advanceTimersByTime(5_000)
  expect(opening()).toBeUndefined()
})

it('shows a pressed pin at once and the shared value after the save', async () => {
  const pressed: (boolean | undefined)[] = []
  const saved: unknown[] = []
  let refetched = 0
  shell.action = async (_ref, args) => {
    saved.push(args)
    return { pinned: true }
  }
  await pressPin(
    true,
    (value) => pressed.push(value),
    async () => refetched++,
  )
  expect({ pressed, saved, refetched }).toEqual({
    pressed: [true, undefined],
    saved: [{ pinned: true }],
    refetched: 1,
  })
  shell.action = async () => {
    throw new Error('disk full')
  }
  await expect(
    pressPin(
      false,
      (value) => pressed.push(value),
      async () => 0,
    ),
  ).rejects.toThrow('disk full')
  expect(pressed.slice(2)).toEqual([false, undefined])
})
