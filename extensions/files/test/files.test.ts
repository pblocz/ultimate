import { constants } from 'node:fs'
import { open } from 'node:fs/promises'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { MAX_BYTES, MAX_IMAGE_BYTES } from '../limits.ts'
import { absolutePath, actions, answer, missingCode, openFile, openFlags } from '../server.ts'
import type { Opened } from '../server.ts'
import type { JsonValue } from '@earendil-works/chord/json'
import type { ActionContext } from '@ultimate/server/actions.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'

/** The cap the task fixes: a longer text shows its first 256 KB. */
const CAP = 262_144

const cleanup: string[] = []
afterEach(async () => {
  for (const base of cleanup.splice(0)) await removeTemp(base)
})

/** A root that holds `src/a.ts` with `text`, a project folder that holds a different `src/a.ts`, and a home. */
async function root(text: string) {
  const base = await temp()
  cleanup.push(base)
  for (const folder of ['src', 'project/src', 'home'])
    await mkdir(join(base, folder), { recursive: true })
  await writeFile(join(base, 'src/a.ts'), text)
  await writeFile(join(base, 'project/src/a.ts'), 'project\n')
  return base
}

/**
 * A context whose conversation 7 works in `base`, beside another conversation that works in the project folder, so a
 * read that takes the wrong folder answers other text or no file.
 */
function context(base: string, conversationId: number) {
  return {
    conversationId,
    host: {
      conversations: () => [
        { id: 8, cwd: join(base, 'project'), busy: false },
        { id: 7, cwd: base, busy: false },
      ],
      projectRoot: join(base, 'project'),
      userHome: join(base, 'home'),
      projectSettings: async () => ({}),
    },
    signal: new AbortController().signal,
  } as unknown as ActionContext
}

/**
 * A workspace whose conversation 7 works in `conv`, whose project root is `project`, and whose `folders` setting lists
 * `one` then `two`; `put` writes a file under one of those folders.
 */
async function listed() {
  const base = await temp()
  cleanup.push(base)
  for (const folder of ['conv', 'project', 'one', 'two', 'home'])
    await mkdir(join(base, folder), { recursive: true })
  const put = async (folder: string, file: string, text: string) => {
    await mkdir(dirname(join(base, folder, file)), { recursive: true })
    await writeFile(join(base, folder, file), text)
  }
  const ctx = {
    conversationId: 7,
    host: {
      conversations: () => [{ id: 7, cwd: join(base, 'conv'), busy: false }],
      projectRoot: join(base, 'project'),
      userHome: join(base, 'home'),
      projectSettings: async () => ({
        folders: { [join(base, 'one')]: {}, [join(base, 'two')]: {} },
      }),
    },
    signal: new AbortController().signal,
  } as unknown as ActionContext
  return { base, ctx, put }
}

it('resolves a relative path against the conversation folder, and an absolute or ~/ path as written', async () => {
  const first = await root('first\n')
  const second = await root('second\n')
  await writeFile(join(second, 'home/notes.md'), 'home\n')
  const ctx = context(second, 7)

  expect(await actions.read({ path: 'src/a.ts' }, ctx)).toEqual({
    state: 'text',
    path: 'src/a.ts',
    text: 'second\n',
    size: 7,
  })
  expect(await actions.read({ path: join(first, 'src/a.ts') }, ctx)).toMatchObject({
    state: 'text',
    text: 'first\n',
  })
  expect(await actions.read({ path: '~/notes.md' }, ctx)).toMatchObject({
    state: 'text',
    text: 'home\n',
  })
  // A call for a conversation the harness does not list reads against the project.
  expect(await actions.read({ path: 'src/a.ts' }, context(second, 99))).toMatchObject({
    text: 'project\n',
  })
  expect(absolutePath('~', '/work', '/home/me')).toBe('/home/me')
  expect(absolutePath('~/notes', '/work', '/home/me')).toBe('/home/me/notes')
})

