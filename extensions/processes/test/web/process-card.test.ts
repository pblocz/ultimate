import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ToolCallView } from '@/sdk'

type Clickable = { 'aria-label'?: string; children?: ReactNode; onClick?: () => unknown }
const shell = vi.hoisted(() => ({
  action: vi.fn<() => Promise<unknown>>(() => Promise.resolve(null)),
  clicks: new Map<string, () => unknown>(),
}))
vi.mock('react/jsx-dev-runtime', async (original) => {
  const runtime = await original<typeof import('react/jsx-dev-runtime')>()
  const jsxDEV: typeof runtime.jsxDEV = (...args) => {
    const props = args[1] as Clickable
    if (props['aria-label'] && props.onClick)
      shell.clicks.set(props['aria-label'], props.onClick)
    return runtime.jsxDEV(...args)
  }
  return { ...runtime, jsxDEV }
})
vi.mock('@/sdk', () => ({
  api: { action: shell.action },
  defineWebExtension: (extension: unknown) => extension,
  formatDuration: (ms: number) => `${Math.round(ms / 1000)}s`,
  useAction: () => ({ data: undefined, refetch: () => Promise.resolve(undefined) }),
  useNow: () => 7_000,
}))
vi.mock('@/components/ai/tool', () => ({
  Tool: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  ToolContent: ({ children }: { children: ReactNode }) => createElement('div', null, children),
  // The header's parts as the card passes them: name, title, meta and the action beside the toggle.
  ToolHeader: (props: { name?: ReactNode; title?: ReactNode; meta?: ReactNode; action?: ReactNode }) =>
    createElement('div', null, props.name, props.title, props.meta, props.action),
  ToolSection: ({ children }: { children: ReactNode }) => createElement('div', null, children),
}))
vi.mock('@/components/ai/ansi-output', () => ({
  AnsiOutput: ({ output }: { output: string }) => createElement('span', null, output),
}))
const { default: extension } = await import('../../web.tsx')

const Process = extension.tools!.process as (props: { call: ToolCallView }) => ReactNode

const call = (details: Record<string, unknown>): ToolCallView =>
  ({
    id: 'call-1',
    name: 'process',
    args: { operation: 'run', command: 'pnpm dev' },
    status: 'done',
    output: '',
    images: [],
    diagnostics: [],
    details,
  }) as unknown as ToolCallView

it('kills the process its record names', async () => {
  const html = renderToStaticMarkup(
    createElement(Process, {
      call: call({ id: 'p1', state: 'running', command: 'pnpm dev', startedAt: 0 }),
    }) as ReactNode,
  )
  expect(html).toContain('Kill this process')
  await shell.clicks.get('Kill this process')?.()
  expect(shell.action).toHaveBeenCalledWith(
    { extension: 'processes', name: 'kill' },
    { id: 'p1' },
  )
})

it('shows no Kill button for a process that ended', () => {
  const html = renderToStaticMarkup(
    createElement(Process, {
      call: call({ id: 'p2', state: 'done', exitCode: 0, command: 'pnpm build', startedAt: 0 }),
    }) as ReactNode,
  )
  expect(html).not.toContain('Kill this process')
  expect(html).toContain('exit 0')
})
