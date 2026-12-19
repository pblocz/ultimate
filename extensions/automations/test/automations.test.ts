import { expect, it, vi } from 'vitest'
import type { ConversationId } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { AutomationsApi } from '../api.ts'
import type { ActionProvider, Automation, TriggerProvider } from '../types.ts'
import { text } from '../types.ts'
import { NullAnchor, OldShape, fixture, until } from './fixture.ts'
import type { Fixture } from './fixture.ts'

/** The inputs an automation left in a conversation, as a test reads them. */
const fired = async (f: Fixture, id: number) => {
  const conversation = (await f.opened.harness.conversation(id as ConversationId, context))!
  return (await conversation.context(context)).entries
    .filter((entry) => entry.kind === 'automations.fired')
    .map(({ kind, data }) => ({ kind, data }))
}
/** A conversation an automation can wake: ownerless, so nothing else reads its inputs. */
const scratch = async (f: Fixture) =>
  (await f.opened.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)).id
const only = async (f: Fixture) => (await f.records())[0]

it('fires a schedule at its next time into each of two woken conversations, once each', async () => {
  const f = await fixture()
  const one = await scratch(f)
  const two = await scratch(f)
  const a = (await f.action('create', {
    name: 'Briefing',
    trigger: { kind: 'schedule', at: 'in 2s' },
    action: { kind: 'wake', to: [`#${one}`, `#${two}`] },
  })) as Automation
  // Nothing before its time.
  await vi.advanceTimersByTimeAsync(1_500)
  expect(await fired(f, one)).toEqual([])
  expect(await fired(f, two)).toEqual([])
  await vi.advanceTimersByTimeAsync(1_000)
  await until(async () => (await fired(f, one)).length === 1 && (await fired(f, two)).length === 1)
  expect(await fired(f, one)).toEqual([
    { kind: 'automations.fired', data: { id: a.id, name: 'Briefing', text: '' } },
  ])
  expect(await fired(f, two)).toEqual([
    { kind: 'automations.fired', data: { id: a.id, name: 'Briefing', text: '' } },
  ])
  // A spent one-shot fires once.
  await vi.advanceTimersByTimeAsync(60_000)
  expect(await fired(f, one)).toHaveLength(1)
  expect((await only(f)).runs).toHaveLength(1)
})

it('fires an overdue schedule once after a restart', async () => {
  const f = await fixture()
  const target = await scratch(f)
  await f.action('create', {
    name: 'Overdue',
    trigger: { kind: 'schedule', at: 'in 10s' },
    action: { kind: 'wake', to: [`#${target}`] },
  })
  expect(await fired(f, target)).toEqual([])
  // The clock moves past the due time while nothing runs: a restart finds it overdue.
  vi.setSystemTime(Date.now() + 60 * 60_000)
  await f.reopen()
  await until(async () => (await fired(f, target)).length === 1)
  await vi.advanceTimersByTimeAsync(20_000)
  expect(await fired(f, target)).toHaveLength(1)
  expect((await only(f)).runs).toHaveLength(1)
})

it('skips a fire its condition refuses and fires again after the window', async () => {
  const f = await fixture()
  const target = await scratch(f)
  await f.action('create', {
    name: 'Rate limited',
    trigger: { kind: 'schedule', every: '1s' },
    condition: { kind: 'rate', max: 1, per: '5s' },
    action: { kind: 'wake', to: [`#${target}`] },
  })
  await vi.advanceTimersByTimeAsync(1_500)
  await until(async () => (await only(f)).runs[0]?.outcome === 'done')
  expect(await fired(f, target)).toHaveLength(1)
  // Within the window: recorded as skipped, and the action changes nothing.
  await vi.advanceTimersByTimeAsync(1_200)
  await until(async () => (await only(f)).runs[1]?.outcome === 'skipped')
  expect((await only(f)).runs[1]).toMatchObject({
    outcome: 'skipped',
    reason: 'at most 1 fires per 5s',
  })
  expect(await fired(f, target)).toHaveLength(1)
  // Past the window the next fire runs.
  await vi.advanceTimersByTimeAsync(5_000)
  const first = (await only(f)).runs[0].id
  await until(async () =>
    (await only(f)).runs.some((run) => run.outcome === 'done' && run.id !== first),
  )
  expect(await fired(f, target)).toHaveLength(2)
})