it('reads a relative path from a folder of the folders setting when the conversation folder lacks it', async () => {
  const { ctx, put } = await listed()
  await put('one', 'src/a.ts', 'listed\n')

  expect(await actions.read({ path: 'src/a.ts' }, ctx)).toEqual({
    state: 'text',
    path: 'src/a.ts',
    text: 'listed\n',
    size: 7,
  })
})

it('reads the first folder in order that holds the path: conversation folder, project root, then the listed folders', async () => {
  const { base, ctx, put } = await listed()
  const levels: [string, string][] = [
    ['conv', 'conv\n'],
    ['project', 'project\n'],
    ['one', 'one\n'],
    ['two', 'two\n'],
  ]
  for (const [folder, text] of levels) await put(folder, 'src/a.ts', text)

  for (const [folder, text] of levels) {
    expect(await actions.read({ path: 'src/a.ts' }, ctx)).toEqual({
      state: 'text',
      path: 'src/a.ts',
      text,
      size: text.length,
    })
    await rm(join(base, folder, 'src/a.ts'))
  }
  expect(await actions.read({ path: 'src/a.ts' }, ctx)).toEqual({
    state: 'missing',
    path: 'src/a.ts',
  })
})

it('answers missing with the path as given when no folder in the resolution order holds it', async () => {
  const { ctx, put } = await listed()
  await put('one', 'src/other.ts', 'other\n')

  expect(await actions.read({ path: 'src/gone.ts' }, ctx)).toEqual({
    state: 'missing',
    path: 'src/gone.ts',
  })
})

it('passes a folder at the relative path to the next folder in the order', async () => {
  const { base, ctx, put } = await listed()
  await mkdir(join(base, 'conv/src/a.ts'), { recursive: true })
  await put('one', 'src/a.ts', 'listed\n')

  expect(await actions.read({ path: 'src/a.ts' }, ctx)).toEqual({
    state: 'text',
    path: 'src/a.ts',
    text: 'listed\n',
    size: 7,
  })
})

it('reads an absolute path and a ~/ path as written, never from a folder of the folders setting', async () => {
  const { base, ctx, put } = await listed()
  await put('one', 'src/a.ts', 'listed\n')
  await put('one', 'notes.md', 'listed notes\n')
  await put('conv', 'own.md', 'own\n')
  await put('home', 'notes.md', 'home\n')

  expect(await actions.read({ path: join(base, 'conv/own.md') }, ctx)).toEqual({
    state: 'text',
    path: join(base, 'conv/own.md'),
    text: 'own\n',
    size: 4,
  })
  expect(await actions.read({ path: '~/notes.md' }, ctx)).toEqual({
    state: 'text',
    path: '~/notes.md',
    text: 'home\n',
    size: 5,
  })
  // A file that exists only in a listed folder is still missing at an absolute path or a `~/` path.
  expect(await actions.read({ path: join(base, 'conv/src/a.ts') }, ctx)).toEqual({
    state: 'missing',
    path: join(base, 'conv/src/a.ts'),
  })
  expect(await actions.read({ path: '~/src/a.ts' }, ctx)).toEqual({
    state: 'missing',
    path: '~/src/a.ts',
  })
})

it('reads an absolute path and a ~/ path without reading the folders setting', async () => {
  const { base, ctx, put } = await listed()
  await put('home', 'notes.md', 'home\n')
  // A malformed `folders` setting makes the settings reader reject: absolute and `~/` paths never reach it.
  const broken = {
    ...ctx,
    host: { ...ctx.host, projectSettings: async () => ({ folders: 'not a map' }) },
  } as unknown as ActionContext

  expect(await actions.read({ path: '~/notes.md' }, broken)).toEqual({
    state: 'text',
    path: '~/notes.md',
    text: 'home\n',
    size: 5,
  })
  expect(await actions.read({ path: join(base, 'home/notes.md') }, broken)).toEqual({
    state: 'text',
    path: join(base, 'home/notes.md'),
    text: 'home\n',
    size: 5,
  })
  expect(await actions.read({ path: join(base, 'home/none.md') }, broken)).toEqual({
    state: 'missing',
    path: join(base, 'home/none.md'),
  })
  expect(await actions.read({ path: '~' }, broken)).toEqual({ state: 'missing', path: '~' })
})

