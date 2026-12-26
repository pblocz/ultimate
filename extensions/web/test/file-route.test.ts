/**
 * The file route `/api/files/:handle`: disposition, validators, ranges, the browser check and refusals, driven
 * through the route handler with a fake request and response over real temporary files.
 */
import { link, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import type { ServerResponse } from 'node:http'
import { join } from 'node:path'
import { Readable, Writable } from 'node:stream'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import type { FilesService, FileRecord, OpenedFile } from '@ultimate/ext/files/api.ts'
import { inspectFile, openHandle, registerInto } from '@ultimate/ext/files/registry.ts'
import { temp } from '@ultimate/test/helpers.ts'
import {
  contentDisposition,
  isFilesPath,
  matchesEtag,
  parseRange,
  serveFile,
} from '../file-route.ts'

type Reply = { status: number; headers: Record<string, unknown>; body: Buffer }

type RequestOptions = {
  headers?: Record<string, string | string[]>
  method?: string
  url?: string
}

async function reply(files: Pick<FilesService, 'open'>, options: RequestOptions): Promise<Reply> {
  const chunks: Buffer[] = []
  let status = 0
  let headers: Record<string, unknown> = {}
  const response = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      chunks.push(Buffer.from(chunk))
      callback()
    },
  }) as Writable & {
    writeHead: (status: number, headers?: Record<string, unknown>) => unknown
  }
  response.writeHead = (code: number, values: Record<string, unknown> = {}) => {
    status = code
    headers = Object.fromEntries(
      Object.entries(values).map(([name, value]) => [name.toLowerCase(), value]),
    )
    return response
  }
  const finished = new Promise<void>((resolve, reject) => {
    response.once('finish', resolve)
    response.once('error', reject)
  })
  await serveFile(
    {
      method: options.method,
      headers: options.headers ?? {},
    },
    response as unknown as ServerResponse,
    files,
    new URL(options.url ?? '/', 'http://localhost'),
  )
  await finished
  return { status, headers, body: Buffer.concat(chunks) }
}

async function book() {
  const root = await temp('ultimate-file-route-')
  const env = {
    userHome: join(root, 'user'),
    projectRoot: join(root, 'project'),
  }
  await mkdir(join(env.userHome, '.ultimate'), { recursive: true })
  await mkdir(env.projectRoot, { recursive: true })
  const handles: Record<string, FileRecord> = {}
  const files: Pick<FilesService, 'open'> = {
    open: (handle) => openHandle(handles, handle, env),
  }
  const register = async (
    name: string,
    bytes: string | Buffer,
    kind: 'preview' | 'send' = 'preview',
  ) => {
    const path = join(root, name)
    await mkdir(join(path, '..'), { recursive: true })
    await writeFile(path, bytes)
    const prepared = await inspectFile(path, kind, env)
    return registerInto(handles, prepared, { conversation: ROOT_CONVERSATION_ID, kind }, 1).handle
  }
  const request = (url: string, headers: Record<string, string | string[]> = {}, method = 'GET') =>
    reply(files, { url, headers, method })
  const get = (handle: string, headers: Record<string, string | string[]> = {}, method = 'GET') =>
    request(`/api/files/${handle}`, { 'sec-fetch-site': 'same-origin', ...headers }, method)
  return { root, env, handles, files, register, request, get }
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])

it('answers GET and HEAD with the bytes, length, type, weak validator and safe headers', async () => {
  const files = await book()
  const bytes = PNG
  const handle = await files.register('photo.png', bytes)

  const get = await files.get(handle)
  expect(get.status).toBe(200)
  expect(get.body).toEqual(bytes)
  expect(get.headers).toMatchObject({
    'content-length': String(bytes.length),
    'content-type': 'image/png',
    'accept-ranges': 'bytes',
    'x-content-type-options': 'nosniff',
    'content-security-policy': 'sandbox',
    'cache-control': 'private, no-cache',
  })
  expect(get.headers.etag).toMatch(/^W\/".+"$/)

  const head = await files.get(handle, {}, 'HEAD')
  expect(head.status).toBe(200)
  expect(head.body).toHaveLength(0)
  expect(head.headers).toEqual(get.headers)

  const empty = await files.register('empty.txt', '')
  const emptyReply = await files.get(empty)
  expect(emptyReply.status).toBe(200)
  expect(emptyReply.body).toHaveLength(0)
  expect(emptyReply.headers['content-length']).toBe('0')
})

