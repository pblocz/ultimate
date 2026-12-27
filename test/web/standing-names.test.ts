import { createElement } from 'react'
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { AgentInbox, AgentInput } from '../../extensions/subagents/messages.tsx'
import { LandingCard } from '../../extensions/workspaces/landing.tsx'

const conversations = [
  { id: 43, title: '@ultimate', label: 'agent' },
  { id: 50, title: 'Build the feed', label: 'worker' },
  { id: 60, title: 'Fold cards in the chat' },
  { id: 70 },
]
vi.mock('@/sdk', async () => ({
  AllProvided: ({ children }: { children: (values: readonly unknown[]) => ReactNode }) =>
    children([]),
  Card: (await import('../../web/src/app/card.tsx')).Card,
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  api: { action: () => new Promise(() => {}) },
  definePoint: (name: string) => ({ name }),
  events: { emit: () => {} },
  Provided: () => null,
  useConversation: () => 1,
  useConversations: () => conversations,
  useConversationSummary: (id?: number) =>
    conversations.find((item: { id: number }) => item.id === id),
  useDocOf: () => ({ conversations: { '43': { feature: 'Chat Cards' } } }),
  useEvent: () => {},
  useUltimate: () => ({ switchConversation: () => {} }),
  useWorkspaceIndex: () => ({ queue: [], results: {} }),
}))
vi.mock('@/components/ai/message', () => ({ MentionText: () => null, MessageResponse: () => null }))
vi.mock('../../extensions/workspaces/ui.tsx', () => ({
  useWorkspaceConversations: () => conversations,
}))

const text = (node: ReactNode) =>
  renderToStaticMarkup(node)
    .replaceAll(/<[^>]+>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()

it("shows a standing agent's landing by its @name, not the feature it carried at submit time", () => {
  const landing = (from: number) =>
    text(
      createElement(LandingCard, {
        tone: 'landed',
        headline: 'Landed',
        from,
        sha: '5e1f0a2abc',
        subject: { feature: 'Chat Cards', title: 'Fold cards in the chat' },
      }),
    )
  expect(landing(43)).toContain('@ultimate')
  expect(landing(43)).not.toContain('Chat Cards')
  expect(landing(60)).toContain('Chat Cards')
  expect(landing(60)).toContain('Fold cards in the chat')
})

it('names a sender by its standing agent, a subagent by its definition', () => {
  const report = (sender: number) =>
    text(
      createElement(AgentInput, {
        entry: {
          id: 2,
          data: { kind: 'report', agent: 'worker', sender, body: 'done' },
        } as unknown as EntryRecord,
      }),
    )
  expect(report(43)).toMatch(/^@ultimate #43 report/)
  expect(report(50)).toMatch(/^worker #50 report/)
})

it('names the sender of an inbox row as its card does, with its full name in the title', () => {
  const row = (sender: number, kind: 'report' | 'instruction') =>
    renderToStaticMarkup(
      createElement(AgentInbox, {
        item: {
          mode: 'followUp',
          entry: {
            id: 2,
            kind: 'subagents.report',
            data: { kind, agent: 'worker', sender, body: 'done' },
          },
        } as never,
        core: null,
        cancel: null,
      }),
    )
  const worker = row(50, 'report')
  expect(worker).toContain('worker #50')
  expect(worker).toContain('title="worker #50"')
  expect(worker).toContain('done')
  const standing = row(43, 'report')
  expect(standing).toContain('@ultimate')
  expect(standing).toContain('#43')
  expect(standing).toContain('title="@ultimate #43"')
  expect(row(60, 'instruction')).toContain('title="Fold cards in the chat #60"')
  expect(row(70, 'instruction')).toContain('title="agent #70"')
  expect(row(98, 'instruction')).toContain('title="agent #98"')
  expect(row(99, 'report')).toContain('title="worker #99"')
})