it('reads a file from the conversation folder or the project root when the folders setting is malformed', async () => {
  const { ctx, put } = await listed()
  await put('conv', 'src/a.ts', 'conv\n')
  await put('project', 'src/b.ts', 'project\n')
  const broken = {
    ...ctx,
    host: { ...ctx.host, projectSettings: async () => ({ folders: 'not a map' }) },
  } as unknown as ActionContext

  expect(await actions.read({ path: 'src/a.ts' }, broken)).toEqual({
    state: 'text',
    path: 'src/a.ts',
    text: 'conv\n',
    size: 5,
  })
  expect(await actions.read({ path: 'src/b.ts' }, broken)).toEqual({
    state: 'text',
    path: 'src/b.ts',
    text: 'project\n',
    size: 8,
  })
})

it('says why it has no text: the file is gone, or its bytes are not text', async () => {
  const base = await root('one\n')
  const ctx = context(base, 7)

  expect(await actions.read({ path: 'src/gone.ts' }, ctx)).toEqual({
    state: 'missing',
    path: 'src/gone.ts',
  })
  // A folder is no file to preview.
  expect(await actions.read({ path: 'src' }, ctx)).toMatchObject({ state: 'missing' })

  // Any other refusal of the open is not swallowed: a path with a NUL byte in it cannot be opened.
  await expect(actions.read({ path: 'src/a\u0000b.ts' }, ctx)).rejects.toThrow(/null bytes/)

  // Bytes that are valid UTF-8 but hold a NUL are still not text.
  const nulled = Buffer.from('one\u0000two')
  await writeFile(join(base, 'src/nulled.txt'), nulled)
  expect(await actions.read({ path: 'src/nulled.txt' }, ctx)).toMatchObject({ state: 'binary' })

  // Bytes that are neither UTF-8 nor a NUL are not text either.
  const other = Buffer.from([0x89, 0xff, 0xfe])
  await writeFile(join(base, 'src/other.bin'), other)
  expect(await actions.read({ path: 'src/other.bin' }, ctx)).toMatchObject({ state: 'binary' })
})

it('returns the first 256 KB of a longer text, as cut, with its full size', async () => {
  expect(MAX_BYTES).toBe(CAP)
  const base = await root('one\n')
  const ctx = context(base, 7)
  const first = 'a'.repeat(CAP)
  await writeFile(join(base, 'src/big.txt'), `${first}${'z'.repeat(1000)}`)

  const read = await actions.read({ path: 'src/big.txt' }, ctx)

  expect(read).toMatchObject({ state: 'cut', size: CAP + 1000 })
  expect(read.state === 'cut' && read.text).toBe(first)
  expect(read.state === 'cut' && read.text.length).toBe(CAP)

  // A text of exactly the cap is whole, not cut.
  await writeFile(join(base, 'src/exact.txt'), first)
  expect(await actions.read({ path: 'src/exact.txt' }, ctx)).toEqual({
    state: 'text',
    path: 'src/exact.txt',
    text: first,
    size: CAP,
  })

  // A cut that splits a character returns the text before it, not the character's first bytes.
  const head = 'a'.repeat(CAP - 2)
  await writeFile(join(base, 'src/split.txt'), `${head}€`)
  expect(await actions.read({ path: 'src/split.txt' }, ctx)).toMatchObject({
    state: 'cut',
    text: head,
  })

  // A file of exactly the cap that ends in half a character is not text: nothing was cut, so nothing falls off.
  const half = Buffer.concat([Buffer.alloc(CAP - 1, 0x61), Buffer.from([0xe2])])
  await writeFile(join(base, 'src/half.txt'), half)
  expect(await actions.read({ path: 'src/half.txt' }, ctx)).toMatchObject({ state: 'binary' })

  // A byte that is not UTF-8 at the cut keeps the file not text, though three bytes could fall off its end.
  const broken = Buffer.concat([
    Buffer.alloc(CAP - 1, 0x61),
    Buffer.from([0xff]),
    Buffer.from('tail'),
  ])
  await writeFile(join(base, 'src/broken.txt'), broken)
  expect(await actions.read({ path: 'src/broken.txt' }, ctx)).toMatchObject({ state: 'binary' })
})

