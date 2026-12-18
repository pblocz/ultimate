/**
 * The definition dialog's tool controls: the Tools checklist while `inherit all` is off, Deferred tools always, and
 * Denied tools while `inherit all` is on; the ticks come from `tools`, `deferredTools` and `denyTools`.
 */
import { createElement as h, useEffect } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFile } from 'node:fs/promises'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Definition, Discovery, Shown } from '../../refs.ts'

type Element = { type: unknown; props: Record<string, unknown> }
type Row = {
  name: string
  checked: boolean
  disabled: boolean
  error: boolean
  onChange: (event: { target: { checked: boolean } }) => void
}
const state = vi.hoisted(() => ({
  records: [] as Element[],
  /** Component state by hook call order: one render is the only commit this suite has. */
  hooks: { index: 0, values: new Map<number, unknown>() },
  calls: [] as { name: string; args: Record<string, unknown> }[],
  uiKeys: [] as string[],
  ui: new Map<string, unknown>(),
  definitionArgs: undefined as unknown,
  effects: [] as (() => void | (() => void))[],
  discovery: undefined as unknown,
  shown: undefined as unknown,
  dialogOpen: true,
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
// State survives the renders, so a control's handler shows what the next render draws.
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const index = state.hooks.index++
    if (!state.hooks.values.has(index))
      state.hooks.values.set(index, typeof initial === 'function' ? initial() : initial)
    return [
      state.hooks.values.get(index),
      (next: unknown) => {
        const previous = state.hooks.values.get(index)
        state.hooks.values.set(
          index,
          typeof next === 'function' ? (next as (value: unknown) => unknown)(previous) : next,
        )
      },
    ]
  },
  useEffect: (effect: () => void | (() => void)) => {
    state.effects.push(effect)
  },
}))
vi.mock('@/sdk', () => ({
  api: {
    action: async (ref: { name: string }, args: Record<string, unknown>) => {
      state.calls.push({ name: ref.name, args })
      return {}
    },
  },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  errorMessage: (error: unknown) => String(error),
  events: { emit: () => undefined },
  shortenPath: (path: string) => path,
  useAction: (ref: { name: string }, args?: unknown) => {
    if (ref.name === 'definitions')
      return { data: state.discovery, error: undefined, refetch: async () => true }
    state.definitionArgs = args
    return { data: state.shown, error: undefined, refetch: async () => true }
  },
  useDialog: () => [state.dialogOpen, (open: boolean) => (state.dialogOpen = open)],
  useEvent: () => undefined,
  useUiState: (key: string, initial: unknown) => {
    state.uiKeys.push(key)
    return [
      state.ui.has(key) ? state.ui.get(key) : initial,
      (next: unknown) => state.ui.set(key, next),
    ]
  },
  useModels: () => undefined,
  useSystem: () => ({ project: { root: '/repo' }, machine: { home: '/home/user' } }),
  useUltimate: () => ({ open: () => undefined }),
}))
vi.mock('@/components/ui/dialog', () => {
  const pass = ({ children }: { children?: unknown }) => children ?? null
  return { Dialog: pass, DialogContent: pass, DialogDescription: pass, DialogTitle: pass }
})
vi.mock('@/components/ui/switch', () => ({ Switch: () => null }))
vi.mock('@/components/ai/message', () => ({ MessageResponse: () => null }))
vi.mock('@ultimate/ext/models/ui.tsx', () => ({
  FamilyLabel: ({ family }: { family: string }) => family,
  refreshFamilies: async () => undefined,
  useFamilies: () => undefined,
}))
vi.mock('@ultimate/ext/settings/ui.tsx', () => ({ openSettings: () => undefined }))

const { DefinitionDialog, useOpenDefinition } = await import('../../definitions.tsx')
const { Field } = await import('../../fields.tsx')

const ordinaryNames = [
  'workspace',
  'automation',
  'backlog',
  'codemode',
  'read',
  'write',
  'edit',
  'bash',
  'note',
  'notify',
  'memory',
  'agent_message',
  'report_user',
  'ask_user',
  'process',
  'restart',
  'subagent',
  'ddgs_search',
  'ddgs_extract',
]
const deferredNames = ['compact', 'remember', 'branch', 'conclude']
const tool = (name: string) => ({ name, description: `${name} tool` })
const discovery = {
  definitions: [],
  errors: [],
  main: {
    model: { provider: 'faux', modelId: 'faux-1' },
    thinking: 'high',
    tools: ordinaryNames.map(tool),
    deferredTools: deferredNames.map(tool),
  },
  skills: [],
  scopes: { user: '/home/user/.ultimate/agents', project: '/repo/.ultimate/agents' },
  projectSetup: 'trusted',
} as unknown as Discovery

