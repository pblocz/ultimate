/**
 * The landing card addition of the task audit: a submission whose audit passed with findings shows them on each of its
 * cards, and nothing else changes a card.
 */
import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'
import type { ExtensionRecord } from '@/sdk/registry.ts'
import { defineWebExtension, provide } from '@/sdk/types.ts'
import { LandingCard, LandingCardAdditions } from '@ultimate/ext/workspaces/landing.tsx'
import type { LandingTone } from '@ultimate/ext/workspaces/landing.tsx'
import type { AuditReport } from '../../refs.ts'
import { useAuditFindings } from '../../web.tsx'

const state = vi.hoisted(() => ({
  records: [] as ExtensionRecord[],
  /** The audit reports of each conversation, by conversation ID, as the document stream delivers them. */
  reports: {} as Record<number, Record<string, AuditReport> | undefined>,
}))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  // Server rendering has no store to subscribe to: read each external store's current value.
  useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
vi.mock('@/sdk/resume.ts', () => ({ resumed: false, covered: () => false }))
// The real client and hooks connect to a server; a card needs only the installed facets and the documents.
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
  useDocOf: (conversation: number | undefined, ref: { kind: string }) =>
    ref.kind === 'backlog.audit-reports' && conversation !== undefined
      ? state.reports[conversation]
      : undefined,
  useExtensions: () => state.records,
  useNow: () => Date.parse('2026-12-08T10:00:00Z'),
  useUltimate: () => ({ switchConversation: () => {} }),
}))
const stored = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => stored.set(key, value),
  removeItem: (key: string) => stored.delete(key),
})

/** Backlog's provider, installed as the page installs it. */
const backlog: ExtensionRecord = {
  name: 'backlog',
  version: 1,
  loading: false,
  extension: defineWebExtension({ provides: [provide(LandingCardAdditions, useAuditFindings)] }),
}

/** A card of the submission branch #5 made at entry 88, as the lander log, the report and the root's note show it. */
const card = (tone: LandingTone, sourceEntry = 88) =>
  renderToStaticMarkup(
    createElement(LandingCard, {
      card: 12,
      tone,
      headline: tone === 'landed' ? 'Landed 115f168 on main' : 'was not landed: checks failed',
      from: 5,
      sourceEntry,
      children: createElement('p', null, 'built-in details') as ReactNode,
    }),
  )

const report: AuditReport = {
  task: 'ULT-7',
  audit: 41,
  findings: [
    {
      subject: 'Criterion 3',
      reason: 'No source shows the check after the landing.',
      accepted: 'The check runs on the deployed host.',
    },
    { subject: 'docs/export.md', reason: 'In the Files list, but the submit does not change it.' },
  ],
}

beforeEach(() => {
  state.records = [backlog]
  state.reports = {}
})

it('shows each finding and each accepted reason on every card of a submission that passed with findings', () => {
  state.reports = { 5: { '88': report } }
  for (const tone of ['landed', 'pushFailed', 'failed'] as const) {
    const html = card(tone)
    expect(html).toContain('built-in details')
    expect(html).toContain('Task audit #41 of ULT-7 passed with findings')
    expect(html).toContain('Criterion 3')
    expect(html).toContain('No source shows the check after the landing.')
    expect(html).toContain('The check runs on the deployed host.')
    expect(html).toContain('docs/export.md')
    expect(html.indexOf('built-in details')).toBeLessThan(html.indexOf('Task audit #41'))
  }
})

it('adds nothing for a clean pass', () => {
  state.records = []
  const bare = card('landed')
  state.records = [backlog]
  // A clean pass keeps no report: the branch has none, or none at this entry.
  expect(card('landed')).toBe(bare)
  state.reports = { 5: {} }
  expect(card('landed')).toBe(bare)
})

it('adds nothing for another submission of the same branch', () => {
  state.reports = { 5: { '88': report } }
  state.records = []
  const bare = card('landed', 120)
  state.records = [backlog]
  expect(card('landed', 120)).toBe(bare)
  expect(card('failed', 120)).not.toContain('Task audit')
})
