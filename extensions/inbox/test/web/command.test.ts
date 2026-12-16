/**
 * The Inbox facet as the shell installs it: ⌘K **Show open questions** shows the Inbox on the questions view, the same
 * view `?inbox=<message>` opens at a message.
 */
import { expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  surfaces: [] as string[],
  emitted: [] as unknown[][],
}))
vi.mock('@/sdk', () => ({
  AllProvided: () => null,
  api: { action: async () => null },
  cn: (...names: unknown[]) => names.filter(Boolean).join(' '),
  definePoint: (point: string) => ({ point }),
  defineWebExtension: (facet: unknown) => facet,
  errorMessage: (error: unknown) => String(error),
  events: {
    emit: (name: string, data: unknown) => state.emitted.push([name, data]),
    on: () => () => {},
  },
  formatAgo: () => '2h',
  formatTime: () => '10:00',
  Header: () => null,
  PhonePaletteButton: () => null,
  provide: (point: { point: string }, use: unknown) => ({ point: point.point, use }),
  Sidebar: () => null,
  useDocOf: () => undefined,
  useEvent: () => {},
  useNow: () => 0,
  useUltimate: () => ({ showSurface: (id: string) => state.surfaces.push(id) }),
  useViewport: () => 'desktop',
}))
vi.mock('@/sdk/client.ts', () => ({ store: { notify: () => {} } }))
vi.mock('@ultimate/ext/conversations/ui.tsx', () => ({
  FeatureTag: () => null,
  stateTone: { waits: 'text-waits' },
  useOverview: () => ({}),
  useStandingName: () => undefined,
}))
vi.mock('@ultimate/ext/messages/ui.tsx', () => ({
  Body: () => null,
  emptyMessages: { messages: [], next: 1 },
  MessageImages: () => null,
  MessagesDoc: { kind: 'messages' },
  questionLine: () => '',
  stateTone: { waits: 'text-waits' },
}))
vi.mock('@ultimate/ext/questions/ui.tsx', () => ({
  AnswerAction: { extension: 'questions', name: 'answer' },
  DismissAction: { extension: 'questions', name: 'dismiss' },
  MessageQuestions: () => null,
  waiting: () => [],
}))
vi.mock('@ultimate/ext/subagents/ui.tsx', () => ({
  openDefaultConversation: () => Promise.resolve(),
  useDefaultConversation: () => ({ address: undefined, label: 'Inbox' }),
}))

const facet = (await import('../../web.tsx')).default

it('shows the Inbox on the questions view from the palette command', async () => {
  const command = (facet.commands ?? []).find((item) => item.title === 'Show open questions')
  expect(command, 'no Show open questions command').toBeDefined()
  await command!.run({ showSurface: (id: string) => state.surfaces.push(id) } as never)
  expect(state.surfaces).toEqual(['inbox'])
  expect(state.emitted).toEqual([['inbox:view', 'questions']])
})

it('keeps Open Inbox, and adds the questions view after it', () => {
  expect((facet.commands ?? []).map((command) => command.title)).toEqual([
    'Open Inbox',
    'Show open questions',
  ])
})

it('contributes its row as inbox.row in sidebar.header and registers no sidebar.under-ultimate point', () => {
  expect(facet.slots?.['sidebar.header']).toEqual([
    { id: 'inbox.row', component: expect.any(Function) },
  ])
  expect(Object.keys(facet.slots ?? {})).not.toContain('sidebar.top')
  expect((facet.provides ?? []).map((item) => item.point)).not.toContain('sidebar.under-ultimate')
})
