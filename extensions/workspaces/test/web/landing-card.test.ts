import type { EntryRecord } from '@earendil-works/pi-durable'
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { ExtensionRecord } from '@/sdk/registry.ts'
import { defineWebExtension, provide } from '@/sdk/types.ts'
import { LandingCard, LandingCardAdditions } from '../../landing.tsx'
import type { LandingCardAdditionsInput } from '../../landing.tsx'
import { LanderReport } from '../../log.tsx'
import { LandingNote } from '../../web.tsx'
import { inProgress, superseded, tookFor } from '../../steps.tsx'
import type { LanderStep, WorkspaceIndex } from '../../types.ts'

const state = vi.hoisted(() => ({
  records: [] as ExtensionRecord[],
  now: Date.parse('2026-12-07T10:00:00Z'),
}))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  // Server rendering has no store to subscribe to: read each external store's current value.
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
vi.mock('@/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
// The real client and hooks connect to a server; a card needs only the installed facets and the clock.
vi.mock('@/sdk/client.ts', () => ({
  api: { action: async () => null },
  reads: {},
  registry: { getSnapshot: () => state.records, subscribe: () => () => {} },
  store: { getState: () => ({}), subscribe: () => () => {} },
  uiState: {},
}))
vi.mock('@/sdk/hooks.ts', async (original) => ({
  ...(await original<typeof import('@/sdk/hooks.ts')>()),
  useCompact: () => undefined,
  useConversation: (select?: (conversation: { id: number }) => unknown) =>
    select ? select({ id: 5 }) : { id: 5 },
  useConversationSummary: () => undefined,
  useDocOf: () => undefined,
  useExtensions: () => state.records,
  useNow: () => state.now,
  useUltimate: () => ({ switchConversation: () => {} }),
}))
// Inline the steps for static rendering: a closed collapsible shows nothing.
vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children }: { children?: ReactNode }) => children,
  CollapsibleContent: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
  CollapsibleTrigger: ({ children }: { children?: ReactNode }) => children,
}))
const stored = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
  removeItem: (key: string) => stored.delete(key),
})

/** An extension whose `LandingCardAdditions` provider is `add`. */
const adding = (
  name: string,
  add: (input: LandingCardAdditionsInput) => ReactNode,
): ExtensionRecord => ({
  name,
  version: 1,
  loading: false,
  extension: defineWebExtension({ provides: [provide(LandingCardAdditions, add)] }),
})

/** The card as a landing shows it: the built-in details, then what the providers add. */
const card = (props: Partial<Parameters<typeof LandingCard>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(LandingCard, {
      card: 12,
      tone: 'landed',
      headline: 'Landed 115f168 on main',
      from: 5,
      ...props,
      children: props.children ?? createElement('p', null, 'built-in details'),
    }),
  )

it('renders the additions of every provider, in discovery order, below the built-in details', () => {
  state.records = [
    adding('gates', () => createElement('p', null, 'gate rows')),
    adding('audit', () => createElement('p', null, 'override reasons')),
  ]
  const html = card()
  expect(html.indexOf('built-in details')).toBeLessThan(html.indexOf('gate rows'))
  expect(html.indexOf('gate rows')).toBeLessThan(html.indexOf('override reasons'))
})

it('adds no row and no space while no provider has an addition', () => {
  state.records = []
  const bare = card()
  state.records = [
    adding('quiet', () => null),
    adding('quieter', () => undefined),
    adding('quietest', () => ''),
  ]
  expect(card()).toBe(bare)
})

it('gives a provider the submitter, the outcome, the breadcrumb and the commit SHA', () => {
  state.records = [
    adding('gates', ({ from, outcome, sourceEntry, sha }) =>
      createElement(
        'p',
        null,
        `#${from}/${sourceEntry} ${outcome?.outcome} ${Object.keys(outcome?.override ?? {}).join(',')} ${sha}`,
      ),
    ),
  ]
  expect(
    card({
      outcome: { outcome: 'landed', sha: '115f1680d1', override: { audit: 'allowed' } },
      sourceEntry: 88,
    }),
  ).toContain('#5/88 landed audit 115f1680d1')
})

it('passes the outcome SHA even where the folded line shows none', () => {
  state.records = [adding('gates', ({ sha }) => createElement('p', null, `sha ${sha}`))]
  // Nothing new to land: the report keeps the SHA off its folded line, and a provider still gets it.
  expect(card({ outcome: { outcome: 'landed', sha: '115f1680d1', commits: [] } })).toContain(
    'sha 115f1680d1',
  )
})

it('keeps the built-in details when a provider renders its own content', () => {
  state.records = [
    adding('own', ({ from }) => createElement('section', { 'data-own': from }, 'a card')),
  ]
  const html = card()
  expect(html).toContain('Landed 115f168 on main')
  expect(html).toContain('built-in details')
  expect(html).toContain('data-own="5"')
})

