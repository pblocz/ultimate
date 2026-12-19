import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RunningProject } from '@ultimate/ext/projects/refs.ts'

const shell = vi.hoisted(() => ({
  open: true,
  answer: {} as { data?: RunningProject[]; error?: Error },
  options: {} as { onError?: unknown },
  closed: [] as boolean[],
  select: new Map<string, () => void>(),
  keyDown: undefined as ((event: unknown) => void) | undefined,
}))
vi.mock('@/sdk', async () => ({
  api: { action: async () => ({ pinned: false }) },
  cn: (await import('cn')).cn,
  defineWebExtension: (definition: unknown) => definition,
  formatKeys: (keys: string) => [keys.split('+').map((key) => ({ mod: '⌘', enter: '↵' })[key])],
  useAction: (_ref: unknown, _args: unknown, options: { onError?: unknown }) => {
    shell.options = options
    return { ...shell.answer, loading: false, refetch: async () => undefined }
  },
  useDialog: () => [shell.open, (open: boolean) => shell.closed.push(open)],
  useViewport: () => 'desktop',
}))
// A portal renders nothing on the server, and cmdk filters rows: the dialog renders in place, and each entry renders
// its content with the words the filter matches and whether it can be chosen.
const pass = ({ children }: { children?: ReactNode }) => children ?? null
vi.mock('@/components/ui/dialog', () => ({
  Dialog: pass,
  DialogContent: pass,
  DialogDescription: pass,
  DialogTitle: pass,
}))
vi.mock('@/components/ui/command', () => ({
  Command: ({
    children,
    onKeyDown,
  }: {
    children?: ReactNode
    onKeyDown?: (event: unknown) => void
  }) => {
    shell.keyDown = onKeyDown
    return children ?? null
  },
  CommandEmpty: ({ children }: { children?: ReactNode }) =>
    createElement('p', { 'data-empty': '' }, children),
  CommandInput: () => null,
  CommandList: pass,
  CommandItem: ({
    children,
    disabled,
    keywords,
    onSelect,
  }: {
    children?: ReactNode
    disabled?: boolean
    keywords?: string[]
    onSelect?: () => void
  }) => {
    if (onSelect) shell.select.set(keywords?.join(' ') ?? '', onSelect)
    return createElement(
      'div',
      { 'data-item': keywords?.join(' '), 'data-disabled': disabled ? '' : undefined },
      children,
    )
  },
}))
const visited = vi.hoisted(() => [] as string[])
vi.stubGlobal('location', {
  protocol: 'http:',
  hostname: '127.0.0.1',
  assign: (url: string) => visited.push(url),
})
vi.stubGlobal('window', { location, open: () => {} })
const { Picker, byName, go, newTabChoice, openWith, pickerDialog } =
  await import('@ultimate/ext/projects/picker.tsx')
const { opening, openProject } = await import('@ultimate/ext/projects/rail.tsx')
const { default: extension } = await import('@ultimate/ext/projects/web.tsx')

const projects: RunningProject[] = [
  { name: 'ulti-agent', url: 'http://127.0.0.1:4747', current: true, busy: 1, waiting: 0 },
  { name: 'workspace', url: 'http://127.0.0.1:4748', current: false, busy: 1, waiting: 1 },
  { name: 'migration-tooling', url: 'http://127.0.0.1:4749', current: false, busy: 2 },
  { name: 'my-app', url: 'http://127.0.0.1:4750', current: false, busy: 0, waiting: 0 },
]
const render = () => renderToStaticMarkup(createElement(Picker))
const text = (html: string) =>
  html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
/** Each entry's words, from its `data-item` to the next. */
const entries = (html: string) =>
  html
    .split(/(?=<div data-item=)/)
    .slice(1)
    .map((entry) => ({
      name: /data-item="([^"]*)"/.exec(entry)?.[1],
      disabled: /^<div data-item="[^"]*" data-disabled/.test(entry),
      busyDot: entry.includes('animate-pulse-dot'),
      words: text(entry.split('<div class="flex items-center gap-3')[0]),
    }))

beforeEach(() => {
  shell.open = true
  shell.answer = { data: projects }
})
afterEach(() => openProject(undefined))

it('registers Go to project…, which opens the picker', async () => {
  const command = extension.commands?.find((item) => item.title === 'Go to project…')
  const opened: string[] = []
  expect(command).toBeDefined()
  await command!.run({ open: (id: string) => opened.push(id) } as never)
  expect(opened).toEqual([pickerDialog])
})

it('offers one entry per running project, by its name, with its state', () => {
  expect(entries(render())).toEqual([
    { name: 'ulti-agent', disabled: true, busyDot: true, words: 'ulti-agent this tab' },
    { name: 'workspace', disabled: false, busyDot: false, words: 'workspace 1 for you :4748' },
    { name: 'migration-tooling', disabled: false, busyDot: true, words: 'migration-tooling :4749' },
    { name: 'my-app', disabled: false, busyDot: false, words: 'my-app :4750' },
  ])
  expect(text(render())).toContain('↵ go ⌘ ↵ new tab esc close')
})

