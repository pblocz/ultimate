import type { ImageContent, Message, ModelInputLimits, TextContent } from '@earendil-works/pi-ai'
import { fauxAssistantMessage, fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import type { HookApi } from '@earendil-works/pi-durable'
import { afterEach, expect, it, vi } from 'vitest'
import { fitImageRequest, modelInputLimits, OMITTED_IMAGE_TEXT } from '../server/image-budget.ts'
import { context, prepareHarness } from '../server/harness.ts'
import { removeTemp, temp } from './helpers.ts'

type Block = TextContent | ImageContent
const png = (id: string, size = 1): ImageContent => ({
  type: 'image',
  data: `${id}${'A'.repeat(size - 1)}`,
  mimeType: 'image/png',
})
const user = (text: string, images: ImageContent[] = []): Message => ({
  role: 'user',
  content: [{ type: 'text' as const, text }, ...images],
  timestamp: 1,
})
const toolResult = (images: ImageContent[], text = 'shot'): Message => ({
  role: 'toolResult',
  toolCallId: 'call',
  toolName: 'screenshot',
  content: [{ type: 'text' as const, text }, ...images],
  isError: false,
  timestamp: 1,
})
const blocksOf = (message: Message | undefined): Block[] =>
  Array.isArray(message?.content) ? (message.content as Block[]) : []
const imagesOf = (messages: readonly Message[]): ImageContent[] =>
  messages.flatMap((message) =>
    blocksOf(message).filter((block): block is ImageContent => block.type === 'image'),
  )
const omittedTexts = (message: Message | undefined): TextContent[] =>
  blocksOf(message).filter(
    (block): block is TextContent => block.type === 'text' && block.text === OMITTED_IMAGE_TEXT,
  )

it('replaces the oldest image blocks to fit maxPerRequest and keeps the stored history intact', () => {
  const messages = [user('first', [png('A'), png('B')]), user('second', [png('C'), png('D')])]
  const before = JSON.stringify(messages)
  const fitted = fitImageRequest(messages, { images: { maxPerRequest: 3 } })
  // One image over the limit drops a batch of two, so one newer image later keeps the prefix.
  expect(fitted.omitted).toBe(2)
  expect(fitted.messages).not.toBe(messages)
  expect(blocksOf(fitted.messages[0])).toEqual([
    { type: 'text', text: 'first' },
    { type: 'text', text: OMITTED_IMAGE_TEXT },
    { type: 'text', text: OMITTED_IMAGE_TEXT },
  ])
  expect(blocksOf(fitted.messages[1])).toEqual([
    { type: 'text', text: 'second' },
    png('C'),
    png('D'),
  ])
  // The history the request was built from keeps every image.
  expect(JSON.stringify(messages)).toBe(before)
  expect(imagesOf(messages).map((image) => image.data)).toEqual(['A', 'B', 'C', 'D'])
})

it('replaces the oldest image blocks until the serialized messages fit maxRequestBytes', () => {
  const messages = [
    user('Look', [png('A', 400), png('B', 400)]),
    user('Again', [png('C', 400), png('D', 400)]),
  ]
  const before = JSON.stringify(messages)
  const limit = 1300
  const fitted = fitImageRequest(messages, { maxRequestBytes: limit })
  expect(fitted.omitted).toBe(2)
  expect(Buffer.byteLength(JSON.stringify(fitted.messages), 'utf8')).toBeLessThanOrEqual(limit)
  expect(imagesOf(fitted.messages).map((image) => image.data)).toEqual([
    `C${'A'.repeat(399)}`,
    `D${'A'.repeat(399)}`,
  ])
  expect(JSON.stringify(messages)).toBe(before)
})

it('replaces every image and keeps the request when the text alone exceeds maxRequestBytes', () => {
  const messages = [user('x'.repeat(2000), [png('A'), png('B')])]
  const limit = 1000
  const fitted = fitImageRequest(messages, { maxRequestBytes: limit })
  expect(fitted.omitted).toBe(2)
  expect(imagesOf(fitted.messages)).toEqual([])
  expect(omittedTexts(fitted.messages[0])).toHaveLength(2)
  // The text alone still exceeds the limit; the policy returns the copy and lets the provider answer.
  expect(Buffer.byteLength(JSON.stringify(fitted.messages), 'utf8')).toBeGreaterThan(limit)
  expect(imagesOf(messages)).toHaveLength(2)
})

it('moves the image cut in batches so one newer image leaves older replacements unchanged', () => {
  const limits = { images: { maxPerRequest: 4 } }
  const five = [
    user('one', [png('A'), png('B')]),
    user('two', [png('C'), png('D')]),
    user('three', [png('E')]),
  ]
  const first = fitImageRequest(five, limits)
  expect(first.omitted).toBeGreaterThan(1)
  expect(imagesOf(first.messages).map((image) => image.data)).toEqual(['C', 'D', 'E'])
  expect(omittedTexts(first.messages[0])).toHaveLength(2)

  const six = [...five, user('four', [png('F')])]
  const second = fitImageRequest(six, limits)
  expect(second.omitted).toBe(first.omitted)
  expect(imagesOf(second.messages).map((image) => image.data)).toEqual(['C', 'D', 'E', 'F'])
  expect(omittedTexts(second.messages[0])).toHaveLength(2)
  expect(blocksOf(second.messages[1])).toEqual([{ type: 'text', text: 'two' }, png('C'), png('D')])
})

it('counts images in tool results and keeps the newest user image', () => {
  const messages = [user('old', [png('A')]), toolResult([png('B')]), user('new', [png('C')])]
  const fitted = fitImageRequest(messages, { images: { maxPerRequest: 2 } })
  expect(fitted.omitted).toBe(2)
  expect(blocksOf(fitted.messages[1])).toEqual([
    { type: 'text', text: 'shot' },
    { type: 'text', text: OMITTED_IMAGE_TEXT },
  ])
  expect(imagesOf(fitted.messages)).toEqual([png('C')])
  expect(imagesOf(messages)).toHaveLength(3)
})

it('keeps every image when the model has no inputLimits', () => {
  const messages = [user('Look', [png('A'), png('B')])]
  const unlimited = fitImageRequest(messages, undefined)
  expect(unlimited.omitted).toBe(0)
  expect(unlimited.messages).toBe(messages)
  const empty = fitImageRequest(messages, {})
  expect(empty.omitted).toBe(0)
  expect(empty.messages).toBe(messages)
})

it('leaves messages that fit the count limit unchanged and keeps plain text messages', () => {
  const two = [user('Look', [png('A'), png('B')])]
  const fitted = fitImageRequest(two, { images: { maxPerRequest: 2 } })
  expect(fitted.omitted).toBe(0)
  expect(fitted.messages).toBe(two)
  const plain: Message = { role: 'user', content: 'Plain text', timestamp: 1 }
  const mixed = [plain, user('Look', [png('A'), png('B')])]
  const trimmed = fitImageRequest(mixed, { images: { maxPerRequest: 1 } })
  expect(trimmed.omitted).toBe(2)
  expect(trimmed.messages[0].content).toBe('Plain text')
  expect(imagesOf(trimmed.messages)).toEqual([])
})

it('fits a request whose serialized messages exactly reach maxRequestBytes', () => {
  const messages = [
    user('Look', [png('A', 400), png('B', 400)]),
    user('Again', [png('C', 400), png('D', 400)]),
  ]
  const limit = 1144
  const fitted = fitImageRequest(messages, { maxRequestBytes: limit })
  expect(fitted.omitted).toBe(2)
  expect(Buffer.byteLength(JSON.stringify(fitted.messages))).toBe(limit)
  expect(imagesOf(fitted.messages)).toEqual([png('C', 400), png('D', 400)])
})

it('drops a batch of more than two images when the byte limit needs three replaced', () => {
  const messages = [
    user('Look', [png('A', 400), png('B', 400)]),
    user('Again', [png('C', 400), png('D', 400)]),
  ]
  const limit = 900
  const fitted = fitImageRequest(messages, { maxRequestBytes: limit })
  // Three images must go, and the batch of two rounds the cut to all four.
  expect(fitted.omitted).toBe(4)
  expect(imagesOf(fitted.messages)).toEqual([])
  expect(omittedTexts(fitted.messages[0])).toHaveLength(2)
  expect(Buffer.byteLength(JSON.stringify(fitted.messages))).toBeLessThanOrEqual(limit)
  expect(imagesOf(messages)).toHaveLength(4)
})

it('keeps a message without images unchanged under maxRequestBytes', () => {
  const messages = [user('Plain text')]
  const fitted = fitImageRequest(messages, { maxRequestBytes: 5 })
  expect(fitted.omitted).toBe(0)
  expect(fitted.messages).toBe(messages)
})

const cleanups: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanups.splice(0).toReversed()) await close()
})

