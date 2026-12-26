/**
 * Environment variables as the browser draws the Settings section: its optional built-in facet, the closed row's
 * visible counts, the open body's note and two layer groups, the untrusted project line and Extensions button, the
 * add, edit and delete forms, inline errors and the list read when the project becomes trusted.
 *
 * The suite has no DOM. It renders to a string, keeps component state in slots by the place that holds it, and
 * records every element so a test can replay the clicks and typing a person gives a control.
 */
import { createElement as h } from 'react'
import type { ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Section } from '@ultimate/ext/settings/ui.tsx'
import type { EnvLayers, EnvVariable } from '../../refs.ts'

const KEY_MESSAGE = 'Start with a letter or _; use only A–Z, a–z, 0–9 and _'
const ERROR_CLASS = 'font-mono text-[11px] leading-snug'

const state = vi.hoisted(() => ({
  /** Every element the last render created, in order, so a test can reach the control it clicks. */
  records: [] as { type: unknown; props: Record<string, unknown> }[],
  /** Component state, by the place that holds it: a render is the only commit this suite has. */
  slots: new Map<string, unknown>(),
  /** What the section shows; `server` is what the list action returns after an action. */
  list: undefined as EnvLayers | undefined,
  server: undefined as EnvLayers | undefined,
  listError: undefined as unknown,
  loading: undefined as boolean | undefined,
  /** How many times the list read again (a refetch, or the project decision changing). */
  reads: 0,
  /** The `on` value the last list hook call saw, so a change triggers the read the real hook makes. */
  seenOn: undefined as string | undefined,
  decision: null as boolean | null,
  /** Whether the hook returns system info yet. */
  system: true,
  /** The actions the controls call, in order. */
  actions: [] as [string, unknown][],
  /** The action that fails, with the message it reports. */
  failure: undefined as { name: string; message: string } | undefined,
  /** A pending action waits on this gate while a test looks at the busy state. */
  gate: undefined as { promise: Promise<void>; resolve: () => void } | undefined,
  /** Keep a row after a successful delete, to see the confirmation close on its own. */
  keepRow: false,
  /** What the shell shows: the surfaces it switches to. */
  surfaces: [] as string[],
  /** Durable UI state, as the shell keeps it. */
  ui: new Map<string, unknown>(),
  listeners: new Set<() => void>(),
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
      if (state.gate) await state.gate.promise
      if (state.failure?.name === ref.name) throw new Error(state.failure.message)
      const payload = args as {
        layer?: 'user' | 'project'
        key?: string
        value?: string
      }
      const layer = payload.layer ?? 'user'
      const key = payload.key ?? ''
      if (!state.server) throw new Error('no list')
      const rows = state.server[layer]
      if (ref.name === 'set') {
        const found = rows.find((row) => row.key === key)
        if (found) found.value = payload.value ?? ''
        else rows.push({ key, value: payload.value ?? '' })
        return { key, value: payload.value ?? '' }
      }
      if (ref.name === 'delete') {
        if (!state.keepRow) state.server[layer] = rows.filter((row) => row.key !== key)
        return { key }
      }
      throw new Error(`unexpected action ${ref.name}`)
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
    if (state.seenOn !== undefined && state.seenOn !== on) {
      state.reads++
      if (state.server) state.list = clone(state.server)
    }
    state.seenOn = on
    return {
      data: state.list ?? state.server,
      error: state.listError,
      loading: state.loading ?? (state.list ?? state.server) === undefined,
      refetch: async () => {
        state.reads++
        if (state.server) state.list = clone(state.server)
        return state.list
      },
    }
  },
  useSystem: () => (state.system ? { project: { decision: state.decision } } : undefined),
  useUltimate: () => ({ showSurface: (id: string) => state.surfaces.push(id) }),
}))

function record(type: unknown, props: unknown) {
  if (props && typeof props === 'object')
    state.records.push({ type, props: props as Record<string, unknown> })
}

const clone = (layers: EnvLayers): EnvLayers => ({
  ...layers,
  user: layers.user.map((row) => ({ ...row })),
  project: layers.project.map((row) => ({ ...row })),
})