/** A file the answer reads through: its bytes, the type and size it reports, and whether it was closed. */
function opened(bytes: Buffer, options: { isFile?: boolean; size?: number } = {}) {
  const state = { closed: false }
  const file = {
    handle: {
      read: async (buffer: Buffer, offset: number, length: number) => {
        const count = Math.min(length, bytes.length)
        bytes.copy(buffer, offset, 0, count)
        return { buffer, bytesRead: count }
      },
      stat: async () => ({
        isFile: () => options.isFile ?? true,
        size: options.size ?? bytes.length,
      }),
      close: async () => {
        state.closed = true
      },
    },
  } as unknown as Opened
  return { file, state }
}

it('answers a path that is not a file as missing, and lets every other refusal through', async () => {
  const base = await root('one\n')
  const ctx = context(base, 7)
  for (const code of ['ENOENT', 'ENOTDIR', 'EACCES']) expect(missingCode(code)).toBe(true)
  for (const code of ['EIO', 'EMFILE', undefined]) expect(missingCode(code)).toBe(false)

  // A file's name used as a folder is no file to preview.
  expect(await actions.read({ path: 'src/a.ts/x' }, ctx)).toEqual({
    state: 'missing',
    path: 'src/a.ts/x',
  })

  // The open is read-only and never waits, so a pipe with no writer cannot park a worker.
  expect(openFlags & (constants.O_WRONLY | constants.O_RDWR)).toBe(0)
  expect(openFlags & constants.O_NONBLOCK).toBe(constants.O_NONBLOCK)
  const calls: { path: string; flags: number }[] = []
  const opener = (async (path: string, flags: number) => {
    calls.push({ path, flags })
    return { handle: {} }
  }) as unknown as typeof open
  expect(await openFile('/repo/src/a.ts', opener)).toEqual({ handle: {} })
  expect(calls).toEqual([{ path: '/repo/src/a.ts', flags: openFlags }])
  // A refusal the preview knows answers undefined, and the fake sees the path it was asked for.
  const refusing = (async () => {
    throw Object.assign(new Error('gone'), { code: 'ENOENT' })
  }) as unknown as typeof open
  expect(await openFile('/repo/src/gone.ts', refusing)).toBeUndefined()
})

it('cuts a character only where the cut splits it', async () => {
  const base = await root('one\n')
  const ctx = context(base, 7)
  // The text, then a character of each UTF-8 length the cut can land in, at each byte it can include.
  const cases: [string, string][] = [
    ['a'.repeat(CAP - 1), '¢'],
    ['a'.repeat(CAP - 2), '\u0800'],
    ['a'.repeat(CAP - 3), '😀'],
    ['a'.repeat(CAP - 1), '😀'],
    ['a'.repeat(CAP - 2), '\u{10000}'],
    ['a'.repeat(CAP - 2), '\u{10FFFF}'],
    ['a'.repeat(CAP - 2), '¢'],
  ]
  // A lead byte whose second byte is out of range starts no character: the bytes are malformed, not incomplete.
  const malformed = Buffer.concat([
    Buffer.alloc(CAP - 2, 0x61),
    Buffer.from([0xe0, 0x80]),
    Buffer.from('tail'),
  ])
  await writeFile(join(base, 'src/malformed.txt'), malformed)
  expect(await actions.read({ path: 'src/malformed.txt' }, ctx)).toMatchObject({ state: 'binary' })

  for (const [head, character] of cases) {
    const whole = head + character
    await writeFile(join(base, 'src/cut.txt'), Buffer.from(`${whole}tail`))
    const read = await actions.read({ path: 'src/cut.txt' }, ctx)
    expect(read).toMatchObject({ state: 'cut' })
    const expected = Buffer.byteLength(whole) <= CAP ? whole : head
    expect([head, character, read.state === 'cut' && read.text]).toEqual([
      head,
      character,
      expected,
    ])
  }
})

