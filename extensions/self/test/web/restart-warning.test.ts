/**
 * The restart status-line item: the environment-changed warning, the core-stale precedence, the busy and error
 * states, and the absence when neither flag is set.
 */
import { createElement as h } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  system: undefined as
    | {
        code: { coreStale?: boolean }
        process: { generation: number; envChanged: boolean }
      }
    | undefined,
  restart: {
    busy: false,
    pending: undefined as number | undefined,
    error: undefined as string | undefined,
    run: () => {},
    clear: () => {},
  },
  ran: 0,
  cleared: 0,
  buttons: [] as Record<string, unknown>[],
}))

function recordButton(type: unknown, props: unknown) {
  if (type === 'button' && props && typeof props === 'object')
    state.buttons.push(props as Record<string, unknown>)
}
vi.mock('react/jsx-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-runtime')>()
  const jsx = real.jsx as unknown as (...args: unknown[]) => unknown
  const jsxs = real.jsxs as unknown as (...args: unknown[]) => unknown
  return {
    ...real,
    jsx: (type: unknown, props: unknown, key?: unknown) => {
      recordButton(type, props)
      return jsx(type, props, key)
    },
    jsxs: (type: unknown, props: unknown, key?: unknown) => {
      recordButton(type, props)
      return jsxs(type, props, key)
    },
  }
})
vi.mock('react/jsx-dev-runtime', async (original) => {
  const real = await original<typeof import('react/jsx-dev-runtime')>()
  return {
    ...real,
    jsxDEV: (type: unknown, props: unknown, key: unknown, dev: unknown, ...rest: unknown[]) => {
      recordButton(type, props)
      return (real.jsxDEV as unknown as (...args: unknown[]) => unknown)(
        type,
        props,
        key,
        dev,
        ...rest,
      )
    },
  }
})
vi.mock('@/sdk', async () => {
  const { cn } = await import('cn')
  return {
    api: { action: async () => ({}), restart: async () => ({}) },
    bundle: undefined,
    cn,
    defineWebExtension: (facet: unknown) => facet,
    formatTime: () => '',
    switched: undefined,
    useEvents: () => undefined,
    useNow: () => 0,
    useRestart: () => state.restart,
    useSystem: () => state.system,
    useToolDuration: () => 0,
    useUltimate: () => ({ switchConversation: () => {} }),
  }
})
vi.mock('@/components/ai/shimmer', () => ({
  Shimmer: ({ children }: { children?: ReactNode }) => children ?? null,
}))
vi.mock('@/components/ai/tool', () => {
  const pass = ({ children }: { children?: ReactNode }) => children ?? null
  return { Tool: pass, ToolContent: pass, ToolHeader: pass, ToolOutput: pass, ToolSection: pass }
})
vi.mock('@/components/ui/tooltip', async () => {
  const { createElement } = await import('react')
  const pass = ({ children }: { children?: ReactNode }) => children ?? null
  return {
    Tooltip: pass,
    TooltipTrigger: pass,
    TooltipContent: ({ children }: { children?: ReactNode }) =>
      createElement('div', { 'data-tooltip': '' }, children),
  }
})
vi.mock('@/components/ui/popover', async () => {
  const { createElement } = await import('react')
  const pass = ({ children }: { children?: ReactNode }) => children ?? null
  return {
    Popover: pass,
    PopoverTrigger: pass,
    PopoverContent: ({ children }: { children?: ReactNode }) =>
      createElement('div', { 'data-popover': '' }, children),
  }
})
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({ ConversationRef: () => null }))
vi.mock('@ultimate/ext/workspaces/ui.tsx', () => ({
  SubmissionLanded: { name: 'workspaces.landed' },
}))

type Facet = {
  slots: {
    'statusline.right': { id?: string; phone?: boolean; component: ComponentType }[]
  }
}

function system(coreStale: boolean, envChanged: boolean) {
  return { code: { coreStale }, process: { generation: 2, envChanged } }
}

