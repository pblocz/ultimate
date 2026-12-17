import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ConversationId } from '@earendil-works/pi-durable'
import { beforeEach, expect, it, vi } from 'vitest'
import type { AutomationListItem, KindsSummary } from '../../types.ts'

type Simulate = (event?: { target: { value: string } } | { preventDefault: () => void }) => unknown
type InteractiveProps = {
  'aria-label'?: string
  children?: ReactNode
  name?: string
  onChange?: Simulate
  onClick?: Simulate
  onSubmit?: Simulate
}

const shell = vi.hoisted(() => ({
  list: [] as AutomationListItem[],
  kinds: {} as KindsSummary,
  action: vi.fn<(ref: { name: string }, args?: unknown) => Promise<unknown>>(),
  describe: vi.fn<(args: unknown) => unknown>(),
  trackDraft: false,
  draft: undefined as unknown,
  handlers: new Map<string, Simulate>(),
  expanded: [] as string[],
  /** Optional live output read answers, and every `useAction` call the panel makes. */
  liveOutput: undefined as string | undefined,
  reads: [] as { name: string; args: unknown; enabled?: boolean; every?: number }[],
  /** Keep component state between renders and record the summary click, to drive fold and unfold. */
  persistState: false,
  hookIndex: 0,
  states: new Map<number, unknown>(),
  summaryClick: undefined as ((event: { preventDefault: () => void }) => void) | undefined,
}))
vi.mock('react', async (original) => {
  const react = await original<typeof import('react')>()
  return {
    ...react,
    // Static rendering reads stores but does not subscribe. Replay only the dialog's reducer.
    useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
    useState: <S>(initial: S | (() => S)) => {
      if (!shell.persistState) return react.useState(initial)
      const index = shell.hookIndex++
      if (!shell.states.has(index))
        shell.states.set(
          index,
          typeof initial === 'function' ? (initial as () => S)() : initial,
        )
      return [
        shell.states.get(index) as S,
        (next: S | ((previous: S) => S)) =>
          shell.states.set(
            index,
            typeof next === 'function'
              ? (next as (previous: S) => S)(shell.states.get(index) as S)
              : next,
          ),
      ]
    },
    useReducer: <S>(reduce: (state: S, patch: Partial<S>) => S, initial: S) => {
      if (!shell.trackDraft) return react.useReducer(reduce, initial)
      shell.draft ??= initial
      return [shell.draft, (patch: Partial<S>) => (shell.draft = reduce(shell.draft as S, patch))]
    },
  }
})
vi.mock('react/jsx-dev-runtime', async (original) => {
  const runtime = await original<typeof import('react/jsx-dev-runtime')>()
  const jsxDEV: typeof runtime.jsxDEV = (...args) => {
    const [type, value] = args
    const props = value as InteractiveProps & { onClick?: (event: { preventDefault: () => void }) => void }
    if (type === 'summary' && props.children === 'Output' && props.onClick)
      shell.summaryClick = props.onClick
    if (shell.trackDraft) {
      const field = props.name ?? props['aria-label']
      if (typeof props.children === 'string' && props.onClick)
        shell.handlers.set(props.children, props.onClick)
      if ((type === 'input' || type === 'select') && field && props.onChange)
        shell.handlers.set(type === 'select' ? `select:${field}` : field, props.onChange)
      if (type === 'form' && props.onSubmit) shell.handlers.set('save', props.onSubmit)
    }
    return runtime.jsxDEV(...args)
  }
  return { ...runtime, jsxDEV }
})
vi.mock('@/sdk', () => ({
  api: { action: shell.action },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  errorMessage: (error: unknown) => String(error),
  formatDuration: (ms: number) => `${Math.round(ms / 1000)}s`,
  formatTime: (date: Date) => date.toISOString(),
  useAction: (
    ref: { name: string },
    args: unknown,
    options?: { enabled?: boolean; every?: number },
  ) => {
    if (ref.name === 'output') {
      shell.reads.push({ name: ref.name, args, enabled: options?.enabled, every: options?.every })
      return { data: shell.liveOutput }
    }
    return {
      data:
        ref.name === 'kinds'
          ? shell.kinds
          : options?.enabled !== false
            ? shell.describe(args)
            : undefined,
    }
  },
  useConversations: () => [],
  useExtensionUiState: <T>(key: string, initial: T) => [
    key === 'expanded' ? (shell.expanded as T) : initial,
    () => {},
  ],
  useNow: () => 1_000_000,
  useStore: (select: (state: { ui: object }) => unknown) => select({ ui: {} }),
  useTasks: () => undefined,
  useUiState: <T>(_key: string, initial: T) => [initial, () => {}],
  useUltimate: () => ({ openPanel: () => {}, showSurface: () => {}, switchConversation: () => {} }),
  useViewport: () => 'desktop',
}))
vi.mock('../../parts.tsx', async (original) => ({
  ...(await original<typeof import('../../parts.tsx')>()),
  useAutomations: () => ({ data: shell.list }),
}))
vi.mock('@/components/ui/switch', () => ({
  Switch: (props: { 'aria-label': string; checked: boolean }) =>
    createElement('button', {
      role: 'switch',
      'aria-label': props['aria-label'],
      'aria-checked': props.checked,
    }),
}))
// Inline the dialog for static rendering; no browser portal is available.
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: ReactNode }) => (open ? children : null),
  DialogContent: ({ children }: { children: ReactNode }) => children,
  DialogDescription: ({ children }: { children: ReactNode }) => createElement('p', null, children),
  DialogTitle: ({ children }: { children: ReactNode }) => createElement('h2', null, children),
}))
Object.assign(globalThis, { document: { visibilityState: 'visible' }, window: {} })
const { AutomationsPanel } = await import('../../panel.tsx')
const { Chip } = await import('../../chip.tsx')
const { AutomationForm } = await import('../../form.tsx')

