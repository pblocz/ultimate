import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { EntryRecord } from '@earendil-works/pi-durable'
import type { ToolCallView } from '@/sdk'

type Clickable = { 'aria-label'?: string; children?: ReactNode; onClick?: () => unknown }
const shell = vi.hoisted(() => ({
  action: vi.fn<() => Promise<unknown>>(() => Promise.resolve(null)),
  emit: vi.fn<(name: string, value: unknown) => void>(),
  clicks: new Map<string, () => unknown>(),
  /** The entries the transcript holds, what the status ask answers, and whether the card is open. */
  entries: [] as readonly EntryRecord[],
  live: undefined as unknown,
  open: false,
}))
vi.mock('react/jsx-dev-runtime', async (original) => {
  const runtime = await original<typeof import('react/jsx-dev-runtime')>()
  const jsxDEV: typeof runtime.jsxDEV = (...args) => {
    const props = args[1] as Clickable
    if (props['aria-label'] && props.onClick) shell.clicks.set(props['aria-label'], props.onClick)
    return runtime.jsxDEV(...args)
  }
  return { ...runtime, jsxDEV }
})
vi.mock('@/sdk', () => ({
  api: { action: shell.action },
  defineWebExtension: (extension: unknown) => extension,
  events: { emit: shell.emit },
  formatDuration: (ms: number) => `${Math.round(ms / 1000)}s`,
  useAction: () => ({ data: shell.live, refetch: () => Promise.resolve(undefined) }),
  useConversation: (select: (conversation: { id: number }) => unknown) => select({ id: 3 }),
  useNow: () => 7_000,
  useTranscript: () => shell.entries,
}))
vi.mock('@/components/ai/tool', () => ({
  Tool: ({ children, open }: { children: ReactNode; open: boolean }) => {
    shell.open = open
    return createElement('div', null, children)
  },
  ToolContent: ({ children }: { children: ReactNode }) =>
    shell.open ? createElement('div', null, children) : null,
  // The header's parts as the card passes them: the icon's state, the title, meta and the controls.
  ToolStatusIcon: ({ state }: { state: string }) => createElement('span', null, state),
  ToolSection: ({ children }: { children: ReactNode }) => createElement('div', null, children),
}))
vi.mock('@/components/ui/collapsible', () => ({
  CollapsibleTrigger: (props: Record<string, unknown>) => createElement('button', props),
}))
vi.mock('@/components/ai/ansi-output', () => ({
  AnsiOutput: ({ output }: { output: string }) => createElement('span', null, output),
}))
const { default: extension, findCall } = await import('../../web.tsx')

const Process = extension.tools!.process as (props: { call: ToolCallView }) => ReactNode
const EndCard = extension.entries!['processes.ended'] as (props: {
  entry: EntryRecord
}) => ReactNode

const call = (
  args: Record<string, unknown>,
  details: Record<string, unknown>,
  view: Record<string, unknown> = {},
): ToolCallView =>
  ({
    id: 'call-wait',
    name: 'process',
    args,
    status: 'done',
    output: '',
    images: [],
    diagnostics: [],
    details,
    ...view,
  }) as unknown as ToolCallView

const run = (details: Record<string, unknown>) =>
  call({ operation: 'run', command: 'pnpm dev' }, details)

const wait = (details: Record<string, unknown>, view: Record<string, unknown> = {}) =>
  call({ operation: 'wait', id: 'p1' }, details, view)

const draw = (component: (props: never) => ReactNode, props: unknown) =>
  renderToStaticMarkup(
    createElement(component as (props: never) => ReactNode, props as never) as unknown as ReactNode,
  )

/** An assistant message that made the `process run` call `id`, as the transcript holds it. */
const startedBy = (id: string): EntryRecord =>
  ({
    id: 9,
    kind: 'pi.assistant',
    model: [
      {
        role: 'assistant',
        content: [{ type: 'toolCall', id, name: 'process', arguments: { operation: 'run' } }],
      },
    ],
  }) as unknown as EntryRecord

it('kills the process its record names', async () => {
  shell.entries = []
  const html = draw(Process, {
    call: run({ id: 'p1', state: 'running', command: 'pnpm dev', startedAt: 0 }),
  })
  expect(html).toContain('Kill this process')
  await shell.clicks.get('Kill this process')?.()
  expect(shell.action).toHaveBeenCalledWith({ extension: 'processes', name: 'kill' }, { id: 'p1' })
})

it('shows no Kill button for a process that ended', () => {
  shell.entries = []
  const html = draw(Process, {
    call: run({ id: 'p2', state: 'done', exitCode: 0, command: 'pnpm build', startedAt: 0 }),
  })
  expect(html).not.toContain('Kill this process')
  expect(html).toContain('exit 0')
})

it('shows a running wait with its command, its wait, its output, its elapsed time and its cancel', () => {
  shell.entries = []
  const html = draw(Process, {
    call: wait(
      {
        id: 'p1',
        state: 'running',
        command: 'pnpm test',
        startedAt: 1_000,
        output: 'still building',
      },
      { status: 'running', startedAt: 1_000 },
    ),
  })
  expect(html).toContain('pnpm test')
  expect(html).toContain('wait p1')
  // The call started at 1000 and the clock says 7000.
  expect(html).toContain('6s')
  expect(html).toContain('still building')
  expect(html).toContain('Cancel this wait')
})

