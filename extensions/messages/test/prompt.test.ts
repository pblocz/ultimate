/**
 * The prompt sections for notes: `messages` tells agents to leave a note with `agent_message {wake: false}`, and
 * `lineage` names none of `note`, `notify` or `compact`.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { afterAll, expect, it } from 'vitest'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { temp } from '@ultimate/test/helpers.ts'

type Server = Awaited<ReturnType<typeof extensionHarness>>
const servers: Server[] = []
afterAll(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

async function launch() {
  const home = await temp('ultimate-messages-prompt-')
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({
      summaryModel: 'unavailable/test',
      extensions: { disable: ['web', 'update'] },
    }),
  )
  const server = await extensionHarness(
    { ultimateRoot: resolve('.'), projectRoot, userHome: home, home: join(home, 'state') },
    (prepared) => prepared.faux!.setResponses([() => fauxAssistantMessage('ok')]),
  )
  servers.push(server)
  return server
}

/** One prompt section of `extension`, as conversation `id` sees it now. */
async function section(server: Server, extension: string, id: ConversationId) {
  const found = server.host.registry
    .snapshot()
    .extension(extension)!
    .sections!.find((candidate) => candidate.key === extension)!
  const agent = await (await server.harness.conversation(id, context))!.agent(context)
  return (
    (await found.render(
      { conversationId: id, agent } as Parameters<typeof found.render>[0],
      context,
    )) ?? ''
  )
}

it('tells agents to leave a note with agent_message {wake: false} in messages, and names none of note, notify or compact in lineage', async () => {
  const server = await launch()
  const messages = await section(server, 'messages', ROOT_CONVERSATION_ID)
  expect(messages).toContain('agent_message {to, text, wake: false}')
  expect(messages).toContain('leave a note without waking')
  const lineage = await section(server, 'lineage', ROOT_CONVERSATION_ID)
  expect(lineage).toMatch(/^Zoom out when you need to:/)
  expect(lineage).not.toMatch(/\b(note|notify|compact)\b/i)
})