it('follows the bytes for disposition and encodes names in Content-Disposition', async () => {
  const files = await book()
  const pngAsText = await files.register('a.txt', PNG)
  const inline = await files.get(pngAsText)
  expect(inline.status).toBe(200)
  expect(inline.headers['content-type']).toBe('image/png')
  expect(inline.headers['content-disposition']).toMatch(/^inline;/)

  const htmlAsPng = await files.register('a.png', '<html><script>alert(1)</script></html>')
  const binary = await files.get(htmlAsPng)
  expect(binary.status).toBe(200)
  expect(binary.headers['content-type']).toBe('application/octet-stream')
  expect(binary.headers['content-disposition']).toMatch(/^attachment;/)

  const pdf = await files.register('doc.pdf', '%PDF-1.4\nbody')
  const pdfReply = await files.get(pdf)
  expect(pdfReply.status).toBe(200)
  expect(pdfReply.headers['content-type']).toBe('application/pdf')
  expect(pdfReply.headers['content-disposition']).toMatch(/^attachment;/)

  const download = await files.request(`/api/files/${pngAsText}?download=1`, {
    'sec-fetch-site': 'same-origin',
  })
  expect(download.status).toBe(200)
  expect(download.headers['content-type']).toBe('image/png')
  expect(download.headers['content-disposition']).toMatch(/^attachment;/)

  const zero = await files.request(`/api/files/${pngAsText}?download=0`, {
    'sec-fetch-site': 'same-origin',
  })
  expect(zero.headers['content-disposition']).toMatch(/^inline;/)

  const nonAscii = await files.register('café.png', PNG)
  const nonAsciiReply = await files.get(nonAscii)
  expect(nonAsciiReply.status).toBe(200)
  expect(String(nonAsciiReply.headers['content-disposition'])).toContain('filename="caf_.png"')
  expect(String(nonAsciiReply.headers['content-disposition'])).toContain(
    "filename*=UTF-8''caf%C3%A9.png",
  )

  const quoted = await files.register('a"b.png', PNG)
  const quotedReply = await files.get(quoted)
  expect(quotedReply.status).toBe(200)
  expect(String(quotedReply.headers['content-disposition'])).toContain('filename="a_b.png"')
  expect(String(quotedReply.headers['content-disposition'])).toContain("filename*=UTF-8''a%22b.png")
})

it('builds Content-Disposition with an ASCII fallback and an RFC 5987 file name', () => {
  expect(contentDisposition('inline', 'a.txt')).toBe(
    'inline; filename="a.txt"; filename*=UTF-8\'\'a.txt',
  )
  expect(contentDisposition('attachment', 'café.png')).toBe(
    'attachment; filename="caf_.png"; filename*=UTF-8\'\'caf%C3%A9.png',
  )
  expect(contentDisposition('inline', 'a"b\\c.png')).toBe(
    'inline; filename="a_b_c.png"; filename*=UTF-8\'\'a%22b%5Cc.png',
  )
  expect(contentDisposition('inline', 'a\n\tb.png')).toBe(
    'inline; filename="ab.png"; filename*=UTF-8\'\'ab.png',
  )
  expect(contentDisposition('inline', '')).toBe('inline; filename="file"; filename*=UTF-8\'\'file')
  expect(contentDisposition('inline', "a!'()*b.txt")).toBe(
    "inline; filename=\"a!'()*b.txt\"; filename*=UTF-8''a%21%27%28%29%2Ab.txt",
  )
})