it('grows the output of a running wait from the status ask', () => {
  shell.entries = []
  shell.live = { id: 'p1', state: 'running', command: 'pnpm test', startedAt: 0, output: 'step 2' }
  const html = draw(Process, {
    call: wait(
      { id: 'p1', state: 'running', command: 'pnpm test', startedAt: 0, output: 'step 1' },
      { status: 'running', startedAt: 0 },
    ),
  })
  shell.live = undefined
  expect(html).toContain('step 2')
  expect(html).not.toContain('step 1')
})

it('cancels the wait its call names', async () => {
  shell.entries = []
  draw(Process, {
    call: wait(
      { id: 'p1', state: 'running', command: 'pnpm test', startedAt: 0 },
      { status: 'running', startedAt: 0 },
    ),
  })
  await shell.clicks.get('Cancel this wait')?.()
  expect(shell.action).toHaveBeenCalledWith(
    { extension: 'processes', name: 'cancel' },
    { callId: 'call-wait' },
    { conversationId: 3 },
  )
})

it('folds the output of a wait that has returned', () => {
  shell.entries = []
  const html = draw(Process, {
    call: wait(
      {
        id: 'p1',
        state: 'running',
        command: 'pnpm test',
        startedAt: 0,
        waited: 'cap',
        output: 'still building',
      },
      { status: 'done', startedAt: 0, endedAt: 3_000 },
    ),
  })
  expect(html).toContain('still running')
  expect(html).not.toContain('still building')
})

it('reads still running on a wait that returned at its cap', () => {
  shell.entries = []
  const html = draw(Process, {
    call: wait(
      { id: 'p1', state: 'running', command: 'pnpm test', startedAt: 0, waited: 'cap' },
      { status: 'done', startedAt: 0, endedAt: 600_000 },
    ),
  })
  expect(html).toContain('still running')
  expect(html).toContain('600s')
})

it('finds the call that started a process among the entries the page holds', () => {
  const entries = [startedBy('call-run'), startedBy('call-other')]
  expect(findCall(entries, 'call-run')).toBe(9)
  expect(findCall(entries, 'call-gone')).toBeUndefined()
  // An entry without a model, such as a note or an input, holds no call.
  expect(
    findCall([{ id: 4, kind: 'pi.user' } as unknown as EntryRecord], 'call-run'),
  ).toBeUndefined()
})

it('links a card back to the call that started its process', async () => {
  shell.entries = [startedBy('call-run')]
  const html = draw(Process, {
    call: wait(
      { id: 'p1', state: 'running', command: 'pnpm test', startedAt: 0, call: 'call-run' },
      { status: 'running', startedAt: 0 },
    ),
  })
  expect(html).toContain('Show the call that started this process')
  await shell.clicks.get('Show the call that started this process')?.()
  expect(shell.emit).toHaveBeenCalledWith('ultimate:reveal-entry', {
    conversationId: 3,
    entryId: 9,
    toolCallId: 'call-run',
  })
})

it('shows no link when the started call is not among the entries', () => {
  shell.entries = []
  const html = draw(Process, {
    call: wait(
      { id: 'p1', state: 'running', command: 'pnpm test', startedAt: 0, call: 'call-run' },
      { status: 'running', startedAt: 0 },
    ),
  })
  expect(html).not.toContain('Show the call that started this process')
})

it('folds the end of a process that ended cleanly', () => {
  shell.entries = []
  const html = draw(EndCard, {
    entry: {
      kind: 'processes.ended',
      data: {
        id: 'p2',
        command: 'pnpm build',
        state: 'done',
        exitCode: 0,
        startedAt: 0,
        endedAt: 48_000,
        output: 'built in 48s',
      },
    } as unknown as EntryRecord,
  })
  expect(html).toContain('done')
  expect(html).toContain('exit 0')
  expect(html).toContain('48s')
  expect(html).not.toContain('built in 48s')
})

it('opens the end of a process that failed, with the last lines it printed', () => {
  shell.entries = []
  const html = draw(EndCard, {
    entry: {
      kind: 'processes.ended',
      data: {
        id: 'p1',
        command: 'pnpm test',
        state: 'done',
        exitCode: 1,
        startedAt: 0,
        endedAt: 192_000,
        output: '1 failed',
      },
    } as unknown as EntryRecord,
  })
  expect(html).toContain('error')
  expect(html).toContain('1 failed')
})

it('opens the end of a stopped process with its reason', () => {
  shell.entries = []
  const html = draw(EndCard, {
    entry: {
      kind: 'processes.ended',
      data: {
        id: 'p3',
        command: 'pnpm dev',
        state: 'stopped',
        reason: 'killed',
        startedAt: 0,
        endedAt: 12_000,
        output: '',
      },
    } as unknown as EntryRecord,
  })
  expect(html).toContain('interrupted')
  expect(html).toContain('killed')
})
