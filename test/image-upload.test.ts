import { chmod, mkdir, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { Message, ModelInputLimits } from '@earendil-works/pi-ai'
import { fauxAssistantMessage, fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { configure } from '@earendil-works/pi-durable'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { afterEach, expect, it, vi } from 'vitest'
import { context } from '../server/harness.ts'
import { maxImageBytes } from '../shared/protocol.ts'
import { extensionHarness } from './extension-harness.ts'
import { removeTemp, temp } from './helpers.ts'

const cleanups: (() => Promise<void>)[] = []
const probe = `export default { name: 'probe' }
let calls = 0
export const actions = {
  echo: (_args, ctx) => {
    calls++
    return { present: 'images' in ctx, ...(ctx.images === undefined ? {} : { images: ctx.images }) }
  },
  fail: () => {
    calls++
    throw new Error('Probe action failed')
  },
  count: () => calls,
}
`
const textBlocks = (entry: EntryRecord | undefined) =>
  ((entry?.model?.[0]?.content as { type: string; text?: string }[] | undefined) ?? []).filter(
    (block) => block.type === 'text',
  )
afterEach(async () => {
  for (const close of cleanups.splice(0).toReversed()) await close()
})

async function open(
  options: { inputLimits?: ModelInputLimits; now?: () => number } = {},
  reuse?: { home: string; projectRoot: string },
) {
  const home = reuse?.home ?? (await temp('ultimate-image-upload-'))
  const projectRoot = reuse?.projectRoot ?? join(home, 'project')
  if (!reuse) {
    await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
    await writeFile(
      join(projectRoot, '.ultimate/settings.json'),
      JSON.stringify({ extensions: { disable: ['web'] } }),
    )
    await mkdir(join(projectRoot, '.ultimate/extensions/probe'), { recursive: true })
    await writeFile(join(projectRoot, '.ultimate/extensions/probe/server.ts'), probe)
    cleanups.push(() => removeTemp(home))
  }
  const opened = await extensionHarness({
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome: home,
    home,
    faux: fauxProvider({
      models: [
        {
          id: 'faux-1',
          ...(options.inputLimits === undefined ? {} : { inputLimits: options.inputLimits }),
        },
      ],
    }),
  })
  const url = await opened.web(options.now ? { now: options.now } : {})
  let closed = false
  const close = async () => {
    if (closed) return
    closed = true
    await opened.close()
  }
  cleanups.push(close)
  const post = async (path: string, body: unknown, headers: Record<string, string> = {}) => {
    const response = await fetch(url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })
    const data = (await response.json().catch(() => ({}))) as {
      error?: string
      id?: number
      ref?: string
      result?: unknown
      submissionId?: number
    }
    return { status: response.status, data }
  }
  const action = (name: string, body: Record<string, unknown> = {}) =>
    post(`/api/extensions/probe/actions/${name}`, { args: null, ...body }, { Origin: url })
  const upload = (id: number, image: { data: string; mimeType: string }) =>
    post(`/api/conversations/${id}/images`, image)
  const uploadRef = async (id: number, image: { data: string; mimeType: string }) => {
    const result = await upload(id, image)
    expect(result.status).toBe(200)
    expect(result.data.ref).toEqual(expect.any(String))
    return result.data.ref!
  }
  const submit = (id: number, text: string, refs?: string[], extra: Record<string, unknown> = {}) =>
    post(`/api/conversations/${id}/submit`, {
      text,
      ...(refs === undefined ? {} : { images: refs.map((ref) => ({ ref })) }),
      ...extra,
    })
  const inputs = async () => {
    const { items } = await opened.root.entries({}, 50, undefined, context)
    return items.filter((entry) => entry.kind === 'pi.user')
  }
  const imagesIn = (entry: EntryRecord | undefined) =>
    (entry?.model ?? []).flatMap((message: Message) =>
      typeof message.content !== 'string'
        ? (message.content as { type: string; data?: string; mimeType?: string }[])
            .filter((block) => block.type === 'image')
            .map(({ data, mimeType }) => ({ data, mimeType }))
        : [],
    )
  return {
    opened,
    url,
    home,
    projectRoot,
    close,
    post,
    action,
    upload,
    uploadRef,
    submit,
    inputs,
    imagesIn,
  }
}

const tiny = (n: number) => ({
  data: Buffer.from([n + 1]).toString('base64'),
  mimeType: 'image/png',
})

it('uploads each image separately, resolves the references and stores the blocks in order', async () => {
  const f = await open()
  const id = f.opened.root.id
  const images = Array.from({ length: 5 }, (_, index) => ({
    data: Buffer.alloc(maxImageBytes, 0x61 + index).toString('base64'),
    mimeType: 'image/png',
  }))
  // Five 2 MiB images take about 13.4 MiB in base64, more than the old 12 MiB submit body limit.
  expect(images.reduce((total, image) => total + image.data.length, 0)).toBeGreaterThan(
    12 * 1024 * 1024,
  )
  const refs: string[] = []
  for (const image of images) refs.push(await f.uploadRef(id, image))
  f.opened.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
  expect((await f.submit(id, 'Look', refs)).status).toBe(202)
  await f.opened.harness.waitForIdle(context)
  const stored = (await f.inputs()).at(-1)!
  expect(stored.kind).toBe('pi.user')
  expect(textBlocks(stored)).toEqual([{ type: 'text', text: 'Look' }])
  expect(f.imagesIn(stored)).toEqual(images)
})

it('refuses unsupported types, malformed base64 and images over 2 MiB without storing a message', async () => {
  const f = await open()
  const id = f.opened.root.id
  let modelCalls = 0
  f.opened.host.faux!.setResponses([
    () => {
      modelCalls++
      return fauxAssistantMessage('Called.')
    },
  ])
  const bad = [
    {
      image: { data: 'aGVsbG8=', mimeType: 'image/svg+xml' },
      status: 400,
      error: 'Expected supported image MIME type and base64 data',
    },
    {
      image: { data: 'not base64', mimeType: 'image/png' },
      status: 400,
      error: 'Expected supported image MIME type and base64 data',
    },
    {
      image: { data: 'aGVsbG9=', mimeType: 'image/png' },
      status: 400,
      error: 'Invalid image base64 data',
    },
    {
      image: {
        data: Buffer.alloc(maxImageBytes + 1, 0x61).toString('base64'),
        mimeType: 'image/png',
      },
      status: 413,
      error: 'Image exceeds 2 MiB',
    },
  ]
  for (const { image, status, error } of bad)
    expect(await f.upload(id, image)).toEqual({ status, data: { error } })
  await f.opened.harness.waitForIdle(context)
  expect(modelCalls).toBe(0)
  expect(await f.inputs()).toHaveLength(0)
})

it('keeps a staged reference for a retry, consumes it on success and refuses an expired one', async () => {
  let now = 1_000_000
  const f = await open({ now: () => now })
  const id = f.opened.root.id
  const ref = await f.uploadRef(id, tiny(0))
  // A failed submit keeps the reference usable.
  const failed = await f.submit(id, 'Look', [ref], { text: 7 })
  expect(failed.status).toBe(400)
  f.opened.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
  expect((await f.submit(id, 'Look', [ref])).status).toBe(202)
  await f.opened.harness.waitForIdle(context)
  expect(f.imagesIn((await f.inputs()).at(-1))).toEqual([tiny(0)])
  // A successful submit consumes the reference.
  const reused = await f.submit(id, 'Again', [ref])
  expect(reused.status).toBe(400)
  expect(reused.data.error).toBe('Unknown image upload')

  // A staged reference works until the ten-minute expiry, then fails and is removed.
  const beforeExpiry = await f.uploadRef(id, tiny(1))
  now += 10 * 60 * 1000 - 1
  f.opened.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
  expect((await f.submit(id, 'In time', [beforeExpiry])).status).toBe(202)
  await f.opened.harness.waitForIdle(context)
  const expiring = await f.uploadRef(id, tiny(2))
  now += 10 * 60 * 1000
  const first = await f.submit(id, 'Too late', [expiring])
  expect(first).toEqual({ status: 400, data: { error: 'Image upload expired' } })
  // The expired reference was removed; another attempt does not find it.
  expect(await f.submit(id, 'Still late', [expiring])).toEqual({
    status: 400,
    data: { error: 'Unknown image upload' },
  })
  // A new upload clears the expired entries it no longer needs.
  const pruned = await f.uploadRef(id, tiny(3))
  now += 10 * 60 * 1000
  await f.uploadRef(id, tiny(4))
  expect(await f.submit(id, 'Pruned', [pruned])).toEqual({
    status: 400,
    data: { error: 'Image upload expired' },
  })
  await f.opened.harness.waitForIdle(context)
  expect(await f.inputs()).toHaveLength(2)
})

it('validates upload requests and submit image references', async () => {
  const f = await open()
  const id = f.opened.root.id
  for (const body of [
    {},
    { data: '', mimeType: 'image/png' },
    { data: 7, mimeType: 'image/png' },
    { data: 'aGVsbG8=', mimeType: '' },
    { data: 'aGVsbG8=', mimeType: 7 },
  ])
    expect(await f.post(`/api/conversations/${id}/images`, body)).toEqual({
      status: 400,
      data: { error: 'Expected supported image MIME type and base64 data' },
    })
  for (const unknown of [10, 999])
    expect(
      await f.post(`/api/conversations/${unknown}/images`, {
        data: 'aGVsbG8=',
        mimeType: 'image/png',
      }),
    ).toMatchObject({ status: 404 })
  // A conversation id with two digits uploads as well.
  let tenth = 0
  for (let count = 0; count < 9; count++)
    tenth = (await f.post('/api/conversations', {})).data.id as number
  expect(tenth).toBeGreaterThanOrEqual(10)
  expect((await f.upload(tenth, { data: 'aGVsbG8=', mimeType: 'image/png' })).status).toBe(200)
  // The upload path matches the conversation's images endpoint exactly.
  expect(
    await f.post(`/api/conversations/${id}/images/extra`, {
      data: 'aGVsbG8=',
      mimeType: 'image/png',
    }),
  ).toEqual({ status: 404, data: { error: 'Unknown endpoint' } })
  for (const path of [`/x/api/conversations/${id}/images`, `/api/api/conversations/${id}/images`])
    expect(
      await f.post(path, {
        data: 'aGVsbG8=',
        mimeType: 'image/png',
      }),
    ).toMatchObject({ status: 404 })

  // Submit accepts references only: each shape that is not a reference is refused.
  for (const images of ['x', {}, [null], ['x'], [{}], [{ ref: 7 }], [{ ref: '' }]])
    expect(await f.post(`/api/conversations/${id}/submit`, { text: 'Look', images })).toEqual({
      status: 400,
      data: { error: 'Expected image references' },
    })
  expect(await f.submit(id, 'Look', ['missing'])).toEqual({
    status: 400,
    data: { error: 'Unknown image upload' },
  })
})

it('gives an action the resolved images in the order of its references', async () => {
  const f = await open()
  const id = f.opened.root.id
  const first = await f.uploadRef(id, tiny(0))
  const second = await f.uploadRef(id, tiny(1))
  const called = await f.action('echo', {
    conversationId: id,
    images: [{ ref: first }, { ref: second }],
  })
  expect(called).toEqual({
    status: 200,
    data: { result: { present: true, images: [tiny(0), tiny(1)] } },
  })
})

it('gives an action without image references a context without images', async () => {
  const f = await open()
  const called = await f.action('echo', { conversationId: f.opened.root.id })
  expect(called).toEqual({ status: 200, data: { result: { present: false } } })
})

it('consumes action references on success and refuses a repeated call', async () => {
  const f = await open()
  const id = f.opened.root.id
  const ref = await f.uploadRef(id, tiny(0))
  const body = { conversationId: id, images: [{ ref }] }
  expect((await f.action('echo', body)).status).toBe(200)
  expect(await f.action('echo', body)).toEqual({
    status: 400,
    data: { error: 'Unknown image upload' },
  })
})

it('keeps action references when the action fails and gives them to the retry', async () => {
  const f = await open()
  const id = f.opened.root.id
  const ref = await f.uploadRef(id, tiny(0))
  const body = { conversationId: id, images: [{ ref }] }
  const failed = await f.action('fail', body)
  expect(failed).toEqual({ status: 500, data: { error: 'Probe action failed' } })
  expect(await f.action('echo', body)).toEqual({
    status: 200,
    data: { result: { present: true, images: [tiny(0)] } },
  })
})

it('refuses unknown and expired action references before the action runs', async () => {
  let now = 1_000_000
  const f = await open({ now: () => now })
  const id = f.opened.root.id
  expect(await f.action('echo', { conversationId: id, images: [{ ref: 'missing' }] })).toEqual({
    status: 400,
    data: { error: 'Unknown image upload' },
  })
  const ref = await f.uploadRef(id, tiny(0))
  now += 10 * 60 * 1000
  expect(await f.action('echo', { conversationId: id, images: [{ ref }] })).toEqual({
    status: 400,
    data: { error: 'Image upload expired' },
  })
  expect(await f.action('count', { conversationId: id })).toEqual({
    status: 200,
    data: { result: 0 },
  })
})

it('refuses malformed and over-limit action image references before the action runs', async () => {
  const f = await open()
  const id = f.opened.root.id
  for (const images of [{}, [null], ['x'], [{ ref: 7 }], [{ ref: '' }]])
    expect(await f.action('echo', { conversationId: id, images })).toEqual({
      status: 400,
      data: { error: 'Expected image references' },
    })
  const many = Array.from({ length: 21 }, (_, index) => ({ ref: `missing-${index}` }))
  expect(await f.action('echo', { conversationId: id, images: many })).toEqual({
    status: 413,
    data: { error: 'At most 20 images' },
  })
  expect(await f.action('count', { conversationId: id })).toEqual({
    status: 200,
    data: { result: 0 },
  })
  const ref = await f.uploadRef(id, tiny(0))
  const twenty = Array.from({ length: 20 }, () => ({ ref }))
  expect(await f.action('echo', { conversationId: id, images: twenty })).toEqual({
    status: 200,
    data: { result: { present: true, images: twenty.map(() => tiny(0)) } },
  })
})

it('clears staged upload timers when the web routes close', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    const f = await open()
    await f.uploadRef(f.opened.root.id, tiny(0))
    expect(vi.getTimerCount()).toBeGreaterThan(0)
    await f.close()
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})