it('serves one range as 206, refuses a range past the end, and ignores several ranges', async () => {
  const files = await book()
  const handle = await files.register('digits.txt', '0123456789')

  const partial = await files.get(handle, { range: 'bytes=2-5' })
  expect(partial.status).toBe(206)
  expect(partial.headers['content-range']).toBe('bytes 2-5/10')
  expect(partial.headers['content-length']).toBe('4')
  expect(partial.body.toString()).toBe('2345')

  const past = await files.get(handle, { range: 'bytes=20-30' })
  expect(past.status).toBe(416)
  expect(past.headers['content-range']).toBe('bytes */10')
  expect(past.headers['content-length']).toBe('0')
  expect(past.body).toHaveLength(0)

  const several = await files.get(handle, { range: 'bytes=0-1, 3-4' })
  expect(several.status).toBe(200)
  expect(several.headers['content-range']).toBeUndefined()
  expect(several.body.toString()).toBe('0123456789')

  const open = await files.get(handle, { range: 'bytes=7-' })
  expect(open.status).toBe(206)
  expect(open.headers['content-range']).toBe('bytes 7-9/10')
  expect(open.body.toString()).toBe('789')

  const suffix = await files.get(handle, { range: 'bytes=-3' })
  expect(suffix.status).toBe(206)
  expect(suffix.headers['content-range']).toBe('bytes 7-9/10')
  expect(suffix.body.toString()).toBe('789')

  const clamped = await files.get(handle, { range: 'bytes=8-99' })
  expect(clamped.status).toBe(206)
  expect(clamped.headers['content-range']).toBe('bytes 8-9/10')
  expect(clamped.body.toString()).toBe('89')

  const whole = await files.get(handle)
  const etag = String(whole.headers.etag)
  const same = await files.get(handle, {
    'if-none-match': [etag, 'W/"old"'],
  })
  expect(same.status).toBe(304)
  expect(same.body).toHaveLength(0)
  expect(same.headers.etag).toBe(etag)
  expect(same.headers['accept-ranges']).toBe('bytes')

  const old = await files.get(handle, { range: 'bytes=2-5', 'if-range': 'W/"old"' })
  expect(old.status).toBe(200)
  expect(old.headers['content-range']).toBeUndefined()
  expect(old.body.toString()).toBe('0123456789')

  const current = await files.get(handle, { range: 'bytes=2-5', 'if-range': etag })
  expect(current.status).toBe(206)
  expect(current.body.toString()).toBe('2345')
})

it('parses one byte range and treats invalid or several ranges as the whole file', () => {
  expect(parseRange(undefined, 10)).toBeUndefined()
  expect(parseRange('', 10)).toBeUndefined()
  expect(parseRange(' bytes=2-5 ', 10)).toEqual({ start: 2, end: 5 })
  expect(parseRange(['bytes=2-5'], 10)).toEqual({ start: 2, end: 5 })
  expect(parseRange('bytes=0-1, 3-4', 10)).toBeUndefined()
  expect(parseRange('items=2-5', 10)).toBeUndefined()
  expect(parseRange('xbytes=2-5', 10)).toBeUndefined()
  expect(parseRange('bytes=2-5x', 10)).toBeUndefined()
  expect(parseRange('bytes=abc', 10)).toBeUndefined()
  expect(parseRange('bytes=', 10)).toBeUndefined()
  expect(parseRange('bytes=-', 10)).toBeUndefined()
  expect(parseRange('bytes=-3', 10)).toEqual({ start: 7, end: 9 })
  expect(parseRange('bytes=-99', 10)).toEqual({ start: 0, end: 9 })
  expect(parseRange('bytes=-0', 10)).toBe('unsatisfiable')
  expect(parseRange('bytes=-999999999999999999999', 10)).toBe('unsatisfiable')
  expect(parseRange('bytes=-3', 0)).toBe('unsatisfiable')
  expect(parseRange('bytes=7-', 10)).toEqual({ start: 7, end: 9 })
  expect(parseRange('bytes=10-12', 10)).toBe('unsatisfiable')
  expect(parseRange('bytes=999999999999999999999-1000', 10)).toBe('unsatisfiable')
  expect(parseRange('bytes=5-2', 10)).toBe('unsatisfiable')
  expect(parseRange('bytes=5-5', 10)).toEqual({ start: 5, end: 5 })
  expect(parseRange('bytes=2-999999999999999999999', 10)).toBe('unsatisfiable')
  expect(parseRange('bytes=8-99', 10)).toEqual({ start: 8, end: 9 })
})