/** A shown definition with the dialog's fields, as `definition` gives them. */
function shownOf(definition: Partial<Definition> & { instructions?: string }): Shown {
  const name = definition.name ?? 'helper'
  const source = definition.source ?? 'user'
  const path = `/home/user/.ultimate/agents/${name}.md`
  return {
    definition: {
      name,
      description: 'Helps',
      path,
      source,
      instructions: 'Help.',
      ...definition,
    },
    source,
    path,
    raw: '---\nname: helper\ndescription: Helps\n---\nHelp.\n',
    files: [source],
  }
}

function render() {
  state.records.length = 0
  state.hooks.index = 0
  return renderToStaticMarkup(h(DefinitionDialog))
}

/** Render the dialog for `shown` with fresh component state. */
function start(shown: Shown) {
  state.shown = shown
  state.discovery = discovery
  state.ui.clear()
  state.ui.set('ext.subagents.definition', shown.definition!.name)
  state.dialogOpen = true
  state.hooks.values.clear()
  state.hooks.index = 0
  state.calls.length = 0
  return render()
}

/** Render the dialog with no definition shown, as New opens it. */
function renderNew() {
  state.discovery = discovery
  state.shown = undefined
  state.ui.clear()
  state.dialogOpen = true
  state.hooks.values.clear()
  state.hooks.index = 0
  state.calls.length = 0
  return render()
}

const settled = () => vi.advanceTimersByTimeAsync(0)

function fieldOf(label: string) {
  const found = state.records.filter((item) => item.type === Field && item.props.label === label)
  expect(found, `one ${label} field`).toHaveLength(1)
  return found[0].props
}

/** The checkbox rows of a field's grid, in drawing order. */
function rowsOf(label: string): Row[] {
  const rows: Row[] = []
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const child of node) walk(child)
      return
    }
    const element = node as { type?: unknown; props?: Record<string, unknown> }
    if (!element.props) return
    if (element.type === 'label') {
      const kids = (
        Array.isArray(element.props.children) ? element.props.children : [element.props.children]
      ) as { type?: unknown; props?: Record<string, unknown> }[]
      const input = kids.find((kid) => kid?.type === 'input')
      const span = kids.find((kid) => kid?.type === 'span')
      if (input && span)
        rows.push({
          name: String(span.props?.children),
          checked: Boolean(input.props?.checked),
          disabled: Boolean(input.props?.disabled),
          error:
            typeof element.props.className === 'string' &&
            element.props.className.includes('text-error'),
          onChange: input.props?.onChange as Row['onChange'],
        })
      return
    }
    walk(element.props.children)
  }
  walk(fieldOf(label).children)
  return rows
}

/** A field's rows as `name: ticked` or `name: unticked`, in drawing order. */
function ticksOf(label: string) {
  return rowsOf(label).map((item) => `${item.name}: ${item.checked ? 'ticked' : 'unticked'}`)
}

function row(label: string, name: string) {
  const found = rowsOf(label).find((item) => item.name === name)
  expect(found, `a ${name} row in ${label}`).toBeDefined()
  return found!
}

function inheritSwitch() {
  const found = state.records.filter(
    (item) => item.props && item.props['aria-label'] === 'Inherit all tools',
  )
  expect(found, 'one inherit all switch').toHaveLength(1)
  return found[0].props as { checked: boolean; onCheckedChange: (checked: boolean) => void }
}

function button(text: string) {
  const found = state.records.filter(
    (item) => item.type === 'button' && item.props.children === text,
  )
  expect(found, `one ${text} button`).toHaveLength(1)
  return found[0].props as { onClick: () => void; disabled?: boolean }
}

function description() {
  const found = state.records.filter(
    (item) => item.type === 'textarea' && item.props['aria-label'] === 'Description',
  )
  expect(found, 'one description').toHaveLength(1)
  return found[0].props as { onChange: (event: { target: { value: string } }) => void }
}

function saved() {
  const calls = state.calls.filter((call) => call.name === 'saveDefinition')
  return calls.at(-1)!.args as { frontmatter: Record<string, unknown> }
}

