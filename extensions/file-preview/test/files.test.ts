import { chmod, mkdir, realpath, rm, truncate, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import type { JsonValue } from '@earendil-works/chord/json'
import { Files } from '@ultimate/ext/files/api.ts'
import type { FileRecord, FilesService, OpenedFile } from '@ultimate/ext/files/api.ts'
import { inspectFile, openHandle, registerInto } from '@ultimate/ext/files/registry.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import { MAX_BYTES } from '../limits.ts'
import { absolutePath, actions, answer } from '../server.ts'

/** The cap the task fixes: a longer text shows its first 256 KB. */
const CAP = 262_144

/** A handle-shaped value: 32 lowercase hex digits. */
const HANDLE = expect.stringMatching(/^[0-9a-f]{32}$/)

const cleanup: string[] = []
afterEach(async () => {
  for (const base of cleanup.splice(0)) await removeTemp(base)
})

/**
 * A `Files` service built from the real registry functions over an in-memory handle map: what `files` provides,
 * without a durable harness.
 */
function memoryFiles(roots: { userHome: string; projectRoot: string }) {
  const handles: Record<string, FileRecord> = {}
  const files: FilesService = {
    async register(path, options) {
      const prepared = await inspectFile(path, options.kind, roots)
      return registerInto(handles, prepared, options)
    },
    async registerIn(_tx, path, options) {
      const prepared = await inspectFile(path, options.kind, roots)
      return registerInto(handles, prepared, options)
    },
    async open(handle) {
      return openHandle(handles, handle, roots)
    },
  }
  return { files, handles }
}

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
 * read that takes the wrong folder answers other text or no file. Its host serves the `Files` service over `base`.
 */
function context(base: string, conversationId: number, overrides: Partial<FilesService> = {}) {
  const roots = { userHome: join(base, 'home'), projectRoot: join(base, 'project') }
  const { files: memory, handles } = memoryFiles(roots)
  const files: FilesService = { ...memory, ...overrides }
  const ctx = {
    conversationId,
    host: {
      conversations: () => [
        { id: 8, cwd: join(base, 'project'), busy: false },
        { id: 7, cwd: base, busy: false },
      ],
      projectRoot: roots.projectRoot,
      userHome: roots.userHome,
      projectSettings: async () => ({}),
      need: (api: unknown) => {
        if (api !== Files) throw new Error('Unexpected service')
        return files
      },
    },
    signal: new AbortController().signal,
  } as unknown as ActionContext
  return { ctx, files, handles }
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
  const roots = { userHome: join(base, 'home'), projectRoot: join(base, 'project') }
  const { files, handles } = memoryFiles(roots)
  const ctx = {
    conversationId: 7,
    host: {
      conversations: () => [{ id: 7, cwd: join(base, 'conv'), busy: false }],
      projectRoot: roots.projectRoot,
      userHome: roots.userHome,
      projectSettings: async () => ({
        folders: { [join(base, 'one')]: {}, [join(base, 'two')]: {} },
      }),
      need: (api: unknown) => {
        if (api !== Files) throw new Error('Unexpected service')
        return files
      },
    },
    signal: new AbortController().signal,
  } as unknown as ActionContext
  return { base, ctx, put, files, handles }
}

it('resolves a relative path against the conversation folder, and an absolute or ~/ path as written', async () => {
  const first = await root('first\n')
  const second = await root('second\n')
  await writeFile(join(second, 'home/notes.md'), 'home\n')
  const { ctx } = context(second, 7)

  expect(await actions.read({ path: 'src/a.ts' }, ctx)).toEqual({
    state: 'text',
    path: 'src/a.ts',
    text: 'second\n',
    size: 7,
    handle: HANDLE,
  })
  expect(await actions.read({ path: join(first, 'src/a.ts') }, ctx)).toMatchObject({
    state: 'text',
    text: 'first\n',
    handle: HANDLE,
  })
  expect(await actions.read({ path: '~/notes.md' }, ctx)).toMatchObject({
    state: 'text',
    text: 'home\n',
    handle: HANDLE,
  })
  // A call for a conversation the harness does not list reads against the project.
  expect(await actions.read({ path: 'src/a.ts' }, context(second, 99).ctx)).toMatchObject({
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
    handle: HANDLE,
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
      handle: HANDLE,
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
    handle: HANDLE,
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
    handle: HANDLE,
  })
  expect(await actions.read({ path: '~/notes.md' }, ctx)).toEqual({
    state: 'text',
    path: '~/notes.md',
    text: 'home\n',
    size: 5,
    handle: HANDLE,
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
    handle: HANDLE,
  })
  expect(await actions.read({ path: join(base, 'home/notes.md') }, broken)).toEqual({
    state: 'text',
    path: join(base, 'home/notes.md'),
    text: 'home\n',
    size: 5,
    handle: HANDLE,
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
    handle: HANDLE,
  })
  expect(await actions.read({ path: 'src/b.ts' }, broken)).toEqual({
    state: 'text',
    path: 'src/b.ts',
    text: 'project\n',
    size: 8,
    handle: HANDLE,
  })
})

it('answers the protected state, with no text and no handle, for a secret and for a .env file', async () => {
  const base = await root('one\n')
  const { ctx, handles } = context(base, 7)
  await mkdir(join(base, 'home/.ultimate'), { recursive: true })
  const secrets = join(base, 'home/.ultimate/secrets.json')
  await writeFile(secrets, '{"token":"x"}\n')
  const env = join(base, '.env')
  await writeFile(env, 'TOKEN=x\n')

  expect(await actions.read({ path: secrets }, ctx)).toEqual({ state: 'protected', path: secrets })
  expect(await actions.read({ path: env }, ctx)).toEqual({ state: 'protected', path: env })
  expect(Object.keys(handles)).toEqual([])

  // A protected file in the first folder stops the folder order, though a later folder holds a plain file of its name.
  await writeFile(join(base, 'project/.env'), 'TOKEN=plain\n')
  expect(await actions.read({ path: '.env' }, ctx)).toEqual({ state: 'protected', path: '.env' })
  expect(Object.keys(handles)).toEqual([])
})

it('registers a text file as a preview handle of the shown conversation, resolves it with Files.open and reuses it', async () => {
  const base = await root('one\n')
  const { ctx, files, handles } = context(base, 7)

  const first = await actions.read({ path: 'src/a.ts' }, ctx)
  expect(first).toEqual({
    state: 'text',
    path: 'src/a.ts',
    text: 'one\n',
    size: 4,
    handle: HANDLE,
  })
  const handle = (first as { handle: string }).handle
  expect(Object.keys(handles)).toEqual([handle])
  expect(handles[handle]).toMatchObject({
    kind: 'preview',
    conversation: 7,
    name: 'a.ts',
    size: 4,
    path: await realpath(join(base, 'src/a.ts')),
  })
  const served = await files.open(handle)
  expect(served).toMatchObject({ name: 'a.ts', size: 4 })
  await served?.file.close()

  // A second read in the same conversation answers the same handle and record.
  expect(await actions.read({ path: 'src/a.ts' }, ctx)).toEqual(first)
  expect(Object.keys(handles)).toEqual([handle])
})

it('reads a locked file and a path that is not a folder as missing, and rejects any other failure', async () => {
  const base = await root('one\n')
  const { ctx } = context(base, 7)
  const locked = join(base, 'src/locked.txt')
  await writeFile(locked, 'secret\n')
  await chmod(locked, 0o000)
  try {
    expect(await actions.read({ path: 'src/locked.txt' }, ctx)).toEqual({
      state: 'missing',
      path: 'src/locked.txt',
    })
  } finally {
    await chmod(locked, 0o644)
  }

  // A file's name used as a folder is no file to preview.
  expect(await actions.read({ path: 'src/a.ts/x' }, ctx)).toEqual({
    state: 'missing',
    path: 'src/a.ts/x',
  })

  // Any other refusal of the open is not swallowed: a path with a NUL byte in it cannot be opened.
  await expect(actions.read({ path: 'src/a\u0000b.ts' }, ctx)).rejects.toThrow(/null bytes/)
})

it('says why it has no text: the file is gone, or its bytes are not text', async () => {
  const base = await root('one\n')
  const { ctx } = context(base, 7)

  expect(await actions.read({ path: 'src/gone.ts' }, ctx)).toEqual({
    state: 'missing',
    path: 'src/gone.ts',
  })
  // A folder is no file to preview.
  expect(await actions.read({ path: 'src' }, ctx)).toMatchObject({ state: 'missing' })

  // Bytes that are valid UTF-8 but hold a NUL are still not text.
  const nulled = Buffer.from('one\u0000two')
  await writeFile(join(base, 'src/nulled.txt'), nulled)
  expect(await actions.read({ path: 'src/nulled.txt' }, ctx)).toEqual({
    state: 'binary',
    path: 'src/nulled.txt',
    handle: HANDLE,
    name: 'nulled.txt',
    size: nulled.byteLength,
    mimeType: 'text/plain',
  })

  // Bytes that are neither UTF-8 nor a NUL are not text either.
  const other = Buffer.from([0x89, 0xff, 0xfe])
  await writeFile(join(base, 'src/other.bin'), other)
  expect(await actions.read({ path: 'src/other.bin' }, ctx)).toEqual({
    state: 'binary',
    path: 'src/other.bin',
    handle: HANDLE,
    name: 'other.bin',
    size: other.byteLength,
    mimeType: 'application/octet-stream',
  })
})

it('returns the first 256 KB of a longer text, as cut, with its full size and a handle', async () => {
  expect(MAX_BYTES).toBe(CAP)
  const base = await root('one\n')
  const { ctx } = context(base, 7)
  const first = 'a'.repeat(CAP)
  await writeFile(join(base, 'src/big.txt'), `${first}${'z'.repeat(1000)}`)

  const read = await actions.read({ path: 'src/big.txt' }, ctx)

  expect(read).toMatchObject({ state: 'cut', size: CAP + 1000, handle: HANDLE })
  expect(read.state === 'cut' && read.text).toBe(first)
  expect(read.state === 'cut' && read.text.length).toBe(CAP)

  // A text of exactly the cap is whole, not cut.
  await writeFile(join(base, 'src/exact.txt'), first)
  expect(await actions.read({ path: 'src/exact.txt' }, ctx)).toEqual({
    state: 'text',
    path: 'src/exact.txt',
    text: first,
    size: CAP,
    handle: HANDLE,
  })

  // A cut that splits a character returns the text before it, not the character's first bytes.
  const head = 'a'.repeat(CAP - 2)
  await writeFile(join(base, 'src/split.txt'), `${head}€`)
  expect(await actions.read({ path: 'src/split.txt' }, ctx)).toMatchObject({
    state: 'cut',
    text: head,
    handle: HANDLE,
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

/** A file the answer reads through: its bytes, the facts `open` reports and whether it was closed. */
function opened(
  bytes: Buffer,
  options: {
    name?: string
    mimeType?: string
    size?: number
    read?: OpenedFile['file']['read']
  } = {},
) {
  const state = { closed: false }
  const file = {
    file: {
      read:
        options.read ??
        (async (buffer: Buffer, offset: number, length: number, position: number) => {
          const count = Math.max(0, Math.min(length, bytes.length - position))
          bytes.copy(buffer, offset, position, position + count)
          return { buffer, bytesRead: count }
        }),
      close: async () => {
        state.closed = true
      },
    },
    size: options.size ?? bytes.length,
    mtimeMs: 1,
    name: options.name ?? 'a.ts',
    mimeType: options.mimeType ?? 'text/plain',
    inline: false,
    etag: 'W/"1"',
  } as unknown as OpenedFile
  return { file, state }
}

it('answers the text of the opened file and closes it, also when it has no text', async () => {
  const handle = 'a'.repeat(32)
  const text = opened(Buffer.from('one\n'))
  expect(await answer(text.file, 'a.ts', handle)).toEqual({
    state: 'text',
    path: 'a.ts',
    text: 'one\n',
    size: 4,
    handle,
  })
  expect(text.state.closed).toBe(true)

  const binary = opened(Buffer.from([0xff]), {
    name: 'b.bin',
    mimeType: 'application/octet-stream',
  })
  expect(await answer(binary.file, 'b.bin', handle)).toEqual({
    state: 'binary',
    path: 'b.bin',
    handle,
    name: 'b.bin',
    size: 1,
    mimeType: 'application/octet-stream',
  })
  expect(binary.state.closed).toBe(true)
})

/** The image, video and document headers of the six inline types and a PDF. */
const binaries: [string, string, Buffer, string][] = [
  [
    'png',
    'shot.png',
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
    'image/png',
  ],
  ['jpeg', 'shot.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), 'image/jpeg'],
  ['gif', 'anim.gif', Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x00]), 'image/gif'],
  [
    'webp',
    'pic.webp',
    Buffer.from([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x00]),
    'image/webp',
  ],
  ['mp4', 'clip.mp4', Buffer.from('\u0000\u0000\u0000\u0018ftypisom\u0000', 'latin1'), 'video/mp4'],
  [
    'webm',
    'clip.webm',
    Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from('webm'), Buffer.from([0])]),
    'video/webm',
  ],
  [
    'pdf',
    'report.pdf',
    Buffer.concat([
      Buffer.from('%PDF-1.4\n'),
      Buffer.from([0xe2, 0xe3, 0xcf, 0xd3]),
      Buffer.from('\n'),
    ]),
    'application/pdf',
  ],
]

it.each(binaries)(
  'answers a %s file as binary with a handle, its name, size and MIME type and no base64 data',
  async (_kind, name, bytes, mimeType) => {
    const base = await root('one\n')
    const { ctx, files } = context(base, 7)
    const path = `src/${name}`
    await writeFile(join(base, path), bytes)

    const read = await actions.read({ path }, ctx)
    expect(read).toEqual({
      state: 'binary',
      path,
      handle: HANDLE,
      name,
      size: bytes.byteLength,
      mimeType,
    })
    expect(JSON.stringify(read)).not.toContain('base64')
    const served = await files.open((read as { handle: string }).handle)
    expect(served).toMatchObject({ name, size: bytes.byteLength, mimeType })
    await served?.file.close()
  },
)

it('answers a 40 MiB PNG as binary with its handle and facts, not image-large', async () => {
  const base = await root('one\n')
  const { ctx } = context(base, 7)
  const [, , bytes, mimeType] = binaries[0]
  const path = join(base, 'src/huge.png')
  await writeFile(path, bytes)
  await truncate(path, 40 * 1024 * 1024)

  expect(await actions.read({ path: 'src/huge.png' }, ctx)).toEqual({
    state: 'binary',
    path: 'src/huge.png',
    handle: HANDLE,
    name: 'huge.png',
    size: 40 * 1024 * 1024,
    mimeType,
  })
})

it('decides an image by its bytes, not its name', async () => {
  const base = await root('one\n')
  const { ctx } = context(base, 7)
  const [, , png, mimeType] = binaries[0]
  await writeFile(join(base, 'src/picture.txt'), png)
  expect(await actions.read({ path: 'src/picture.txt' }, ctx)).toEqual({
    state: 'binary',
    path: 'src/picture.txt',
    handle: HANDLE,
    name: 'picture.txt',
    size: png.byteLength,
    mimeType,
  })
  await writeFile(join(base, 'src/notes.png'), 'plain text\n')
  expect(await actions.read({ path: 'src/notes.png' }, ctx)).toEqual({
    state: 'text',
    path: 'src/notes.png',
    text: 'plain text\n',
    size: 11,
    handle: HANDLE,
  })
})

it('answers bytes that are neither text nor an inline type as binary with their facts', async () => {
  const base = await root('one\n')
  const { ctx } = context(base, 7)
  const cases: [string, Buffer, string][] = [
    ['src/nulled.txt', Buffer.from('one\u0000two'), 'text/plain'],
    ['src/other.bin', Buffer.from([0x89, 0xff, 0xfe]), 'application/octet-stream'],
    [
      'src/short.png',
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0b, 0x00]),
      'application/octet-stream',
    ],
    ['src/false.jpg', Buffer.from([0xff, 0xd8, 0x00, 0x00]), 'application/octet-stream'],
    ['src/gif88.txt', Buffer.from([0x47, 0x49, 0x46, 0x38, 0x38, 0x61, 0x00]), 'text/plain'],
    [
      'src/wave.bin',
      Buffer.from([0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45, 0x00]),
      'application/octet-stream',
    ],
    [
      'src/webp-only.bin',
      Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
      'application/octet-stream',
    ],
  ]
  for (const [path, bytes, mimeType] of cases) {
    await writeFile(join(base, path), bytes)
    expect(await actions.read({ path }, ctx)).toEqual({
      state: 'binary',
      path,
      handle: HANDLE,
      name: path.split('/').at(-1),
      size: bytes.byteLength,
      mimeType,
    })
  }
})

