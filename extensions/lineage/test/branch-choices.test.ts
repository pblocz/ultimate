/**
 * The choices a start resolves before it forks, over the extension harness: what a branch would run on, the folders it
 * can start in, and the calls it refuses without creating a conversation.
 */
import { mkdir, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ConversationId } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { temp } from '@ultimate/test/helpers.ts'
import { fixture, subagentOf } from './lineage-fixture.ts'
import type { Server } from './lineage-fixture.ts'

/** A family that is not the default, on the model the faux provider serves. */
const families = { modelFamilies: { families: { lead: { model: 'faux/faux-1' } } } }
/** The faux model this file reasons on, so a thinking level is one the model supports. */
const models = [{ id: 'faux-1', reasoning: true }]

const conversations = (server: Server) =>
  server.harness
    .commit((tx) => tx.scanConversations({}, 100), context)
    .then((page) => page.items.length)

it('answers what a branch started with a family and a thinking level would run on', async () => {
  const { server } = await fixture({ userSettings: families, models })
  const { result, error } = await server.call('lineage', 'branchDefaults', {
    family: 'lead',
    thinkingLevel: 'high',
  })
  expect(error).toBeUndefined()
  expect(result).toEqual({
    family: 'lead',
    model: { provider: 'faux', modelId: 'faux-1' },
    thinkingLevel: 'high',
  })
})

it('runs the branch on the thinking level the action asked for', async () => {
  const { server } = await fixture({ userSettings: families, models })
  // A level the default does not use, so a start that drops it cannot pass for one that keeps it.
  const { result } = await server.call('lineage', 'startBranch', {
    text: 'Work it',
    family: 'lead',
    thinkingLevel: 'low',
  })
  const id = (result as { id: ConversationId }).id
  const agent = await (await server.harness.conversation(id, context))!.agent(context)
  expect(agent.thinkingLevel).toBe('low')
  expect(agent.model).toEqual({ provider: 'faux', modelId: 'faux-1' })
})

it('lists the project root first, then each existing folder the setting names', async () => {
  // The folders a branch can start in are read when the list is asked for, so they can exist before the harness opens.
  const home = await temp('ultimate-branch-folders-')
  const projectRoot = join(home, 'project')
  const outside = join(home, 'outside')
  await mkdir(join(projectRoot, 'one'), { recursive: true })
  await mkdir(outside)
  const { server } = await fixture({
    home,
    // One folder inside the project, one outside it, and one that does not exist.
    settings: { folders: { one: {}, [outside]: {}, missing: {} } },
  })
  const root = await realpath(projectRoot)
  const { result, error } = await server.call('lineage', 'branchFolders', null)
  expect(error).toBeUndefined()
  expect(result).toEqual([
    { path: root, name: 'Project root' },
    { path: join(root, 'one'), name: 'one' },
    { path: await realpath(outside), name: await realpath(outside) },
  ])
})

it('refuses a folder it cannot find, and starts nothing', async () => {
  const { server } = await fixture()
  const before = await conversations(server)
  const missing = await server.call('lineage', 'startBranch', { text: 'Work', path: 'nowhere' })
  expect(missing.error).toBe('No folder at nowhere')
  expect(await conversations(server)).toBe(before)
})

it('refuses a folder outside the project that the setting does not list, and starts nothing', async () => {
  const { server } = await fixture()
  const before = await conversations(server)
  // A folder beside the project, which its `folders` setting does not name.
  await mkdir(join(server.host.userHome, 'outside'))
  const outside = join(server.host.userHome, 'outside')
  const { error } = await server.call('lineage', 'startBranch', { text: 'Work', path: outside })
  expect(error).toBe(`${outside} is outside the project; list it in the project's folders setting`)
  expect(await conversations(server)).toBe(before)
})

it('refuses an unknown branch setting before the fork, and starts nothing', async () => {
  const { server } = await fixture()
  const before = await conversations(server)
  const { error } = await server.call('lineage', 'startBranch', {
    text: 'Work',
    settings: { tsak: 'ULT-1' },
  })
  expect(error).toBe('Unknown branch setting: tsak')
  expect(await conversations(server)).toBe(before)
})

it('refuses a starter that is a subagent or no conversation, and starts nothing', async () => {
  const { server } = await fixture()
  const held = await subagentOf(server)
  const before = await conversations(server)
  const refused = await server.call('lineage', 'startBranch', { text: 'Work', starter: held })
  expect(refused.error).toBe(`#${held} is a subagent and cannot start a branch`)
  const missing = await server.call('lineage', 'startBranch', { text: 'Work', starter: 999 })
  expect(missing.error).toBe('No conversation #999')
  expect(await conversations(server)).toBe(before)
})