it('starts one conversation per fire, labelled and titled with the automation', async () => {
  const f = await fixture()
  await f.action('create', {
    name: 'Nightly check',
    trigger: { kind: 'schedule', every: '1s' },
    action: { kind: 'conversation', prompt: 'Check the queue' },
  })
  await until(async () => (await only(f)).runs.filter((run) => run.outcome === 'done').length >= 2)
  await f.action('pause', { id: (await only(f)).id })
  // Another fire may land before the pause: each one still made its own conversation.
  const runs = (await only(f)).runs.filter((run) => run.outcome !== 'skipped')
  expect(runs.length).toBeGreaterThanOrEqual(2)
  const ids = new Set(runs.map((run) => run.conversationId))
  expect(ids.size).toBe(runs.length)
  for (const run of runs) {
    const child = (await f.opened.harness.conversation(run.conversationId!, context))!
    expect((await f.opened.harness.snapshot(Metadata, child.id, context))?.label).toBe('automation')
    expect((await f.opened.harness.snapshot(Metadata, child.id, context))?.title).toMatch(
      /^Nightly check · /,
    )
    const entries = (await child.context(context)).entries
    expect(
      entries.some(
        (entry) =>
          entry.model?.[0]?.role === 'user' && entry.model[0].content === 'Check the queue',
      ),
    ).toBe(true)
  }
  expect(await only(f)).toMatchObject({ enabled: false })
})

it('fires through the trigger, the condition and the action an extension registers', async () => {
  const f = await fixture()
  const service = f.host.want(AutomationsApi)!
  const asked: string[] = []
  const ran: string[] = []
  const tick: TriggerProvider = {
    label: 'Every tick',
    help: 'Fires ten minutes after arming.',
    fields: [],
    check: () => ({}),
    describe: () => 'on a test tick',
    next: (args, after) => (typeof args.every === 'number' ? after + args.every : after + 1_000),
  }
  service.registerTrigger('test-tick', tick)
  service.registerCondition('test-refuse', {
    label: 'Refuse once',
    help: 'Refuses the first fire.',
    fields: [],
    check: () => ({}),
    describe: () => 'refuses once',
    refuse: () => {
      asked.push('ask')
      return asked.length === 1 ? 'the first fire is refused' : undefined
    },
  })
  const action: ActionProvider = {
    label: 'Record it',
    help: 'Records the fire.',
    fields: [],
    check: (args) => args,
    describe: () => 'records a fire',
    fire: async ({ args }) => {
      const note = text(args.note)
      ran.push(note)
      return { outcome: 'done', output: note }
    },
  }
  service.registerAction('test-record', action)
  await f.action('create', {
    name: 'Registered',
    trigger: { kind: 'test-tick', every: 1_000 },
    condition: { kind: 'test-refuse' },
    action: { kind: 'test-record', note: 'first' },
  })
  await vi.advanceTimersByTimeAsync(1_200)
  await until(async () => (await only(f)).runs.length === 1)
  expect(asked).toEqual(['ask'])
  expect(ran).toEqual([])
  expect((await only(f)).runs[0].outcome).toBe('skipped')
  await vi.advanceTimersByTimeAsync(1_200)
  await until(async () => (await only(f)).runs.length === 2)
  expect(asked).toHaveLength(2)
  expect(ran).toEqual(['first'])
  expect((await only(f)).runs[1]).toMatchObject({ outcome: 'done', output: 'first' })
  expect((await f.list())[0].words).toEqual({
    trigger: 'on a test tick',
    condition: 'refuses once',
    action: 'records a fire',
  })
})

it('refuses an unknown kind before it writes a record, and a duplicate kind on registration', async () => {
  const f = await fixture()
  const action = { kind: 'wake', to: ['#1'] }
  await expect(
    f.action('create', { name: 'x', trigger: { kind: 'nope' }, action }),
  ).rejects.toThrow('Unknown trigger: nope')
  await expect(
    f.action('create', {
      name: 'x',
      trigger: { kind: 'schedule', every: '1h' },
      condition: { kind: 'nope' },
      action,
    }),
  ).rejects.toThrow('Unknown condition: nope')
  await expect(
    f.action('create', {
      name: 'x',
      trigger: { kind: 'schedule', every: '1h' },
      action: { kind: 'nope' },
    }),
  ).rejects.toThrow('Unknown action: nope')
  expect(await f.records()).toEqual([])
  const service = f.host.want(AutomationsApi)!
  const provider = {
    label: 'Twice',
    help: 'Registers twice.',
    fields: [],
    check: () => ({}),
    describe: () => 'twice',
  }
  service.registerTrigger('twice', provider)
  expect(() => service.registerTrigger('twice', provider)).toThrow(
    'Trigger twice is already registered',
  )
  // The ledger is untouched: the next record is still the first.
  expect(
    (
      (await f.action('create', {
        name: 'y',
        trigger: { kind: 'schedule', every: '1h' },
        action,
      })) as Automation
    ).id,
  ).toBe('A1')
})

