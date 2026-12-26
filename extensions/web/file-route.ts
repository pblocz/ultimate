/**
 * `GET|HEAD /api/files/:handle`: the web channel's one file route. It streams a file the core `files` registry
 * opened, with Range, a weak validator, the inline allowlist and the safe headers, behind the browser check.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { pipeline } from 'node:stream/promises'
import type { FilesService, OpenedFile } from '@ultimate/ext/files/api.ts'

const FILE_PATH = /^\/api\/files\/([^/]+)$/
const SAFE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': 'sandbox',
  'Cache-Control': 'private, no-cache',
}

/** Whether `pathname` belongs to the file route. */
export function isFilesPath(pathname: string) {
  return pathname.startsWith('/api/files/')
}

/** A single byte range, inclusive, within a file of the request. */
export type ByteRange = { start: number; end: number }

/** The text of a header value, joining several lines with commas. */
function headerValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value.join(',') : value
}

/** Refuse a file route request with no body, so the response names no reason. */
function refuse(response: ServerResponse, status: number, headers: Record<string, string> = {}) {
  response.writeHead(status, { ...SAFE_HEADERS, ...headers })
  response.end()
}

const LOOPBACK_HOSTNAMES = ['127.0.0.1', 'localhost', '[::1]']

/** The `http` URL that a single valid `Host` header names, or null when it is absent, repeated or malformed. */
function requestOrigin(host: string | string[] | undefined) {
  if (typeof host !== 'string' || /[/?#@\s]/.test(host)) return null
  return URL.parse(`http://${host}`)
}

/** The URL origin of a single `Origin` header value with no credentials, path, query or fragment. */
function originHeaderOrigin(value: string | string[] | undefined) {
  if (typeof value !== 'string') return undefined
  const url = URL.parse(value)
  if (!url || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    return undefined
  }
  return url.origin
}

/** The URL origin of a single `Referer` header value. */
function refererHeaderOrigin(value: string | string[] | undefined) {
  if (typeof value !== 'string') return undefined
  return URL.parse(value)?.origin
}

/**
 * The browser check: `Sec-Fetch-Site` same-origin or none, also when Origin or Referer is present. Without it, a
 * loopback target refuses; a plain-HTTP non-loopback target falls back to a same-origin `Origin`, or else a
 * same-origin `Referer`. Fetch Metadata headers go only to potentially trustworthy origins (HTTPS and loopback),
 * so browsers on a plain-HTTP origin send none.
 */
function browserAllowed(request: Pick<IncomingMessage, 'headers'>) {
  const site = request.headers['sec-fetch-site']
  if (site !== undefined) return site === 'same-origin' || site === 'none'
  const url = requestOrigin(request.headers.host)
  if (!url) return false
  if (LOOPBACK_HOSTNAMES.includes(url.hostname) || url.hostname.endsWith('.localhost')) return false
  const origin = request.headers.origin
  if (origin !== undefined) return originHeaderOrigin(origin) === url.origin
  return refererHeaderOrigin(request.headers.referer) === url.origin
}

/** Whether `header` names the validator `etag`, using weak comparison. */
export function matchesEtag(header: string | string[] | undefined, etag: string) {
  const value = headerValue(header)
  if (!value) return false
  const weak = (tag: string) => tag.trim().replace(/^W\//, '')
  return value.split(',').some((tag) => tag.trim() === '*' || weak(tag) === weak(etag))
}

/**
 * The one byte range `header` asks for in a file of `size` bytes: undefined when no valid single range is given,
 * `unsatisfiable` when the range cannot be met, else its inclusive start and end.
 */
export function parseRange(
  header: string | string[] | undefined,
  size: number,
): ByteRange | 'unsatisfiable' | undefined {
  const value = headerValue(header)
  if (!value) return undefined
  const text = value.trim()
  const match = /^bytes=(\d*)-(\d*)$/.exec(text)
  if (!match) return undefined
  const [, first, last] = match
  if (!first && !last) return undefined
  if (!first) {
    const suffix = Number(last)
    if (!Number.isSafeInteger(suffix) || suffix <= 0 || size === 0) return 'unsatisfiable'
    return { start: Math.max(0, size - suffix), end: size - 1 }
  }
  const start = Number(first)
  if (!Number.isSafeInteger(start) || start >= size) return 'unsatisfiable'
  if (!last) return { start, end: size - 1 }
  const end = Number(last)
  if (!Number.isSafeInteger(end) || end < start) return 'unsatisfiable'
  return { start, end: Math.min(end, size - 1) }
}

/** The RFC 5987 encoding of `value` for `filename*`. */
function encodeRfc5987(value: string) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

/** `inline` or `attachment` with an ASCII fallback and RFC 5987 `filename*` for any file name. */
export function contentDisposition(disposition: 'inline' | 'attachment', name: string) {
  // oxlint-disable-next-line no-control-regex -- A file name must lose its control characters before it reaches a header.
  const clean = name.replace(/[\u0000-\u001f\u007f]/g, '') || 'file'
  const fallback = clean.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
  return `${disposition}; filename="${fallback}"; filename*=UTF-8''${encodeRfc5987(clean)}`
}

/** Send one opened file: 304 on a matching precondition, 416 on a bad range, 206 for one range, else 200. */
async function sendOpened(
  request: Pick<IncomingMessage, 'headers' | 'method'>,
  response: ServerResponse,
  url: URL,
  opened: OpenedFile,
) {
  try {
    if (matchesEtag(request.headers['if-none-match'], opened.etag)) {
      response.writeHead(304, {
        ...SAFE_HEADERS,
        ETag: opened.etag,
        'Accept-Ranges': 'bytes',
      })
      response.end()
      return
    }
    const rangeHeader = request.headers.range
    const ifRange = headerValue(request.headers['if-range'])
    const range =
      ifRange === undefined || ifRange === opened.etag
        ? parseRange(rangeHeader, opened.size)
        : undefined
    if (range === 'unsatisfiable') {
      refuse(response, 416, {
        ETag: opened.etag,
        'Content-Range': `bytes */${opened.size}`,
        'Content-Length': '0',
      })
      return
    }
    const start = range ? range.start : 0
    const end = range ? range.end : opened.size - 1
    const length = range ? end - start + 1 : opened.size
    const download = url.searchParams.get('download') === '1'
    const disposition = download || !opened.inline ? 'attachment' : 'inline'
    const headers: Record<string, string> = {
      ...SAFE_HEADERS,
      'Content-Type': opened.mimeType,
      'Content-Length': String(length),
      ETag: opened.etag,
      'Accept-Ranges': 'bytes',
      'Content-Disposition': contentDisposition(disposition, opened.name),
    }
    if (range) headers['Content-Range'] = `bytes ${start}-${end}/${opened.size}`
    response.writeHead(range ? 206 : 200, headers)
    if (request.method === 'HEAD' || length === 0) {
      response.end()
      return
    }
    await pipeline(opened.file.createReadStream({ start, end, autoClose: false }), response)
  } finally {
    await opened.file.close()
  }
}

/**
 * Serve `request` on the file route: the browser check, GET or HEAD, a handle that `files.open` answers, and the
 * response. Unknown, malformed, gone, swapped and denied handles answer 404 with no body naming a reason.
 */
export async function serveFile(
  request: Pick<IncomingMessage, 'method' | 'headers'>,
  response: ServerResponse,
  files: Pick<FilesService, 'open'>,
  url: URL,
): Promise<void> {
  if (!browserAllowed(request)) {
    refuse(response, 403)
    return
  }
  const method = request.method ?? 'GET'
  if (method !== 'GET' && method !== 'HEAD') {
    refuse(response, 405, { Allow: 'GET, HEAD' })
    return
  }
  const match = FILE_PATH.exec(url.pathname)
  if (!match) {
    refuse(response, 404)
    return
  }
  const encoded = match[1]
  let handle: string
  try {
    handle = decodeURIComponent(encoded)
  } catch {
    // A malformed percent escape names no handle, so it is refused.
    refuse(response, 404)
    return
  }
  const opened = await files.open(handle)
  if (!opened) {
    refuse(response, 404)
    return
  }
  await sendOpened(request, response, url, opened)
}