it('reads the opened file in short reads until its size is reached', async () => {
  const bytes = Buffer.from('one\ntwo\n')
  const chunked = opened(bytes, {
    name: 'chunked.txt',
    size: bytes.length,
    read: (async (buffer: Buffer, offset: number, length: number, position: number) => {
      if (position >= bytes.length) return { buffer, bytesRead: 0 }
      const count = Math.min(length, 2, bytes.length - position)
      bytes.copy(buffer, offset, position, position + count)
      return { buffer, bytesRead: count }
    }) as OpenedFile['file']['read'],
  })
  expect(await answer(chunked.file, 'chunked.txt', 'b'.repeat(32))).toEqual({
    state: 'text',
    path: 'chunked.txt',
    text: 'one\ntwo\n',
    size: bytes.length,
    handle: 'b'.repeat(32),
  })
  expect(chunked.state.closed).toBe(true)
})

it('cuts a character only where the cut splits it', async () => {
  const base = await root('one\n')
  const { ctx } = context(base, 7)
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
    expect(read).toMatchObject({ state: 'cut', handle: HANDLE })
    const expected = Buffer.byteLength(whole) <= CAP ? whole : head
    expect([head, character, read.state === 'cut' && read.text]).toEqual([
      head,
      character,
      expected,
    ])
  }
})