const ultimateText = await readFile(
  new URL('../../../../extensions/supercoordinator/agents/ultimate.md', import.meta.url),
  'utf8',
)
const frontmatterValue = (name: string) =>
  ultimateText.match(new RegExp(`^${name}: (.+)$`, 'm'))?.[1]
const frontmatterList = (name: string) =>
  (frontmatterValue(name) ?? '[]')
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
const ultimate = shownOf({
  name: 'ultimate',
  description: frontmatterValue('description') ?? '',
  source: 'builtin',
  family: frontmatterValue('family'),
  resident: frontmatterValue('resident') === 'true',
  deferredTools: frontmatterList('deferredTools'),
  denyTools: frontmatterList('denyTools'),
  instructions: ultimateText.split('---\n').at(-1)?.trim() ?? '',
})

beforeEach(() => {
  vi.useFakeTimers()
  state.calls.length = 0
})

it('shows Deferred tools and Denied tools, and no Tools checklist, while inherit all is on', () => {
  start(
    shownOf({
      deferredTools: ['branch'],
      denyTools: ['conclude'],
    }),
  )
  expect(inheritSwitch().checked).toBe(true)
  // No Tools checklist while the switch inherits every ordinary tool.
  expect(rowsOf('Tools')).toEqual([])
  expect(fieldOf('Tools').hint).toBe(
    'Inherits every ordinary tool of the main conversation, except the denied ones.',
  )
  expect(fieldOf('Deferred tools').hint).toBe(
    "A deferred tool loads only when the definition names it. Without a tools list, an overlay's addTools can load one too.",
  )
  const grid = fieldOf('Deferred tools').children as { props: { className?: string } }
  expect(grid.props.className).toContain('grid-cols-2')
  expect(ticksOf('Deferred tools')).toEqual([
    'compact: unticked',
    'remember: unticked',
    'branch: ticked',
    'conclude: unticked',
  ])
  expect(ticksOf('Denied tools')).toEqual(
    [...ordinaryNames, ...deferredNames].map(
      (name) => `${name}: ${name === 'conclude' ? 'ticked' : 'unticked'}`,
    ),
  )
  expect(rowsOf('Deferred tools').every((item) => !item.disabled && !item.error)).toBe(true)
  expect(rowsOf('Denied tools').every((item) => !item.disabled && !item.error)).toBe(true)
})

it('shows the ordinary Tools checklist and Deferred tools, and no Denied tools, while inherit all is off', () => {
  start(
    shownOf({
      tools: ['read', 'bash'],
      deferredTools: ['remember'],
      source: 'builtin',
    }),
  )
  expect(inheritSwitch().checked).toBe(false)
  // The checklist holds the 19 ordinary tools and no deferred one.
  expect(ticksOf('Tools')).toEqual(
    ordinaryNames.map(
      (name) => `${name}: ${name === 'read' || name === 'bash' ? 'ticked' : 'unticked'}`,
    ),
  )
  expect(fieldOf('Tools').hint).toBe(
    '2 of 19 tools selected. Select subagent explicitly to allow child delegation.',
  )
  expect(ticksOf('Deferred tools')).toEqual([
    'compact: unticked',
    'remember: ticked',
    'branch: unticked',
    'conclude: unticked',
  ])
  expect(fieldOf('Deferred tools').hint).toBe(
    'A deferred tool loads only when the definition names it. With a tools list, a name here is offered as if the list named it.',
  )
  expect(
    state.records.filter((item) => item.type === Field && item.props.label === 'Denied tools'),
  ).toEqual([])
})

it('turns the inherit all switch: Denied tools and the Tools checklist swap, Deferred tools stays', () => {
  start(shownOf({ deferredTools: ['branch'] }))
  expect(rowsOf('Tools')).toEqual([])
  expect(rowsOf('Denied tools')).toHaveLength(23)
  expect(rowsOf('Deferred tools')).toHaveLength(4)

  // Off: the Tools checklist shows and Denied tools hides.
  inheritSwitch().onCheckedChange(false)
  render()
  expect(inheritSwitch().checked).toBe(false)
  expect(rowsOf('Tools')).toHaveLength(19)
  expect(
    state.records.filter((item) => item.type === Field && item.props.label === 'Denied tools'),
  ).toEqual([])
  expect(rowsOf('Deferred tools')).toHaveLength(4)
  expect(row('Deferred tools', 'branch').checked).toBe(true)

  // On again: Denied tools returns and the Tools checklist hides; Deferred tools keeps its ticks.
  inheritSwitch().onCheckedChange(true)
  render()
  expect(inheritSwitch().checked).toBe(true)
  expect(rowsOf('Tools')).toEqual([])
  expect(rowsOf('Denied tools')).toHaveLength(23)
  expect(row('Deferred tools', 'branch').checked).toBe(true)
})

