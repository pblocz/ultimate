import type { InputImage } from '../shared/channel-host.ts'
import { imageMimeTypes, maxImageBytes } from '../shared/protocol.ts'

export type ParsedImage =
  | { ok: true; image: InputImage }
  | { ok: false; message: string; limit?: true }

/** Validate one inline image as the channel host and web upload route accept it. */
export function parseImage(value: unknown): ParsedImage {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return { ok: false, message: 'Invalid image' }
  const { data, mimeType } = value as { data?: unknown; mimeType?: unknown }
  const mime = imageMimeTypes.find((candidate) => candidate === mimeType)
  if (
    typeof data !== 'string' ||
    !mime ||
    data.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
  )
    return { ok: false, message: 'Expected supported image MIME type and base64 data' }
  if (Buffer.byteLength(data, 'base64') > maxImageBytes)
    return { ok: false, message: 'Image exceeds 2 MiB', limit: true }
  if (Buffer.from(data, 'base64').toString('base64') !== data)
    return { ok: false, message: 'Invalid image base64 data' }
  return { ok: true, image: { mimeType: mime, data } }
}
