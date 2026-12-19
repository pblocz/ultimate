/**
 * The `startBranch` action's shape, read on the extension harness: where the branch forks, the title it is given, the
 * starter the `lineage.branch-starter` point names, and the start it refuses.
 *
 * `workspaces` is off in this file, so the start writes no checkout and runs no Git command: where a branch runs is
 * `extensions/workspaces/test/`, and a start that requires a worktree fails here for the reason that has no provider.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fauxAssistantMessage, fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import type { JsonValue } from '@earendil-works/chord/json'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId, EntryRecord } from '@earendil-works/pi-durable'
import { afterAll, expect, it } from 'vitest'
import { Branch } from '@ultimate/ext/lineage/api.ts'
import { userActions } from '../server.ts'
import { Started } from '@ultimate/ext/messages/api.ts'
import { Standing } from '@ultimate/ext/subagents/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'

type Server = Awaited<ReturnType<typeof extensionHarness>>
const beforeInputProbe = `import { defineExtension, GenerationTask, hook } from '@earendil-works/pi-durable'
export default function beforeInputProbe() {
  return defineExtension({
    name: 'before-input-probe',
    hooks: [
      hook(GenerationTask, {
        beforeInput: async () => ({
          entries: [{ kind: 'before-input-probe.note', data: {} }],
        }),
      }),
    ],
  })
}
`

type Image = { data: string; mimeType: string }
type Fixture = {
  opened: Server
  /** The action, as the browser calls it: a rejection is the action's own error. */
  call: (args: Record<string, unknown>, images?: Image[]) => Promise<{ id: number }>
}
const servers: Fixture[] = []
const homes: string[] = []
afterAll(async () => {
  await Promise.all(servers.splice(0).map((fixture) => fixture.opened.close()))
  for (const home of homes.splice(0)) await removeTemp(home)
})

/** The one harness of this file: a harness open is the heaviest fixture this extension's fast suite has. */
let shared: Promise<Fixture> | undefined
const fixture = () => (shared ??= openHarness())

/**
 * Open the extensions and the conversation backend over one durable home, without a Vite server. The settings name no
 * summary model, so a branch keeps the title it is given.
 */
async function openHarness(): Promise<Fixture> {
  const home = await temp('ultimate-start-branch-')
  homes.push(home)
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await mkdir(join(projectRoot, '.ultimate/extensions/before-input-probe'), { recursive: true })
  await writeFile(
    join(projectRoot, '.ultimate/extensions/before-input-probe/server.ts'),
    beforeInputProbe,
  )
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({
      // `web` needs a bundle and `update` the network; `workspaces` would isolate the branch, which these files do not
      // check, and would run Git.
      extensions: { disable: ['web', 'workspaces'] },
      summaryModel: 'unavailable/test',
      modelFamilies: {
        families: {
          'msg-limit': { model: 'faux/faux-msg' },
          'req-limit': { model: 'faux/faux-req' },
          'bytes-limit': { model: 'faux/faux-bytes' },
          'one-image': { model: 'faux/faux-one' },
        },
      },
    }),
  )
  const server = await extensionHarness(
    {
      ultimateRoot: resolve('.'),
      projectRoot,
      userHome: home,
      home: join(home, 'state'),
      faux: fauxProvider({
        models: [
          { id: 'faux-1' },
          { id: 'faux-msg', inputLimits: { images: { maxPerMessage: 2 } } },
          { id: 'faux-req', inputLimits: { images: { maxPerRequest: 2 } } },
          { id: 'faux-bytes', inputLimits: { maxRequestBytes: 100 } },
          { id: 'faux-one', inputLimits: { images: { maxPerMessage: 1 } } },
        ],
      }),
    },
    (prepared) => {
      const faux = prepared.faux!
      // Every run answers at once.
      const respond: FauxResponseFactory = () => {
        faux.appendResponses([respond])
        return fauxAssistantMessage('ok')
      }
      faux.setResponses([respond])
    },
  )
  const call = (args: Record<string, unknown>, images?: Image[]) =>
    server.extensions.invoke(
      'lineage',
      'startBranch',
      args as JsonValue,
      // The fixture stands in for the browser: an action that never aborts.
      new AbortController().signal,
      undefined,
      'ui',
      undefined,
      images,
    ) as Promise<{ id: number }>
  const openedFixture = { opened: server, call }
  servers.push(openedFixture)
  return openedFixture
}