it('opens New definition with its controls when no definition is shown', () => {
  const markup = renderNew()
  expect(markup).toContain('New definition')
  expect(inheritSwitch().checked).toBe(true)
  expect(ticksOf('Deferred tools')).toEqual([
    'compact: unticked',
    'remember: unticked',
    'branch: unticked',
    'conclude: unticked',
  ])
  expect(rowsOf('Denied tools')).toHaveLength(23)
})

it('opens the definition the Agents panel names through the key its dialog reads', () => {
  state.uiKeys.length = 0
  state.ui.clear()
  state.records.length = 0
  state.hooks.index = 0
  state.hooks.values.clear()
  state.effects.length = 0
  // A contribution rendered under another extension's context, as the Agents panel row is.
  function Opener() {
    const show = useOpenDefinition()
    useEffect(() => show('ultimate'), [show])
    return null
  }
  renderToStaticMarkup(h(Opener))
  for (const effect of state.effects.splice(0)) effect()
  expect(state.ui.get('ext.subagents.definition')).toBe('ultimate')
  expect(state.uiKeys).toContain('ext.subagents.definition')
  // The dialog reads the same key, and asks for the definition the panel named.
  state.discovery = discovery
  state.shown = shownOf({ name: 'ultimate' })
  state.definitionArgs = undefined
  state.dialogOpen = true
  state.hooks.values.clear()
  state.hooks.index = 0
  render()
  expect(state.definitionArgs).toEqual({ name: 'ultimate' })
})

it('keeps a deferred tool in tools when the switch turns on and off before Save', async () => {
  start(shownOf({ tools: ['read', 'branch'] }))
  expect(row('Deferred tools', 'branch').checked).toBe(true)
  // On: the tools list clears, and branch stays ticked in Deferred tools.
  inheritSwitch().onCheckedChange(true)
  render()
  expect(inheritSwitch().checked).toBe(true)
  expect(row('Deferred tools', 'branch').checked).toBe(true)
  // Off again before a Save: branch goes back into tools and leaves deferredTools.
  inheritSwitch().onCheckedChange(false)
  render()
  expect(row('Deferred tools', 'branch').checked).toBe(true)
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter.tools).toEqual([
    ...ordinaryNames.filter((name) => name !== 'subagent'),
    'branch',
  ])
  expect(frontmatter).not.toHaveProperty('deferredTools')
})

it('writes a carried deferred tool into deferredTools when Save happens while inherit all is on', async () => {
  start(shownOf({ tools: ['read', 'branch'] }))
  inheritSwitch().onCheckedChange(true)
  render()
  expect(row('Deferred tools', 'branch').checked).toBe(true)
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter).not.toHaveProperty('tools')
  expect(frontmatter.deferredTools).toEqual(['branch'])
})

it('drops a carried deferred tool from tools when it is unticked while inherit all is on', async () => {
  start(shownOf({ tools: ['read', 'branch', 'compact'] }))
  inheritSwitch().onCheckedChange(true)
  render()
  expect(row('Deferred tools', 'branch').checked).toBe(true)
  expect(row('Deferred tools', 'compact').checked).toBe(true)
  row('Deferred tools', 'branch').onChange({ target: { checked: false } })
  render()
  expect(row('Deferred tools', 'branch').checked).toBe(false)
  expect(row('Deferred tools', 'compact').checked).toBe(true)
  inheritSwitch().onCheckedChange(false)
  render()
  expect(row('Deferred tools', 'branch').checked).toBe(false)
  expect(row('Deferred tools', 'compact').checked).toBe(true)
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter.tools).toEqual([
    ...ordinaryNames.filter((name) => name !== 'subagent'),
    'compact',
  ])
  expect(frontmatter).not.toHaveProperty('deferredTools')
})

it('keeps an ordinary tool in the tools list when its deferred error row is unticked', async () => {
  start(shownOf({ tools: ['read'], deferredTools: ['read'] }))
  expect(row('Tools', 'read').checked).toBe(true)
  expect(row('Deferred tools', 'read')).toMatchObject({ checked: true, error: true })
  row('Deferred tools', 'read').onChange({ target: { checked: false } })
  render()
  expect(row('Tools', 'read').checked).toBe(true)
  expect(rowsOf('Deferred tools').some((item) => item.name === 'read')).toBe(false)
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter.tools).toEqual(['read'])
  expect(frontmatter.deferredTools).toEqual([])
})

