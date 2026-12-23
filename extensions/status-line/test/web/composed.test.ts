/**
 * The status line composed from the real web facets: every contribution's id, section and phone flag; the default
 * layout order in normal, reversed and project-git-absent cases; the layout point; and the core frames around the
 * owner's desktop and phone bodies.
 */
import { createElement as h } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ConversationSummary } from '@ultimate/shared/protocol.ts'
import type { SlotName } from '@/sdk'

const state = vi.hoisted(() => ({
  facets: [] as { name: string; extension: unknown }[],
  viewport: 'desktop' as 'desktop' | 'phone',
  slotOrder: {} as Record<string, (string | undefined)[]>,
  slotCalls: [] as string[],
  workspace: undefined as { path: string; branch: string; folder?: string } | undefined,
  project: undefined as { name: string; root: string } | undefined,
  ui: new Map<string, unknown>(),
}))

type Facet = {
  slots?: Record<string, unknown>
  provides?: { point: string; use: (input: never) => unknown }[]
}

vi.mock('@/app/boundary.tsx', async () => {
  const { createElement: create, Fragment: group } = await import('react')
  const registry = await import('@/sdk/registry.ts')
  const records = () =>
    state.facets.map(({ name, extension }) => ({
      name,
      extension: extension as never,
      loading: false,
      version: 1,
    }))
  const Slot = ({
    name,
    layout,
    phone,
  }: {
    name: SlotName
    layout?: Readonly<Record<string, number>>
    phone?: boolean
  }) => {
    const items = registry
      .slotItems(records(), name, layout)
      .filter((item) => phone === undefined || item.phone === phone)
    state.slotCalls.push(name)
    if (name !== 'statusline')
      state.slotOrder[name] = items.map((item) => item.id ?? `${item.extension}:?`)
    return items.map((item, index) =>
      name === 'statusline'
        ? create(group, { key: item.key }, create(item.component))
        : create(
            'span',
            {
              key: item.key,
              'data-contribution': item.id ?? `${item.extension}:?`,
              'data-slot': name,
              'data-phone': String(phone),
              'data-index': index,
            },
            item.id ?? item.extension,
          ),
    )
  }
  const AllProvided = ({
    point,
    input,
    children,
  }: {
    point: { point: string }
    input: unknown
    children: (values: readonly unknown[]) => ReactNode
  }) => {
    const provisions = registry.provisionsOf(records(), point.point)
    const chain = (index: number, values: readonly unknown[]): ReactNode => {
      const provision = provisions[index]
      if (!provision) return children(values)
      return create(Provide, {
        key: `${provision.extension}:${index}`,
        use: provision.use as (input: unknown) => unknown,
        input,
        render: (value: unknown) => chain(index + 1, [...values, value]),
      })
    }
    return chain(0, [])
  }
  function Provide({
    use,
    input,
    render,
  }: {
    use: (input: unknown) => unknown
    input: unknown
    render: (value: unknown) => ReactNode
  }) {
    return render(use(input))
  }
  return {
    AllProvided,
    ExtensionBoundary: ({ children }: { children?: ReactNode }) => children ?? null,
    ExtensionErrors: () => null,
    Provided: ({
      point,
      input,
      children,
    }: {
      point: { point: string }
      input: unknown
      children: (value: unknown) => ReactNode
    }) => {
      const provision = registry.provisionOf(records(), point.point)
      return provision ? children(provision.use(input as never)) : children(undefined)
    },
    Rendered: ({ children }: { children?: ReactNode }) => children ?? null,
    Slot,
    errorReport: () => '',
    stackFrames: () => '',
  }
})