/** How many conversations exist. */
const conversations = async (server: Server) =>
  server.harness
    .commit((tx) => tx.scanConversations({}, 1000), context)
    .then((page) => page.items.length)

const branchOf = (server: Server, id: number) =>
  server.harness.snapshot(Branch, id as ConversationId, context)

const titleOf = (server: Server, id: number) =>
  server.harness.commit(async (tx) => (await tx.doc(Metadata, id as ConversationId)).title, context)

const startedBy = (server: Server, id: number) =>
  server.harness.snapshot(Started, id as ConversationId, context).then((started) => started?.by)

/** The text of each user input `id` was given, oldest first. */
const inputs = (server: Server, id: number) =>
  server.harness
    .commit(
      (tx) => tx.scanEntries({ conversationId: id as ConversationId, order: 'ascending' }, 1000),
      context,
    )
    .then((page) =>
      page.items
        .filter((entry: EntryRecord) => entry.kind === 'pi.user')
        .map((entry) => textOf(entry.model?.[0]?.content)),
    )

const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')

const ownEntries = async (server: Server, id: number) => {
  const page = await server.harness.commit(
    (tx) => tx.scanEntries({ conversationId: id as ConversationId, order: 'ascending' }, 1000),
    context,
  )
  return page.items.filter((entry: EntryRecord) => entry.conversationId === id)
}
const firstUserContent = async (server: Server, id: number) =>
  (await ownEntries(server, id)).find((entry) => entry.kind === 'pi.user')?.model?.[0]?.content
const tiny = (n: number) => ({
  data: Buffer.from([n + 1]).toString('base64'),
  mimeType: 'image/png',
})

