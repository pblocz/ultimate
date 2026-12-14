/**
 * A retried start, over the extension harness: it names the branch it made and where that branch runs, from the record
 * of the forking commit, without asking the checkout.
 */
import { resolve } from 'node:path'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ConversationId } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { Branch } from '../api.ts'
import { fixture, toolApi, toolOf, textOf } from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

/**
 * A project extension that stands in for the checkout provider: it counts the branches it is asked to isolate, and
 * keeps one in the shared folder with a reason as a provider with no repository does.
 */
const isolationProbe = `import { PersonaApplication, sharedFolderNote } from ${JSON.stringify(resolve('shared/persona-application.ts'))}
import { defineExtension } from '@earendil-works/pi-durable'

const calls = []
let keeping = 'isolated'
export default function isolationProbe(host) {
  host.implement(PersonaApplication, {
    accepts: (requirement) => requirement === 'worktree',
    apply: async (_tx, id, input) => {
      // A second application for the same branch would be a start that forked again.
      if (calls.some((call) => call.id === id)) throw new Error('Isolation applied twice')
      calls.push({ id, cwd: input.cwd, requirement: input.requirement })
      return keeping === 'shared' ? sharedFolderNote('No repository here') : undefined
    },
  })
  return defineExtension({ name: 'isolation-probe' })
}
export const actions = {
  calls: async () => calls,
  keep: async (args) => {
    keeping = args.keeping
    return keeping
  },
}
`

/** The settings these files share: one checkout provider, the test's own, and no summary model. */
const settings = { extensions: { disable: ['workspaces'] }, summaryModel: 'unavailable/test' }

const branchOf = (server: Server, id: number) =>
  server.harness.snapshot(Branch, id as ConversationId, context)

const calls = (server: Server) =>
  server.call('isolation-probe', 'calls', {}) as Promise<{ result: { id: number }[] }>

/** The branches the project holds, by the intent their document records. */
const branches = async (server: Server) => {
  const page = await server.harness.commit((tx) => tx.scanConversations({}, 100), context)
  const found = []
  for (const conversation of page.items)
    if ((await branchOf(server, conversation.id))?.branch?.intent === 'Work it')
      found.push(conversation.id)
  return found
}

/** The branch a result text names, and the mode it names for it. */
const named = (text: string) => ({
  id: Number(/#(\d+)/.exec(text)![1]),
  mode: /started (in [^;]+);/.exec(text)?.[1],
})

it('names the same branch and mode on a retry, and asks the provider once', async () => {
  const { server } = await fixture({ settings, probes: { 'isolation-probe': isolationProbe } })
  const source = (
    await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id
  await server.harness.commit(
    (tx) => tx.appendEntry(source, { kind: 'test.point', data: {} }),
    context,
  )
  const tool = toolOf(server, 'lineage', 'branch')
  const { api, release } = await toolApi(server, source, 'call-7')
  const first = await tool.execute({ prompt: 'Work it', isolated: true }, api, context)
  // The call is retried with the receipt of its first run already committed.
  const second = await tool.execute({ prompt: 'Work it', isolated: true }, api, context)
  release()
  const one = named(textOf((first as { output?: unknown }).output))
  const two = named(textOf((second as { output?: unknown }).output))
  expect(one.mode).toBe('in a worktree')
  expect(two).toEqual(one)
  expect((await branchOf(server, one.id))?.branch?.mode).toEqual({ isolated: true })
  // One branch, and one application of the isolation: the retry read the record.
  expect((await calls(server)).result.filter((call) => call.id === one.id)).toHaveLength(1)
  expect(await branches(server)).toHaveLength(1)
})

it('names the shared folder and its reason on a retry, as its first run did', async () => {
  const { server } = await fixture({ settings, probes: { 'isolation-probe': isolationProbe } })
  await server.call('isolation-probe', 'keep', { keeping: 'shared' })
  const source = (
    await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id
  await server.harness.commit(
    (tx) => tx.appendEntry(source, { kind: 'test.point', data: {} }),
    context,
  )
  const tool = toolOf(server, 'lineage', 'branch')
  const { api, release } = await toolApi(server, source, 'call-9')
  const first = await tool.execute({ prompt: 'Work it', isolated: true }, api, context)
  const second = await tool.execute({ prompt: 'Work it', isolated: true }, api, context)
  release()
  const one = named(textOf((first as { output?: unknown }).output))
  expect(one.mode).toBe('in the shared folder: No repository here')
  expect(named(textOf((second as { output?: unknown }).output as never))).toEqual(one)
  expect((await branchOf(server, one.id))?.branch?.mode).toEqual({
    isolated: false,
    reason: 'No repository here',
  })
  expect((await calls(server)).result.filter((call) => call.id === one.id)).toHaveLength(1)
})

it('names the branch and no mode for a branch whose record holds no isolation outcome', async () => {
  const { server } = await fixture({ settings, probes: { 'isolation-probe': isolationProbe } })
  const source = (
    await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id
  await server.harness.commit(
    (tx) => tx.appendEntry(source, { kind: 'test.point', data: {} }),
    context,
  )
  const tool = toolOf(server, 'lineage', 'branch')
  const { api, release } = await toolApi(server, source, 'call-11')
  const first = await tool.execute({ prompt: 'Work it', isolated: true }, api, context)
  const id = named(textOf((first as { output?: unknown }).output)).id
  // A branch forked before lineage recorded where it runs: its document has no outcome.
  await server.harness.commit(async (tx) => {
    const state = (await tx.doc(Branch, id as ConversationId)).branch!
    delete state.mode
  }, context)
  const retried = await tool.execute({ prompt: 'Work it', isolated: true }, api, context)
  release()
  const text = textOf((retried as { output?: unknown }).output)
  expect(text).toMatch(new RegExp(`^Branch #${id} started; message \\d+ sent\\.$`))
})