async function renderRestart() {
  const facet = (await import('../../web.tsx')).default as unknown as Facet
  const entry = facet.slots['statusline.right'].find((item) => item.id === 'self.restart')
  state.buttons = []
  const html = renderToStaticMarkup(h(entry!.component))
  return { html, buttons: [...state.buttons] }
}

beforeEach(() => {
  state.system = system(false, false)
  state.ran = 0
  state.cleared = 0
  state.buttons = []
  state.restart = {
    busy: false,
    pending: undefined,
    error: undefined,
    run: () => {
      state.ran += 1
    },
    clear: () => {
      state.cleared += 1
    },
  }
})

it('shows the environment warning only when env changed and core is not stale, and nothing for neither', async () => {
  state.system = system(false, true)
  const warning = await renderRestart()
  expect(warning.html).toContain(
    '<span><span class="max-md:hidden">env vars changed · </span>restart</span>',
  )
  expect(warning.html).not.toContain('core changed')
  expect(warning.html).toContain('text-warning hover:bg-accent')
  expect(warning.html).toContain(
    'Environment values changed since generation 2 booted. New commands already use the new values; code that read the old values needs a restart. Restart type-checks and boots a new core next to this one; if it fails, this one keeps serving.',
  )
  expect(warning.buttons).toHaveLength(1)

  state.system = system(false, false)
  const none = await renderRestart()
  expect(none.html).toBe('')
  expect(none.buttons).toHaveLength(0)

  state.system = undefined
  const absent = await renderRestart()
  expect(absent.html).toBe('')
  expect(absent.buttons).toHaveLength(0)
})

it('keeps the core label and core tooltip when core is stale, with or without env changed', async () => {
  for (const envChanged of [false, true]) {
    state.system = system(true, envChanged)
    const { html } = await renderRestart()
    expect(html).toContain('<span><span class="max-md:hidden">core changed · </span>restart</span>')
    expect(html).toContain(
      'server/ or shared/ changed since generation 2 booted. Restart type-checks and boots a new core next to this one; if it fails, this one keeps serving.',
    )
    expect(html).not.toContain('env vars changed')
    expect(html).not.toContain('Environment values changed')
  }
})

it('keeps busy and error states ahead of the environment warning and keeps the restart actions', async () => {
  state.system = system(false, true)

  const idle = await renderRestart()
  expect(idle.buttons).toHaveLength(1)
  ;(idle.buttons[0].onClick as () => void)()
  expect(state.ran).toBe(1)

  state.restart = { ...state.restart, busy: true, pending: 3 }
  const swapping = await renderRestart()
  expect(swapping.html).toContain('swapping to gen 3…')
  expect(swapping.html).toContain('animate-spin')
  expect(swapping.html).toContain('text-brand')
  expect(swapping.html).not.toContain('env vars changed')
  expect(swapping.buttons[0].disabled).toBe(true)

  state.restart = { ...state.restart, busy: true, pending: undefined }
  const checking = await renderRestart()
  expect(checking.html).toContain('checking…')
  expect(checking.html).not.toContain('env vars changed')

  state.restart = { ...state.restart, busy: false, error: 'type check failed' }
  const failed = await renderRestart()
  expect(failed.html).toContain('restart failed')
  expect(failed.html).toContain('data-popover')
  expect(failed.html).toContain('type check failed')
  expect(failed.html).not.toContain('env vars changed')
  const retry = failed.buttons.find((button) => button.children === 'Try again')
  expect(retry).toBeDefined()
  ;(retry!.onClick as () => void)()
  expect(state.cleared).toBe(1)
  expect(state.ran).toBe(2)
  const dismiss = failed.buttons.find((button) => button.children === 'Dismiss')
  expect(dismiss).toBeDefined()
  ;(dismiss!.onClick as () => void)()
  expect(state.cleared).toBe(2)
})