vi.mock('@/sdk', async () => {
  const format = await import('@/sdk/format.ts')
  const { cn } = await import('cn')
  const { createElement: create, Fragment: group } = await import('react')
  const registry = await import('@/sdk/registry.ts')
  const records = () =>
    state.facets.map(({ name, extension }) => ({
      name,
      extension: extension as never,
      loading: false,
      version: 1,
    }))
  const Slot = ({
    name,
    layout,
    phone,
  }: {
    name: SlotName
    layout?: Readonly<Record<string, number>>
    phone?: boolean
  }) => {
    const items = registry
      .slotItems(records(), name, layout)
      .filter((item) => phone === undefined || item.phone === phone)
    state.slotCalls.push(name)
    if (name !== 'statusline')
      state.slotOrder[name] = items.map((item) => item.id ?? `${item.extension}:?`)
    return items.map((item, index) =>
      name === 'statusline'
        ? create(group, { key: item.key }, create(item.component))
        : create(
            'span',
            {
              key: item.key,
              'data-contribution': item.id ?? `${item.extension}:?`,
              'data-slot': name,
              'data-phone': String(phone),
              'data-index': index,
            },
            item.id ?? item.extension,
          ),
    )
  }
  const AllProvided = ({
    point,
    input,
    children,
  }: {
    point: { point: string }
    input: unknown
    children: (values: readonly unknown[]) => ReactNode
  }) => {
    const provisions = registry.provisionsOf(records(), point.point)
    const chain = (index: number, values: readonly unknown[]): ReactNode => {
      const provision = provisions[index]
      if (!provision) return children(values)
      return create(Provide, {
        key: `${provision.extension}:${index}`,
        use: provision.use as (input: unknown) => unknown,
        input,
        render: (value: unknown) => chain(index + 1, [...values, value]),
      })
    }
    return chain(0, [])
  }
  function Provide({
    use,
    input,
    render,
  }: {
    use: (input: unknown) => unknown
    input: unknown
    render: (value: unknown) => ReactNode
  }) {
    return render(use(input))
  }
  return {
    ...format,
    AllProvided,
    ExtensionBoundary: ({ children }: { children?: ReactNode }) => children ?? null,
    Provided: ({
      point,
      input,
      children,
    }: {
      point: { point: string }
      input: unknown
      children: (value: unknown) => ReactNode
    }) => {
      const provision = registry.provisionOf(records(), point.point)
      return provision ? children(provision.use(input as never)) : children(undefined)
    },
    Rendered: ({ children }: { children?: ReactNode }) => children ?? null,
    Slot,
    APIError: class extends Error {},
    ActionError: class extends Error {},
    Card: ({ children }: { children?: ReactNode }) => children ?? null,
    Fold: ({ children }: { children?: ReactNode }) => children ?? null,
    ParkedRuns: { point: 'ultimate.parked' },
    StatusTarget: () => h('span', { 'data-status-target': '' }, 'status-target'),
    actionRef: (extension: string, name: string) => ({ extension, name }),
    api: { action: async () => ({}), compact: async () => ({}) },
    attention: (renderer: unknown) => renderer,
    bundle: undefined,
    cn,
    ComposerModes: { point: 'ultimate.composerModes' },
    ConversationKind: { point: 'ultimate.conversationKind' },
    ErrorReport: { point: 'ultimate.errorReport' },
    FileUpload: { point: 'ultimate.fileUpload' },
    InputSummary: { point: 'ultimate.inputSummary' },
    LandingMark: { point: 'ultimate.landingMark' },
    MessageReference: { point: 'ultimate.messageReference' },
    ProjectLabel: { point: 'ultimate.projectLabel' },
    RunStart: { point: 'ultimate.runStart' },
    TurnAnchors: { point: 'ultimate.turnAnchors' },
    WaitingQuestions: { point: 'ultimate.waitingQuestions' },
    defineEvent: (name: string) => ({ name, is: () => true }),
    definePoint: (name: string) => ({ point: name }),
    defineWebExtension: (facet: unknown) => facet,
    docRef: (kind: string) => ({ kind }),
    errorMessage: (error: unknown) => String(error),
    events: { emit: () => {}, on: () => () => {} },
    getState: () => ({ ui: {} }),
    provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
    switched: undefined,
    useAction: () => ({ data: undefined, loading: false, refetch: async () => undefined }),
    useCommands: () => [],
    useConnection: () => ({ status: 'open', since: 0 }),
    useConversation: () => ({ agent: { cwd: '/home/node/app' }, id: 1, entries: [], usage: {} }),
    useConversations: () => [] as ConversationSummary[],
    useCopy: () => async () => {},
    useDialog: () => false,
    useDoc: () => undefined,
    useDocOf: () => undefined,
    useEvent: () => {},
    useEvents: () => undefined,
    useExtensionUiState: (_key: string, initial: unknown) => [initial, () => undefined],
    useExtensions: () =>
      state.facets.map(({ name, extension }) => ({
        name,
        extension: extension as never,
        loading: false,
        version: 1,
      })),
    useModels: () => undefined,
    useNow: () => 1_700_000_000_000,
    usePanels: () => ({ open: false, tabs: [] }),
    useRestart: () => ({ pending: false, restart: () => {} }),
    useStore: () => undefined,
    useSystem: () => state.project,
    useTasks: () => undefined,
    useToolDuration: () => 0,
    useTranscript: () => [],
    useUiState: (key: string, initial: unknown) => {
      if (!state.ui.has(key)) state.ui.set(key, initial)
      return [
        state.ui.get(key),
        (next: unknown) =>
          state.ui.set(
            key,
            typeof next === 'function'
              ? (next as (v: unknown) => unknown)(state.ui.get(key))
              : next,
          ),
      ]
    },
    useUltimate: () => ({
      switchConversation: () => {},
      showSurface: () => {},
      openPanel: () => {},
      closePanel: () => {},
      togglePanel: () => {},
      toggleSidebar: () => {},
      runCommand: () => {},
      open: () => {},
      close: () => {},
      openPalette: () => {},
      focusComposer: () => {},
      setTheme: () => {},
    }),
    useViewport: () => state.viewport,
  }
})

