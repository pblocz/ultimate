/**
 * What one landing of another conversation asks of `memory` and `lineage`: its note as a delivery task of conversation 1
 * when lineage is enabled, and one memory update with the submission, the submitter, its `at` and the note's text.
 * A fake host records the service calls and a fake transaction records the task, so this checks the call itself,
 * without a harness.
 */
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { Tx } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { LineageApi } from '@ultimate/ext/lineage/api.ts'
import { MemoryApi } from '@ultimate/ext/memory/api.ts'
import type { LandedData } from '@ultimate/ext/workspaces/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { landingNotes } from '../landings.ts'

/** One landing of the lander's queue, as `workspaces.landed` carries it. */
const landing = (conversationId: number): LandedData => ({
  submission: 's1',
  conversationId,
  at: 3,
  sha: 'abcdef0123',
  base: '0123456789',
  target: 'main',
  lander: 2,
  divergence: 'None',
  title: 'Land me',
  feature: 'Landing',
  commits: [{ sha: 'abcdef0', subject: 'feat: land me' }],
  commitCount: 2,
  paths: ['landed.txt'],
})
const text =
  'Landed abcdef0 on main from #7/3 Land me (Landing):\nDiverged: None\nfeat: land me\nand 1 more\nChanged: landed.txt'

/** A host whose `want` answers the given providers, and a transaction that records the tasks it creates. */
function fake(services: { lineage?: boolean; memory?: boolean } = { lineage: true, memory: true }) {
  const wants: string[] = []
  const calls: { token: string; method: string; args: unknown[] }[] = []
  const tasks: { name: string; input: unknown; options: unknown }[] = []
  const service = (token: string) =>
    new Proxy(
      {},
      {
        get:
          (_target, method) =>
          async (...args: unknown[]) => {
            calls.push({ token, method: String(method), args })
            return 1
          },
      },
    )
  const lineage = service('lineage')
  const memory = service('memory')
  const host = {
    want: (api: { name: string }) => {
      wants.push(api.name)
      if (services.lineage && api === LineageApi) return lineage
      if (services.memory && api === MemoryApi) return memory
      return undefined
    },
  }
  const tx = {
    createTask: async (
      definition: { definition: { name: string } },
      input: unknown,
      options: unknown,
    ) => {
      tasks.push({ name: definition.definition.name, input, options })
      return 7
    },
  }
  return { host, tx, wants, calls, tasks }
}

it('asks memory for the memory update of the landing and schedules its note once', async () => {
  const { host, tx, wants, calls, tasks } = fake()
  const { note } = landingNotes(host as unknown as ExtensionHost)
  await note(tx as unknown as Tx, landing(7))
  expect(wants).toContain(MemoryApi.name)
  expect(calls).toHaveLength(1)
  expect(calls[0].token).toBe('memory')
  expect(calls[0].method).toBe('landingMemory')
  // The caller's own transaction carries the task, so the event and the task commit together.
  expect(calls[0].args).toEqual([{ submission: 's1', from: 7, at: 3, note: text }, tx])
  expect(tasks).toEqual([
    {
      name: 'workspaces.landing-note',
      input: {
        to: ROOT_CONVERSATION_ID,
        text,
        source: {
          from: 7,
          source: 'lander',
          requestId: 'lander-root:s1',
          data: {
            at: 3,
            divergence: 'None',
            sha: 'abcdef0123',
            base: '0123456789',
            target: 'main',
            commits: [{ sha: 'abcdef0', subject: 'feat: land me' }],
            paths: ['landed.txt'],
            title: 'Land me',
            more: 1,
            lander: 2,
            feature: 'Landing',
          },
        },
        submission: 's1',
      },
      options: {
        conversationId: ROOT_CONVERSATION_ID,
        ownership: { kind: 'conversation' },
        background: true,
      },
    },
  ])
})

it('asks memory for the memory update without lineage, and writes no note task', async () => {
  const { host, tx, calls, tasks } = fake({ memory: true })
  const { note } = landingNotes(host as unknown as ExtensionHost)
  await note(tx as unknown as Tx, landing(7))
  expect(calls).toHaveLength(1)
  expect(calls[0]).toMatchObject({ token: 'memory', method: 'landingMemory' })
  expect(calls[0].args).toEqual([{ submission: 's1', from: 7, at: 3, note: text }, tx])
  expect(tasks).toEqual([])
})

it('asks nothing when neither provider is enabled, and nothing for conversation 1’s own landing', async () => {
  const absent = fake({})
  await landingNotes(absent.host as unknown as ExtensionHost).note(
    absent.tx as unknown as Tx,
    landing(7),
  )
  expect(absent.calls).toEqual([])
  expect(absent.tasks).toEqual([])

  const keeper = fake()
  await landingNotes(keeper.host as unknown as ExtensionHost).note(
    keeper.tx as unknown as Tx,
    landing(ROOT_CONVERSATION_ID),
  )
  expect(keeper.calls).toEqual([])
  expect(keeper.tasks).toEqual([])
})
