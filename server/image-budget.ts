import type { Context } from '@earendil-works/chord/context'
import type { ImageContent, Message, ModelInputLimits, TextContent } from '@earendil-works/pi-ai'
import { AgentDoc, defineExtension, GenerationTask, hook } from '@earendil-works/pi-durable'
import type { HookApi, ModelRef } from '@earendil-works/pi-durable'

/** The text block that takes an omitted image's place in one request copy. */
export const OMITTED_IMAGE_TEXT = '[Earlier image omitted]'

/**
 * Images the cut drops at once: replacing at least two images when the count or bytes first exceed a limit keeps
 * the prompt-cache prefix stable when one newer image arrives.
 */
const CUT_BATCH = 2
/** The run model kept in the task memo after the run's first request. */
const MODEL_MEMO = 'image-budget-model'

type Position = { message: number; block: number }
type ContentMessage = { content: unknown }

/** Positions of the image blocks in `messages`, oldest first across user messages and tool results. */
function imagePositions(messages: readonly Message[]): Position[] {
  const positions: Position[] = []
  for (const [message, entry] of messages.entries()) {
    if (!Array.isArray(entry.content)) continue
    for (const [block, part] of (entry.content as readonly { type: string }[]).entries())
      if (part.type === 'image') positions.push({ message, block })
  }
  return positions
}

function omittedBlock(): TextContent {
  return { type: 'text', text: OMITTED_IMAGE_TEXT }
}

/** `messages` with the first `omitted` image blocks replaced by the omitted-image text block. */
function copyWithOmitted(messages: readonly Message[], omitted: number): readonly Message[] {
  const positions = imagePositions(messages).slice(0, omitted)
  const byMessage = new Map<number, Set<number>>()
  for (const position of positions) {
    let blocks = byMessage.get(position.message)
    if (!blocks) byMessage.set(position.message, (blocks = new Set()))
    blocks.add(position.block)
  }
  return messages.map((entry, index) => {
    const blocks = byMessage.get(index)
    if (!blocks) return entry
    const content = (entry as ContentMessage).content as (TextContent | ImageContent)[]
    return {
      ...entry,
      content: content.map((part, block) => (blocks.has(block) ? omittedBlock() : part)),
    } as Message
  })
}

const serializedBytes = (messages: readonly Message[]) =>
  Buffer.byteLength(JSON.stringify(messages))

/**
 * The count of oldest image blocks to replace in a request copy for `limits`, computed from the message images
 * alone so a retry or a restart makes the same cut. The cut is a multiple of `CUT_BATCH` (at most all images) and
 * fits both `maxPerRequest` and `maxRequestBytes`; a model without image limits keeps every image.
 */
export function omittedImages(
  messages: readonly Message[],
  limits: ModelInputLimits | undefined,
): number {
  const maxCount = limits?.images?.maxPerRequest
  const maxBytes = limits?.maxRequestBytes
  const total = imagePositions(messages).length
  let needed = 0
  if (maxCount !== undefined) needed = Math.max(0, total - maxCount)
  if (maxBytes !== undefined) {
    // The size falls as each older image is replaced: find the first count that fits, or every image.
    let low = needed
    let high = total
    while (low < high) {
      const middle = Math.floor((low + high) / 2)
      if (serializedBytes(copyWithOmitted(messages, middle)) > maxBytes) low = middle + 1
      else high = middle
    }
    needed = low
  }
  return Math.min(total, Math.ceil(needed / CUT_BATCH) * CUT_BATCH)
}

/**
 * `messages` fitted to `limits`: older images become text in a request copy. `messages` itself is returned
 * unchanged when the request already fits.
 */
export function fitImageRequest(
  messages: readonly Message[],
  limits: ModelInputLimits | undefined,
): { messages: readonly Message[]; omitted: number } {
  const omitted = omittedImages(messages, limits)
  return { messages: omitted === 0 ? messages : copyWithOmitted(messages, omitted), omitted }
}

/**
 * The input limits of the run's model: the first request of a run reads the model from `pi.agent` and keeps it in
 * the task memo, so a model change during the run applies to the next run.
 */
export async function modelInputLimits(
  api: HookApi,
  context: Context,
): Promise<ModelInputLimits | undefined> {
  let model = await api.memo<ModelRef>(MODEL_MEMO, context)
  if (model === undefined) {
    const agent = await api.snapshot(AgentDoc, api.conversationId, context)
    if (!agent?.model) return undefined
    model = await api.memo(MODEL_MEMO, agent.model, context)
  }
  return api.models.getModel(model.provider, model.modelId)?.inputLimits
}

/**
 * The core request-budget policy: before each `GenerationTask` request, fit a copy of its messages to the run
 * model's `inputLimits`. Stored entries keep every image; the hook never throws to stop a request.
 */
export function imageBudget() {
  return defineExtension({
    name: 'image-budget',
    hooks: [
      hook(GenerationTask, {
        beforeRequest: async (
          request: { readonly messages: readonly Message[] },
          api: HookApi,
          context: Context,
        ) => ({
          messages: fitImageRequest(request.messages, await modelInputLimits(api, context))
            .messages,
        }),
      }),
    ],
  })
}