it('never fires a record whose kind is not registered, and fires it once the kind registers', async () => {
  const f = await fixture()
  const service = f.host.want(AutomationsApi)!
  const provider: TriggerProvider = {
    label: 'Later',
    help: 'Registers after the record.',
    fields: [],
    check: () => ({}),
    describe: () => 'on a later tick',
    next: (_args, after) => after + 1_000,
  }
  const remove = service.registerTrigger('later', provider)
  const target = await scratch(f)
  await f.action('create', {
    name: 'Arrives later',
    trigger: { kind: 'later' },
    action: { kind: 'wake', to: [`#${target}`] },
  })
  remove()
  await vi.advanceTimersByTimeAsync(1_500)
  expect(await fired(f, target)).toEqual([])
  const listed = (await f.list())[0]
  expect(listed.words.trigger).toBe('later')
  expect(listed.missing).toBe('trigger later')
  service.registerTrigger('later', provider)
  await until(async () => (await fired(f, target)).length === 1)
  expect(await fired(f, target)).toHaveLength(1)
})

it('fires on the new provider after the registering extension removes its kind and registers it again', async () => {
  const f = await fixture()
  const service = f.host.want(AutomationsApi)!
  const target = await scratch(f)
  const tick = (words: string): TriggerProvider => ({
    label: `Tick ${words}`,
    help: `Fires a second later, as ${words}.`,
    fields: [],
    check: () => ({}),
    describe: () => `on ${words}`,
    next: (_args, after) => after + 1_000,
  })
  const remove = service.registerTrigger('switched', tick('A'))
  await f.action('create', {
    name: 'Switched',
    trigger: { kind: 'switched' },
    action: { kind: 'wake', to: [`#${target}`] },
  })
  // The registering extension closes: its kind is gone, so the due record does not fire.
  remove()
  await vi.advanceTimersByTimeAsync(2_000)
  expect(await fired(f, target)).toEqual([])
  expect((await f.list())[0]).toMatchObject({
    missing: 'trigger switched',
    words: { trigger: 'switched' },
  })
  // The registering extension loads again with a new provider: the record fires on it.
  service.registerTrigger('switched', tick('B'))
  await until(async () => (await fired(f, target)).length === 1)
  expect(await fired(f, target)).toHaveLength(1)
  expect((await f.list())[0].words.trigger).toBe('on B')
})

it('offers only the events of enabled extensions', async () => {
  const f = await fixture()
  const names = async () => {
    const kinds = (await f.action('kinds')) as {
      triggers: { kind: string; fields: { name: string; options?: { value: string }[] }[] }[]
    }
    const event = kinds.triggers.find((trigger) => trigger.kind === 'event')!
    return event.fields
      .find((field) => field.name === 'name')!
      .options!.map((option) => option.value)
  }
  expect(await names()).toEqual(['tester.happened', 'tester.other'])
  f.setExtensions([
    { name: 'tester', enabled: false, events: ['tester.happened', 'tester.other'] },
  ] as never)
  expect(await names()).toEqual([])
})

it('matches an event only when its filter agrees with the event data', async () => {
  const f = await fixture()
  const target = await scratch(f)
  await f.action('create', {
    name: 'Filtered',
    trigger: { kind: 'event', name: 'tester.happened', where: { result: 'passed' } },
    action: { kind: 'wake', to: [`#${target}`] },
  })
  await f.emit('tester.happened', { result: 'failed' })
  await until(f.settled)
  expect(await fired(f, target)).toEqual([])
  await f.emit('tester.happened', { result: 'passed' })
  await until(async () => (await fired(f, target)).length === 1)
  expect(await fired(f, target)).toHaveLength(1)
})