type Facet = {
  provides?: { point: string; use: () => Section }[]
  commands?: { id: string; title: string }[]
}
const {
  default: facet,
  EnvBody,
  useEnvSection,
} = (await import('../../web.tsx')) as {
  default: Facet
  EnvBody: ComponentType
  useEnvSection: () => Section
}
const { OPEN_KEY, sectionRequest } = await import('@ultimate/ext/settings/ui.tsx')

const variable = (key: string, value = `value-${key}`): EnvVariable => ({ key, value })
const layers = (over: Partial<EnvLayers> = {}): EnvLayers => ({
  userPath: '/home/user/.ultimate/env',
  projectPath: '/workspace/.ultimate/env',
  trusted: true,
  user: [],
  project: [],
  ...over,
})
const setList = (value: EnvLayers) => {
  state.server = clone(value)
  state.list = clone(value)
}
const gate = () => {
  let resolve = () => {}
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  state.gate = {
    promise,
    resolve: () => {
      state.gate = undefined
      resolve()
    },
  }
  return state.gate
}
const render = (component: ComponentType) => {
  state.records.length = 0
  return renderToStaticMarkup(h(component))
}
const settle = async () => {
  for (let index = 0; index < 8; index++) await Promise.resolve()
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
/** The markup of the section whose accessible label is `title`. */
function sectionMarkup(markup: string, title: string) {
  const start = markup.indexOf(`<section aria-label="${title}"`)
  expect(start, `no section ${title}`).toBeGreaterThanOrEqual(0)
  const end = markup.indexOf('</section>', start)
  return markup.slice(start, end)
}
/** The markup of the row whose accessible label is `key`, within `markup`. */
function rowMarkup(markup: string, key: string) {
  const start = markup.indexOf(`<li aria-label="${key}"`)
  expect(start, `no row ${key}`).toBeGreaterThanOrEqual(0)
  const end = markup.indexOf('</li>', start)
  return markup.slice(start, end)
}
/** The one button whose aria-label or text is `name`. */
function button(name: string) {
  const found = state.records.filter(
    (item) =>
      item.type === 'button' &&
      (item.props['aria-label'] === name || textOf(item.props.children).trim() === name),
  )
  expect(found, `no single button ${name}`).toHaveLength(1)
  return found[0].props as {
    autoFocus?: boolean
    className?: string
    disabled?: boolean
    onClick: () => void
    'aria-pressed'?: boolean
    'aria-label'?: string
  }
}
/** The one input with this accessible label. */
function input(label: string) {
  const found = state.records.filter(
    (item) => item.type === 'input' && item.props['aria-label'] === label,
  )
  expect(found, `no single input ${label}`).toHaveLength(1)
  return found[0].props as {
    autoComplete?: string
    className?: string
    disabled?: boolean
    spellCheck?: boolean
    value?: string
    onChange: (event: { target: { value: string } }) => void
    onKeyDown: (event: {
      key: string
      nativeEvent: { isComposing: boolean }
      preventDefault: () => void
      stopPropagation: () => void
    }) => void
  }
}
/** The one textarea with this accessible label. */
function textarea(label: string) {
  const found = state.records.filter(
    (item) => item.type === 'textarea' && item.props['aria-label'] === label,
  )
  expect(found, `no single textarea ${label}`).toHaveLength(1)
  return found[0].props as {
    autoComplete?: string
    className?: string
    disabled?: boolean
    spellCheck?: boolean
    value?: string
    onChange: (event: { target: { value: string } }) => void
    onKeyDown: (event: {
      key: string
      nativeEvent: { isComposing: boolean }
      preventDefault: () => void
      stopPropagation: () => void
    }) => void
  }
}
const press = (
  field: ReturnType<typeof input> | ReturnType<typeof textarea>,
  key: string,
  options: { isComposing?: boolean } = {},
) => {
  const calls = { prevent: 0, stop: 0 }
  field.onKeyDown({
    key,
    nativeEvent: { isComposing: options.isComposing ?? false },
    preventDefault: () => {
      calls.prevent++
    },
    stopPropagation: () => {
      calls.stop++
    },
  })
  return calls
}
const reset = () => {
  state.slots.clear()
  state.records.length = 0
  state.list = undefined
  state.server = undefined
  state.listError = undefined
  state.loading = undefined
  state.reads = 0
  state.seenOn = undefined
  state.decision = null
  state.system = true
  state.actions.length = 0
  state.failure = undefined
  state.gate = undefined
  state.keepRow = false
  state.ui.clear()
  state.surfaces.length = 0
}
beforeEach(reset)

it('supplies the Environment variables section through settings.section and declares no command', () => {
  expect(facet.commands ?? []).toEqual([])
  expect(facet.provides).toHaveLength(1)
  const provider = facet.provides?.find((item) => item.point === 'settings.section')
  expect(provider).toBeDefined()
  setList(layers({ user: [variable('A')] }))
  const section = provider!.use()
  expect(section.id).toBe('env')
  expect(section.title).toBe('Environment variables')
  expect(section.body).toBe(EnvBody)
  expect(section.summary).toBe('1 user')
})

it('reads the visible layer counts in the closed row and no summary before the list loads', () => {
  const summary = () => useEnvSection().summary
  setList(layers({ user: [variable('A'), variable('B')], project: [variable('C'), variable('D')] }))
  expect(summary()).toBe('2 user · 2 project')
  setList(
    layers({
      user: [variable('A'), variable('B')],
      project: [variable('C'), variable('D')],
      trusted: false,
    }),
  )
  expect(summary()).toBe('2 user')
  setList(layers({ user: [variable('A'), variable('B')] }))
  expect(summary()).toBe('2 user')
  setList(layers({ project: [variable('C'), variable('D')] }))
  expect(summary()).toBe('2 project')
  setList(layers())
  expect(summary()).toBe('none set')
  state.list = undefined
  state.server = undefined
  expect(summary()).toBeUndefined()
  expect('summary' in useEnvSection()).toBe(false)
})

it('shows the note, both layer groups with paths and scopes, the rows and the override text', () => {
  setList(
    layers({
      user: [
        variable('OBSIDIAN_VAULT', '/mnt/data/notes'),
        variable('PATH_PREPEND', '/opt/mytools/bin'),
      ],
      project: [
        variable('API_BASE_URL', 'http://localhost:8080'),
        variable('OBSIDIAN_VAULT', '/mnt/data/team-notes'),
      ],
    }),
  )
  const markup = render(EnvBody)
  const text = plainText(markup)
  expect(text).toContain(
    "Plain text in ~/.ultimate/env and the trusted project's .ultimate/env, applied live to every command and automation. Use ${SECRET_NAME} for a secret.",
  )
  // The page row carries the section title; the body repeats no heading.
  expect(markup).not.toContain('>Environment variables<')
  expect(markup).not.toContain(ERROR_CLASS)
  expect(button('Add to User environment')['aria-pressed']).toBe(false)
  expect(button('Add to Project environment')['aria-pressed']).toBe(false)

  const user = sectionMarkup(markup, 'User environment')
  const userText = plainText(user)
  expect(userText).toContain('User environment')
  expect(userText).toContain('~/.ultimate/env')
  expect(userText).toContain('every project')
  expect(userText).toContain('OBSIDIAN_VAULT')
  expect(userText).toContain('/mnt/data/notes')
  expect(userText).toContain('PATH_PREPEND')
  expect(userText).toContain('/opt/mytools/bin')
  expect(userText).toContain('Edit')
  expect(userText).toContain('Delete')
  expect(userText).not.toContain('overrides the user value')
  expect(user).toContain('aria-label="Edit OBSIDIAN_VAULT"')
  expect(user).toContain('aria-label="Delete OBSIDIAN_VAULT"')
  expect(user).toContain('mt-1.5 gap-1.5 flex items-center')
  expect(user).not.toContain('flex-col items-start')

  const project = sectionMarkup(markup, 'Project environment')
  const projectText = plainText(project)
  expect(projectText).toContain('Project environment')
  expect(projectText).toContain('/workspace/.ultimate/env')
  expect(projectText).toContain('trusted')
  expect(projectText).toContain('API_BASE_URL')
  expect(projectText).toContain('http://localhost:8080')
  expect(projectText).toContain('/mnt/data/team-notes')
  expect(projectText).toContain('Edit')
  expect(projectText).toContain('Delete')
  expect(projectText.match(/overrides the user value/g)).toHaveLength(1)
  expect(project).toContain('aria-label="Edit API_BASE_URL"')
  expect(project).toContain('aria-label="Delete API_BASE_URL"')
  // The override text belongs to the row whose key is also in the user group.
  expect(plainText(rowMarkup(project, 'API_BASE_URL'))).not.toContain('overrides the user value')
  expect(plainText(rowMarkup(project, 'OBSIDIAN_VAULT'))).toContain('overrides the user value')
  expect(project).toContain(
    'mt-1.5 gap-1.5 flex flex-col items-start sm:flex-row sm:items-center sm:justify-between',
  )
  expect(button('Delete API_BASE_URL').className).toContain('hover:text-error')
  expect(button('Delete API_BASE_URL').className).toContain('font-mono text-[11px]')
})

it('shows no list for an empty group, no error text on a clean form, and no value text while editing', () => {
  setList(layers({ user: [variable('ONLY', '/only/value')], project: [] }))
  const markup = render(EnvBody)
  expect(sectionMarkup(markup, 'User environment')).toContain('<ul')
  expect(sectionMarkup(markup, 'Project environment')).not.toContain('<ul')
  expect(markup).not.toContain(ERROR_CLASS)

  button('Edit ONLY').onClick()
  const editing = render(EnvBody)
  expect(editing).not.toContain(ERROR_CLASS)
  expect(plainText(editing)).not.toContain('/only/value')
  const field = input('Value for ONLY')
  expect(field.value).toBe('/only/value')
  expect(field.spellCheck).toBe(false)
  expect(field.autoComplete).toBe('off')
})

it('hides the Project group while untrusted, opens Extensions, and reads again when the project becomes trusted', () => {
  state.decision = null
  setList(
    layers({
      trusted: false,
      user: [variable('OBSIDIAN_VAULT', '/mnt/data/notes')],
      project: [],
    }),
  )
  const untrusted = render(EnvBody)
  const text = plainText(untrusted)
  expect(text).toContain(
    "The project env file /workspace/.ultimate/env applies when this project's setup is trusted.",
  )
  expect(untrusted).not.toContain('aria-label="Project environment"')
  expect(text).not.toContain('Project environment')
  expect(untrusted).toContain('aria-label="User environment"')
  expect(untrusted).not.toContain('aria-label="Add to Project environment"')
  expect(state.reads).toBe(0)

  button('Open Extensions').onClick()
  expect(state.surfaces).toEqual(['settings'])
  expect(state.ui.get(OPEN_KEY)).toContain('extensions')
  expect(sectionRequest().id).toBe('extensions')

  state.decision = true
  setList(
    layers({
      trusted: true,
      user: [variable('OBSIDIAN_VAULT', '/mnt/data/notes')],
      project: [variable('API_BASE_URL', 'http://localhost:8080')],
    }),
  )
  const trusted = render(EnvBody)
  expect(state.reads).toBe(1)
  const trustedText = plainText(trusted)
  expect(trustedText).not.toContain('The project env file')
  expect(trusted).toContain('aria-label="Project environment"')
  expect(trustedText).toContain('API_BASE_URL')
  expect(trustedText).toContain('http://localhost:8080')
  expect(trustedText).toContain('/workspace/.ultimate/env')
  expect(trustedText).toContain('trusted')
})

it('renders without system info or list data and reads again when the project decision arrives', () => {
  state.system = false
  const loading = render(EnvBody)
  expect(plainText(loading)).toContain('Plain text in ~/.ultimate/env')
  expect(loading).not.toContain('aria-label="User environment"')
  expect(loading).not.toContain(ERROR_CLASS)
  expect(state.reads).toBe(0)

  state.system = true
  state.decision = true
  setList(layers({ trusted: true, project: [variable('PROJECT_KEY', 'value')] }))
  const loaded = render(EnvBody)
  expect(state.reads).toBe(1)
  expect(loaded).toContain('aria-label="Project environment"')
  expect(plainText(loaded)).toContain('PROJECT_KEY')
})

it('adds a variable in a layer group with Save or Enter, closes on Escape without a call, and reads again', async () => {
  setList(layers({ user: [variable('OBSIDIAN_VAULT', '/mnt/data/notes')] }))
  render(EnvBody)
  expect(render(EnvBody)).not.toContain('aria-label="Key"')
  button('Add to User environment').onClick()
  const open = render(EnvBody)
  const userSection = sectionMarkup(open, 'User environment')
  expect(userSection).toContain('aria-label="Key"')
  expect(userSection).toContain('aria-label="Value"')
  expect(button('Add to User environment')['aria-pressed']).toBe(true)
  expect(open).not.toContain(ERROR_CLASS)
  const keyField = input('Key')
  const valueField = input('Value')
  expect(keyField.value).toBe('')
  expect(valueField.value).toBe('')
  expect(keyField.spellCheck).toBe(false)
  expect(keyField.autoComplete).toBe('off')
  expect(keyField.className).toContain('rounded-md border border-input')
  expect(valueField.spellCheck).toBe(false)
  expect(valueField.autoComplete).toBe('off')
  expect(valueField.className).toContain('rounded-md border border-input')
  keyField.onChange({ target: { value: 'NEW_KEY' } })
  valueField.onChange({ target: { value: 'new value' } })
  render(EnvBody)
  expect(press(input('Key'), 'Enter')).toEqual({ prevent: 1, stop: 0 })
  await settle()
  expect(state.actions).toEqual([
    ['set', { layer: 'user', key: 'NEW_KEY', value: 'new value' }],
  ])
  expect(state.reads).toBe(1)
  const saved = render(EnvBody)
  expect(saved).toContain('aria-label="NEW_KEY"')
  expect(plainText(saved)).toContain('new value')
  // The form unmounts on a real save; clear the suite's slot memory so a reopened form starts fresh.
  state.slots.clear()

  // An ordinary key, Escape while composing, and Escape on a field each behave as typed.
  button('Add to User environment').onClick()
  render(EnvBody)
  expect(press(input('Key'), 'a')).toEqual({ prevent: 0, stop: 0 })
  expect(render(EnvBody)).toContain('aria-label="Key"')
  expect(press(input('Key'), 'Escape', { isComposing: true })).toEqual({ prevent: 0, stop: 0 })
  expect(render(EnvBody)).toContain('aria-label="Key"')
  expect(press(input('Key'), 'Escape')).toEqual({ prevent: 1, stop: 1 })
  const escaped = render(EnvBody)
  expect(escaped).not.toContain('aria-label="Key"')
  expect(state.actions).toHaveLength(1)
  expect(state.reads).toBe(1)

  button('Add to User environment').onClick()
  render(EnvBody)
  expect(press(input('Value'), 'Escape')).toEqual({ prevent: 1, stop: 1 })
  expect(render(EnvBody)).not.toContain('aria-label="Key"')
  expect(state.actions).toHaveLength(1)

  // Value's Enter saves, and the project group's Add targets its own layer.
  button('Add to Project environment').onClick()
  render(EnvBody)
  input('Key').onChange({ target: { value: 'API_KEY' } })
  input('Value').onChange({ target: { value: 'secret-ref' } })
  render(EnvBody)
  expect(press(input('Value'), 'Enter')).toEqual({ prevent: 1, stop: 0 })
  await settle()
  expect(state.actions.at(-1)).toEqual([
    'set',
    { layer: 'project', key: 'API_KEY', value: 'secret-ref' },
  ])
  expect(state.reads).toBe(2)
})

it('shows the key rule and duplicate message inline for Add and calls no action', async () => {
  setList(layers({ user: [variable('EXISTING_KEY', 'old')] }))
  render(EnvBody)
  button('Add to User environment').onClick()
  render(EnvBody)

  // Empty key.
  button('Save').onClick()
  await settle()
  expect(plainText(render(EnvBody))).toContain(KEY_MESSAGE)
  expect(state.actions).toEqual([])

  // Malformed key.
  input('Key').onChange({ target: { value: 'bad-key' } })
  render(EnvBody)
  button('Save').onClick()
  await settle()
  expect(plainText(render(EnvBody))).toContain(KEY_MESSAGE)
  expect(state.actions).toEqual([])

  // A key that already exists in that layer points to Edit.
  input('Key').onChange({ target: { value: 'EXISTING_KEY' } })
  render(EnvBody)
  button('Save').onClick()
  await settle()
  expect(plainText(render(EnvBody))).toContain('EXISTING_KEY is already in this file; use Edit')
  expect(state.actions).toEqual([])
})

it('edits a row value with its key fixed, reads the list again, and closes on Escape without a call', async () => {
  setList(
    layers({
      user: [variable('OBSIDIAN_VAULT', '/mnt/data/notes')],
      project: [variable('API_BASE_URL', 'http://localhost:8080')],
    }),
  )
  render(EnvBody)
  button('Edit OBSIDIAN_VAULT').onClick()
  const editing = render(EnvBody)
  expect(editing).not.toContain('aria-label="Key"')
  expect(editing).not.toContain(ERROR_CLASS)
  const field = input('Value for OBSIDIAN_VAULT')
  expect(field.value).toBe('/mnt/data/notes')
  expect(field.spellCheck).toBe(false)
  expect(field.autoComplete).toBe('off')
  expect(plainText(editing)).toContain('OBSIDIAN_VAULT')
  expect(plainText(editing)).not.toContain('/mnt/data/notes')
  field.onChange({ target: { value: '/mnt/data/new' } })
  render(EnvBody)
  button('Save').onClick()
  await settle()
  expect(state.actions).toEqual([
    ['set', { layer: 'user', key: 'OBSIDIAN_VAULT', value: '/mnt/data/new' }],
  ])
  expect(state.reads).toBe(1)
  const saved = render(EnvBody)
  expect(saved).toContain('aria-label="OBSIDIAN_VAULT"')
  expect(plainText(saved)).toContain('/mnt/data/new')
  state.slots.clear()

  button('Edit OBSIDIAN_VAULT').onClick()
  render(EnvBody)
  expect(press(input('Value for OBSIDIAN_VAULT'), 'Escape')).toEqual({ prevent: 1, stop: 1 })
  const closed = render(EnvBody)
  expect(closed).not.toContain('aria-label="Value for OBSIDIAN_VAULT"')
  expect(state.actions).toHaveLength(1)

  // A project row edits its own layer's file, saved with Enter.
  button('Edit API_BASE_URL').onClick()
  render(EnvBody)
  input('Value for API_BASE_URL').onChange({ target: { value: 'http://localhost:9090' } })
  render(EnvBody)
  expect(press(input('Value for API_BASE_URL'), 'Enter')).toEqual({ prevent: 1, stop: 0 })
  await settle()
  expect(state.actions.at(-1)).toEqual([
    'set',
    { layer: 'project', key: 'API_BASE_URL', value: 'http://localhost:9090' },
  ])
  expect(plainText(render(EnvBody))).toContain('http://localhost:9090')
})

it('edits a multi-line value in a textarea and sends its newlines unchanged', async () => {
  setList(layers({ user: [variable('PEM_KEY', 'line1\nline2')] }))
  render(EnvBody)
  button('Edit PEM_KEY').onClick()
  const editing = render(EnvBody)
  expect(editing).toContain('<textarea')
  expect(editing).not.toContain('aria-label="Key"')
  const area = textarea('Value for PEM_KEY')
  expect(area.value).toBe('line1\nline2')
  expect(area.spellCheck).toBe(false)
  expect(area.autoComplete).toBe('off')
  expect(area.className).toContain('resize-y')
  expect(press(area, 'Enter')).toEqual({ prevent: 0, stop: 0 })
  expect(render(EnvBody)).toContain('aria-label="Value for PEM_KEY"')
  expect(state.actions).toEqual([])
  expect(press(area, 'Escape')).toEqual({ prevent: 1, stop: 1 })
  const closed = render(EnvBody)
  expect(closed).not.toContain('aria-label="Value for PEM_KEY"')
  expect(state.actions).toEqual([])

  button('Edit PEM_KEY').onClick()
  render(EnvBody)
  textarea('Value for PEM_KEY').onChange({ target: { value: 'line1\nline2\nline3' } })
  render(EnvBody)
  button('Save').onClick()
  await settle()
  expect(state.actions).toEqual([
    ['set', { layer: 'user', key: 'PEM_KEY', value: 'line1\nline2\nline3' }],
  ])
  expect(state.reads).toBe(1)
  expect(plainText(render(EnvBody))).toContain('line1\nline2\nline3')
})

it('asks before delete with focus on Cancel, cancels without a call, and removes the row on confirm', async () => {
  setList(
    layers({
      user: [variable('OBSIDIAN_VAULT', '/mnt/data/notes')],
      project: [variable('API_BASE_URL', 'http://localhost:8080')],
    }),
  )
  render(EnvBody)
  button('Delete OBSIDIAN_VAULT').onClick()
  const asking = render(EnvBody)
  expect(plainText(asking)).toContain('Delete this variable?')
  expect(asking).not.toContain(ERROR_CLASS)
  expect(button('Cancel').autoFocus).toBe(true)
  expect(asking).toContain('autofocus')
  button('Cancel').onClick()
  const cancelled = render(EnvBody)
  expect(cancelled).not.toContain('Delete this variable?')
  expect(cancelled).toContain('aria-label="OBSIDIAN_VAULT"')
  expect(state.actions).toEqual([])
  expect(state.reads).toBe(0)

  button('Delete OBSIDIAN_VAULT').onClick()
  render(EnvBody)
  button('Delete OBSIDIAN_VAULT').onClick()
  await settle()
  expect(state.actions).toEqual([['delete', { layer: 'user', key: 'OBSIDIAN_VAULT' }]])
  expect(state.reads).toBe(1)
  const gone = render(EnvBody)
  expect(gone).not.toContain('aria-label="OBSIDIAN_VAULT"')
  expect(gone).not.toContain('Delete this variable?')
  state.slots.clear()

  button('Delete API_BASE_URL').onClick()
  render(EnvBody)
  button('Delete API_BASE_URL').onClick()
  await settle()
  expect(state.actions.at(-1)).toEqual([
    'delete',
    { layer: 'project', key: 'API_BASE_URL' },
  ])
  expect(render(EnvBody)).not.toContain('aria-label="API_BASE_URL"')
})

it('shows failed set, delete and list messages inline, guards a pending action, and closes on a retry', async () => {
  // A failed set on an edit row shows its message and keeps the row; a retry clears it, shows busy, and saves once.
  setList(layers({ user: [variable('FOO', 'old')] }))
  render(EnvBody)
  button('Edit FOO').onClick()
  render(EnvBody)
  input('Value for FOO').onChange({ target: { value: 'new' } })
  render(EnvBody)
  state.failure = { name: 'set', message: 'PATH is blocked; use PATH_PREPEND or PATH_APPEND' }
  button('Save').onClick()
  await settle()
  const setFailed = render(EnvBody)
  expect(plainText(setFailed)).toContain('PATH is blocked; use PATH_PREPEND or PATH_APPEND')
  expect(setFailed).toContain('aria-label="FOO"')
  expect(setFailed).toContain(ERROR_CLASS)
  expect(state.actions).toEqual([['set', { layer: 'user', key: 'FOO', value: 'new' }]])

  state.failure = undefined
  const editPending = gate()
  button('Save').onClick()
  render(EnvBody)
  button('Save').onClick()
  const editBusy = render(EnvBody)
  expect(editBusy).toContain('animate-spin')
  expect(editBusy).not.toContain(ERROR_CLASS)
  expect(input('Value for FOO').disabled).toBe(true)
  expect(button('Save').disabled).toBe(true)
  expect(state.actions).toHaveLength(2)
  editPending.resolve()
  await settle()
  expect(state.actions).toHaveLength(2)
  expect(render(EnvBody)).not.toContain('aria-label="Value for FOO"')

  // The blocked-key message also shows inline in the Add form; its retry saves and closes.
  reset()
  setList(layers({ user: [] }))
  render(EnvBody)
  state.failure = { name: 'set', message: 'PATH is blocked; use PATH_PREPEND or PATH_APPEND' }
  button('Add to User environment').onClick()
  render(EnvBody)
  input('Key').onChange({ target: { value: 'PATH' } })
  input('Value').onChange({ target: { value: '/bin' } })
  render(EnvBody)
  button('Save').onClick()
  await settle()
  const addFailed = render(EnvBody)
  expect(plainText(addFailed)).toContain('PATH is blocked; use PATH_PREPEND or PATH_APPEND')
  expect(addFailed).toContain('aria-label="Key"')
  expect(state.actions).toEqual([['set', { layer: 'user', key: 'PATH', value: '/bin' }]])

  state.failure = undefined
  input('Key').onChange({ target: { value: 'FIXED_KEY' } })
  render(EnvBody)
  const addPending = gate()
  button('Save').onClick()
  render(EnvBody)
  button('Save').onClick()
  const addBusy = render(EnvBody)
  expect(addBusy).toContain('animate-spin')
  expect(addBusy).not.toContain(ERROR_CLASS)
  expect(input('Key').disabled).toBe(true)
  expect(button('Save').disabled).toBe(true)
  expect(state.actions).toHaveLength(2)
  addPending.resolve()
  await settle()
  expect(state.actions).toHaveLength(2)
  expect(render(EnvBody)).not.toContain('aria-label="Key"')
  expect(plainText(render(EnvBody))).toContain('FIXED_KEY')

  // A failed delete stays in the row with its message; a retry clears it, saves once, and closes even if the row remains.
  reset()
  setList(layers({ user: [variable('FOO', 'old')] }))
  render(EnvBody)
  state.failure = { name: 'delete', message: 'cannot delete this row' }
  button('Delete FOO').onClick()
  render(EnvBody)
  button('Delete FOO').onClick()
  await settle()
  const deleteFailed = render(EnvBody)
  expect(plainText(deleteFailed)).toContain('cannot delete this row')
  expect(deleteFailed).toContain('aria-label="FOO"')
  expect(deleteFailed).toContain(ERROR_CLASS)
  expect(state.actions).toEqual([['delete', { layer: 'user', key: 'FOO' }]])

  state.failure = undefined
  state.keepRow = true
  const deletePending = gate()
  button('Delete FOO').onClick()
  render(EnvBody)
  button('Delete FOO').onClick()
  const deleteBusy = render(EnvBody)
  expect(deleteBusy).toContain('animate-spin')
  expect(deleteBusy).not.toContain(ERROR_CLASS)
  expect(button('Delete FOO').disabled).toBe(true)
  expect(state.actions).toHaveLength(2)
  deletePending.resolve()
  await settle()
  expect(state.actions).toHaveLength(2)
  const deleteDone = render(EnvBody)
  expect(deleteDone).toContain('aria-label="FOO"')
  expect(deleteDone).not.toContain('Delete this variable?')

  // A failed list shows its message inline instead of the groups.
  reset()
  state.listError = new Error('Cannot read env file /workspace/.ultimate/env: permission denied')
  state.loading = false
  const listFailed = render(EnvBody)
  expect(plainText(listFailed)).toContain(
    'Cannot read env file /workspace/.ultimate/env: permission denied',
  )
  expect(listFailed).toContain(ERROR_CLASS)
  expect(listFailed).not.toContain('aria-label="User environment"')
  expect(listFailed).not.toContain('aria-label="Project environment"')
})
