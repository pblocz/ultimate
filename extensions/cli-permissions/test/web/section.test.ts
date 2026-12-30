/**
 * The CLI permissions Settings section as the browser draws it: the summary, the active 1-hour allowances with End,
 * the rules by source, the banned patterns, and the list reads on each change signal.
 *
 * The suite has no DOM. It renders the pure view or the section body to a string and records every element so a test
 * can call the click a person gives a control.
 */
import { createElement as h } from 'react'
import type { ComponentType, ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { SystemInfo } from '@ultimate/shared/protocol.ts'
import type { Section } from '@ultimate/ext/settings/ui.tsx'
import { AllowancesRef, EndAction, ListAction } from '../../refs.ts'
import type { Allowance, AllowancesDoc, CliPermissionsList, ListedRule } from '../../refs.ts'

const state = vi.hoisted(() => ({
  /** Every element the last render created, in order, so a test can reach the control it clicks. */
  records: [] as { type: unknown; props: Record<string, unknown> }[],
  /** What `list` returns. */
  list: undefined as CliPermissionsList | undefined,
  /** The allowances document `useDocOf` returns. */
  doc: undefined as AllowancesDoc | undefined,
  /** The clock `useNow` returns. */
  now: 0,
  /** How many times the list hook read again after its `on` signal changed. */
  reads: 0,
  /** The `on` value of the last list hook call. */
  seenOn: undefined as string | undefined,
  /** What `useSystem` returns. */
  system: undefined as SystemInfo | undefined,
  /** The actions the controls call, in order. */
  actions: [] as [string, unknown][],
  /** The conversations the controls opened. */
  switched: [] as number[],
  /** The surfaces the controls showed. */
  surfaces: [] as string[],
  /** Titles of conversations, as `ConversationRef` reads them. */
  titles: {} as Record<number, string>,
  /** Component state, by the place that holds it: a render is the only commit this suite has. */
  slots: new Map<string, unknown>(),
  /** The message a failing `end` action rejects with. */
  failure: undefined as string | undefined,
}))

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
vi.mock('react', async (original) => {
  const real = await original<typeof import('react')>()
  return {
    ...real,
    useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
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
  }
})
/** The component and hook call a state belongs to: the frames above the mocked hook. */
function holder() {
  const frames = (new Error().stack ?? '')
    .split('\n')
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at ') && !line.includes('section.test.ts'))
  return frames.slice(0, 2).join(' ')
}
vi.mock('@/sdk/client.ts', () => ({
  uiState: { get: () => undefined, set: () => undefined },
}))
vi.mock('@/sdk', () => ({
  api: {
    action: async (ref: { name: string }, args: unknown) => {
      state.actions.push([ref.name, args])
      if (ref.name === 'end' && state.failure !== undefined) throw new Error(state.failure)
      return { ended: true }
    },
  },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: (error: unknown) => (error instanceof Error ? error.message : String(error)),
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  useAction: (ref: { name: string }, _args: unknown, options: { on?: unknown } = {}) => {
    if (ref.name !== 'list')
      return {
        data: undefined,
        error: undefined,
        loading: false,
        refetch: async () => undefined,
      }
    const on = JSON.stringify(options.on ?? null)
    if (state.seenOn !== undefined && state.seenOn !== on) state.reads++
    state.seenOn = on
    return {
      data: state.list,
      error: undefined,
      loading: state.list === undefined,
      refetch: async () => state.list,
    }
  },
  useConversationSummary: (id: number | undefined) =>
    id === undefined || state.titles[id] === undefined
      ? undefined
      : { id, title: state.titles[id] },
  useDocOf: (_conversation: number, ref: { kind: string }) =>
    ref.kind === 'cli-permissions.allowances' ? state.doc : undefined,
  useNow: () => state.now,
  useSystem: () => state.system,
  useUltimate: () => ({
    switchConversation: (id: number) => state.switched.push(id),
    showSurface: (id: string) => state.surfaces.push(id),
  }),
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

type Facet = { provides?: { point: string; use: () => Section }[] }
const {
  default: facet,
  CliPermissionsBody,
  CliPermissionsView,
  useCliPermissionsSection,
  ruleKey,
  allowanceKey,
  minutesLeft,
} = (await import('../../web.tsx')) as {
  default: Facet
  CliPermissionsBody: ComponentType
  CliPermissionsView: ComponentType<{
    data: CliPermissionsList | undefined
    doc: AllowancesDoc | null | undefined
    now: number
    onOpen: (conversation: number) => void
    onEnd: (allowance: Allowance) => void
  }>
  useCliPermissionsSection: () => Section
  ruleKey: (rule: ListedRule) => string
  allowanceKey: (allowance: Allowance) => string
  minutesLeft: (endsAt: number, now: number) => number
}

const rule = (
  pattern: string,
  level: ListedRule['level'],
  extra: Partial<ListedRule> = {},
): ListedRule => ({ pattern, level, ...extra })

const listData = (over: Partial<CliPermissionsList> = {}): CliPermissionsList => ({
  projectPath: '/workspace/.ultimate/settings.json',
  userPath: '/home/user/.ultimate/settings.json',
  trusted: true,
  project: [rule('sudo apt-get install *', 'soft'), rule('sudo apt-get update *', 'soft')],
  user: [
    rule('sudo systemctl status *', 'allow'),
    rule('pip install *', 'hard', { message: 'Use uv instead of pip.' }),
  ],
  extensions: [rule('example-cli deploy *', 'soft', { extension: 'example extension' })],
  builtIn: [rule('sudo *', 'hard')],
  banned: { patterns: ['sudo *', 'sudo rm *'], source: 'defaults' },
  ...over,
})

const render = (element: ReactElement) => {
  state.records.length = 0
  return renderToStaticMarkup(element)
}
const textOf = (children: unknown): string => {
  if (typeof children === 'string') return children
  if (typeof children === 'number') return String(children)
  if (Array.isArray(children)) return children.map(textOf).join('')
  if (children && typeof children === 'object' && 'props' in children)
    return textOf((children as { props?: { children?: unknown } }).props?.children)
  return ''
}
const plainText = (markup: string) =>
  markup
    .replace(/<[^>]*>/g, '')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
function sectionMarkup(markup: string, label: string) {
  const start = markup.indexOf(`<section aria-label="${label}"`)
  expect(start, `no section ${label}`).toBeGreaterThanOrEqual(0)
  const end = markup.indexOf('</section>', start)
  return markup.slice(start, end)
}
/** The one control whose aria-label or text is `name`. */
function button(name: string) {
  const found = state.records.filter(
    (item) =>
      item.type === 'button' &&
      (item.props['aria-label'] === name || textOf(item.props.children).trim() === name),
  )
  expect(found, `no single button ${name}`).toHaveLength(1)
  return found[0].props as { onClick: () => void }
}
const settle = async () => {
  for (let index = 0; index < 8; index++) await Promise.resolve()
}
const view = (
  data: CliPermissionsList | undefined,
  doc: AllowancesDoc | null | undefined,
  now: number,
  callbacks: {
    onOpen?: (conversation: number) => void
    onEnd?: (allowance: Allowance) => void
  } = {},
) =>
  render(
    h(CliPermissionsView, {
      data,
      doc,
      now,
      onOpen: callbacks.onOpen ?? (() => {}),
      onEnd: callbacks.onEnd ?? (() => {}),
    }),
  )

function Summary() {
  return h('span', null, useCliPermissionsSection().summary ?? 'none')
}

const systemOf = (
  decision: boolean | null,
  extensions: { name: string; enabled: boolean; loadedAt?: string }[],
): SystemInfo =>
  ({
    project: { decision },
    extensions: extensions.map((extension) => ({
      name: extension.name,
      enabled: extension.enabled,
      ...(extension.loadedAt === undefined ? {} : { server: { loadedAt: extension.loadedAt } }),
    })),
  }) as unknown as SystemInfo

beforeEach(() => {
  state.records.length = 0
  state.list = undefined
  state.doc = undefined
  state.now = 0
  state.reads = 0
  state.seenOn = undefined
  state.system = undefined
  state.actions.length = 0
  state.switched.length = 0
  state.surfaces.length = 0
  state.titles = {}
  state.slots.clear()
  state.failure = undefined
})

it('shows the summary with the rule count and active allowances, in the singular for one, and drops when one expires', () => {
  const now = 1_000_000
  state.now = now
  expect(facet.provides?.[0]?.point).toBe('settings.section')
  expect(AllowancesRef.kind).toBe('cli-permissions.allowances')
  expect(ListAction).toMatchObject({ extension: 'cli-permissions', name: 'list' })
  expect(EndAction).toMatchObject({ extension: 'cli-permissions', name: 'end' })
  expect('summary' in useCliPermissionsSection()).toBe(false)
  state.list = listData()
  state.doc = {
    allowances: [
      {
        conversation: 42,
        kind: 'pattern',
        value: 'sudo apt-get install *',
        endsAt: now + 10 * 60_000,
      },
      {
        conversation: 42,
        kind: 'pattern',
        value: 'sudo systemctl restart *',
        endsAt: now + 25 * 60_000,
      },
      {
        conversation: 42,
        kind: 'once',
        value: 'sudo apt-get install jq',
        endsAt: now + 60 * 60_000,
      },
    ],
  }
  const section = useCliPermissionsSection()
  expect(section.id).toBe('cli-permissions')
  expect(section.title).toBe('CLI permissions')
  expect(plainText(render(h(Summary)))).toBe('6 rules · 2 active allowances')

  state.now = now + 10 * 60_000
  expect(plainText(render(h(Summary)))).toBe('6 rules · 1 active allowance')
})

it('lists only active 1-hour allowances with the conversation, pattern, rounded-up minutes and End, or the empty text', () => {
  const now = 2_000_000
  state.titles = { 391: 'Sudo control research' }
  const doc: AllowancesDoc = {
    allowances: [
      {
        conversation: 391,
        kind: 'pattern',
        value: 'sudo systemctl restart *',
        endsAt: now + 42 * 60_000 - 500,
      },
      {
        conversation: 77,
        kind: 'once',
        value: 'sudo apt-get install jq',
        endsAt: now + 60 * 60_000,
      },
      { conversation: 78, kind: 'pattern', value: 'sudo expired *', endsAt: now },
    ],
  }
  expect(
    allowanceKey({
      conversation: 391,
      kind: 'pattern',
      value: 'sudo systemctl restart *',
      endsAt: 0,
    }),
  ).toBe('391:sudo systemctl restart *')
  // A clock that lagged behind the allowance still shows the one hour at most.
  expect(minutesLeft(now + 60 * 60_000 + 30_000, now)).toBe(60)
  const active = plainText(view(listData(), doc, now))
  expect(active).toContain(
    'A rule gives a command pattern a level. allow runs it. soft needs USER_APPROVED=1 when you asked for the command. hard needs your yes on a permission card. The most specific pattern wins.',
  )
  expect(active).toContain('Active allowances · 1 hour, only in the conversation that asked')
  expect(active).toContain('Sudo control research')
  expect(active).toContain('#391')
  expect(active).toContain('sudo systemctl restart *')
  expect(active).toContain('42 min left')
  expect(active).toContain('End')
  expect(active).not.toContain('sudo apt-get install jq')
  expect(active).not.toContain('sudo expired')
  expect(active).not.toContain('#77')
  expect(active).not.toContain('#78')
  expect(active).not.toContain('No active allowances.')

  // Before the list loads, the allowances still show and the rules and banned patterns do not.
  const loading = plainText(view(undefined, doc, now))
  expect(loading).toContain('Sudo control research')
  expect(loading).not.toContain('Banned patterns')
  expect(loading).not.toContain('Rules')

  const empty = plainText(
    view(
      listData(),
      {
        allowances: [
          {
            conversation: 42,
            kind: 'once',
            value: 'sudo apt-get install jq',
            endsAt: now + 60_000,
          },
          { conversation: 78, kind: 'pattern', value: 'sudo expired *', endsAt: now },
        ],
      },
      now,
    ),
  )
  expect(empty).toContain('Active allowances')
  expect(empty).toContain('No active allowances.')
  expect(empty).not.toContain('min left')
  expect(empty).not.toContain('End')

  // No document yet shows the empty text, not rows with no time.
  const noDoc = plainText(view(listData(), undefined, now))
  expect(noDoc).toContain('No active allowances.')
  expect(noDoc).not.toContain('min left')
})

it('ends an allowance with its conversation and pattern, and opens a conversation instead of the Settings page', async () => {
  const now = 3_000_000
  state.system = systemOf(true, [{ name: 'cli-permissions', enabled: true, loadedAt: 't1' }])
  state.list = listData()
  state.doc = {
    allowances: [
      {
        conversation: 42,
        kind: 'pattern',
        value: 'sudo systemctl restart *',
        endsAt: now + 30 * 60_000,
      },
    ],
  }
  state.titles = { 42: 'Sudo control research' }
  state.now = now
  render(h(CliPermissionsBody))

  button('Open conversation #42').onClick()
  expect(state.surfaces).toEqual(['agent'])
  expect(state.switched).toEqual([42])

  button('End sudo systemctl restart * for #42').onClick()
  await settle()
  expect(state.actions).toEqual([['end', { conversation: 42, value: 'sudo systemctl restart *' }]])
})

it('shows the rules in the Project (only when trusted), User, Extensions and Built-in groups with tag, pattern and message, and hides empty groups', () => {
  expect(ruleKey(rule('example-cli deploy *', 'soft', { extension: 'example extension' }))).toBe(
    'example-cli deploy *:soft:example extension:',
  )
  expect(ruleKey(rule('pip install *', 'hard', { message: 'Use uv instead of pip.' }))).toBe(
    'pip install *:hard::Use uv instead of pip.',
  )
  const trustedMarkup = view(listData(), undefined, 0)
  const trustedText = plainText(trustedMarkup)
  // The level tags carry the shared pill classes, the paths show under the two settings groups, and only the
  // extension rule and the message rule add their own elements.
  expect(trustedMarkup).toContain('min-w-[42px]')
  expect(sectionMarkup(trustedMarkup, 'Project')).toContain('text-warning')
  expect(sectionMarkup(trustedMarkup, 'User')).toContain('text-success')
  expect(sectionMarkup(trustedMarkup, 'User')).toContain('text-error')
  expect(sectionMarkup(trustedMarkup, 'Built-in')).toContain('text-error')
  expect(trustedMarkup.match(/text-muted-foreground\/75/g) ?? []).toHaveLength(2)
  expect(trustedMarkup.match(/pl-\[50px\]/g) ?? []).toHaveLength(1)
  expect(
    trustedMarkup.match(/shrink-0 font-mono text-\[11px\] text-muted-foreground"/g) ?? [],
  ).toHaveLength(1)
  const project = sectionMarkup(trustedMarkup, 'Project')
  expect(plainText(project)).toContain('Project')
  expect(plainText(project)).toContain('/workspace/.ultimate/settings.json')
  expect(trustedText).toContain('sudo apt-get install *')
  expect(trustedText).toContain('soft')
  const user = sectionMarkup(trustedMarkup, 'User')
  expect(plainText(user)).toContain('User')
  expect(plainText(user)).toContain('/home/user/.ultimate/settings.json')
  expect(plainText(user)).toContain('allow')
  expect(plainText(user)).toContain('sudo systemctl status *')
  expect(plainText(user)).toContain('hard')
  expect(plainText(user)).toContain('pip install *')
  expect(plainText(user)).toContain('Use uv instead of pip.')
  const extensions = sectionMarkup(trustedMarkup, 'Extensions')
  expect(plainText(extensions)).toContain('Extensions')
  expect(plainText(extensions)).toContain('example-cli deploy *')
  expect(plainText(extensions)).toContain('example extension')
  const builtIn = sectionMarkup(trustedMarkup, 'Built-in')
  expect(plainText(builtIn)).toContain('Built-in')
  expect(plainText(builtIn)).toContain('sudo *')
  // The groups keep the approved order.
  const at = (label: string) => trustedMarkup.indexOf(`<section aria-label="${label}"`)
  expect(at('Project')).toBeLessThan(at('User'))
  expect(at('User')).toBeLessThan(at('Extensions'))
  expect(at('Extensions')).toBeLessThan(at('Built-in'))

  expect(user).not.toContain('shrink-0 font-mono text-[11px] text-muted-foreground"')
  expect(extensions).toContain('shrink-0 font-mono text-[11px] text-muted-foreground"')

  const untrustedMarkup = view(listData({ trusted: false }), undefined, 0)
  expect(untrustedMarkup).not.toContain('<section aria-label="Project"')
  expect(plainText(untrustedMarkup)).not.toContain('/workspace/.ultimate/settings.json')
  expect(plainText(untrustedMarkup)).not.toContain('sudo apt-get install *')
  expect(sectionMarkup(untrustedMarkup, 'User')).toContain('sudo systemctl status *')

  const sparseData = listData({
    project: [],
    user: [],
    extensions: [],
    builtIn: [rule('sudo *', 'hard')],
  })
  const sparseMarkup = view(sparseData, undefined, 0)
  expect(sparseMarkup).not.toContain('<section aria-label="Project"')
  expect(sparseMarkup).not.toContain('<section aria-label="User"')
  expect(sparseMarkup).not.toContain('<section aria-label="Extensions"')
  expect(sectionMarkup(sparseMarkup, 'Built-in')).toContain('sudo *')
})

it('shows the banned patterns with whether they come from the defaults, the user file or the project file', () => {
  for (const [source, label] of [
    ['defaults', 'defaults'],
    ['user', 'the user file'],
    ['project', 'the project file'],
  ] as const) {
    const text = plainText(
      view(listData({ banned: { patterns: ['sudo *', 'sudo rm *'], source } }), undefined, 0),
    )
    expect(text).toContain(
      `Banned patterns · ${label} · a card offers only Allow once and No for these and broader patterns`,
    )
    expect(text).toContain('sudo rm *')
  }
})

it('reads list again when cli-permissions reloads, the project decision changes or the enabled extensions change', () => {
  state.list = listData()
  state.doc = { allowances: [] }
  // Another extension comes first, so only the cli-permissions row carries its reload time.
  state.system = systemOf(true, [{ name: 'env', enabled: true }])
  render(h(CliPermissionsBody))
  expect(state.reads).toBe(0)

  state.system = systemOf(true, [
    { name: 'env', enabled: true },
    { name: 'cli-permissions', enabled: true },
  ])
  render(h(CliPermissionsBody))
  expect(state.reads).toBe(1)

  state.system = systemOf(true, [
    { name: 'env', enabled: true },
    { name: 'cli-permissions', enabled: true, loadedAt: 't1' },
  ])
  render(h(CliPermissionsBody))
  expect(state.reads).toBe(2)

  // A settings reload of cli-permissions changes its loaded time.
  state.system = systemOf(true, [
    { name: 'env', enabled: true },
    { name: 'cli-permissions', enabled: true, loadedAt: 't2' },
  ])
  render(h(CliPermissionsBody))
  expect(state.reads).toBe(3)

  state.system = systemOf(false, [
    { name: 'env', enabled: true },
    { name: 'cli-permissions', enabled: true, loadedAt: 't2' },
  ])
  render(h(CliPermissionsBody))
  expect(state.reads).toBe(4)

  state.system = systemOf(false, [
    { name: 'env', enabled: false },
    { name: 'cli-permissions', enabled: true, loadedAt: 't2' },
  ])
  render(h(CliPermissionsBody))
  expect(state.reads).toBe(5)

  state.system = systemOf(false, [
    { name: 'env', enabled: true },
    { name: 'cli-permissions', enabled: true, loadedAt: 't2' },
    { name: 'other', enabled: true },
  ])
  render(h(CliPermissionsBody))
  expect(state.reads).toBe(6)
})

it('shows an End failure inline and clears it on the next End', async () => {
  const now = 4_000_000
  state.system = systemOf(true, [{ name: 'cli-permissions', enabled: true, loadedAt: 't1' }])
  state.list = listData()
  state.doc = {
    allowances: [
      {
        conversation: 42,
        kind: 'pattern',
        value: 'sudo systemctl restart *',
        endsAt: now + 30 * 60_000,
      },
    ],
  }
  state.now = now
  const loading = render(h(CliPermissionsBody))
  expect(loading).not.toContain('break-words text-error')

  state.failure = 'Cannot save the allowances document'
  button('End sudo systemctl restart * for #42').onClick()
  await settle()
  const failed = render(h(CliPermissionsBody))
  expect(plainText(failed)).toContain('Cannot save the allowances document')
  expect(failed).toContain('break-words text-error')

  state.failure = undefined
  button('End sudo systemctl restart * for #42').onClick()
  await settle()
  const cleared = render(h(CliPermissionsBody))
  expect(plainText(cleared)).not.toContain('Cannot save the allowances document')
  expect(cleared).not.toContain('break-words text-error')
})