it('keeps a stored message and logs the cleanup failure when staged files cannot be removed', async () => {
  const f = await open()
  const id = f.opened.root.id
  const uploaded = await f.upload(id, tiny(0))
  const ref = uploaded.data.ref!
  const base = join(f.home, 'staged-uploads')
  const [store] = await readdir(base)
  const storeDirectory = join(base, store)
  await chmod(storeDirectory, 0o500)
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  f.opened.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
  const result = await f.submit(id, 'Look', [ref])
  await chmod(storeDirectory, 0o700)
  const calls = [...logged.mock.calls]
  logged.mockRestore()
  expect(result.status).toBe(202)
  // A later upload operation removes the file whose deletion failed.
  const next = await f.uploadRef(id, tiny(1))
  const files = await readdir(storeDirectory)
  expect(files).toContain(`${next}.image`)
  expect(files).not.toContain(`${ref}.image`)
  await f.opened.harness.waitForIdle(context)
  expect(f.imagesIn((await f.inputs()).at(-1))).toEqual([tiny(0)])
  expect(calls).toContainEqual(['Removing staged image upload failed:', expect.anything()])
})

it('stores a text-only message submitted without images', async () => {
  const f = await open()
  f.opened.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
  expect((await f.submit(f.opened.root.id, 'Just text')).status).toBe(202)
  await f.opened.harness.waitForIdle(context)
  const stored = (await f.inputs()).at(-1)!
  expect(stored.model?.[0]?.content).toBe('Just text')
})

