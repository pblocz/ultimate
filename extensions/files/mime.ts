/** The MIME type from the first bytes and the file name; only the six safe inline types are inline. */
const INLINE = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'video/mp4',
  'video/webm',
])

const TEXT_BY_EXTENSION: Record<string, string> = {
  '.html': 'text/html',
  '.htm': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
  '.md': 'text/plain',
  '.markdown': 'text/plain',
  '.csv': 'text/plain',
  '.log': 'text/plain',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
  '.gz': 'application/gzip',
  '.tar': 'application/x-tar',
  '.7z': 'application/x-7z-compressed',
  '.rar': 'application/vnd.rar',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mov': 'video/quicktime',
  '.avi': 'video/x-msvideo',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG = [0xff, 0xd8, 0xff]
const GIF87 = [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]
const GIF89 = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]
const RIFF = [0x52, 0x49, 0x46, 0x46]
const WEBP = [0x57, 0x45, 0x42, 0x50]
const EBML = [0x1a, 0x45, 0xdf, 0xa3]

/** Whether `bytes` carry `signature` starting at `at`. */
function matches(bytes: Uint8Array, signature: readonly number[], at = 0) {
  return signature.every((byte, index) => bytes[at + index] === byte)
}

/** The MIME type of the PNG, JPEG, GIF, WebP, MP4 or WebM whose header is `bytes`, or undefined. */
export function sniffInlineMime(bytes: Uint8Array): string | undefined {
  if (matches(bytes, PNG)) return 'image/png'
  if (matches(bytes, JPEG)) return 'image/jpeg'
  if (matches(bytes, GIF87) || matches(bytes, GIF89)) return 'image/gif'
  if (matches(bytes, RIFF) && matches(bytes, WEBP, 8)) return 'image/webp'
  const text = Buffer.from(bytes).toString('latin1')
  if (text.slice(4, 8) === 'ftyp') return 'video/mp4'
  if (matches(bytes, EBML) && text.includes('webm')) return 'video/webm'
  return undefined
}

/** A MIME type from the file name's extension, or undefined when the name has none of the known extensions. */
export function mimeTypeFromName(name: string): string | undefined {
  return TEXT_BY_EXTENSION[name.slice(name.lastIndexOf('.')).toLowerCase()]
}

/**
 * The response type and disposition of a file from its first bytes and its name: a sniffed inline type is inline;
 * every other file is attachment, with the name's type, or `application/octet-stream` when the name maps to an
 * inline type whose bytes do not match it.
 */
export function typeForFile(
  bytes: Uint8Array,
  name: string,
): { mimeType: string; inline: boolean } {
  const sniffed = sniffInlineMime(bytes)
  if (sniffed) return { mimeType: sniffed, inline: true }
  const named = mimeTypeFromName(name)
  const mimeType = named && !INLINE.has(named) ? named : 'application/octet-stream'
  return { mimeType, inline: false }
}