vi.mock('@/sdk/client', async () => {
  const { createElement } = await import('react')
  void createElement
  return {
    api: { action: async () => ({}), compact: async () => ({}) },
    bundle: undefined,
    getState: () => ({}),
    reads: {
      get: () => ({
        data: undefined,
        loading: false,
        settled: true,
        subscribe: () => () => {},
        use: () => () => {},
        refetch: async () => undefined,
        repoll: () => {},
      }),
    },
    store: { notify: () => {}, getState: () => ({}) },
    switched: undefined,
    uiState: { read: () => undefined, write: () => {}, delete: () => {} },
  }
})

vi.mock('@/sdk/hooks.ts', async () => {
  const { createContext } = await import('react')
  return {
    ExtensionNameContext: createContext<string | undefined>(undefined),
    useConversation: () => undefined,
    useExtensions: () =>
      state.facets.map(({ name, extension }) => ({
        name,
        extension: extension as never,
        loading: false,
        version: 1,
      })),
    usePanels: () => ({ open: false, tabs: [] }),
    useRegionOpen: () => false,
    useStore: () => undefined,
    useSystem: () => state.project,
    useUiState: (_key: string, initial: unknown) => [initial, () => undefined],
  }
})

vi.mock('@/sdk/actions.ts', () => ({
  actions: {},
  layout: { subscribe: () => () => {}, has: () => false, mount: () => () => {} },
  newConversation: () => {},
  shellKeys: {},
}))
vi.mock('@/sdk/conversation-scope.tsx', async () => {
  const { createContext } = await import('react')
  return {
    ConversationIdContext: createContext<number | undefined>(undefined),
    TranscriptContext: createContext<unknown>(undefined),
  }
})
vi.mock('@/sdk/viewport.ts', () => ({
  overlays: () => false,
  useViewport: () => state.viewport,
}))
vi.mock('@/app/composer.tsx', () => ({ Composer: () => null }))
vi.mock('@/app/header.tsx', () => ({ IconButton: () => null }))
vi.mock('@/app/transcript.tsx', () => ({ Transcript: () => null }))

vi.mock('@/components/ui/popover', async () => {
  const { createElement: create, Fragment: group } = await import('react')
  return {
    Popover: ({ children }: { children?: ReactNode }) => create(group, null, children),
    PopoverTrigger: ({ children }: { children?: ReactNode }) => children ?? null,
    PopoverContent: ({ children }: { children?: ReactNode }) =>
      create('div', { 'data-more-content': '' }, children),
  }
})

vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  ContextDoc: { kind: 'conversations.context' },
  ConversationRef: () => null,
  OverviewDoc: { kind: 'ultimate.conversation-overview' },
}))
vi.mock('@ultimate/ext/extensions/ui.tsx', () => ({
  ExtensionDetails: { point: 'extensions.extension-details' },
}))
vi.mock('@ultimate/ext/lineage/ui.tsx', () => ({
  StartBranchAction: { extension: 'lineage', name: 'startBranch' },
}))
vi.mock('@ultimate/ext/messages/ui.tsx', () => ({
  MessagesDoc: { kind: 'board' },
  emptyMessages: { messages: [], next: 1 },
  isOpen: () => false,
}))
vi.mock('@ultimate/ext/models/ui.tsx', () => ({
  LoginChanged: { name: 'models.login-changed' },
}))
vi.mock('@ultimate/ext/secrets/ui.tsx', () => ({
  ListAction: { extension: 'secrets', name: 'list' },
}))
vi.mock('@ultimate/ext/settings/ui.tsx', () => ({
  SettingsSection: { point: 'settings.section' },
  openSettings: () => {},
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  useDefaultConversation: () => 1,
}))
vi.mock('@ultimate/ext/workspaces/ui.tsx', () => ({
  SubmissionLanded: { name: 'workspaces.landed' },
  useWorkspaces: () => ({}),
}))

import { StatusLineColumn } from '../../column.tsx'
import { PhoneStatusLine, StatusLine } from '@/app/primitives.tsx'
import statusLineFacet from '../../web.tsx'
import pauseFacet from '@ultimate/ext/pause/web.tsx'
import automationsFacet from '@ultimate/ext/automations/web.tsx'
import mcpFacet from '@ultimate/ext/mcp/web.tsx'
import projectGitFacet from '@ultimate/ext/project-git/web.tsx'
import pushFacet from '@ultimate/ext/push/web.tsx'
import soundsFacet from '@ultimate/ext/sounds/web.tsx'
import cloudFacet from '@ultimate/ext/cloud/web.tsx'
import extensionsFacet from '@ultimate/ext/extensions/web.tsx'
import limitsFacet from '@ultimate/ext/limits/web.tsx'
import selfFacet from '@ultimate/ext/self/web.tsx'
import setupFacet from '@ultimate/ext/setup/web.tsx'

const allFacets = [
  ['status-line', statusLineFacet],
  ['pause', pauseFacet],
  ['automations', automationsFacet],
  ['mcp', mcpFacet],
  ['project-git', projectGitFacet],
  ['push', pushFacet],
  ['sounds', soundsFacet],
  ['cloud', cloudFacet],
  ['extensions', extensionsFacet],
  ['limits', limitsFacet],
  ['self', selfFacet],
  ['setup', setupFacet],
] as const

const LEFT = ['status-line.usage']
const RIGHT = [
  'pause.item',
  'pause.play',
  'automations.chip',
  'mcp.chip',
  'project-git.chip',
  'push.bell',
  'sounds.control',
  'cloud.status',
  'extensions.undecided',
  'limits.chip',
  'self.restart',
  'setup.issues',
  'status-line.connection',
  'self.rebuild',
  'self.build',
]
const PHONE = new Set([
  'status-line.connection',
  'pause.item',
  'pause.play',
  'extensions.undecided',
  'self.restart',
  'self.rebuild',
  'setup.issues',
])

function facetOf(name: string, list = state.facets) {
  return list.find((facet) => facet.name === name)?.extension as Facet
}
function normalize(contribution: unknown) {
  if (typeof contribution === 'function')
    return { id: undefined, component: contribution, phone: false }
  return {
    id: (contribution as { id?: string }).id,
    component: (contribution as { component: ComponentType }).component,
    phone: (contribution as { phone?: boolean }).phone ?? false,
  }
}
function contributions(slot: string, list = state.facets) {
  return list.flatMap((facet) => {
    const values = facetOf(facet.name, list)?.slots?.[slot]
    if (!values) return []
    return (Array.isArray(values) ? values : [values]).map((value) => ({
      facet: facet.name,
      ...normalize(value),
    }))
  })
}
function ordered(slot: string) {
  state.slotOrder = {}
  state.viewport = 'desktop'
  renderToStaticMarkup(h(StatusLineColumn))
  return state.slotOrder[slot]
}
const layoutPoint = 'status-line.layout'
function provider(name: string, map: Record<string, number>, slots?: Record<string, unknown>) {
  return {
    name,
    extension: {
      slots,
      provides: [{ point: layoutPoint, use: () => map }],
    },
  }
}

