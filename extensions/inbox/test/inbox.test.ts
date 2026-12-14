/**
 * The Inbox's server items: every server notice and every reported failed run becomes one item on conversation 1 until
 * the user dismisses it.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterAll, expect, it } from 'vitest'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { context } from '@ultimate/server/harness.ts'
import { emit } from '@ultimate/server/events.ts'
import { NoticeEvent } from '@ultimate/shared/events.ts'
import { RunFailed } from '@ultimate/ext/watchdog/api.ts'
import { temp, until } from '@ultimate/test/helpers.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { Open } from '../open.ts'

async function start() {
  const home = await temp('ultimate-inbox-')
  await mkdir(join(home, 'project/.ultimate'), { recursive: true })
  await mkdir(join(home, '.ultimate'), { recursive: true })
  // `web` needs a bundle and a listener, which this check does not read; `nope` is a name no extension has, so the
  // manager reports it while it loads, before storage opens.
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web', 'update'], enable: ['nope'] } }),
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
  const failed = (data: { conversation: number; title: string; error: string; at?: number }) =>
    server.harness.commit(
      (tx) => emit(tx, RunFailed, { step: 'model request', retried: false, at: 4_000, ...data }),
      context,
    )
  const dismiss = (key: string) =>
    server.extensions.invoke('inbox', 'dismiss', { key }, new AbortController().signal)
  const dismissAll = (keys: string[]) =>
    server.extensions.invoke('inbox', 'dismissAll', { keys }, new AbortController().signal)
  return { server, items, notice, failed, dismiss, dismissAll }
}

const inbox = await start()
afterAll(() => inbox.server.close())

const text = (message: string) => async () =>
  (await inbox.items()).filter((item) => item.text === message)

it('lists a manager notice raised while the extensions load, once', async () => {
  await until(async () => (await text('Unknown extension: nope')()).length === 1)
  expect((await text('Unknown extension: nope')())[0]).toMatchObject({
    kind: 'notice',
    extension: 'core',
  })
})

it('adds one item per notice, once per open text, and again after a dismissal', async () => {
  await inbox.notice('SSH key missing', 'secrets')
  await until(async () => (await text('SSH key missing')()).length === 1)
  expect((await text('SSH key missing')())[0]).toMatchObject({
    kind: 'notice',
    extension: 'secrets',
  })
  // The same text while its item is open is the same problem to read.
  await inbox.notice('SSH key missing', 'secrets')
  await inbox.notice('Another notice')
  await until(async () => (await text('Another notice')()).length === 1)
  await inbox.notice('Yet another notice')
  await until(async () => (await text('Yet another notice')()).length === 1)
  expect(await text('SSH key missing')()).toHaveLength(1)

  const [shown] = await text('SSH key missing')()
  await inbox.dismiss(shown.key)
  await until(async () => (await text('SSH key missing')()).length === 0)
  await inbox.notice('SSH key missing', 'secrets')
  await until(async () => (await text('SSH key missing')()).length === 1)
  const added = await text('SSH key missing')()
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

it('dismisses every notice and failed run at once', async () => {
  await inbox.notice('Disk full')
  await inbox.notice('Disk full of logs')
  await inbox.failed({ conversation: 9, title: 'Long task', error: 'invalid model configuration' })
  await until(async () => (await text('Disk full')()).length === 1)
  await until(async () =>
    (await inbox.items()).some((item) => item.kind === 'failure' && item.conversation === 9),
  )
  const shown = (await inbox.items()).map((item) => item.key)
  await inbox.dismissAll(shown)
  await until(async () => (await inbox.items()).length === 0)
  expect(await inbox.items()).toEqual([])
})

it('dismisses only the keys the list showed, and refuses a call without them', async () => {
  await inbox.notice('Disk space low')
  await until(async () => (await text('Disk space low')()).length === 1)
  const [shown] = await text('Disk space low')()
  // An alert raised after the list was read is not one of the keys the user saw.
  await inbox.notice('Disk space critical')
  await until(async () => (await text('Disk space critical')()).length === 1)
  await inbox.dismissAll([shown.key])
  await until(async () => (await text('Disk space low')()).length === 0)
  expect(await text('Disk space critical')()).toHaveLength(1)
  // An empty list removes nothing and is not an error; a call without a list is.
  const kept = (await inbox.items()).map((item) => item.key)
  await inbox.dismissAll([])
  expect((await inbox.items()).map((item) => item.key)).toEqual(kept)
  await expect(inbox.dismissAll('all' as never)).rejects.toThrow('Expected { keys }')
})

it('refuses a dismiss without a key, and leaves a key no item has alone', async () => {
  const at = new AbortController().signal
  await expect(inbox.server.extensions.invoke('inbox', 'dismiss', {}, at)).rejects.toThrow(
    'Expected { key }',
  )
  await expect(inbox.server.extensions.invoke('inbox', 'dismiss', null, at)).rejects.toThrow(
    'Expected { key }',
  )
  await inbox.notice('Landing history moved')
  await until(async () => (await text('Landing history moved')()).length === 1)
  const before = (await inbox.items()).map((item) => item.key)
  await inbox.dismiss('notice:no-such-event')
  expect((await inbox.items()).map((item) => item.key)).toEqual(before)
})

it('dismisses an item from the document', async () => {
  await inbox.notice('Landing failed')
  await until(async () => (await text('Landing failed')()).length === 1)
  const key = (await text('Landing failed')())[0].key
  await inbox.dismiss(key)
  await until(async () => (await text('Landing failed')()).length === 0)
  expect((await inbox.items()).some((item) => item.key === key)).toBe(false)
})