it('compares weak validators from a tag, a list, a star or several header lines', () => {
  expect(matchesEtag(undefined, 'W/"a"')).toBe(false)
  expect(matchesEtag('', 'W/"a"')).toBe(false)
  expect(matchesEtag('*', 'W/"a"')).toBe(true)
  expect(matchesEtag(' * ', 'W/"a"')).toBe(true)
  expect(matchesEtag('W/"a"', 'W/"a"')).toBe(true)
  expect(matchesEtag('"a"', 'W/"a"')).toBe(true)
  expect(matchesEtag(' W/"a" ', 'W/"a"')).toBe(true)
  expect(matchesEtag('W/"b", W/"a"', 'W/"a"')).toBe(true)
  expect(matchesEtag('W/"a", W/"b"', 'W/"a"')).toBe(true)
  expect(matchesEtag(['W/"b"', 'W/"a"'], 'W/"a"')).toBe(true)
  expect(matchesEtag('W/"b"', 'W/"a"')).toBe(false)
  expect(matchesEtag('"b"', 'W/"a"')).toBe(false)
  expect(matchesEtag('xW/"a"', 'x"a"')).toBe(false)
})

it('recognizes file route paths', () => {
  expect(isFilesPath('/api/files/a')).toBe(true)
  expect(isFilesPath('/api/files/a?download=1')).toBe(true)
  expect(isFilesPath('/api/models')).toBe(false)
  expect(isFilesPath('/api/files')).toBe(false)
})

it('requires Sec-Fetch-Site same-origin or none and GET or HEAD', async () => {
  const files = await book()
  const handle = await files.register('note.txt', 'hello')

  const cross = await files.request(`/api/files/${handle}`, { 'sec-fetch-site': 'cross-site' })
  expect(cross.status).toBe(403)
  const missing = await files.request(`/api/files/${handle}`, {})
  expect(missing.status).toBe(403)
  const none = await files.request(`/api/files/${handle}`, { 'sec-fetch-site': 'none' })
  expect(none.status).toBe(200)
  const same = await files.request(`/api/files/${handle}`, { 'sec-fetch-site': 'same-origin' })
  expect(same.status).toBe(200)
  const post = await files.request(
    `/api/files/${handle}`,
    { 'sec-fetch-site': 'same-origin' },
    'POST',
  )
  expect(post.status).toBe(405)
  expect(post.headers.allow).toBe('GET, HEAD')
})

const PLAIN_HTTP_ORIGIN = 'ultimate.example:4747'

it('admits a same-origin Referer without Sec-Fetch-Site on a plain-HTTP non-loopback origin', async () => {
  const files = await book()
  const handle = await files.register('note.txt', 'hello')

  const result = await files.request(`/api/files/${handle}`, {
    host: PLAIN_HTTP_ORIGIN,
    referer: `http://${PLAIN_HTTP_ORIGIN}/chat/1`,
  })
  expect(result.status).toBe(200)
  expect(result.body.toString()).toBe('hello')
})

it('admits a same-origin Origin without Sec-Fetch-Site on a plain-HTTP non-loopback origin', async () => {
  const files = await book()
  const handle = await files.register('note.txt', 'hello')

  const result = await files.request(`/api/files/${handle}`, {
    host: PLAIN_HTTP_ORIGIN,
    origin: `http://${PLAIN_HTTP_ORIGIN}`,
  })
  expect(result.status).toBe(200)
  expect(result.body.toString()).toBe('hello')
})

