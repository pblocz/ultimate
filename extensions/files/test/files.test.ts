import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { MAX_BYTES } from '../limits.ts'
import { absolutePath, actions } from '../server.ts'
import type { JsonValue } from '@earendil-works/chord/json'
import type { ActionContext } from '@ultimate/server/actions.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'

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
    },
    signal: new AbortController().signal,
  } as unknown as ActionContext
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

it('says why it has no text: the file is gone, or its bytes are not text', async () => {
  const base = await root('one\n')
  const ctx = context(base, 7)

  expect(await actions.read({ path: 'src/gone.ts' }, ctx)).toEqual({
    state: 'missing',
    path: 'src/gone.ts',
  })
  // A folder is no file to preview.
  expect(await actions.read({ path: 'src' }, ctx)).toMatchObject({ state: 'missing' })

  const picture = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff])
  await writeFile(join(base, 'src/shot.png'), picture)
  expect(await actions.read({ path: 'src/shot.png' }, ctx)).toEqual({
    state: 'binary',
    path: 'src/shot.png',
    size: picture.byteLength,
  })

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
  const base = await root('one\n')
  const ctx = context(base, 7)
  const first = 'a'.repeat(MAX_BYTES)
  await writeFile(join(base, 'src/big.txt'), `${first}${'z'.repeat(1000)}`)

  const read = await actions.read({ path: 'src/big.txt' }, ctx)

  expect(read).toMatchObject({ state: 'cut', size: MAX_BYTES + 1000 })
  expect(read.state === 'cut' && read.text).toBe(first)
  expect(read.state === 'cut' && read.text.length).toBe(MAX_BYTES)

  // A text of exactly the cap is whole, not cut.
  await writeFile(join(base, 'src/exact.txt'), first)
  expect(await actions.read({ path: 'src/exact.txt' }, ctx)).toEqual({
    state: 'text',
    path: 'src/exact.txt',
    text: first,
    size: MAX_BYTES,
  })

  // A cut that splits a character returns the text before it, not the character's first bytes.
  const head = 'a'.repeat(MAX_BYTES - 2)
  await writeFile(join(base, 'src/split.txt'), `${head}€`)
  expect(await actions.read({ path: 'src/split.txt' }, ctx)).toMatchObject({
    state: 'cut',
    text: head,
  })
})

it('refuses an argument that does not name a path', async () => {
  const ctx = context(await root('one\n'), 7)
  const wrong: unknown[] = [null, 'src/a.ts', {}, { path: '' }, { path: 3 }, [['src/a.ts']]]
  for (const args of wrong)
    await expect(actions.read(args as JsonValue, ctx)).rejects.toThrow('Expected { path }')
})