it('lists remote projects with their addresses and opens them in this tab or a new tab', () => {
  const working: RunningProject = {
    name: 'assist',
    url: 'https://laptop.tailnet:8443',
    current: false,
    remote: true,
    busy: 2,
    waiting: 0,
  }
  const offline: RunningProject = {
    name: 'metrics',
    url: 'https://metrics.example.com',
    current: false,
    remote: true,
    offline: true,
  }
  shell.answer = { data: [projects[0], projects[1], working, offline] }
  expect(entries(render())).toEqual([
    { name: 'ulti-agent', disabled: true, busyDot: true, words: 'ulti-agent this tab' },
    { name: 'workspace', disabled: false, busyDot: false, words: 'workspace 1 for you :4748' },
    { name: 'assist', disabled: false, busyDot: true, words: 'assist laptop.tailnet:8443' },
    {
      name: 'metrics',
      disabled: false,
      busyDot: false,
      words: 'metrics offline · metrics.example.com',
    },
  ])
  visited.length = 0
  shell.closed = []
  render()
  shell.select.get('assist')?.()
  expect({ visited, closed: shell.closed, opening: opening() }).toEqual({
    visited: ['https://laptop.tailnet:8443/'],
    closed: [false],
    opening: 'https://laptop.tailnet:8443',
  })
  const assigned: string[] = []
  const tabs: unknown[][] = []
  const page = {
    location: {
      protocol: 'http:',
      hostname: '192.0.2.10',
      assign: (url: string) => assigned.push(url),
    },
    open: (...args: unknown[]) => tabs.push(args),
  }
  expect(go(offline, 'here', page)).toBe(true)
  expect(go(working, 'new-tab', page)).toBe(true)
  expect({ assigned, tabs }).toEqual({
    assigned: ['https://metrics.example.com/'],
    tabs: [['https://laptop.tailnet:8443/', '_blank', 'noopener']],
  })
})

it('renders no entry while closed', () => {
  shell.open = false
  expect(entries(render())).toEqual([])
  expect(render()).not.toContain('data-empty')
})

it('says why it lists nothing', () => {
  const empty = () => /<p data-empty="">([^<]*)<\/p>/.exec(render())?.[1]
  shell.answer = {}
  expect(empty()).toBe('Loading…')
  shell.answer = { error: new Error('down') }
  expect(empty()).toBe('Could not read the projects.')
  shell.answer = { data: [] }
  expect(empty()).toBe('No project matches.')
})

it('filters by the name only', () => {
  expect(byName('http://127.0.0.1:4748', 'WORK ', ['workspace'])).toBe(1)
  expect(byName('http://127.0.0.1:4748', '127', ['workspace'])).toBe(0)
  expect(byName('http://127.0.0.1:4748', 'my app', ['my', 'app'])).toBe(1)
  expect(byName('http://127.0.0.1:4748', 's', undefined)).toBe(0)
})

it('opens the chosen entry and closes, and leaves a plain Enter to the list', () => {
  visited.length = 0
  shell.closed = []
  render()
  expect(shell.options.onError).toBeTypeOf('function')
  const prevented: unknown[] = []
  shell.keyDown?.({
    key: 'Enter',
    metaKey: false,
    ctrlKey: false,
    preventDefault: () => prevented.push(true),
  })
  expect(prevented).toEqual([])
  shell.select.get('workspace')?.()
  expect({ visited, closed: shell.closed, opening: opening() }).toEqual({
    visited: ['http://127.0.0.1:4748/'],
    closed: [false],
    opening: 'http://127.0.0.1:4748',
  })
})

it('opens the chosen project in this tab on Enter and in a new tab on mod+Enter', () => {
  const press = (key: string, modifiers: { metaKey?: boolean; ctrlKey?: boolean } = {}) =>
    openWith({ key, metaKey: false, ctrlKey: false, ...modifiers })
  expect(press('Enter')).toBe('here')
  expect(press('Enter', { metaKey: true })).toBe('new-tab')
  expect(press('Enter', { ctrlKey: true })).toBe('new-tab')
  expect(press('ArrowDown')).toBeUndefined()
  const selected = projects[1].url
  const chosen = (key: string, modifiers = {}) =>
    newTabChoice({ key, metaKey: false, ctrlKey: false, ...modifiers }, selected, projects)
  expect(chosen('Enter', { metaKey: true })).toBe(projects[1])
  expect(chosen('Enter')).toBeUndefined()
  expect(newTabChoice({ key: 'Enter', metaKey: true, ctrlKey: false }, '', projects)).toBe(
    undefined,
  )
})

it('goes to the project in this tab with the opening state, or in a new tab', () => {
  const assigned: string[] = []
  const tabs: unknown[][] = []
  const page = {
    location: {
      protocol: 'http:',
      hostname: '127.0.0.1',
      assign: (url: string) => assigned.push(url),
    },
    open: (...args: unknown[]) => tabs.push(args),
  }
  expect(go(projects[0], 'here', page)).toBe(false)
  expect(go(projects[1], 'new-tab', page)).toBe(true)
  expect({ assigned, tabs, opening: opening() }).toEqual({
    assigned: [],
    tabs: [['http://127.0.0.1:4748/', '_blank', 'noopener']],
    opening: undefined,
  })
  expect(go(projects[2], 'here', page)).toBe(true)
  expect({ assigned, opening: opening() }).toEqual({
    assigned: ['http://127.0.0.1:4749/'],
    opening: 'http://127.0.0.1:4749',
  })
})