/** The rows a landing shows, which of them spin and what they took, as `Steps` in log.tsx decides. */
const rows = (steps: LanderStep[]) =>
  steps
    .filter((row, index) => !superseded(row, steps.slice(index + 1)))
    .map((row, index, shown) => ({
      row: row.gate?.id ?? row.step,
      spinning: inProgress(row, shown.slice(index + 1)),
      took: tookFor(row, index, shown, steps),
    }))

it('shows the gate that runs as one row that spins, and its result in its place', () => {
  const steps: LanderStep[] = [
    { step: 'started', at: 1 },
    { step: 'gate audit', at: 2, runsGate: 'audit' },
  ]
  expect(rows(steps)).toEqual([
    { row: 'started', spinning: false, took: 1 },
    { row: 'gate audit', spinning: true, took: undefined },
  ])
  // The gates run one after another: the result takes its running row's place and nothing else spins.
  steps.push({ step: 'gate audit: blocked', at: 5, gate: { id: 'audit', result: 'blocked' } })
  expect(rows(steps)).toEqual([
    { row: 'started', spinning: false, took: undefined },
    { row: 'audit', spinning: false, took: 3 },
  ])
  // The next gate starts only after that result, and it is the one row in progress.
  steps.push({ step: 'gate checks', at: 6, runsGate: 'checks' })
  expect(rows(steps).at(-1)).toEqual({ row: 'gate checks', spinning: true, took: undefined })
  steps.push(
    { step: 'gate checks: passed', at: 9, gate: { id: 'checks', result: 'passed' } },
    { step: 'fast-forwarding', at: 12 },
  )
  expect(rows(steps).at(-1)).toEqual({ row: 'fast-forwarding', spinning: true, took: undefined })
})

/** The submitter's report of `result`, as the lander stored it. */
const report = (result: Partial<WorkspaceIndex['results'][string]>) => {
  const outcome: WorkspaceIndex['results'][string] = {
    outcome: 'landed',
    target: 'main',
    tip: 'a68d046f',
    lander: 9,
    at: 100,
    divergence: '',
    steps: [],
    conversationId: 5,
    ...result,
  }
  return renderToStaticMarkup(
    createElement(LanderReport, {
      entry: {
        id: 21,
        kind: 'workspaces.lander-report',
        data: { id: 'submit-1', outcome },
      } as unknown as EntryRecord,
    }),
  )
}

it('lists the reasons the submission overrode, by gate ID, in the outcome details', () => {
  const html = report({
    override: { audit: 'the user allowed it' },
    steps: [
      { step: 'gate audit', at: 10, runsGate: 'audit' },
      {
        step: 'gates checked',
        at: 14,
        gate: { id: 'audit', result: 'blocked', message: 'no link' },
      },
    ],
  })
  expect(html).toContain('Override reasons')
  expect(html).toContain('the user allowed it')
  // One row for the gate: its result and message, not its running line.
  expect(html).toContain('audit')
  expect(html).toContain('blocked')
  expect(html).toContain('no link')
  expect(html).not.toContain('gate audit')
})

/** The note the lander leaves in the root, from the note's data as lineage writes it. */
const note = (data: Record<string, unknown> = {}) =>
  renderToStaticMarkup(
    createElement(LandingNote, {
      entry: {
        id: 31,
        kind: 'lineage.note',
        data: {
          from: 5,
          at: 88,
          sha: '115f1680d1',
          base: '0000000',
          target: 'main',
          title: 'Write the feature',
          commits: [{ sha: '115f168', subject: 'add a file' }],
          paths: ['landed.txt'],
          more: 0,
          ...data,
        },
      } as unknown as EntryRecord,
    }),
  )

it('shows the landing time of the report card, with the full date and time in its tooltip', () => {
  const landedAt = new Date(2026, 11, 11, 18, 7).getTime()
  const html = report({ landedAt })
  expect(html).toContain('>18:07</time>')
  expect(html).toContain(`title="${new Date(landedAt).toLocaleString()}"`)
})

it('shows the landing time of the note in the root, in the same place', () => {
  const landedAt = new Date(2026, 11, 11, 18, 7).getTime()
  const html = note({ landedAt })
  expect(html).toContain('>18:07</time>')
  expect(html).toContain(`title="${new Date(landedAt).toLocaleString()}"`)
})

it('shows no time on a landing recorded before the lander kept it, with no empty slot', () => {
  // The same card, with and without the time: nothing else in the markup moves.
  const bare = { report: report({}), note: note() }
  expect(bare.report).not.toContain('<time')
  expect(bare.note).not.toContain('<time')
  const timed = {
    report: report({ landedAt: new Date(2026, 11, 11, 18, 7).getTime() }),
    note: note({ landedAt: new Date(2026, 11, 11, 18, 7).getTime() }),
  }
  for (const key of ['report', 'note'] as const)
    expect(timed[key].replace(/<time[^>]*>[^<]*<\/time>/, '')).toBe(bare[key])
})