const kinds: KindsSummary = {
  triggers: [
    {
      kind: 'schedule',
      label: 'On a schedule',
      help: 'Pick a time.',
      hasNext: true,
      fields: [{ name: 'every', label: 'Every', control: 'text' }],
      presets: [{ label: 'Every hour', args: { every: '1h' } }],
    },
    {
      kind: 'event',
      label: 'When an event happens',
      help: 'Pick an event.',
      fields: [
        {
          name: 'name',
          label: 'Event',
          control: 'select',
          required: true,
          options: [{ value: 'workspaces.landed', label: 'Landing finished' }],
        },
        { name: 'where', label: 'Filter', control: 'where' },
      ],
    },
  ],
  conditions: [{ kind: 'rate', label: 'Rate limit', help: 'Limit fires.', fields: [] }],
  actions: [
    { kind: 'script', label: 'Run a command', help: 'Waits for its exit code.', fields: [] },
    {
      kind: 'test.notice',
      label: 'Post a notice',
      help: 'Send a notice to the test extension.',
      fields: [{ name: 'recipient', label: 'Recipient', required: true, control: 'text' }],
    },
  ],
}
const schedule: AutomationListItem = {
  id: 'A1',
  name: 'Check changes',
  createdAt: 300,
  updatedAt: 300,
  enabled: true,
  trigger: { kind: 'schedule', every: '15m' },
  condition: { kind: 'rate', max: 6, per: '1h' },
  action: { kind: 'script', command: 'check' },
  words: {
    trigger: 'every 15 minutes',
    condition: 'at most 6 fires per 1h',
    action: 'runs a command',
  },
  nextAt: 1_300_000,
  fires: 1,
  runs: [{ id: 'R1', firedAt: 100, finishedAt: 200, outcome: 'done', exitCode: 0 }],
}
const failed: AutomationListItem = {
  ...schedule,
  id: 'A2',
  name: 'Check files',
  runs: [{ id: 'R2', firedAt: 870_000, finishedAt: 880_000, outcome: 'failed', exitCode: 3 }],
}
const unknown = {
  ...schedule,
  action: { kind: 'not-registered' },
  missing: 'action not-registered',
  words: { trigger: schedule.words.trigger, action: 'not-registered' },
}

const render = () => {
  shell.hookIndex = 0
  return renderToStaticMarkup(createElement(AutomationsPanel))
}
const form = (automation?: AutomationListItem) =>
  renderToStaticMarkup(
    createElement(AutomationForm, {
      open: true,
      automation,
      onOpenChange: () => {},
      onSaved: () => {},
      onClosed: () => {},
    }),
  )
beforeEach(() => {
  shell.list = [schedule, failed]
  shell.kinds = kinds
  shell.action.mockReset().mockResolvedValue(schedule)
  shell.describe.mockReset().mockReturnValue({ description: 'Every 15 minutes', next: [1_300_000] })
  shell.trackDraft = false
  shell.draft = undefined
  shell.handlers.clear()
  shell.expanded = []
  shell.liveOutput = undefined
  shell.reads = []
  shell.persistState = false
  shell.hookIndex = 0
  shell.states.clear()
  shell.summaryClick = undefined
})

it('lists rows worst first with provider words and run state', () => {
  const html = render()
  expect([...html.matchAll(/data-automation="([^"]+)"/g)].map((match) => match[1])).toEqual([
    'A2',
    'A1',
  ])
  expect(html).toContain('every 15 minutes · at most 6 fires per 1h · runs a command')
  expect(html).toContain('data-look="scheduled"')
  expect(html).toContain('next in 5m')
  expect(html).toContain('data-look="failed"')
  expect(html).toContain('exit 3 · 2m ago')
  expect(html).toContain('waits for the command')
  // The expander counts the runs it opens, as the approved mock's rows do.
  expect(html).toContain('1 run')
})