it('answers missing when Files.open finds nothing after a successful register', async () => {
  const base = await root('one\n')
  const { ctx, handles } = context(base, 7, { open: async () => undefined })

  expect(await actions.read({ path: 'src/a.ts' }, ctx)).toEqual({
    state: 'missing',
    path: 'src/a.ts',
  })
  expect(Object.keys(handles)).toHaveLength(1)
})

it('rethrows an unexpected registration failure as it happened', async () => {
  const base = await root('one\n')
  const failures: unknown[] = [
    new Error('disk full'),
    Object.assign(new Error('unreadable without a cause'), { code: 'unreadable' }),
    Object.assign(new Error('not a registry failure'), { code: 'other' }),
  ]
  for (const failure of failures) {
    const { ctx } = context(base, 7, {
      register: async () => {
        throw failure
      },
    })
    await expect(actions.read({ path: 'src/a.ts' }, ctx)).rejects.toBe(failure)
  }
})

it('rethrows an EACCES cause when the refusal is not an unreadable file', async () => {
  const base = await root('one\n')
  const cause = Object.assign(new Error('open denied'), { code: 'EACCES' })
  const failure = Object.assign(new Error('other failure', { cause }), { code: 'other' })
  const { ctx } = context(base, 7, {
    register: async () => {
      throw failure
    },
  })
  await expect(actions.read({ path: 'src/a.ts' }, ctx)).rejects.toBe(cause)
})

it('refuses an argument that does not name a path', async () => {
  const { ctx } = context(await root('one\n'), 7)
  const wrong: unknown[] = [null, 'src/a.ts', {}, { path: '' }, { path: 3 }, [['src/a.ts']]]
  for (const args of wrong)
    await expect(actions.read(args as JsonValue, ctx)).rejects.toThrow('Expected { path }')
})
