import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, expect, it } from 'vitest'
import { fauxAssistantMessage, fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { Standing } from '@ultimate/ext/subagents/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { post, removeTemp, sourceCopy, temp } from '@ultimate/test/helpers.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'

type Server = Awaited<ReturnType<typeof extensionHarness>> & { url: string }
const servers: Server[] = []
const homes: string[] = []
afterAll(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
  for (const home of homes.splice(0)) await removeTemp(home)
})

/**
 * A private source copy so the test can remove and restore the provider between durable harness opens.
 */
async function fixture() {
  const home = await temp('ultimate-binding-')
  homes.push(home)
  const root = await sourceCopy(home)
  // The repository's coordinator overlay pins a Claude Code model no test can run.
  await rm(join(root, '.ultimate/agents/coordinator.md'))
  await mkdir(join(home, '.ultimate'), { recursive: true })
  await writeFile(
    join(root, '.ultimate/settings.json'),
    JSON.stringify({ summaryModel: 'unavailable/test' }),
  )
  const settings = join(home, '.ultimate/settings.json')
  // @ultimate's definition names web_search and web_fetch, which come with the default-off parallel.
  const enable = (disable: string[]) =>
    writeFile(
      settings,
      JSON.stringify({
        extensions: { enable: ['parallel'], disable: ['web', 'update', ...disable] },
      }),
    )
  await enable([])
  const open = async () => {
    const instance = await extensionHarness({
      ultimateRoot: root,
      projectRoot: root,
      home: join(home, 'state'),
      userHome: home,
      faux: fauxProvider({ models: [{ id: 'faux-1' }] }),
    })
    const server = Object.assign(instance, { url: await instance.web() })
    servers.push(server)
    const route: FauxResponseFactory = () => {
      server.host.faux!.appendResponses([route])
      return fauxAssistantMessage('Answered')
    }
    server.host.faux!.setResponses([route])
    return server
  }
  return { home, root, enable, open }
}

async function entries(server: Server, id: ConversationId) {
  return server.harness.commit(
    async (tx) => (await tx.scanEntries({ conversationId: id }, 1000)).items,
    context,
  )
}

it('adopts the old binding and restores the current conversation after disable and removal', async () => {
  const f = await fixture()
  const binding = async (server: Server) =>
    (await server.harness.snapshot(Standing, ROOT_CONVERSATION_ID, context))?.ultimate
  const openStanding = (server: Server) =>
    post(server, '/api/extensions/subagents/actions/standing', { args: { name: 'ultimate' } })

  const first = await f.open()
  expect(await binding(first)).toBeUndefined()
  const previous = await first.harness.commit(async (tx) => {
    const record = await tx.createConversation({ ownership: { kind: 'ownerless' } })
    ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = record.id
    return record.id
  }, context)
  await first.close()
  const upgraded = await f.open()
  expect(await binding(upgraded)).toBe(previous)
  await upgraded.close()

  await f.enable(['supercoordinator'])
  const disabled = await f.open()
  expect(await binding(disabled)).toBeUndefined()
  expect((await disabled.harness.conversation(previous, context))?.id).toBe(previous)
  expect((await openStanding(disabled)).status).not.toBe(200)
  await disabled.close()

  await f.enable([])
  const reenabled = await f.open()
  expect(await binding(reenabled)).toBeUndefined()
  expect((await openStanding(reenabled)).data.result).toBe(previous)
  const replacement = await post(reenabled, '/api/extensions/subagents/actions/replaceStanding', {
    args: { name: 'ultimate', expected: previous },
  })
  expect(replacement.status).toBe(200)
  const current = replacement.data.result as ConversationId
  expect(current).not.toBe(previous)
  const conversation = (await reenabled.harness.conversation(current, context))!
  await (
    await conversation.submit({ type: 'input', content: 'Keep this history' }, context)
  ).wait(context)
  await reenabled.close()

  const provider = join(f.root, 'extensions/supercoordinator')
  const removedPath = join(f.home, 'removed-provider')
  await rename(provider, removedPath)
  const removed = await f.open()
  expect(await binding(removed)).toBeUndefined()
  expect((await openStanding(removed)).status).not.toBe(200)
  expect(JSON.stringify(await entries(removed, current))).toContain('Keep this history')
  await removed.close()

  await rename(removedPath, provider)
  const restored = await f.open()
  expect(await binding(restored)).toBeUndefined()
  expect((await openStanding(restored)).data.result).toBe(current)
  expect(JSON.stringify(await entries(restored, current))).toContain('Keep this history')
})