beforeEach(() => {
  state.facets = allFacets.map(([name, extension]) => ({ name, extension }))
  state.viewport = 'desktop'
  state.slotOrder = {}
  state.slotCalls = []
  state.ui = new Map()
})

it('registers every status-line contribution with its id, section and phone flag, and keeps the default order', () => {
  const left = contributions('statusline.left')
  const right = contributions('statusline.right')
  expect(left).toHaveLength(LEFT.length)
  expect(right).toHaveLength(RIGHT.length)
  for (const id of LEFT) expect(left.map((entry) => entry.id)).toContain(id)
  for (const id of RIGHT) expect(right.map((entry) => entry.id)).toContain(id)
  for (const entry of left) expect(entry.phone).toBe(false)
  for (const entry of right) expect(entry.phone).toBe(PHONE.has(entry.id!))
  // Each id starts with its owner extension's folder name.
  for (const entry of [...left, ...right]) expect(entry.id?.split('.')[0]).toBe(entry.facet)

  expect(ordered('statusline.left')).toEqual(LEFT)
  expect(ordered('statusline.right')).toEqual(RIGHT)

  // The default map orders by priority, so reversing discovery order changes nothing.
  state.facets.reverse()
  expect(ordered('statusline.left')).toEqual(LEFT)
  expect(ordered('statusline.right')).toEqual(RIGHT)

  // Without project-git, its id is absent and every other item keeps its place.
  state.facets = state.facets.filter((facet) => facet.name !== 'project-git')
  expect(ordered('statusline.left')).toEqual(LEFT)
  expect(ordered('statusline.right')).toEqual(RIGHT.filter((id) => id !== 'project-git.chip'))
})

it('uses the status-line.layout point to add, override and leave unlisted contributions at the end', () => {
  const marker = () => null
  state.facets = [
    ...allFacets.map(([name, extension]) => ({ name, extension })),
    provider(
      'mine',
      { 'mine.new': 450, 'self.restart': 150 },
      {
        'statusline.right': [
          { id: 'mine.new', component: marker },
          { id: 'mine.unlisted', component: marker, order: -100 },
        ],
      },
    ),
    provider('later', { 'self.restart': 250 }),
  ]
  expect(ordered('statusline.left')).toEqual(LEFT)
  expect(ordered('statusline.right')).toEqual([
    'pause.item',
    'self.restart',
    'pause.play',
    'automations.chip',
    'mine.new',
    'mcp.chip',
    'project-git.chip',
    'push.bell',
    'sounds.control',
    'cloud.status',
    'extensions.undecided',
    'limits.chip',
    'setup.issues',
    'status-line.connection',
    'self.rebuild',
    'self.build',
    'mine.unlisted',
  ])
})