it('never lets an automation set itself off with an event of its own run', async () => {
  const f = await fixture()
  const other = await scratch(f)
  await f.action('create', {
    name: 'Own event',
    trigger: { kind: 'event', name: 'tester.happened' },
    action: { kind: 'conversation', prompt: 'HOLD' },
  })
  await vi.advanceTimersByTimeAsync(100)
  await f.action('run', { id: 'A1' })
  await until(() => f.held())
  const run = (await only(f)).runs.at(-1)!
  // An event about the conversation this run started never fires the run's own automation.
  await f.emit('tester.happened', { conversation: run.conversationId as number })
  await until(f.settled)
  expect((await only(f)).runs).toHaveLength(1)
  // An event about another conversation does.
  await f.emit('tester.happened', { conversation: other as number })
  await until(async () => (await only(f)).runs.length === 2)
  expect((await only(f)).runs).toHaveLength(2)
  f.release()
})

it('fires an event from a conversation owned by a task with no automation id', async () => {
  const f = await fixture()
  const target = await scratch(f)
  await f.action('create', {
    name: 'Any event',
    trigger: { kind: 'event', name: 'tester.happened' },
    action: { kind: 'wake', to: [`#${target}`] },
  })
  const child = await f.opened.harness.commit(async (tx) => {
    const anchor = await tx.createTask(NullAnchor, null, {
      ownership: { kind: 'conversation' },
      conversationId: f.opened.root.id,
    })
    return tx.createConversation({ ownership: { kind: 'task', taskId: anchor } })
  }, context)
  await f.emit('tester.happened', { conversation: child.id })
  await until(async () => (await only(f)).runs.length === 1)
  expect((await only(f)).runs[0]).toMatchObject({ outcome: 'done' })
})

it('pauses and deletes without ending a conversation action that is still going', async () => {
  const f = await fixture()
  await f.action('create', {
    name: 'Long run',
    trigger: { kind: 'schedule', every: '1h' },
    action: { kind: 'conversation', prompt: 'HOLD' },
  })
  await f.action('run', { id: 'A1' })
  await until(() => f.held())
  const run = (await only(f)).runs.at(-1)!
  await f.action('pause', { id: 'A1' })
  expect((await only(f)).enabled).toBe(false)
  expect((await only(f)).runs.at(-1)).toMatchObject({ outcome: 'running' })
  await f.action('delete', { id: 'A1' })
  expect(await f.records()).toEqual([])
  expect(await f.opened.harness.conversation(run.conversationId!, context)).toBeDefined()
  f.release()
})

it('keeps firing without a condition, seven times in an hour and more', async () => {
  const f = await fixture()
  const target = await scratch(f)
  await f.action('create', {
    name: 'No policy',
    trigger: { kind: 'schedule', every: '1s' },
    action: { kind: 'wake', to: [`#${target}`] },
  })
  for (let index = 0; index < 7; index++) await vi.advanceTimersByTimeAsync(1_100)
  await until(async () => (await fired(f, target)).length === 7)
  expect(await fired(f, target)).toHaveLength(7)
  expect(await only(f)).toMatchObject({ enabled: true })
  expect((await only(f)).runs.filter((run) => run.outcome === 'skipped')).toEqual([])
})

it('ignores a stored record of an older shape, and names it in one notice', async () => {
  const f = await fixture()
  const target = await scratch(f)
  await f.opened.harness.commit(async (tx) => {
    const ledger = await tx.doc(OldShape)
    ledger.next = 2
    ledger.automations.old = {
      id: 'old',
      name: 'Old shape',
      enabled: true,
      schedule: { kind: 'every', ms: 1000 },
      prompt: 'Old prompt',
      runs: [],
      fires: 0,
    }
  }, context)
  await f.action('create', {
    name: 'New shape',
    trigger: { kind: 'schedule', at: 'in 2s' },
    action: { kind: 'wake', to: [`#${target}`] },
  })
  // Both records are due when the server opens again: only the readable one fires, and the notice names the other.
  vi.setSystemTime(Date.now() + 60_000)
  await f.reopen()
  const notices = f.notices.filter((notice) => notice.includes('old'))
  expect(notices).toHaveLength(1)
  expect(notices[0]).toContain('older shape')
  const listed = await f.list()
  expect(listed.map((record) => record.id)).toEqual(['A2'])
  await until(async () => (await fired(f, target)).length === 1)
  await vi.advanceTimersByTimeAsync(5_000)
  expect(await fired(f, target)).toHaveLength(1)
  expect((await f.records()).find((record) => record.id === 'old')).toMatchObject({
    schedule: { kind: 'every', ms: 1000 },
  })
})
