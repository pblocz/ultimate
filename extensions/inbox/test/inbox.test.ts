/**
 * The Inbox's server items: every server notice and every reported failed run becomes one item on conversation 1 until
 * the user dismisses it.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterAll, expect, it } from 'vitest'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import { emit, EventLog } from '@ultimate/server/events.ts'
import { NoticeEvent } from '@ultimate/shared/events.ts'
import { RunFailed } from '@ultimate/ext/watchdog/api.ts'
import { temp, until } from '@ultimate/test/helpers.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { Open } from '../open.ts'

async function start() {
  const home = await temp('ultimate-inbox-')
  await mkdir(join(home, 'project/.ultimate'), { recursive: true })
  await mkdir(join(home, '.ultimate'), { recursive: true })
  // The web extension needs a bundle and a listener, which this check does not read.
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web', 'update'] } }),
  )
  const server = await extensionHarness({
    ultimateRoot: resolve('.'),
    projectRoot: join(home, 'project'),
    home: join(home, 'state'),
    userHome: home,
  })
  const items = async () =>
    (await server.harness.snapshot(Open, ROOT_CONVERSATION_ID, context))?.items ?? []
  const notice = (message: string, extension = 'core') =>
    server.harness.commit(
      (tx) => emit(tx, NoticeEvent, { extension, message, level: 'warning' }),
      context,
    )
  const failed = (data: {
    conversation: number
    title: string
    error: string
    step?: string
    at?: number
  }) =>
    server.harness.commit(
      (tx) =>
        emit(tx, RunFailed, { step: 'model request', retried: false, at: 4_000, ...data }),
      context,
    )
  const dismiss = (key: string) =>
    server.extensions.invoke('inbox', 'dismiss', { key }, new AbortController().signal)
  // The reactor reads the log from the moment it starts: wait for its cursor, so an event here is one it handles.
  const cursor = async () =>
    (await server.harness.snapshot(EventLog, ROOT_CONVERSATION_ID, context))?.cursors[
      'inbox/items'
    ]
  await until(async () => (await cursor()) !== undefined)
  return { server, items, notice, failed, dismiss }
}

const inbox = await start()
afterAll(() => inbox.server.close())

it('adds one item per notice, once per open text, and again after a dismissal', async () => {
  expect((await inbox.items()).filter((item) => item.text === 'SSH key missing')).toEqual([])
  await inbox.notice('SSH key missing', 'secrets')
  await until(async () => (await inbox.items()).length === 1)
  expect((await inbox.items())[0]).toMatchObject({
    kind: 'notice',
    extension: 'secrets',
    text: 'SSH key missing',
  })
  // The same text while its item is open is the same problem to read.
  await inbox.notice('SSH key missing', 'secrets')
  await inbox.notice('Another notice')
  await until(async () => (await inbox.items()).length === 2)
  expect((await inbox.items()).map((item) => item.text).toSorted()).toEqual([
    'Another notice',
    'SSH key missing',
  ])

  const [shown] = (await inbox.items()).filter((item) => item.text === 'SSH key missing')
  await inbox.dismiss(shown.key)
  await until(async () => (await inbox.items()).length === 1)
  await inbox.notice('SSH key missing', 'secrets')
  await until(async () => (await inbox.items()).length === 2)
  const added = (await inbox.items()).filter((item) => item.text === 'SSH key missing')
  expect(added).toHaveLength(1)
  expect(added[0].key).not.toBe(shown.key)
})

it('adds the reported failed run with its branch, error and conversation', async () => {
  await inbox.failed({
    conversation: 7,
    title: 'Refine ULT-108',
    error: '429 rate limit reached for model claude-opus-5-5',
  })
  await until(async () =>
    (await inbox.items()).some((item) => item.kind === 'failure' && item.conversation === 7),
  )
  expect((await inbox.items()).find((item) => item.kind === 'failure')).toMatchObject({
    kind: 'failure',
    conversation: 7,
    text: 'Refine ULT-108 failed',
    error: '429 rate limit reached for model claude-opus-5-5',
  })
})

it('dismisses an item from the document', async () => {
  await inbox.notice('Landing failed')
  const dismissed = async () =>
    (await inbox.items()).find((item) => item.text === 'Landing failed')
  await until(async () => (await dismissed()) !== undefined)
  const key = (await dismissed())!.key
  await inbox.dismiss(key)
  await until(async () => (await dismissed()) === undefined)
  expect((await inbox.items()).some((item) => item.key === key)).toBe(false)
})
