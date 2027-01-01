/**
 * Secrets as the browser draws the section of the Settings page: the facet's provider, the closed row's counts, the
 * body's note and list, the command and the event that open Settings at it, and the actions its controls reach.
 *
 * The suite has no DOM. It renders to a string, keeps component state in slots by the place that holds it, and
 * records every element so a test can replay the clicks and typing a person gives a control.
 */
import { createElement } from 'react'
import type { ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Section } from '@ultimate/ext/settings/ui.tsx'
import type { Secret } from '../../refs.ts'

const state = vi.hoisted(() => ({
  /** Every element the last render created, in order, so a test can reach the control it clicks. */
  records: [] as { type: unknown; props: Record<string, unknown> }[],
  /** Component state, by the place that holds it: a render is the only commit this suite has. */
  slots: new Map<string, unknown>(),
  /** The list the section's action returns; undefined until it loads. */
  list: undefined as unknown,
  /** Whether the list action says it is still loading; undefined follows whether `list` exists. */
  loading: undefined as boolean | undefined,
  /** The error the list action reports, if any. */
  listError: undefined as unknown,
  now: Date.parse('2026-01-02T00:00:00.000Z'),
  /** The actions the controls call, in order. */
  actions: [] as [string, unknown][],
  /** The events the controls emit, in order. */
  emitted: [] as [string, unknown][],
  /** The action that fails, with the message it reports. */
  failure: undefined as { name: string; message: string } | undefined,
  /** What the shell shows: the surfaces it switches to. */
  surfaces: [] as string[],
  /** Durable UI state, as the shell keeps it. */
  ui: new Map<string, unknown>(),
  listeners: new Set<() => void>(),
  /** The registered `secrets:open` handler. */
  openHandler: undefined as ((data: unknown) => void) | undefined,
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
  uiState: {
    get: (key: string) => state.ui.get(key),
    set: (key: string, value: unknown) => {
      state.ui.set(key, value)
      for (const listener of state.listeners) listener()
    },
    subscribe: (listener: () => void) => {
      state.listeners.add(listener)
      return () => {
        state.listeners.delete(listener)
      }
    },
  },
}))
vi.mock('@/sdk', () => ({
  api: {
    action: async (ref: { name: string }, args: unknown) => {
      state.actions.push([ref.name, args])
      if (state.failure?.name === ref.name) throw new Error(state.failure.message)
      const payload = args as { name?: string } | undefined
      return { name: payload?.name, set: true, updatedAt: '2026-01-01T00:00:00.000Z' }
    },
  },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: (error: unknown) => (error instanceof Error ? error.message : String(error)),
  events: { emit: (name: string, data?: unknown) => state.emitted.push([name, data]) },
  formatAgo: () => '2d ago',
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  useAction: (ref: { name: string }) =>
    ref.name === 'list'
      ? {
          data: state.list,
          error: state.listError,
          loading: state.loading ?? state.list === undefined,
          refetch: async () => undefined,
        }
      : { data: undefined, error: undefined, loading: false, refetch: async () => undefined },
  useEvent: (name: string, handler: (data: unknown) => void) => {
    if (name === 'secrets:open') state.openHandler = handler
  },
  useNow: () => state.now,
  useSystem: () => undefined,
  useUltimate: () => ({ showSurface: (id: string) => state.surfaces.push(id) }),
}))
vi.mock('@/components/ui/switch', () => ({
  Switch: (props: {
    'aria-label'?: string
    busy?: boolean
    checked?: boolean
    onCheckedChange?: (checked: boolean) => void
  }) =>
    createElement('button', {
      'aria-label': props['aria-label'],
      'aria-busy': props.busy,
      'aria-checked': props.checked,
      onClick: () => props.onCheckedChange?.(!props.checked),
      role: 'switch',
      type: 'button',
    }),
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

type Facet = {
  provides?: { point: string; use: () => Section }[]
  commands?: {
    id: string
    title: string
    run: (context: { showSurface: (id: string) => void }) => void
  }[]
  slots?: { overlay?: readonly (ComponentType | { component: ComponentType })[] }
}
const {
  default: facet,
  SecretsBody,
  useSecretsSection,
} = (await import('../../web.tsx')) as {
  default: Facet
  SecretsBody: ComponentType
  useSecretsSection: () => Section
}
const { OPEN_KEY, sectionRequest } = await import('@ultimate/ext/settings/ui.tsx')
const { Switch } = await import('@/components/ui/switch')

const secret = (fields: Partial<Secret> & Pick<Secret, 'name'>): Secret => ({
  declaredBy: [],
  set: false,
  ...fields,
})
const list = (secrets: Secret[]) => {
  state.list = secrets
}
const render = (component: ComponentType) => {
  state.records.length = 0
  return renderToStaticMarkup(createElement(component))
}
/** Every switch with this label that the last render created, in order. */
function switches(label: string) {
  return state.records
    .filter((item) => item.type === Switch && item.props['aria-label'] === label)
    .map(
      (item) =>
        item.props as {
          busy?: boolean
          checked?: boolean
          onCheckedChange?: (checked: boolean) => void
        },
    )
}
const textOf = (children: unknown): string => {
  if (typeof children === 'string') return children
  if (typeof children === 'number') return String(children)
  if (Array.isArray(children)) return children.map(textOf).join('')
  if (children && typeof children === 'object' && 'props' in children)
    return textOf((children as { props?: { children?: unknown } }).props?.children)
  return ''
}
/** The one button whose text is exactly this. */
function button(label: string) {
  const found = state.records.filter(
    (item) => item.type === 'button' && textOf(item.props.children).trim() === label,
  )
  expect(found, `no single button reading ${label}`).toHaveLength(1)
  return found[0].props as { onClick: () => void; 'aria-pressed'?: boolean }
}
/** The one input with this accessible label. */
function input(label: string) {
  const found = state.records.filter(
    (item) => item.type === 'input' && item.props['aria-label'] === label,
  )
  expect(found, `no single input labelled ${label}`).toHaveLength(1)
  return found[0].props as { onChange: (event: { target: { value: string } }) => void }
}
const reset = () => {
  state.slots.clear()
  state.records.length = 0
  state.list = undefined
  state.loading = undefined
  state.actions.length = 0
  state.emitted.length = 0
  state.failure = undefined
  state.listError = undefined
  state.ui.clear()
  state.surfaces.length = 0
}
beforeEach(reset)

it('supplies the Secrets section through the settings.section point and declares no other contribution', () => {
  // A right-side view would add its own list; the facet holds only the point, the overlay listener and the command.
  expect(Object.keys(facet).toSorted()).toEqual(['commands', 'provides', 'slots'])
  const provider = facet.provides?.find((item) => item.point === 'settings.section')
  expect(provider).toBeDefined()
  const section = provider!.use()
  expect(section.id).toBe('secrets')
  expect(section.title).toBe('Secrets')
  expect(section.body).toBe(SecretsBody)
})

it('reads the set and missing counts in the closed row, and no summary before the list loads', () => {
  const summary = () => useSecretsSection().summary
  // A stored secret and one set counts as set; an unset declared secret counts as missing.
  list([
    secret({ name: 'SET_KEY', set: true, declaredBy: ['models'] }),
    secret({ name: 'STORED_KEY', set: true }),
    secret({ name: 'MISSING_KEY', declaredBy: ['mcp'] }),
  ])
  expect(summary()).toBe('2 set · 1 missing')
  // A declared secret supplied through a provider login counts as set.
  list([
    secret({ name: 'VIA_KEY', via: 'anthropic', declaredBy: ['models'] }),
    secret({ name: 'MISSING_KEY', declaredBy: ['mcp'] }),
  ])
  expect(summary()).toBe('1 set · 1 missing')
  // With everything set, none is missing.
  list([secret({ name: 'A', set: true }), secret({ name: 'B', set: true })])
  expect(summary()).toBe('2 set · 0 missing')
  // With no secret listed, none is needed.
  list([])
  expect(summary()).toBe('none needed')
  // Before the list loads, the row shows no summary.
  state.list = undefined
  expect(summary()).toBeUndefined()
  expect('summary' in useSecretsSection()).toBe(false)
})

it('shows the storage note, Add a secret and one row per listed secret, without a second heading', () => {
  list([
    secret({
      name: 'ANTHROPIC_API_KEY',
      set: true,
      updatedAt: '2026-01-01T00:00:00.000Z',
      declaredBy: ['models'],
    }),
    secret({ name: 'MCP_TOKEN', declaredBy: ['mcp'] }),
  ])
  const markup = render(SecretsBody)
  expect(markup).toContain('Plain text in')
  expect(markup).toContain('~/.ultimate/secrets.json')
  expect(markup).toContain('Add a secret')
  expect(button('Add a secret')['aria-pressed']).toBe(false)
  // The page row carries the title; the body repeats no heading.
  expect(markup).not.toContain('>Secrets<')
  expect(markup).not.toContain('section-label')
  expect(markup.match(/<li aria-label="/g)).toHaveLength(2)
  expect(markup).toContain('aria-label="ANTHROPIC_API_KEY"')
  expect(markup).toContain('aria-label="MCP_TOKEN"')
  // With no secrets listed, the body says so.
  list([])
  const empty = render(SecretsBody)
  expect(empty).toContain('No enabled extension needs a secret.')
  expect(empty).not.toContain('<li aria-label=')
})

it('opens Settings at the secrets section from the Secrets… command on any surface', () => {
  const command = facet.commands?.find((item) => item.title === 'Secrets…')
  expect(command?.id).toBe('secrets.open')
  command!.run({ showSurface: (id) => state.surfaces.push(id) })
  expect(state.surfaces).toEqual(['settings'])
  expect(state.ui.get(OPEN_KEY)).toContain('secrets')
  expect(sectionRequest().id).toBe('secrets')
})

it('opens Settings at the section on secrets:open and edits a listed row once the list loads', () => {
  const entry = facet.slots?.overlay?.[0]
  const Opener = typeof entry === 'function' ? entry : entry?.component
  expect(Opener).toBeTypeOf('function')
  render(Opener as ComponentType)
  const open = state.openHandler
  expect(open).toBeTypeOf('function')

  // The event opens the section at the asked row.
  open!({ name: 'ANTHROPIC_API_KEY' })
  expect(state.surfaces).toEqual(['settings'])
  expect(state.ui.get(OPEN_KEY)).toContain('secrets')
  expect(sectionRequest().id).toBe('secrets')
  // The list is not loaded yet: nothing opens.
  const loading = render(SecretsBody)
  expect(loading).not.toContain('<input')

  // Once the list holds the asked name, that row's editor shows, and only that row's.
  list([
    secret({ name: 'ANTHROPIC_API_KEY', set: true }),
    secret({ name: 'MCP_TOKEN', declaredBy: ['mcp'] }),
  ])
  // A list still loading opens nothing yet.
  state.loading = true
  expect(render(SecretsBody)).not.toContain('<input')
  state.loading = undefined
  const listed = render(SecretsBody)
  expect(listed).toContain('New value for ANTHROPIC_API_KEY')
  expect(listed).not.toContain('Value for MCP_TOKEN')

  // A list that holds no secret opens nothing.
  list([])
  expect(render(SecretsBody)).not.toContain('<input')

  // A name the list does not hold shows no editor.
  list([
    secret({ name: 'ANTHROPIC_API_KEY', set: true }),
    secret({ name: 'MCP_TOKEN', declaredBy: ['mcp'] }),
  ])
  open!({ name: 'NOT_LISTED' })
  const unlisted = render(SecretsBody)
  expect(unlisted).not.toContain('<input')
  // Without a name the command opens the section alone.
  open!(undefined)
  expect(state.surfaces).toHaveLength(3)
  expect(state.surfaces.every((surface) => surface === 'settings')).toBe(true)
})

it('reaches the set and delete actions from the section controls and shows a failure inline', async () => {
  const settle = async () => {
    await Promise.resolve()
    await Promise.resolve()
  }
  const two = () =>
    list([
      secret({
        name: 'ANTHROPIC_API_KEY',
        set: true,
        updatedAt: '2026-01-01T00:00:00.000Z',
        declaredBy: ['models'],
      }),
      secret({ name: 'MCP_TOKEN', declaredBy: ['mcp'] }),
    ])

  // Add a secret opens the form and pressing it again closes it; Save stores the new name and announces the change.
  two()
  render(SecretsBody)
  expect(button('Add a secret')['aria-pressed']).toBe(false)
  button('Add a secret').onClick()
  render(SecretsBody)
  expect(button('Add a secret')['aria-pressed']).toBe(true)
  button('Add a secret').onClick()
  const closed = render(SecretsBody)
  expect(closed).not.toContain('Name of the new secret')
  expect(button('Add a secret')['aria-pressed']).toBe(false)
  button('Add a secret').onClick()
  render(SecretsBody)
  input('Name of the new secret').onChange({ target: { value: 'my_key' } })
  input('Value').onChange({ target: { value: 'secret-value' } })
  render(SecretsBody)
  button('Save').onClick()
  await settle()
  expect(state.actions).toEqual([['set', { name: 'MY_KEY', value: 'secret-value' }]])
  expect(state.emitted).toEqual([['secrets:changed', { name: 'MY_KEY' }]])

  // A row's Replace opens its value field; Save stores the replacement and announces it.
  reset()
  two()
  render(SecretsBody)
  button('Replace').onClick()
  render(SecretsBody)
  input('New value for ANTHROPIC_API_KEY').onChange({ target: { value: 'new-value' } })
  render(SecretsBody)
  button('Save').onClick()
  await settle()
  expect(state.actions).toEqual([['set', { name: 'ANTHROPIC_API_KEY', value: 'new-value' }]])
  expect(state.emitted).toEqual([['secrets:changed', { name: 'ANTHROPIC_API_KEY' }]])

  // A missing row's Add opens its value field for that secret.
  reset()
  two()
  render(SecretsBody)
  button('Add').onClick()
  render(SecretsBody)
  expect(state.records.some((item) => item.props['aria-label'] === 'Value for MCP_TOKEN')).toBe(
    true,
  )

  // Delete asks first; confirming removes the secret and announces it.
  reset()
  two()
  render(SecretsBody)
  button('Delete').onClick()
  const confirm = render(SecretsBody)
  expect(confirm).toContain('Delete this secret?')
  button('Delete').onClick()
  await settle()
  expect(state.actions).toEqual([['delete', { name: 'ANTHROPIC_API_KEY' }]])
  expect(state.emitted).toEqual([['secrets:changed', { name: 'ANTHROPIC_API_KEY' }]])

  // A failed save shows its message inline and announces nothing.
  reset()
  state.failure = { name: 'set', message: 'disk full' }
  two()
  render(SecretsBody)
  button('Replace').onClick()
  render(SecretsBody)
  input('New value for ANTHROPIC_API_KEY').onChange({ target: { value: 'new-value' } })
  render(SecretsBody)
  button('Save').onClick()
  await settle()
  expect(render(SecretsBody)).toContain('disk full')
  expect(state.emitted).toEqual([])
})

it('shows the redaction switch on stored rows only, with an off marker when not redacted', () => {
  list([
    secret({ name: 'REDACTED', set: true, redacted: true, updatedAt: '2026-01-01T00:00:00.000Z' }),
  ])
  const on = render(SecretsBody)
  expect(on).toContain('Redact value')
  expect(switches('Redact value')).toHaveLength(1)
  expect(switches('Redact value')[0].checked).toBe(true)
  expect(on).not.toContain('not redacted')

  // A stored secret whose row carries no field counts as redacted.
  reset()
  list([secret({ name: 'DEFAULT', set: true, updatedAt: '2026-01-01T00:00:00.000Z' })])
  const fallback = render(SecretsBody)
  expect(switches('Redact value')).toHaveLength(1)
  expect(switches('Redact value')[0].checked).toBe(true)
  expect(fallback).not.toContain('not redacted')

  // With the redaction off the switch is off and the marker precedes the status.
  reset()
  list([secret({ name: 'OFF', set: true, redacted: false, updatedAt: '2026-01-01T00:00:00.000Z' })])
  const off = render(SecretsBody)
  expect(switches('Redact value')).toHaveLength(1)
  expect(switches('Redact value')[0].checked).toBe(false)
  expect(off).toContain('not redacted')
  expect(off.indexOf('not redacted')).toBeLessThan(off.indexOf('set ·'))

  // A missing row and a via row show no switch.
  reset()
  list([secret({ name: 'MISSING', declaredBy: ['mcp'] })])
  const missing = render(SecretsBody)
  expect(missing).not.toContain('Redact value')
  expect(switches('Redact value')).toHaveLength(0)

  reset()
  list([secret({ name: 'VIA', via: 'anthropic', declaredBy: ['models'] })])
  const via = render(SecretsBody)
  expect(via).not.toContain('Redact value')
  expect(switches('Redact value')).toHaveLength(0)

  // The Add a secret form show no switch.
  reset()
  list([secret({ name: 'MISSING', declaredBy: ['mcp'] })])
  render(SecretsBody)
  button('Add a secret').onClick()
  const add = render(SecretsBody)
  expect(add).toContain('Name of the new secret')
  expect(add).not.toContain('Redact value')
  expect(switches('Redact value')).toHaveLength(0)
})

it('calls redact at once from the redaction switch and shows a failure inline in the row', async () => {
  const settle = async () => {
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
  }
  const stored = (redacted: boolean) => [
    secret({
      name: 'ANTHROPIC_API_KEY',
      set: true,
      redacted,
      updatedAt: '2026-01-01T00:00:00.000Z',
      declaredBy: ['models'],
    }),
  ]

  // Turning the redaction off shows the pending state at once, calls redact with false and announces the change.
  list(stored(true))
  const initial = render(SecretsBody)
  expect(switches('Redact value')[0].checked).toBe(true)
  expect(switches('Redact value')[0].busy).toBeFalsy()
  expect(initial).not.toContain('text-right font-mono')
  switches('Redact value')[0].onCheckedChange!(false)
  render(SecretsBody)
  expect(switches('Redact value')[0].checked).toBe(false)
  expect(switches('Redact value')[0].busy).toBe(true)
  await settle()
  expect(state.actions).toEqual([['redact', { name: 'ANTHROPIC_API_KEY', redacted: false }]])
  expect(state.emitted).toEqual([['secrets:changed', { name: 'ANTHROPIC_API_KEY' }]])
  render(SecretsBody)
  expect(switches('Redact value')[0].busy).toBeFalsy()

  // Turning it back on calls redact with true.
  reset()
  list(stored(false))
  render(SecretsBody)
  expect(switches('Redact value')[0].checked).toBe(false)
  switches('Redact value')[0].onCheckedChange!(true)
  render(SecretsBody)
  expect(switches('Redact value')[0].checked).toBe(true)
  expect(switches('Redact value')[0].busy).toBe(true)
  await settle()
  expect(state.actions).toEqual([['redact', { name: 'ANTHROPIC_API_KEY', redacted: true }]])
  expect(state.emitted).toEqual([['secrets:changed', { name: 'ANTHROPIC_API_KEY' }]])
  render(SecretsBody)
  expect(switches('Redact value')[0].busy).toBeFalsy()

  // A failed redact shows its message inline in the row and restores the switch.
  reset()
  state.failure = { name: 'redact', message: 'No stored secret named ANTHROPIC_API_KEY' }
  list(stored(true))
  render(SecretsBody)
  switches('Redact value')[0].onCheckedChange!(false)
  await settle()
  const failed = render(SecretsBody)
  expect(failed).toContain('No stored secret named ANTHROPIC_API_KEY')
  expect(switches('Redact value')[0].checked).toBe(true)
  expect(switches('Redact value')[0].busy).toBeFalsy()

  // A retry clears the error and saves again.
  state.failure = undefined
  switches('Redact value')[0].onCheckedChange!(false)
  await settle()
  const retried = render(SecretsBody)
  expect(retried).not.toContain('No stored secret named ANTHROPIC_API_KEY')
  expect(state.actions.at(-1)).toEqual(['redact', { name: 'ANTHROPIC_API_KEY', redacted: false }])
  expect(switches('Redact value')[0].busy).toBeFalsy()
})

it('shows the Enabled switch on stored rows only, with a disabled marker while off', () => {
  list([secret({ name: 'ON', set: true, updatedAt: '2026-01-01T00:00:00.000Z' })])
  const on = render(SecretsBody)
  expect(switches('Enabled')).toHaveLength(1)
  expect(switches('Enabled')[0].checked).toBe(true)
  expect(on).not.toContain('>disabled<')
  expect(on).toContain(
    '<span class="min-w-0 flex-1 truncate font-mono text-[12.5px] text-foreground">ON</span>',
  )
  expect(on).toContain('rounded-full bg-success')

  reset()
  list([secret({ name: 'OFF', set: true, disabled: true, updatedAt: '2026-01-01T00:00:00.000Z' })])
  const off = render(SecretsBody)
  expect(switches('Enabled')).toHaveLength(1)
  expect(switches('Enabled')[0].checked).toBe(false)
  expect(off).toContain('>disabled<')
  expect(off.indexOf('>disabled<')).toBeLessThan(off.indexOf('set ·'))
  // While off, the name and the status dot are muted.
  expect(off).toContain(
    '<span class="min-w-0 flex-1 truncate font-mono text-[12.5px] text-muted-foreground">OFF</span>',
  )
  expect(off).toContain('rounded-full bg-muted-foreground/60')
  expect(off).not.toContain('bg-success')
  // The Redact value switch stays beside it.
  expect(switches('Redact value')).toHaveLength(1)

  reset()
  list([
    secret({ name: 'MISSING', declaredBy: ['mcp'] }),
    secret({ name: 'VIA', via: 'anthropic', declaredBy: ['models'] }),
  ])
  render(SecretsBody)
  expect(switches('Enabled')).toHaveLength(0)
  button('Add a secret').onClick()
  const add = render(SecretsBody)
  expect(add).toContain('Name of the new secret')
  expect(switches('Enabled')).toHaveLength(0)
})

it('calls disable at once from the Enabled switch and shows a failure inline in the row', async () => {
  const settle = async () => {
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
  }
  const stored = (disabled: boolean) => [
    secret({ name: 'TOKEN', set: true, disabled, updatedAt: '2026-01-01T00:00:00.000Z' }),
  ]
  list(stored(false))
  render(SecretsBody)
  switches('Enabled')[0].onCheckedChange!(false)
  render(SecretsBody)
  expect(switches('Enabled')[0].checked).toBe(false)
  expect(switches('Enabled')[0].busy).toBe(true)
  await settle()
  expect(state.actions).toEqual([['disable', { name: 'TOKEN', disabled: true }]])
  expect(state.emitted).toEqual([['secrets:changed', { name: 'TOKEN' }]])

  reset()
  list(stored(true))
  render(SecretsBody)
  switches('Enabled')[0].onCheckedChange!(true)
  await settle()
  expect(state.actions).toEqual([['disable', { name: 'TOKEN', disabled: false }]])

  reset()
  state.failure = { name: 'disable', message: 'No stored secret named TOKEN' }
  list(stored(false))
  render(SecretsBody)
  switches('Enabled')[0].onCheckedChange!(false)
  await settle()
  const failed = render(SecretsBody)
  expect(failed).toContain('No stored secret named TOKEN')
  expect(switches('Enabled')[0].checked).toBe(true)
  expect(switches('Enabled')[0].busy).toBeFalsy()
})