it('forks the conversation the call names as its starter, and the project root without one', async () => {
  const { opened, call } = await fixture()
  const other = (
    await opened.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id as number

  const named = await call({ text: 'For another chat', starter: other })
  expect((await branchOf(opened, named.id))?.branch?.from).toBe(other)
  expect((await branchOf(opened, named.id))?.branch?.intent).toBe('For another chat')

  const own = await call({ text: 'On its own' })
  expect((await branchOf(opened, own.id))?.branch?.from).toBe(ROOT_CONVERSATION_ID)

  // The request is the branch's first input, not a suggestion it reads later.
  for (const [id, text] of [
    [named.id, 'For another chat'],
    [own.id, 'On its own'],
  ] as const) {
    await (await opened.harness.conversation(id as ConversationId, context))!.waitForIdle(context)
    expect(await inputs(opened, id)).toEqual([text])
    expect(await firstUserContent(opened, id)).toBe(text)
  }
})

it('names the branch with the title it is given and the starter the point names', async () => {
  const { opened, call } = await fixture()
  // @ultimate's conversation, which the project opens on demand: the point reads the standing index.
  const standing = (await opened.extensions.invoke(
    'subagents',
    'standing',
    { name: 'ultimate' },
    new AbortController().signal,
  )) as number
  expect((await opened.harness.snapshot(Standing, ROOT_CONVERSATION_ID, context))?.ultimate).toBe(
    standing,
  )

  const { id } = await call({ text: 'Merge the upstream', title: 'repo · merge origin/main' })
  expect((await branchOf(opened, id))?.branch?.from).toBe(ROOT_CONVERSATION_ID)
  expect(await titleOf(opened, id)).toBe('repo · merge origin/main')
  expect(await startedBy(opened, id)).toBe(standing)
})

it('refuses a start that requires a worktree when no provider can make one, and starts no conversation', async () => {
  const { opened, call } = await fixture()
  const before = await conversations(opened)
  await expect(call({ text: 'Merge the upstream', isolated: true })).rejects.toThrow(
    'Worktree isolation is not available',
  )
  expect(await conversations(opened)).toBe(before)
})

it('refuses a title and an isolation flag that are not what they say, starting nothing', async () => {
  const { opened, call } = await fixture()
  const before = await conversations(opened)
  await expect(call({ text: 'Merge the upstream', title: 5 })).rejects.toThrow(
    'Expected title to be a name',
  )
  await expect(call({ text: 'Merge the upstream', title: '' })).rejects.toThrow(
    'Expected title to be a name',
  )
  await expect(call({ text: 'Merge the upstream', isolated: 'yes' })).rejects.toThrow(
    'Expected isolated to be true or false',
  )
  expect(await conversations(opened)).toBe(before)
})

it('stores resolved images with the prompt as the branch’s first input', async () => {
  const { opened, call } = await fixture()
  const image = tiny(0)
  const branch = await call({ text: 'Look here' }, [image])
  await (await opened.harness.conversation(branch.id as ConversationId, context))!.waitForIdle(
    context,
  )
  expect(await firstUserContent(opened, branch.id)).toEqual([
    { type: 'text', text: 'Look here' },
    { type: 'image', ...image },
  ])
  const own = await ownEntries(opened, branch.id)
  const probe = own.findIndex((entry) => entry.kind === 'before-input-probe.note')
  expect(probe).toBeGreaterThanOrEqual(0)
  expect(probe).toBeLessThan(own.findIndex((entry) => entry.kind === 'pi.user'))
  const admitted = await opened.harness.commit(
    (tx) => tx.submissionByRequest(branch.id as ConversationId, 'lineage:prompt'),
    context,
  )
  expect(admitted).toMatchObject({ type: 'input' })
})

const branchLimits = [
  {
    name: 'maxPerMessage',
    family: 'msg-limit',
    error: 'faux/faux-msg accepts at most 2 images per message (maxPerMessage)',
  },
  {
    name: 'maxPerRequest',
    family: 'req-limit',
    error: 'faux/faux-req accepts at most 2 images in one request (maxPerRequest)',
  },
  {
    name: 'maxRequestBytes',
    family: 'bytes-limit',
    error: 'faux/faux-bytes accepts images up to 100 bytes (maxRequestBytes)',
  },
]
for (const { name, family, error } of branchLimits)
  it(`refuses a branch start with images over the branch model ${name} and creates no branch`, async () => {
    const { opened, call } = await fixture()
    const before = await conversations(opened)
    const images = [tiny(0), tiny(1), tiny(2)]
    await expect(call({ text: 'Look here', family }, images)).rejects.toThrow(error)
    expect(await conversations(opened)).toBe(before)
  })

it('checks the branch model rather than the source conversation model for image limits', async () => {
  const { opened, call } = await fixture()
  const source = (
    await opened.harness.createConversation(
      {
        ownership: { kind: 'ownerless' },
        agent: { model: { provider: 'faux', modelId: 'faux-1' } },
      },
      context,
    )
  ).id as number
  const before = await conversations(opened)
  await expect(
    call({ text: 'Look here', starter: source, family: 'one-image' }, [tiny(0), tiny(1)]),
  ).rejects.toThrow('faux/faux-one accepts at most 1 images per message (maxPerMessage)')
  expect(await conversations(opened)).toBe(before)
})

it('refuses a branch start with images and no text and creates no branch', async () => {
  const { opened, call } = await fixture()
  const before = await conversations(opened)
  await expect(call({ text: '' }, [tiny(0)])).rejects.toThrow('Write what the branch should do')
  expect(await conversations(opened)).toBe(before)
})

it('offers the start to the user alone: agents have the `branch` tool', () => {
  expect(userActions).toEqual(['startBranch'])
})
