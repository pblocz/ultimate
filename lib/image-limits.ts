import type { ModelInputLimits } from '@earendil-works/pi-ai'
import type { InputImage } from '../shared/channel-host.ts'

/**
 * The refusal message for `images` over the input limits of `model`, as a conversation submit reports it. Undefined
 * when the model or its limits are absent, the images fit, or none are given. The limits count the given images and
 * serialize them as image blocks for `maxRequestBytes`.
 */
export function imageLimitMessage(
  model: { provider: string; modelId: string } | undefined,
  limits: ModelInputLimits | undefined,
  images: readonly InputImage[] | undefined,
): string | undefined {
  if (!model || !limits || !images?.length) return undefined
  const where = `${model.provider}/${model.modelId}`
  const maxPerMessage = limits.images?.maxPerMessage ?? Number.POSITIVE_INFINITY
  if (images.length > maxPerMessage)
    return `${where} accepts at most ${maxPerMessage} images per message (maxPerMessage)`
  const maxPerRequest = limits.images?.maxPerRequest ?? Number.POSITIVE_INFINITY
  if (images.length > maxPerRequest)
    return `${where} accepts at most ${maxPerRequest} images in one request (maxPerRequest)`
  const maxRequestBytes = limits.maxRequestBytes ?? Number.POSITIVE_INFINITY
  const bytes = Buffer.byteLength(
    JSON.stringify(images.map(({ data, mimeType }) => ({ type: 'image', data, mimeType }))),
  )
  if (bytes > maxRequestBytes)
    return `${where} accepts images up to ${maxRequestBytes} bytes (maxRequestBytes)`
  return undefined
}