it('closes the file it read, also when it has no text to answer', async () => {
  const text = opened(Buffer.from('one\n'))
  expect(await answer(text.file, 'a.ts')).toEqual({
    state: 'text',
    path: 'a.ts',
    text: 'one\n',
    size: 4,
  })
  expect(text.state.closed).toBe(true)

  const folder = opened(Buffer.alloc(0), { isFile: false })
  expect(await answer(folder.file, 'src')).toEqual({ state: 'missing', path: 'src' })
  expect(folder.state.closed).toBe(true)

  const binary = opened(Buffer.from([0xff]))
  expect(await answer(binary.file, 'b.bin')).toMatchObject({ state: 'binary' })
  expect(binary.state.closed).toBe(true)
})

/** The four image types, each with the bytes of its signature and a byte that keeps the bytes not text. */
const pictures = [
  ['png', 'image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01])],
  ['jpeg', 'image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])],
  ['webp', 'image/webp', Buffer.from([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x00])],
  ['gif', 'image/gif', Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x00])],
] as const

it('answers an image by content with its base64 data, MIME type, size and path', async () => {
  const base = await root('one\n')
  const ctx = context(base, 7)
  for (const [name, mimeType, bytes] of pictures) {
    const path = `src/shot.${name}`
    await writeFile(join(base, path), bytes)
    expect(await actions.read({ path }, ctx)).toEqual({
      state: 'image',
      path,
      data: bytes.toString('base64'),
      mimeType,
      size: bytes.byteLength,
    })
  }
  // GIF87a is a GIF as well as GIF89a.
  const old = Buffer.from([0x47, 0x49, 0x46, 0x38, 0x37, 0x61, 0x01, 0x00, 0x00])
  await writeFile(join(base, 'src/old.gif'), old)
  expect(await actions.read({ path: 'src/old.gif' }, ctx)).toMatchObject({
    state: 'image',
    mimeType: 'image/gif',
  })
})

it('decides an image by its bytes, not its name', async () => {
  const base = await root('one\n')
  const ctx = context(base, 7)
  const [, mimeType, png] = pictures[0]
  await writeFile(join(base, 'src/picture.txt'), png)
  expect(await actions.read({ path: 'src/picture.txt' }, ctx)).toEqual({
    state: 'image',
    path: 'src/picture.txt',
    data: png.toString('base64'),
    mimeType,
    size: png.byteLength,
  })
  await writeFile(join(base, 'src/notes.png'), 'plain text\n')
  expect(await actions.read({ path: 'src/notes.png' }, ctx)).toEqual({
    state: 'text',
    path: 'src/notes.png',
    text: 'plain text\n',
    size: 11,
  })
})

