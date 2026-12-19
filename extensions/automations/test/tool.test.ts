/** The `automation` tool's reads: kinds and a describe preview, without a receipt or a ledger change. */
import { expect, it, vi } from 'vitest'
import { defineExtension, defineTask } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import { AutomationsApi } from '../api.ts'
import type { KindsSummary } from '../types.ts'
import { Automations } from '../server.ts'
import { fixture } from './fixture.ts'
import type { Fixture } from './fixture.ts'

/** A tool task that stays live until the call ends: a terminal task refuses a scoped document commit. */
const releases = new Map<number, PromiseWithResolvers<void>>()
let nextHold = 0
const Hold = defineTask<{ hold: number }, { phase: 'wait' }, null>({
  name: 'tool-test.hold',
  version: 1,
  initial: () => ({ phase: 'wait' }),
  phases: {
    wait: async (task, runtime, caller) => {
      await releases.get(task.input.hold)?.promise
      return runtime.commit(
        () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
        caller,
      )
    },
  },
  abort: (_task, runtime, caller) =>
    runtime.commit(
      () => ({ status: 'terminal', outcome: { status: 'aborted', result: null } }),
      caller,
    ),
})
const holding = new WeakSet<Fixture>()

const toolOf = (f: Fixture) =>
  f.extension.tools!.find((candidate) => candidate.name === 'automation')!

/** One tool call's api over the fixture's real harness: a live task hold, memos and recorded commits. */
async function openTool(f: Fixture, callId = 'call-1') {
  if (!holding.has(f)) {
    f.prepared.registry.install(defineExtension({ name: 'tool-test-hold', tasks: [Hold] }))
    holding.add(f)
  }
  const hold = ++nextHold
  const release = Promise.withResolvers<void>()
  releases.set(hold, release)
  const task = await f.opened.harness.commit(
    (tx) =>
      tx.createTask(
        Hold,
        { hold },
        {
          conversationId: f.opened.root.id,
          ownership: { kind: 'conversation' },
          background: true,
        },
      ),
    context,
  )
  const commits: unknown[] = []
  const memos = new Map<string, unknown>()
  const api = {
    conversationId: f.opened.root.id,
    taskId: task,
    callId,
    now: () => Date.now(),
    memo: async (key: string, value?: unknown, caller?: unknown) =>
      caller === undefined ? memos.get(key) : (memos.set(key, value), value),
    commit: (change: Parameters<typeof f.opened.harness.commit>[0]) => {
      commits.push(change)
      return f.opened.harness.commit(change, context)
    },
  } as never
  return {
    commits,
    release: () => release.resolve(),
    async call(args: object) {
      const result = await toolOf(f).execute(args, api, context)
      const output = (result as { output?: { type: string; text?: string }[] }).output ?? []
      return output.map((part) => part.text ?? '').join('')
    },
  }
}

/** Run the tool's registered `execute` with a tool api over the fixture's real harness that records commits. */
async function callTool(f: Fixture, args: object, callId = 'call-1') {
  const tool = await openTool(f, callId)
  try {
    return { text: await tool.call(args), commits: tool.commits }
  } finally {
    tool.release()
  }
}

it('lists the registered kinds through the tool, as the kinds action does', async () => {
  const f = await fixture()
  const { text } = await callTool(f, { operation: 'kinds' })
  const listed = JSON.parse(text) as KindsSummary
  expect(listed).toEqual(await f.action('kinds'))
  expect(listed.triggers.map((trigger) => trigger.kind)).toContain('schedule')
})

it('describes a trigger through the tool with its next three fires, as the describe action does', async () => {
  const f = await fixture()
  const now = Date.UTC(2026, 11, 19, 10, 0, 0)
  vi.setSystemTime(now)
  const trigger = { kind: 'schedule', every: '1h' }
  const { text } = await callTool(f, { operation: 'describe', trigger }, 'call-describe')
  const described = JSON.parse(text) as { description: string; next: number[] }
  expect(described).toEqual(await f.action('describe', { trigger }))
  expect(described.next).toEqual([now + 3_600_000, now + 7_200_000, now + 10_800_000])
})

it('describes a one-shot trigger through the tool with its single next fire', async () => {
  const f = await fixture()
  const now = Date.UTC(2026, 11, 19, 10, 0, 0)
  vi.setSystemTime(now)
  const trigger = { kind: 'schedule', at: new Date(now + 7_200_000).toISOString() }
  const { text } = await callTool(f, { operation: 'describe', trigger }, 'call-one-shot')
  const described = JSON.parse(text) as { description: string; next: number[] }
  expect(described).toEqual(await f.action('describe', { trigger }))
  expect(described.next).toEqual([now + 7_200_000])
})

it('previews a trigger through the tool without running its verify check', async () => {
  const f = await fixture()
  const now = Date.UTC(2026, 11, 19, 10, 0, 0)
  vi.setSystemTime(now)
  const service = f.host.want(AutomationsApi)!
  service.registerTrigger('refuses-verify', {
    label: 'Refuses verify',
    help: 'Throws on verify.',
    fields: [],
    check: () => ({}),
    describe: () => 'on a refusing tick',
    next: (_args, after) => after + 1_000,
    verify: async () => {
      throw new Error('verify must not run')
    },
  })
  const { text } = await callTool(
    f,
    { operation: 'describe', trigger: { kind: 'refuses-verify' } },
    'call-verify',
  )
  expect(JSON.parse(text)).toEqual({
    description: 'on a refusing tick',
    next: [now + 1_000, now + 2_000, now + 3_000],
  })
})

it('writes no receipt and changes no automation for a kinds or describe call', async () => {
  const f = await fixture()
  const before = await f.opened.harness.snapshot(Automations, context)
  const kinds = await callTool(f, { operation: 'kinds' }, 'call-kinds')
  const describe = await callTool(
    f,
    { operation: 'describe', trigger: { kind: 'schedule', every: '1h' } },
    'call-describe',
  )
  expect(kinds.commits).toEqual([])
  expect(describe.commits).toEqual([])
  expect(await f.opened.harness.snapshot(Automations, context)).toEqual(before)
})

it('returns the memoized describe output on a replay of the same call', async () => {
  const f = await fixture()
  const now = Date.UTC(2026, 11, 19, 10, 0, 0)
  vi.setSystemTime(now)
  const tool = await openTool(f, 'call-replay')
  try {
    const first = await tool.call({
      operation: 'describe',
      trigger: { kind: 'schedule', every: '1h' },
    })
    expect(JSON.parse(first).next).toEqual([now + 3_600_000, now + 7_200_000, now + 10_800_000])
    vi.setSystemTime(now + 60_000)
    const second = await tool.call({
      operation: 'describe',
      trigger: { kind: 'schedule', every: '1h' },
    })
    expect(second).toBe(first)
  } finally {
    tool.release()
  }
})

it('still fails with id is required for an operation that takes an id and has none', async () => {
  const f = await fixture()
  await expect(callTool(f, { operation: 'pause' }, 'call-pause')).rejects.toThrow('id is required')
})