it('refuses a request without Sec-Fetch-Site when its origin evidence does not match', async () => {
  const files = await book()
  const handle = await files.register('note.txt', 'hello')
  const sameReferer = `http://${PLAIN_HTTP_ORIGIN}/chat/1`
  const cases: Record<string, string | string[]>[] = [
    { host: PLAIN_HTTP_ORIGIN, origin: 'http://evil.example:4747' },
    { host: PLAIN_HTTP_ORIGIN, origin: 'null' },
    { host: PLAIN_HTTP_ORIGIN, origin: 'not a url' },
    {
      host: PLAIN_HTTP_ORIGIN,
      origin: ['http://ultimate.example:4747', 'http://evil.example:4747'],
    },
    { host: PLAIN_HTTP_ORIGIN, origin: ['http://ultimate.example:4747'] },
    { host: PLAIN_HTTP_ORIGIN, origin: `http://user@${PLAIN_HTTP_ORIGIN}` },
    { host: PLAIN_HTTP_ORIGIN, origin: `http://${PLAIN_HTTP_ORIGIN}/chat` },
    { host: PLAIN_HTTP_ORIGIN, origin: `http://${PLAIN_HTTP_ORIGIN}?x=1` },
    { host: PLAIN_HTTP_ORIGIN, origin: `http://${PLAIN_HTTP_ORIGIN}#x` },
    { host: PLAIN_HTTP_ORIGIN, origin: 'http://evil.example:4747', referer: sameReferer },
    { host: PLAIN_HTTP_ORIGIN, origin: 'null', referer: sameReferer },
    { host: PLAIN_HTTP_ORIGIN, referer: 'http://evil.example/chat/1' },
    { host: PLAIN_HTTP_ORIGIN, referer: 'http://ultimate.example:4748/chat/1' },
    { host: PLAIN_HTTP_ORIGIN, referer: 'https://ultimate.example:4747/chat/1' },
    { host: PLAIN_HTTP_ORIGIN, referer: 'http://ultimate.example.evil:4747/' },
    { host: PLAIN_HTTP_ORIGIN, referer: 'http://evil-ultimate.example:4747/' },
    { host: PLAIN_HTTP_ORIGIN, referer: 'http://ultimate.example:4747.evil.test/' },
    { host: PLAIN_HTTP_ORIGIN, referer: 'not a url' },
    { host: PLAIN_HTTP_ORIGIN, referer: [sameReferer, 'http://evil.example/chat/1'] },
    { referer: sameReferer },
    { origin: `http://${PLAIN_HTTP_ORIGIN}` },
    { host: ['ultimate.example:4747', 'evil.example:4747'], referer: sameReferer },
    { host: ['ultimate.example:4747'], referer: sameReferer },
    { host: `user@${PLAIN_HTTP_ORIGIN}`, referer: sameReferer },
    { host: `ultimate.example:4747/extra`, referer: sameReferer },
    { host: 'ultimate.example:notaport', referer: sameReferer },
    { host: PLAIN_HTTP_ORIGIN },
  ]
  for (const headers of cases) {
    const result = await files.request(`/api/files/${handle}`, headers)
    expect(result.status).toBe(403)
    expect(result.body).toHaveLength(0)
  }
})

it('gives a present Sec-Fetch-Site priority over same-origin Origin and Referer', async () => {
  const files = await book()
  const handle = await files.register('note.txt', 'hello')
  for (const site of ['cross-site', 'same-site']) {
    const result = await files.request(`/api/files/${handle}`, {
      host: PLAIN_HTTP_ORIGIN,
      'sec-fetch-site': site,
      origin: `http://${PLAIN_HTTP_ORIGIN}`,
      referer: `http://${PLAIN_HTTP_ORIGIN}/chat/1`,
    })
    expect(result.status).toBe(403)
    expect(result.body).toHaveLength(0)
  }
})

it('keeps refusing a missing Sec-Fetch-Site on a loopback target', async () => {
  const files = await book()
  const handle = await files.register('note.txt', 'hello')
  for (const host of [
    '127.0.0.1:4747',
    'localhost:4747',
    '[::1]:4747',
    'ultimate.localhost:4747',
  ]) {
    const withReferer = await files.request(`/api/files/${handle}`, {
      host,
      referer: `http://${host}/chat/1`,
    })
    expect(withReferer.status).toBe(403)
    expect(withReferer.body).toHaveLength(0)
    const withOrigin = await files.request(`/api/files/${handle}`, {
      host,
      origin: `http://${host}`,
    })
    expect(withOrigin.status).toBe(403)
    expect(withOrigin.body).toHaveLength(0)
  }
})

it('answers 404 with no reason for unknown, malformed, deleted, swapped and denied handles', async () => {
  const files = await book()

  const unknown = await files.get('a'.repeat(32))
  expect(unknown.status).toBe(404)
  expect(unknown.body).toHaveLength(0)

  const malformed = await files.get('not-a-handle')
  expect(malformed.status).toBe(404)
  expect(malformed.body).toHaveLength(0)
  const escape = await files.request('/api/files/%zz', { 'sec-fetch-site': 'same-origin' })
  expect(escape.status).toBe(404)
  expect(escape.body).toHaveLength(0)
  const deep = await files.request('/api/files/a/b', { 'sec-fetch-site': 'same-origin' })
  expect(deep.status).toBe(404)
  expect(deep.body).toHaveLength(0)
  const root = await files.request('/api/files', { 'sec-fetch-site': 'same-origin' })
  expect(root.status).toBe(404)
  expect(root.body).toHaveLength(0)

  const deletedPath = join(files.root, 'deleted.txt')
  await writeFile(deletedPath, 'gone')
  const deleted = await files.register('deleted.txt', 'gone')
  await rm(deletedPath)
  const gone = await files.get(deleted)
  expect(gone.status).toBe(404)
  expect(gone.body).toHaveLength(0)

  const swappedPath = join(files.root, 'swapped.txt')
  const other = join(files.root, 'other.txt')
  await writeFile(swappedPath, 'one')
  await writeFile(other, 'two')
  const swapped = await files.register('swapped.txt', 'one')
  await rm(swappedPath)
  await symlink(other, swappedPath)
  const moved = await files.get(swapped)
  expect(moved.status).toBe(404)
  expect(moved.body).toHaveLength(0)

  const secrets = join(files.env.userHome, '.ultimate/secrets.json')
  await writeFile(secrets, '{"token":"x"}')
  const sentPath = join(files.root, 'sent.txt')
  await writeFile(sentPath, 'safe')
  const sent = await files.register('sent.txt', 'safe', 'send')
  await rm(sentPath)
  await link(secrets, sentPath)
  const denied = await files.get(sent)
  expect(denied.status).toBe(404)
  expect(denied.body).toHaveLength(0)
})