it('keeps the row for an unregistered kind without a Run now button', () => {
  shell.list = [unknown]
  const html = render()
  expect(html).toContain('Check changes')
  expect(html).toContain('every 15 minutes · not-registered')
  expect(html).toContain('Kind not registered: action not-registered')
  expect(html).not.toContain('Run now')
})

it('lists registered kinds from the reply and draws a third-party field', () => {
  const html = form({ ...schedule, action: { kind: 'test.notice', recipient: 'Night shift' } })
  for (const label of [
    'On a schedule',
    'When an event happens',
    'None',
    'Rate limit',
    'Run a command',
    'Post a notice',
  ])
    expect(html).toContain(label)
  expect(html).toContain('Send a notice to the test extension.')
  expect(html).toContain('Recipient')
  expect(html).toContain('value="Night shift"')
})

it('saves the selected third-party action and keeps the other groups', async () => {
  shell.trackDraft = true
  form(schedule)
  shell.handlers.get('Post a notice')!()
  expect(form(schedule)).toContain('Recipient')
  shell.handlers.get('recipient')!({ target: { value: 'Night shift' } })
  form(schedule)
  await shell.handlers.get('save')!({ preventDefault: () => {} })
  expect(shell.action).toHaveBeenCalledWith(expect.objectContaining({ name: 'update' }), {
    id: 'A1',
    name: schedule.name,
    trigger: schedule.trigger,
    condition: schedule.condition,
    action: { kind: 'test.notice', recipient: 'Night shift' },
  })
})

it('removes the condition when the user selects None', async () => {
  shell.trackDraft = true
  form(schedule)
  shell.handlers.get('select:condition')!({ target: { value: '' } })
  form(schedule)
  await shell.handlers.get('save')!({ preventDefault: () => {} })
  expect(shell.action).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'update' }),
    expect.objectContaining({ condition: null }),
  )
})

it('previews the selected schedule preset with the first time and its relative time', () => {
  shell.trackDraft = true
  form(schedule)
  shell.handlers.get('Every hour')!()
  const html = form(schedule)
  expect(shell.describe).toHaveBeenLastCalledWith({ trigger: { kind: 'schedule', every: '1h' } })
  expect(html).toContain('Every 15 minutes')
  expect(html).toMatch(/Next: [A-Za-z]{3} \d{1,2} [A-Za-z]{3}, \d{2}:\d{2} · in 5m/)
})

it('does not ask for a preview of an event trigger', () => {
  expect(
    form({ ...schedule, trigger: { kind: 'event', name: 'workspaces.landed' } }),
  ).not.toContain('Next:')
  expect(shell.describe).not.toHaveBeenCalled()
})

it('creates an automation with the event filter as a key and value', async () => {
  shell.trackDraft = true
  form()
  shell.handlers.get('When an event happens')!()
  expect(form()).toContain('Landing finished')
  shell.handlers.get('select:name')!({ target: { value: 'workspaces.landed' } })
  form()
  shell.handlers.get('Filter key 1')!({ target: { value: 'target' } })
  form()
  shell.handlers.get('Filter value 1')!({ target: { value: 'main' } })
  form()
  shell.handlers.get('name')!({ target: { value: 'On landing' } })
  form()
  shell.handlers.get('save')!({ preventDefault: () => {} })
  expect(shell.action).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'create' }),
    expect.objectContaining({
      trigger: { kind: 'event', name: 'workspaces.landed', where: { target: 'main' } },
    }),
  )
})

const scripted: AutomationListItem = {
  ...schedule,
  id: 'A3',
  name: 'Nightly mutation run',
  trigger: { kind: 'schedule', cron: '0 4 * * *', tz: 'UTC' },
  words: { trigger: 'at 04:00 (UTC)', action: 'runs a command' },
  runs: [{ id: 'R3', firedAt: 990_000, outcome: 'running' }],
}
const liveRun: AutomationListItem = {
  ...scripted,
  runs: [{ id: 'R3', firedAt: 990_000, outcome: 'running' }],
}
const endedRun: AutomationListItem = {
  ...scripted,
  runs: [
    {
      id: 'R3',
      firedAt: 990_000,
      finishedAt: 1_000_000,
      outcome: 'done',
      exitCode: 0,
      output: 'PASS test/runner.test.ts',
    },
  ],
}