it('shows the ultimate definition as the file names it', () => {
  start(ultimate)
  expect(inheritSwitch().checked).toBe(true)
  expect(rowsOf('Tools')).toEqual([])
  expect(ticksOf('Deferred tools')).toEqual([
    'compact: unticked',
    'remember: ticked',
    'branch: ticked',
    'conclude: unticked',
  ])
  expect(ticksOf('Denied tools')).toEqual(
    [...ordinaryNames, ...deferredNames].map(
      (name) =>
        `${name}: ${['workspace', 'conclude', 'subagent'].includes(name) ? 'ticked' : 'unticked'}`,
    ),
  )
})

it('sends an empty denyTools list when the last denied tool is unticked', async () => {
  start(shownOf({ denyTools: ['conclude'] }))
  row('Denied tools', 'conclude').onChange({ target: { checked: false } })
  render()
  expect(rowsOf('Denied tools').every((item) => !item.checked)).toBe(true)
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter.denyTools).toEqual([])
})

it('leaves the lists out of a Save that does not change them', async () => {
  start(shownOf({}))
  description().onChange({ target: { value: 'Changed' } })
  render()
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter.description).toBe('Changed')
  expect(frontmatter).not.toHaveProperty('deferredTools')
  expect(frontmatter).not.toHaveProperty('denyTools')
  expect(frontmatter).not.toHaveProperty('tools')
})

it('writes lists the definition never had when a box is ticked', async () => {
  start(shownOf({}))
  row('Deferred tools', 'remember').onChange({ target: { checked: true } })
  render()
  row('Denied tools', 'conclude').onChange({ target: { checked: true } })
  render()
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter.deferredTools).toEqual(['remember'])
  expect(frontmatter.denyTools).toEqual(['conclude'])
})

it('writes the Deferred tools and Denied tools ticks into the Save request', async () => {
  start(shownOf({ deferredTools: ['branch'], denyTools: ['workspace', 'conclude'] }))
  // Tick remember, then untick branch: remember is in the list and branch is not.
  row('Deferred tools', 'remember').onChange({ target: { checked: true } })
  render()
  row('Deferred tools', 'branch').onChange({ target: { checked: false } })
  render()
  // Tick subagent, then untick conclude in Denied tools.
  row('Denied tools', 'subagent').onChange({ target: { checked: true } })
  render()
  row('Denied tools', 'conclude').onChange({ target: { checked: false } })
  render()
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter.deferredTools).toEqual(['remember'])
  expect(frontmatter.denyTools).toEqual(['workspace', 'subagent'])
})

it('keeps a hidden denyTools list in the Save request while inherit all is off', async () => {
  start(shownOf({ tools: ['read'], denyTools: ['agent_message'] }))
  expect(
    state.records.filter((item) => item.type === Field && item.props.label === 'Denied tools'),
  ).toEqual([])
  description().onChange({ target: { value: 'Reads only' } })
  render()
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter.description).toBe('Reads only')
  expect(frontmatter.tools).toEqual(['read'])
  expect(frontmatter.denyTools).toEqual(['agent_message'])
})

it('changes the Tools checklist, counts its ticks, and clears a deny entry by ticking its tool', async () => {
  start(shownOf({ tools: ['read', 'bash'], denyTools: ['bash', 'conclude'] }))
  // bash is denied, so it draws unticked, and one of the 19 rows draws ticked.
  expect(row('Tools', 'read').checked).toBe(true)
  expect(row('Tools', 'bash').checked).toBe(false)
  expect(fieldOf('Tools').hint).toBe(
    '1 of 19 tools selected. Select subagent explicitly to allow child delegation.',
  )
  // Ticking the denied tool removes its deny entry.
  row('Tools', 'bash').onChange({ target: { checked: true } })
  render()
  expect(row('Tools', 'bash').checked).toBe(true)
  expect(fieldOf('Tools').hint).toBe(
    '2 of 19 tools selected. Select subagent explicitly to allow child delegation.',
  )
  // Unticking another tool drops it from the list.
  row('Tools', 'read').onChange({ target: { checked: false } })
  render()
  expect(fieldOf('Tools').hint).toBe(
    '1 of 19 tools selected. Select subagent explicitly to allow child delegation.',
  )
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter.tools).toEqual(['bash'])
  expect(frontmatter.denyTools).toEqual(['conclude'])
})