async function harness(inputLimits?: ModelInputLimits) {
  const home = await temp('ultimate-image-budget-')
  const faux = fauxProvider({
    models: [{ id: 'faux-1', ...(inputLimits === undefined ? {} : { inputLimits }) }],
  })
  const prepared = await prepareHarness({
    ultimateRoot: home,
    projectRoot: home,
    userHome: home,
    home,
    faux,
  })
  const opened = await prepared.open()
  let closed = false
  const close = async () => {
    if (closed) return
    closed = true
    await opened.close()
    await removeTemp(home)
  }
  cleanups.push(close)
  return { opened, faux, prepared, close }
}

async function turn(
  opened: Awaited<ReturnType<typeof harness>>['opened'],
  content: (TextContent | ImageContent)[],
) {
  await opened.root.submit({ type: 'input', content }, context)
  await opened.harness.waitForIdle(context)
}

it('runs the core budget policy on a real generation request and keeps the stored entry', async () => {
  const { opened, faux, prepared } = await harness({ images: { maxPerRequest: 2 } })
  let captured: readonly Message[] | undefined
  faux.setResponses([
    (request) => {
      captured = request.messages
      return fauxAssistantMessage('Seen.')
    },
  ])
  const image = (id: string) => ({ type: 'image' as const, data: id, mimeType: 'image/png' })
  await turn(opened, [{ type: 'text', text: 'Look' }, image('A'), image('B'), image('C')])
  const lastUser = captured!.findLast((message) => message.role === 'user')
  expect(blocksOf(lastUser)).toEqual([
    { type: 'text', text: 'Look' },
    { type: 'text', text: OMITTED_IMAGE_TEXT },
    { type: 'text', text: OMITTED_IMAGE_TEXT },
    { type: 'image', data: 'C', mimeType: 'image/png' },
  ])
  expect(imagesOf(captured!)).toHaveLength(1)
  expect(
    prepared.registry
      .snapshot()
      .installed()
      .map((extension) => extension.name),
  ).toContain('image-budget')
  const stored = (await opened.root.entries({}, 10, undefined, context)).items.find(
    (entry) => entry.kind === 'pi.user',
  )
  expect(imagesOf(stored?.model ?? [])).toEqual([
    { type: 'image', data: 'A', mimeType: 'image/png' },
    { type: 'image', data: 'B', mimeType: 'image/png' },
    { type: 'image', data: 'C', mimeType: 'image/png' },
  ])
})