it('shows the live tail of a running script run and hides an empty Output block', () => {
  shell.list = [liveRun]
  shell.expanded = [liveRun.id]
  shell.persistState = true
  shell.liveOutput = ''
  const empty = render()
  expect(empty).not.toContain('Output</summary>')
  shell.liveOutput = 'PASS test/runner.test.ts\nStryker is still running'
  const html = render()
  expect(html).toMatch(
    /<details[^>]*\bopen\b[^>]*>\s*<summary[^>]*>Output<\/summary>[\s\S]*Stryker is still running[\s\S]*<\/details>/,
  )
  // The live block marks the end with a pulsing caret.
  expect(html).toMatch(/<pre[^>]*>[\s\S]*animate-pulse-dot[\s\S]*<\/pre>/)
})

it('reads the live tail each second while open and running, and stops while folded or ended', () => {
  shell.list = [liveRun]
  shell.expanded = [liveRun.id]
  shell.persistState = true
  shell.liveOutput = 'PASS test/runner.test.ts'
  render()
  expect(shell.reads.at(-1)).toEqual({
    name: 'output',
    args: { id: liveRun.id, run: 'R3' },
    enabled: true,
    every: 1000,
  })
  // Fold: the read stops and the block closes, and the click prevents the native toggle.
  const prevent = vi.fn<() => void>()
  shell.summaryClick?.({ preventDefault: prevent })
  expect(prevent).toHaveBeenCalled()
  shell.reads = []
  const folded = render()
  expect(shell.reads.at(-1)?.enabled).toBe(false)
  expect(folded).not.toMatch(/<details[^>]*\bopen\b/)
  // Unfold: the read starts again.
  shell.summaryClick?.({ preventDefault: () => {} })
  shell.reads = []
  const open = render()
  expect(shell.reads.at(-1)?.enabled).toBe(true)
  expect(open).toMatch(/<details[^>]*\bopen\b/)
  // The run ends while the user kept it open: the read stops but the block stays open.
  shell.list = [endedRun]
  shell.liveOutput = undefined
  shell.reads = []
  const kept = render()
  expect(shell.reads.at(-1)?.enabled).toBe(false)
  expect(kept).toMatch(/<details[^>]*\bopen\b[^>]*>[\s\S]*Output<\/summary>/)
  expect(kept).not.toMatch(/<pre[^>]*>[\s\S]*animate-pulse-dot/)
  // A fresh render of the ended run folds its finished Output.
  shell.states.clear()
  shell.reads = []
  const ended = render()
  expect(shell.reads.at(-1)?.enabled).toBe(false)
  expect(ended).toMatch(/<details(?![^>]*\bopen\b)[^>]*>[\s\S]*Output<\/summary>/)
  expect(ended).not.toMatch(/<pre[^>]*>[\s\S]*animate-pulse-dot/)
})

it('keeps a finished script run output inside a closed Output block', () => {
  shell.list = [endedRun]
  shell.expanded = [endedRun.id]
  const html = render()
  expect(html).toMatch(
    /<details(?![^>]*\bopen\b)[^>]*>\s*<summary[^>]*>Output<\/summary>[\s\S]*PASS test\/runner\.test\.ts[\s\S]*<\/details>/,
  )
})

it('renders ANSI colour codes as colours in live and finished script output', () => {
  const coloured = '\u001b[32mgreen\u001b[39m'
  shell.list = [liveRun]
  shell.expanded = [liveRun.id]
  shell.liveOutput = coloured
  const live = render()
  expect(live).toContain('green')
  expect(live).not.toContain('\u001b')
  shell.list = [
    {
      ...endedRun,
      runs: [{ ...endedRun.runs[0], output: coloured }],
    },
  ]
  const finished = render()
  expect(finished).toContain('green')
  expect(finished).not.toContain('\u001b')
})

it('shows no Output block and enables no live read for a running conversation run', () => {
  const conversation: AutomationListItem = {
    ...schedule,
    id: 'A4',
    action: { kind: 'conversation', prompt: 'Check the queue' },
    words: { trigger: schedule.words.trigger, action: 'starts a conversation' },
    runs: [{ id: 'R4', firedAt: 990_000, outcome: 'running', conversationId: 7 as ConversationId }],
  }
  shell.list = [conversation]
  shell.expanded = [conversation.id]
  shell.persistState = true
  shell.liveOutput = 'must not be shown'
  const html = render()
  expect(html).not.toContain('Output</summary>')
  expect(html).not.toContain('must not be shown')
  expect(shell.reads.filter((read) => read.enabled)).toEqual([])
})

it('colours the chip by the worst state and hides it when nothing is active', () => {
  const chip = () => renderToStaticMarkup(createElement(Chip))
  expect(chip()).toContain('data-automations-chip="failed"')
  expect(chip()).toContain('2 automations')
  shell.list = [{ ...schedule, enabled: false, nextAt: undefined }]
  expect(chip()).toBe('')
})
