import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, expect, it } from 'vitest'
import { fauxAssistantMessage, fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { Roots } from '@ultimate/ext/lineage/api.ts'
import { Started } from '@ultimate/ext/messages/api.ts'
import { Standing } from '@ultimate/ext/subagents/api.ts'
import { context } from '@ultimate/server/harness.ts'
import {
  fauxServer,
  post,
  removeTemp,
  seedTally,
  sourceCopy,
  temp,
} from '@ultimate/test/helpers.ts'

const servers: Awaited<ReturnType<typeof fauxServer>>[] = []
const homes: string[] = []
afterAll(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
  for (const home of homes.splice(0)) await removeTemp(home)
})

it('links a branch started with no starter to the bound @ultimate conversation, and opens none', async () => {
  const home = await temp('ultimate-branch-starter-')
  homes.push(home)
  const root = await sourceCopy(home)
  // The repository's coordinator overlay pins a Claude Code model no test can run.
  await rm(join(root, '.ultimate/agents/coordinator.md'))
  await writeFile(
    join(root, '.ultimate/settings.json'),
    JSON.stringify({ summaryModel: 'unavailable/test' }),
  )
  await mkdir(join(home, '.ultimate'), { recursive: true })
  // @ultimate's definition names web_search and web_fetch, which come with the default-off parallel.
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { enable: ['parallel'] } }),
  )
  const server = await fauxServer({
    ultimateRoot: root,
    home: join(home, 'state'),
    userHome: home,
    faux: fauxProvider({ models: [{ id: 'faux-1' }] }),
  })
  servers.push(server)
  const route: FauxResponseFactory = () => {
    server.host.faux!.appendResponses([route])
    return fauxAssistantMessage('Answered')
  }
  server.host.faux!.setResponses([route])
  await seedTally(server.harness)
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Roots, ROOT_CONVERSATION_ID)).roots = [ROOT_CONVERSATION_ID]
  }, context)
  const start = async (text: string) => {
    const started = await post(server, '/api/extensions/coding-workflow/actions/startBranch', {
      args: { text },
    })
    expect(started.data.error).toBeUndefined()
    return started.data.result.id as ConversationId
  }
  const startedBy = async (id: ConversationId) =>
    (await server.harness.snapshot(Started, id, context))?.by
  const count = async () =>
    (await server.harness.commit((tx) => tx.scanConversations({}, 1000), context)).items.length

  // No bound conversation: the branch has no starter, and @ultimate's conversation is not opened for it.
  const before = await count()
  const lone = await start('Before @ultimate')
  expect(await startedBy(lone)).toBeUndefined()
  expect((await server.harness.snapshot(Standing, ROOT_CONVERSATION_ID, context))?.ultimate).toBe(
    undefined,
  )
  expect(await count()).toBe(before + 1)

  const opened = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  const bound = opened.data.result as number
  expect(await startedBy(await start('After @ultimate'))).toBe(bound)
})