it('calls the provider unchanged when the text alone exceeds maxRequestBytes', async () => {
  const { opened, faux } = await harness({ maxRequestBytes: 200 })
  let captured: readonly Message[] | undefined
  faux.setResponses([
    (request) => {
      captured = request.messages
      return fauxAssistantMessage('Answered.')
    },
  ])
  const image = (id: string) => ({ type: 'image' as const, data: id, mimeType: 'image/png' })
  await turn(opened, [{ type: 'text', text: 'x'.repeat(500) }, image('A'), image('B')])
  expect(captured).toBeDefined()
  const lastUser = captured!.findLast((message) => message.role === 'user')
  expect(imagesOf([lastUser!])).toEqual([])
  expect(omittedTexts(lastUser)).toHaveLength(2)
  expect(blocksOf(lastUser)[0]).toEqual({ type: 'text', text: 'x'.repeat(500) })
  const stored = (await opened.root.entries({}, 10, undefined, context)).items.find(
    (entry) => entry.kind === 'pi.user',
  )
  expect(imagesOf(stored?.model ?? [])).toHaveLength(2)
})

type ModelRefValue = { provider: string; modelId: string }
type FoundModel = { inputLimits: ModelInputLimits | undefined }
function fakeApi(options: {
  agent?: { model?: ModelRefValue }
  memos?: Record<string, unknown>
  modelFound?: boolean
  limits?: ModelInputLimits
}) {
  const memos = new Map(Object.entries(options.memos ?? {}))
  const snapshot = vi.fn<() => Promise<typeof options.agent>>(async () => options.agent)
  const getModel = vi.fn<(provider: string, modelId: string) => FoundModel | undefined>(() =>
    options.modelFound === false ? undefined : { inputLimits: options.limits },
  )
  const api = {
    conversationId: 7,
    memo: async (...args: unknown[]) => {
      const [name] = args as [string]
      if (args.length === 2) return memos.get(name)
      if (memos.has(name)) return memos.get(name)
      memos.set(name, args[1])
      return args[1]
    },
    snapshot,
    models: { getModel },
  } as unknown as HookApi
  return { api, snapshot, getModel, memos }
}

