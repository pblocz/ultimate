import type { Attachment } from 'chat'
import type { InputImage } from '@ultimate/shared/channel-host.ts'
import { imageMimeTypes, maxImageBytes, maxImages } from '@ultimate/shared/protocol.ts'

/**
 * The images of one Telegram message, at most `maxImages`: supported types within 2 MiB, in attachment order. Later
 * photos are skipped, and a failed download must not discard the message text or other images.
 */
export async function telegramImages(
  attachments: readonly Pick<Attachment, 'type' | 'mimeType' | 'size' | 'fetchData'>[],
): Promise<InputImage[]> {
  const images: InputImage[] = []
  for (const attachment of attachments) {
    if (images.length >= maxImages) break
    if (attachment.type !== 'image' && attachment.type !== 'file') continue
    const mimeType = attachment.mimeType ?? (attachment.type === 'image' ? 'image/jpeg' : undefined)
    if (!mimeType || !imageMimeTypes.includes(mimeType)) continue
    if ((attachment.size ?? 0) > maxImageBytes) continue
    let data: Buffer | ArrayBuffer | undefined
    try {
      data = await attachment.fetchData?.()
    } catch {
      // A failed download must not discard the message text or other images.
    }
    if (!data) continue
    const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data)
    if (buffer.byteLength > maxImageBytes) continue
    images.push({ mimeType, data: buffer.toString('base64') })
  }
  return images
}
