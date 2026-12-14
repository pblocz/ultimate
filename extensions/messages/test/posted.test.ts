/**
 * The posted point: `messages` tells the extension that fills it about each message it admits, with its id, except a
 * card no agent asked for, such as the watchdog's stale check.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { JsonValue } from '@earendil-works/chord/json'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { BACKGROUND_CONTEXT as context } from '@earendil-works/chord/context'
import type { ConversationId } from '@earendil-works/pi-durable'
import { afterAll, expect, it } from 'vitest'
import { Messages } from '@ultimate/ext/messages/api.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'

type Server = Awaited<ReturnType<typeof extensionHarness>>
const servers: Server[] = []
const homes: string[] = []
afterAll(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
  for (const home of homes.splice(0)) await removeTemp(home)
})

/** A project extension that fills the posted point and posts, answers and dismisses messages for these files. */
const probe = `import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { Messages, MessagesApi, MessagesPosted } from ${JSON.stringify(resolve('extensions/messages/api.ts'))}

const seen = []
export default function postedProbe(host) {
  host.implement(MessagesPosted, {
    posted: async (_tx, message, options) => {
      seen.push({
        id: message.id,
        from: message.from,
        to: message.to,
        reply: message.reply,
        ...(options.answerId === undefined ? {} : { answerId: options.answerId }),
        ...(options.dismiss === undefined ? {} : { dismiss: options.dismiss }),
      })
    },
  })
  return { name: 'posted-probe' }
}
export const actions = {
  seen: async () => seen,
  /** A question to the user from conversation \`from\`, which owes an answer. */
  ask: async (args, { host }) =>
    host.need(MessagesApi).dispatch(
      args.from,
      { to: 'user', text: args.text, reply: true },
      BACKGROUND_CONTEXT,
    ),
  answer: async (args, { host }) =>
    host.need(MessagesApi).answer(args.messageId, args.text, BACKGROUND_CONTEXT),
  dismiss: async (args, { host }) =>
    host.need(MessagesApi).dismiss(args.messageId, BACKGROUND_CONTEXT),
  /** A card no agent asked for, as the watchdog posts one, and the user's answer to it. */
  system: async (args, { host }) => {
    const card = await host.harness().commit(async (tx) => {
      const message = await host.need(MessagesApi).append(tx, {
        from: args.from,
        to: 'user',
        text: 'Conclude #1 Untitled?',
        reply: true,
        state: 'delivered',
        questions: [{ kind: 'confirm', ref: '1', text: 'Conclude #1 Untitled?' }],
      })
      const log = await tx.doc(Messages, 1)
      log.messages.find((item) => item.id === message.id).parked = {
        task: 999999,
        signalKey: String(message.id),
        deadline: Number.MAX_SAFE_INTEGER,
        system: true,
      }
      return message.id
    }, BACKGROUND_CONTEXT)
    await host.need(MessagesApi).answer(card, 'Yes', BACKGROUND_CONTEXT)
    return card
  },
}
`

/** An extension harness whose project fills the posted point with `posted-probe`. */
async function fixture() {
  const home = await temp('ultimate-messages-posted-')
  homes.push(home)
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate/extensions/posted-probe'), { recursive: true })
  await writeFile(join(projectRoot, '.ultimate/extensions/posted-probe/server.ts'), probe)
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({
      // `web` needs a bundle and `update` the network: neither is a subject of this file.
      extensions: { disable: ['web', 'update'] },
      summaryModel: 'unavailable/test',
    }),
  )
  const server = await extensionHarness(
    { ultimateRoot: resolve('.'), projectRoot, userHome: home, home: join(home, 'state') },
    (prepared) => prepared.faux!.setResponses([() => fauxAssistantMessage('ok')]),
  )
  servers.push(server)
  const call = (action: string, args: Record<string, unknown> = {}) =>
    server.extensions.invoke(
      'posted-probe',
      action,
      args as JsonValue,
      new AbortController().signal,
    ) as Promise<never>
  /** A second conversation of the project, which asks the user its questions. */
  const conversation = async () =>
    (await server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)).id
  return { server, call, conversation }
}

const askedOf = (server: Server) =>
  server.harness
    .snapshot(Messages, 1 as ConversationId, context)
    .then((log) => log!.messages.filter((message) => message.to === 'user'))

it('tells the posting extension about a question, its answer and a dismissal, with the message id', async () => {
  const { server, call, conversation } = await fixture()
  const from = await conversation()
  const asked = (await call('ask', { from, text: 'Which path?' })) as number
  const other = (await call('ask', { from, text: 'And the name?' })) as number
  const answer = (await call('answer', { messageId: asked, text: 'The short one' })) as number
  const dismissal = (await call('dismiss', { messageId: other })) as number
  expect(await call('seen')).toEqual([
    { id: asked, from, to: 'user', reply: true },
    { id: other, from, to: 'user', reply: true },
    { id: answer, from: 'user', to: from, reply: true, answerId: asked },
    { id: dismissal, from: 'user', to: from, reply: false, answerId: other, dismiss: true },
  ])
  // Each fact names the message the log holds.
  expect((await askedOf(server)).map((message) => message.id)).toEqual([asked, other])
})

it('tells nobody about a card no agent asked for', async () => {
  const { server, call, conversation } = await fixture()
  const card = (await call('system', { from: await conversation() })) as number
  expect(card).toBeGreaterThan(0)
  // The card was no posted message, and its answer closes a card no agent asked for: the point hears neither.
  expect(await call('seen')).toEqual([])
  expect((await askedOf(server)).map((message) => message.state)).toEqual(['answered'])
})