it('renders the core frames around the owner desktop and phone bodies with no extra wrapper', () => {
  const built = state.facets
  state.facets = [
    {
      name: 'fake',
      extension: {
        slots: {
          statusline: [{ component: () => h('span', { 'data-fake-owner': '' }, 'owner') }],
        },
      },
    },
  ]
  state.slotCalls = []
  const bare = renderToStaticMarkup(h(StatusLine))
  expect(state.slotCalls).toEqual(['statusline'])
  expect(bare).toContain('data-fake-owner')
  state.facets = built

  state.viewport = 'desktop'
  const desktop = renderToStaticMarkup(h(StatusLine))
  const desktopInner = desktop.replace(/^<footer[^>]*>/, '').replace(/<\/footer>$/, '')
  const leftWrapper = 'flex min-w-0 flex-1 items-center gap-3 overflow-hidden whitespace-nowrap'
  const rightWrapper = 'flex shrink-0 items-center gap-3 whitespace-nowrap'
  expect(desktopInner).toContain(`<div class="${leftWrapper}">`)
  expect(desktopInner).toContain(`<div class="${rightWrapper}">`)
  expect(desktopInner.indexOf(`<div class="${leftWrapper}">`)).toBeLessThan(
    desktopInner.indexOf(`<div class="${rightWrapper}">`),
  )
  expect(desktopInner).toContain('data-contribution="status-line.usage"')
  expect(desktopInner).toContain('data-slot="statusline.left"')
  expect(desktopInner).toContain('data-slot="statusline.right"')
  expect(desktop).not.toContain('data-more-content')

  state.viewport = 'phone'
  const phone = renderToStaticMarkup(
    h(PhoneStatusLine, null, h('button', { 'aria-label': 'Views' }, 'Views')),
  )
  const phoneInner = phone.replace(/^<footer[^>]*>/, '').replace(/<\/footer>$/, '')
  expect(phoneInner.startsWith('<button aria-label="Views">Views</button>')).toBe(true)
  expect(phoneInner).toContain(`<div class="${leftWrapper}">`)
  const middleStart = phoneInner.indexOf(`<div class="${leftWrapper}">`)
  const middleEnd = phoneInner.indexOf('</div>', middleStart)
  const more = phoneInner.indexOf('aria-label="More status"')
  expect(middleStart).toBeGreaterThan(-1)
  expect(more).toBeGreaterThan(middleEnd)
  expect(phoneInner.slice(0, middleStart)).toBe('<button aria-label="Views">Views</button>')
  expect(phoneInner.slice(middleEnd + '</div>'.length, more)).toBe('<button ')
  expect(phoneInner).not.toContain(`<div class="${rightWrapper}">`)
  expect(phoneInner).toContain('<div data-more-content=""')
})

it('renders the phone row, target, More content and frame children in the agreed order', () => {
  state.viewport = 'phone'
  const html = renderToStaticMarkup(
    h(PhoneStatusLine, null, h('button', { 'aria-label': 'Views' }, 'Views')),
  )
  const orderIn = (source: string, needles: string[]) => {
    const positions = needles.map((needle) => source.indexOf(needle))
    expect(positions.every((position) => position > -1)).toBe(true)
    for (let index = 1; index < positions.length; index++)
      expect(positions[index - 1]).toBeLessThan(positions[index])
  }
  const middleStart = html.indexOf(
    '<div class="flex min-w-0 flex-1 items-center gap-3 overflow-hidden whitespace-nowrap">',
  )
  const middleEnd = html.indexOf('</div>', middleStart)
  const moreButton = html.indexOf('aria-label="More status"')
  const moreContent = html.indexOf('<div data-more-content=""')
  expect(html.indexOf('aria-label="Views"')).toBeLessThan(middleStart)
  expect(middleStart).toBeGreaterThan(-1)
  expect(middleEnd).toBeLessThan(moreButton)
  // The More button follows the middle group directly; its popover content is a portal in the browser.
  expect(html.slice(middleEnd + '</div>'.length, moreButton)).toBe('<button ')
  expect(moreButton).toBeLessThan(moreContent)
  const middle = html.slice(middleStart, middleEnd)
  expect(middle).toContain('data-status-target')
  orderIn(middle, [
    'data-status-target',
    'data-contribution="pause.item"',
    'data-contribution="pause.play"',
    'data-contribution="extensions.undecided"',
    'data-contribution="self.restart"',
    'data-contribution="setup.issues"',
    'data-contribution="status-line.connection"',
    'data-contribution="self.rebuild"',
  ])
  for (const hidden of [
    'status-line.usage',
    'automations.chip',
    'mcp.chip',
    'project-git.chip',
    'push.bell',
    'sounds.control',
    'cloud.status',
    'limits.chip',
    'self.build',
  ])
    expect(middle).not.toContain(`data-contribution="${hidden}"`)
  const content = html.slice(moreContent)
  orderIn(content, [
    'data-contribution="status-line.usage"',
    'data-contribution="automations.chip"',
    'data-contribution="mcp.chip"',
    'data-contribution="project-git.chip"',
    'data-contribution="push.bell"',
    'data-contribution="sounds.control"',
    'data-contribution="cloud.status"',
    'data-contribution="limits.chip"',
    'data-contribution="self.build"',
  ])
  expect(content).not.toContain('<div class="flex min-w-0 flex-1')
})