it('keeps a deferred or unknown name in the tools list when another Tools box changes', async () => {
  start(shownOf({ tools: ['read', 'branch'] }))
  // branch is in the tools list but shows in Deferred tools, not in the Tools checklist.
  expect(rowsOf('Tools').some((item) => item.name === 'branch')).toBe(false)
  expect(row('Deferred tools', 'branch').checked).toBe(true)
  expect(fieldOf('Tools').hint).toBe(
    '1 of 19 tools selected. Select subagent explicitly to allow child delegation.',
  )
  row('Tools', 'bash').onChange({ target: { checked: true } })
  render()
  expect(fieldOf('Tools').hint).toBe(
    '2 of 19 tools selected. Select subagent explicitly to allow child delegation.',
  )
  button('Save').onClick()
  await settled()
  expect(saved().frontmatter.tools).toEqual(['read', 'bash', 'branch'])
  // Unticking the deferred tool removes it from both lists.
  row('Deferred tools', 'branch').onChange({ target: { checked: false } })
  render()
  expect(row('Deferred tools', 'branch').checked).toBe(false)
  button('Save').onClick()
  await settled()
  expect(saved().frontmatter.tools).toEqual(['read', 'bash'])
})

it('shows an unknown tool name in the Tools checklist and drops it when unticked', async () => {
  start(shownOf({ tools: ['read', 'mystery-tool'] }))
  const unknown = row('Tools', 'mystery-tool')
  expect(unknown).toMatchObject({ checked: true, error: true })
  expect(fieldOf('Tools').hint).toBe(
    '2 of 19 tools selected. Select subagent explicitly to allow child delegation.',
  )
  unknown.onChange({ target: { checked: false } })
  render()
  expect(rowsOf('Tools').some((item) => item.name === 'mystery-tool')).toBe(false)
  expect(fieldOf('Tools').hint).toBe(
    '1 of 19 tools selected. Select subagent explicitly to allow child delegation.',
  )
  button('Save').onClick()
  await settled()
  expect(saved().frontmatter.tools).toEqual(['read'])
})

it('drops an unknown deferred name from deferredTools alone when unticked', async () => {
  start(shownOf({ tools: ['read', 'mystery'], deferredTools: ['mystery'] }))
  expect(row('Tools', 'mystery').checked).toBe(true)
  expect(row('Deferred tools', 'mystery')).toMatchObject({ checked: true, error: true })
  row('Deferred tools', 'mystery').onChange({ target: { checked: false } })
  render()
  expect(row('Tools', 'mystery').checked).toBe(true)
  expect(rowsOf('Deferred tools').some((item) => item.name === 'mystery')).toBe(false)
  button('Save').onClick()
  await settled()
  const frontmatter = saved().frontmatter
  expect(frontmatter.tools).toEqual(['read', 'mystery'])
  expect(frontmatter.deferredTools).toEqual([])
})

it('shows unknown names ticked in error colour, keeps them on another edit, and drops them when unticked', async () => {
  start(
    shownOf({
      deferredTools: ['branch', 'mystery-deferred'],
      denyTools: ['workspace', 'mystery-denied'],
    }),
  )
  const deferred = row('Deferred tools', 'mystery-deferred')
  expect(deferred).toMatchObject({ checked: true, error: true })
  const denied = row('Denied tools', 'mystery-denied')
  expect(denied).toMatchObject({ checked: true, error: true })

  // An edit to another field leaves both unknown names in the Save request.
  description().onChange({ target: { value: 'Changed' } })
  render()
  button('Save').onClick()
  await settled()
  expect(saved().frontmatter.deferredTools).toEqual(['branch', 'mystery-deferred'])
  expect(saved().frontmatter.denyTools).toEqual(['workspace', 'mystery-denied'])

  // Unticking them removes the unknown rows and leaves the known names in the next Save request.
  row('Deferred tools', 'mystery-deferred').onChange({ target: { checked: false } })
  render()
  row('Denied tools', 'mystery-denied').onChange({ target: { checked: false } })
  render()
  expect(rowsOf('Deferred tools').some((item) => item.name === 'mystery-deferred')).toBe(false)
  expect(rowsOf('Denied tools').some((item) => item.name === 'mystery-denied')).toBe(false)
  button('Save').onClick()
  await settled()
  expect(saved().frontmatter.deferredTools).toEqual(['branch'])
  expect(saved().frontmatter.denyTools).toEqual(['workspace'])
})