it('answers an image of exactly 32 MiB, and an image one byte more with no data', async () => {
  expect(MAX_IMAGE_BYTES).toBe(32 * 1024 * 1024)
  const base = await root('one\n')
  const ctx = context(base, 7)
  const png = pictures[0][2]
  const exact = Buffer.alloc(MAX_IMAGE_BYTES)
  png.copy(exact)
  await writeFile(join(base, 'src/exact.png'), exact)
  expect(await actions.read({ path: 'src/exact.png' }, ctx)).toEqual({
    state: 'image',
    path: 'src/exact.png',
    data: exact.toString('base64'),
    mimeType: 'image/png',
    size: MAX_IMAGE_BYTES,
  })
  const over = Buffer.alloc(MAX_IMAGE_BYTES + 1)
  png.copy(over)
  await writeFile(join(base, 'src/over.png'), over)
  expect(await actions.read({ path: 'src/over.png' }, ctx)).toEqual({
    state: 'image-large',
    path: 'src/over.png',
    size: MAX_IMAGE_BYTES + 1,
  })
})

it('answers bytes that are neither text nor an image with their size and no image data', async () => {
  const base = await root('one\n')
  const ctx = context(base, 7)
  const cases: [string, Buffer][] = [
    ['src/nulled.txt', Buffer.from('one\u0000two')],
    ['src/other.bin', Buffer.from([0x89, 0xff, 0xfe])],
    ['src/short.png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0b, 0x00])],
    ['src/false.jpg', Buffer.from([0xff, 0xd8, 0x00, 0x00])],
    ['src/gif88.txt', Buffer.from([0x47, 0x49, 0x46, 0x38, 0x38, 0x61, 0x00])],
    ['src/wave.bin', Buffer.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45, 0x00])],
    ['src/webp-only.bin', Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])],
  ]
  for (const [path, bytes] of cases) {
    await writeFile(join(base, path), bytes)
    expect(await actions.read({ path }, ctx)).toEqual({
      state: 'binary',
      path,
      size: bytes.byteLength,
    })
  }
})

/**
 * A file whose reads return at most `chunk` bytes, as a short read can, with `size` from stat and `available` bytes
 * before its end. It rejects an out-of-range read and fails if the reader does not stop at the end of the file.
 */
function chunked(bytes: Buffer, options: { chunk: number; size?: number; available?: number }) {
  const size = options.size ?? bytes.length
  const available = options.available ?? bytes.length
  let reads = 0
  const file = {
    handle: {
      read: async (buffer: Buffer, offset: number, length: number, position: number) => {
        reads++
        if (reads > 100) throw new Error('Kept reading after the end of the file')
        if (offset < 0 || length < 0 || offset + length > buffer.length)
          throw new RangeError('Read out of range')
        if (position >= available || length === 0) return { buffer, bytesRead: 0 }
        const count = Math.min(length, options.chunk, available - position)
        bytes.copy(buffer, offset, position, position + count)
        return { buffer, bytesRead: count }
      },
      stat: async () => ({ isFile: () => true, size }),
      close: async () => {},
    },
  } as unknown as Opened
  return file
}

it('reads an image in short reads until its size is reached', async () => {
  const png = pictures[0][2]
  expect(await answer(chunked(png, { chunk: 3 }), 'shot.png')).toEqual({
    state: 'image',
    path: 'shot.png',
    data: png.toString('base64'),
    mimeType: 'image/png',
    size: png.byteLength,
  })
})

it('stops an image read at the end of the file before its size', async () => {
  const png = pictures[0][2]
  const available = png.subarray(0, png.byteLength - 1)
  expect(
    await answer(chunked(png, { chunk: 3, size: png.byteLength, available: available.byteLength }), 'shot.png'),
  ).toEqual({
    state: 'image',
    path: 'shot.png',
    data: available.toString('base64'),
    mimeType: 'image/png',
    size: png.byteLength,
  })
})

it('refuses an argument that does not name a path', async () => {
  const ctx = context(await root('one\n'), 7)
  const wrong: unknown[] = [null, 'src/a.ts', {}, { path: '' }, { path: 3 }, [['src/a.ts']]]
  for (const args of wrong)
    await expect(actions.read(args as JsonValue, ctx)).rejects.toThrow('Expected { path }')
})