it('defaults an absent method to GET and answers 404 for an absent url', async () => {
  const files = await book()
  const result = await reply(files.files, {
    headers: { 'sec-fetch-site': 'same-origin' },
  })
  expect(result.status).toBe(404)
  expect(result.body).toHaveLength(0)
})

it('does not call files.open for a malformed percent escape', async () => {
  const result = await reply(
    {
      open: async () => {
        throw new Error('must not open')
      },
    },
    {
      url: '/api/files/%zz',
      method: 'GET',
      headers: { 'sec-fetch-site': 'same-origin' },
    },
  )
  expect(result.status).toBe(404)
  expect(result.body).toHaveLength(0)
})

it('streams the whole file with an inclusive end and closes the file itself', async () => {
  const bytes = Buffer.from('hello')
  let seen: { start?: number; end?: number; autoClose?: boolean } | undefined
  const opened = {
    file: {
      createReadStream: (options: { start?: number; end?: number; autoClose?: boolean }) => {
        seen = options
        return Readable.from([bytes])
      },
      close: async () => {},
    },
    size: bytes.length,
    mtimeMs: 1,
    name: 'x.png',
    mimeType: 'image/png',
    inline: true,
    etag: 'W/"fake"',
  } as unknown as OpenedFile
  const result = await reply(
    { open: async () => opened },
    { url: '/api/files/a', method: 'GET', headers: { 'sec-fetch-site': 'same-origin' } },
  )
  expect(result.status).toBe(200)
  expect(result.body).toEqual(bytes)
  expect(seen).toEqual({ start: 0, end: 4, autoClose: false })
})

it('closes the opened file after every reply, including an empty ranged reply', async () => {
  const bytes = Buffer.from('hello')
  const opened = (): { file: OpenedFile; closes: () => number } => {
    let closes = 0
    const file = {
      createReadStream: (options: { start?: number; end?: number } = {}) => {
        const start = options.start ?? 0
        const end = options.end ?? bytes.length - 1
        return Readable.from([bytes.subarray(start, end + 1)])
      },
      close: async () => {
        closes += 1
      },
    }
    const value = {
      file,
      size: bytes.length,
      mtimeMs: 1,
      name: 'x.png',
      mimeType: 'image/png',
      inline: true,
      etag: 'W/"fake"',
    } as unknown as OpenedFile
    return { file: value, closes: () => closes }
  }

  const scenarios: {
    method: string
    headers: Record<string, string>
    status: number
  }[] = [
    { method: 'GET', headers: { 'sec-fetch-site': 'same-origin' }, status: 200 },
    { method: 'HEAD', headers: { 'sec-fetch-site': 'same-origin' }, status: 200 },
    {
      method: 'GET',
      headers: { 'sec-fetch-site': 'same-origin', 'if-none-match': 'W/"fake"' },
      status: 304,
    },
    {
      method: 'GET',
      headers: { 'sec-fetch-site': 'same-origin', range: 'bytes=9-12' },
      status: 416,
    },
  ]
  for (const scenario of scenarios) {
    const fake = opened()
    const result = await reply(
      { open: async () => fake.file },
      { url: '/api/files/a', headers: scenario.headers, method: scenario.method },
    )
    expect(result.status).toBe(scenario.status)
    expect(fake.closes()).toBe(1)
  }
})