it('reads the run model from pi.agent on the first request and keeps it in task memo', async () => {
  const limits = { images: { maxPerRequest: 2 } }
  const agent: { model?: ModelRefValue } = { model: { provider: 'faux', modelId: 'a' } }
  const memos = new Map<string, unknown>()
  const snapshot = vi.fn<() => Promise<typeof agent>>(async () => agent)
  const getModel = vi.fn<(provider: string, modelId: string) => FoundModel | undefined>(
    (provider, modelId) =>
      provider === 'faux' && modelId === 'a' ? { inputLimits: limits } : undefined,
  )
  const api = {
    conversationId: 7,
    memo: async (...args: unknown[]) => {
      const [name] = args as [string]
      if (args.length === 2) return memos.get(name)
      if (memos.has(name)) return memos.get(name)
      memos.set(name, args[1])
      return args[1]
    },
    snapshot,
    models: { getModel },
  } as unknown as HookApi
  expect(await modelInputLimits(api, context)).toBe(limits)
  // A model change during the run does not rewrite what this run already captured.
  agent.model = { provider: 'faux', modelId: 'b' }
  expect(await modelInputLimits(api, context)).toBe(limits)
  expect(snapshot).toHaveBeenCalledTimes(1)
  expect(getModel).toHaveBeenLastCalledWith('faux', 'a')
})

it('returns no limits without a selected model or a loaded model', async () => {
  const missing = fakeApi({})
  await expect(modelInputLimits(missing.api, context)).resolves.toBeUndefined()
  expect(missing.getModel).not.toHaveBeenCalled()
  const empty = fakeApi({ agent: {} })
  await expect(modelInputLimits(empty.api, context)).resolves.toBeUndefined()
  expect(empty.getModel).not.toHaveBeenCalled()
  const unknown = fakeApi({
    agent: { model: { provider: 'faux', modelId: 'missing' } },
    modelFound: false,
  })
  await expect(modelInputLimits(unknown.api, context)).resolves.toBeUndefined()
  const kept = fakeApi({
    memos: { 'image-budget-model': { provider: 'faux', modelId: 'kept' } },
    limits: { images: { maxPerRequest: 3 } },
  })
  await expect(modelInputLimits(kept.api, context)).resolves.toEqual({
    images: { maxPerRequest: 3 },
  })
  expect(kept.snapshot).not.toHaveBeenCalled()
})

it('keeps every image in a request for a model without inputLimits', async () => {
  const { opened, faux } = await harness()
  let captured: readonly Message[] | undefined
  faux.setResponses([
    (request) => {
      captured = request.messages
      return fauxAssistantMessage('Seen.')
    },
  ])
  const image = (id: string) => ({ type: 'image' as const, data: id, mimeType: 'image/png' })
  await turn(opened, [{ type: 'text', text: 'Look' }, image('A'), image('B')])
  const lastUser = captured!.findLast((message) => message.role === 'user')
  expect(blocksOf(lastUser)).toEqual([
    { type: 'text', text: 'Look' },
    { type: 'image', data: 'A', mimeType: 'image/png' },
    { type: 'image', data: 'B', mimeType: 'image/png' },
  ])
  expect(JSON.stringify(captured)).not.toContain(OMITTED_IMAGE_TEXT)
})