it('keeps the 12 MiB submit body limit and the 1 MiB limit on other commands', async () => {
  const f = await open()
  f.opened.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
  const long = 'x'.repeat(1100 * 1024)
  const postLarge = async (path: string, body: unknown) => {
    const response = await fetch(`${f.url}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Connection: 'close' },
      body: JSON.stringify(body),
    })
    return { status: response.status, data: await response.json() }
  }
  // A body over the 1 MiB default on a route without an image upload or action stays too large.
  expect(await postLarge('/api/ui', { set: { extra: long } })).toEqual({
    status: 413,
    data: { error: 'Request too large' },
  })
  // A text submission over 1 MiB stays accepted on a conversation whose id has two digits.
  let tenth = 0
  for (let count = 0; count < 9; count++)
    tenth = (await f.post('/api/conversations', {})).data.id as number
  expect((await f.submit(tenth, long)).status).toBe(202)
  await f.opened.harness.waitForIdle(context)
  const conversation = (await f.opened.harness.conversation(tenth as never, context))!
  const entries = await conversation.entries({}, 10, undefined, context)
  expect(entries.items.find((entry) => entry.kind === 'pi.user')?.model?.[0]?.content).toBe(long)
  // The submit body limit applies only to the exact submit path.
  for (const path of [
    `/api/conversations/${tenth}/submit/extra`,
    `/api/api/conversations/${tenth}/submit`,
  ])
    expect(await postLarge(path, { text: long })).toEqual({
      status: 413,
      data: { error: 'Request too large' },
    })
})

it('stores image-only and text-plus-image messages and keeps the blocks after reopening', async () => {
  const f = await open()
  const id = f.opened.root.id
  const only = await f.uploadRef(id, tiny(0))
  f.opened.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
  expect((await f.submit(id, '', [only])).status).toBe(202)
  await f.opened.harness.waitForIdle(context)
  const first = await f.uploadRef(id, tiny(1))
  const second = await f.uploadRef(id, tiny(2))
  f.opened.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
  expect((await f.submit(id, 'Look', [first, second])).status).toBe(202)
  await f.opened.harness.waitForIdle(context)
  const stored = (await f.inputs()).toSorted((a, b) => a.id - b.id)
  expect(f.imagesIn(stored[0])).toEqual([tiny(0)])
  expect(stored[0].model?.[0]?.content).toEqual([
    { type: 'image', data: tiny(0).data, mimeType: 'image/png' },
  ])
  expect(f.imagesIn(stored[1])).toEqual([tiny(1), tiny(2)])
  expect(textBlocks(stored[1])).toEqual([{ type: 'text', text: 'Look' }])
  await f.close()
  const reopened = await open({}, { home: f.home, projectRoot: f.projectRoot })
  const after = (await reopened.inputs()).toSorted((a, b) => a.id - b.id)
  expect(reopened.imagesIn(after[0])).toEqual([tiny(0)])
  expect(reopened.imagesIn(after[1])).toEqual([tiny(1), tiny(2)])
  // A reopened server clears the old staged folder and still accepts an upload.
  expect(await reopened.uploadRef(id, tiny(3))).toEqual(expect.any(String))
})

const serializedBytes = (images: { data: string; mimeType: string }[]) =>
  Buffer.byteLength(
    JSON.stringify(images.map(({ data, mimeType }) => ({ type: 'image', data, mimeType }))),
  )

it('accepts images exactly at the model limits', async () => {
  const images = [tiny(0), tiny(1), tiny(2)]
  const f = await open({
    inputLimits: {
      images: { maxPerMessage: 3, maxPerRequest: 3 },
      maxRequestBytes: serializedBytes(images),
    },
  })
  const refs: string[] = []
  for (const image of images) refs.push(await f.uploadRef(f.opened.root.id, image))
  f.opened.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
  expect((await f.submit(f.opened.root.id, 'Look', refs)).status).toBe(202)
  await f.opened.harness.waitForIdle(context)
  expect(f.imagesIn((await f.inputs()).at(-1))).toEqual(images)
})

it('refuses a submit whose serialized images exceed maxRequestBytes by one byte', async () => {
  const images = [tiny(0), tiny(1), tiny(2)]
  const limit = serializedBytes(images) - 1
  const f = await open({ inputLimits: { maxRequestBytes: limit } })
  const refs: string[] = []
  for (const image of images) refs.push(await f.uploadRef(f.opened.root.id, image))
  expect(await f.submit(f.opened.root.id, 'Look', refs)).toEqual({
    status: 413,
    data: { error: `faux/faux-1 accepts images up to ${limit} bytes (maxRequestBytes)` },
  })
  expect(await f.inputs()).toHaveLength(0)
})

it('accepts a text-only submit under a model maxRequestBytes smaller than the image limit', async () => {
  const f = await open({ inputLimits: { maxRequestBytes: 1 } })
  f.opened.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
  expect((await f.submit(f.opened.root.id, 'Just text')).status).toBe(202)
  await f.opened.harness.waitForIdle(context)
  expect((await f.inputs()).at(-1)?.model?.[0]?.content).toBe('Just text')
})

it('does not fail fast when the conversation has no model or the model is not loaded', async () => {
  const f = await open()
  const raw = await f.opened.harness.commit(
    (tx) => tx.createConversation({ ownership: { kind: 'ownerless' } }),
    context,
  )
  await expect(
    f.opened.channel.conversations.submit(raw.id, { text: '', images: [tiny(0)] }),
  ).resolves.toMatchObject({ conversationId: raw.id })
  await f.opened.harness.waitForIdle(context)
  const missing = await f.opened.harness.commit(async (tx) => {
    const conversation = await tx.createConversation({ ownership: { kind: 'ownerless' } })
    await configure(tx, conversation.id, { model: { provider: 'missing', modelId: 'none' } })
    return conversation
  }, context)
  await expect(
    f.opened.channel.conversations.submit(missing.id, { text: '', images: [tiny(1)] }),
  ).resolves.toMatchObject({ conversationId: missing.id })
  await f.opened.harness.waitForIdle(context)
})

const limits: { name: string; limits: ModelInputLimits; error: string }[] = [
  {
    name: 'maxPerMessage',
    limits: { images: { maxPerMessage: 2 } },
    error: 'faux/faux-1 accepts at most 2 images per message (maxPerMessage)',
  },
  {
    name: 'maxPerRequest',
    limits: { images: { maxPerRequest: 2 } },
    error: 'faux/faux-1 accepts at most 2 images in one request (maxPerRequest)',
  },
  {
    name: 'maxRequestBytes',
    limits: { maxRequestBytes: 100 },
    error: 'faux/faux-1 accepts images up to 100 bytes (maxRequestBytes)',
  },
]
for (const { name, limits: inputLimits, error } of limits)
  it(`refuses a submit whose own images exceed the model ${name} before storing or calling it`, async () => {
    const f = await open({ inputLimits })
    const id = f.opened.root.id
    let modelCalls = 0
    f.opened.host.faux!.setResponses([
      () => {
        modelCalls++
        return fauxAssistantMessage('Called.')
      },
    ])
    const refs: string[] = []
    for (let n = 0; n < 3; n++) refs.push(await f.uploadRef(id, tiny(n)))
    const result = await f.submit(id, 'Look', refs)
    expect(result).toEqual({ status: 413, data: { error } })
    await f.opened.harness.waitForIdle(context)
    expect(modelCalls).toBe(0)
    expect(await f.inputs()).toHaveLength(0)
  })
