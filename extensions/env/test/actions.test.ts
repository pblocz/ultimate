import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { parseEnv } from 'node:util'
import { afterEach, expect, it } from 'vitest'
import { createEnvController } from '@ultimate/lib/env.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import { DeleteAction, ListAction, SetAction } from '../refs.ts'
import { actions, userActions } from '../server.ts'
import envExtension from '../server.ts'

const baseEnv = { ...process.env }
const roots: string[] = []

afterEach(async () => {
  for (const root of roots.splice(0)) await removeTemp(root)
  for (const key of Object.keys(process.env)) if (!(key in baseEnv)) delete process.env[key]
  for (const [key, value] of Object.entries(baseEnv))
    if (process.env[key] !== value) process.env[key] = value
})

async function fixture() {
  const root = await temp('ultimate-env-ext-')
  roots.push(root)
  const projectRoot = join(root, 'project')
  const userHome = join(root, 'user')
  await mkdir(projectRoot, { recursive: true })
  await mkdir(userHome, { recursive: true })
  return {
    root,
    projectRoot,
    userHome,
    userDir: join(userHome, '.ultimate'),
    projectDir: join(projectRoot, '.ultimate'),
    userEnv: join(userHome, '.ultimate/env'),
    projectEnv: join(projectRoot, '.ultimate/env'),
  }
}

type Fixture = Awaited<ReturnType<typeof fixture>>

function host(f: Fixture, trusted: boolean | (() => boolean) = true): ExtensionHost {
  return {
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    projectAccess: { trusted: () => (typeof trusted === 'function' ? trusted() : trusted) },
  } as unknown as ExtensionHost
}

const bareHost = (f: Fixture) =>
  ({ userHome: f.userHome, projectRoot: f.projectRoot }) as unknown as ExtensionHost

const ctx = (hostValue: ExtensionHost) => ({ host: hostValue }) as ActionContext

async function write(path: string, content: string) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, content)
}

it('refuses blocked keys on set, lists an existing blocked row and deletes it', async () => {
  const f = await fixture()
  const ctxValue = ctx(host(f))
  await expect(
    actions.set({ layer: 'user', key: 'PATH', value: '/bin' }, ctxValue),
  ).rejects.toThrow('PATH is blocked; use PATH_PREPEND or PATH_APPEND')
  await expect(actions.set({ layer: 'user', key: 'HOME', value: '/home' }, ctxValue)).rejects.toThrow(
    'HOME is blocked; the loader ignores it',
  )
  await expect(
    actions.set({ layer: 'user', key: 'GIT_CONFIG_KEY_0', value: 'a' }, ctxValue),
  ).rejects.toThrow('GIT_CONFIG_KEY_0 is blocked; the loader ignores it')
  await expect(readFile(f.userEnv, 'utf8')).rejects.toThrow('ENOENT')
  await expect(readFile(f.projectEnv, 'utf8')).rejects.toThrow('ENOENT')

  await write(f.userEnv, '# keep\nPATH=/old\nOTHER=ok\n')
  expect(await actions.list(null, ctxValue)).toMatchObject({
    user: [
      { key: 'PATH', value: '/old' },
      { key: 'OTHER', value: 'ok' },
    ],
  })
  await expect(actions.set({ layer: 'user', key: 'PATH', value: '/new' }, ctxValue)).rejects.toThrow(
    'PATH is blocked; use PATH_PREPEND or PATH_APPEND',
  )
  expect(await readFile(f.userEnv, 'utf8')).toBe('# keep\nPATH=/old\nOTHER=ok\n')
  await actions.delete({ layer: 'user', key: 'PATH' }, ctxValue)
  expect(await readFile(f.userEnv, 'utf8')).toBe('# keep\nOTHER=ok\n')
})

it('lists both paths, trust and each layer rows, with parsed values before expansion and last duplicates', async () => {
  const f = await fixture()
  await write(
    f.userEnv,
    [
      '# comment',
      'QUOTED="hello world"',
      'REF=${OTHER}',
      'PLAIN=first',
      'PLAIN=second',
      'MULTI="line1',
      'line2"',
    ].join('\n'),
  )
  await write(f.projectEnv, 'PROJECT_ONLY=value\nPLAIN=project\n')

  const untrusted = await actions.list(null, ctx(host(f, false)))
  expect(untrusted).toEqual({
    userPath: f.userEnv,
    projectPath: f.projectEnv,
    trusted: false,
    user: [
      { key: 'QUOTED', value: 'hello world' },
      { key: 'REF', value: '${OTHER}' },
      { key: 'PLAIN', value: 'second' },
      { key: 'MULTI', value: 'line1\nline2' },
    ],
    project: [],
  })
  // Without `projectAccess`, the project layer is not trusted either.
  expect(await actions.list(null, ctx(bareHost(f)))).toMatchObject({
    trusted: false,
    project: [],
  })

  const trusted = await actions.list(null, ctx(host(f)))
  expect(trusted).toEqual({
    userPath: f.userEnv,
    projectPath: f.projectEnv,
    trusted: true,
    user: [
      { key: 'QUOTED', value: 'hello world' },
      { key: 'REF', value: '${OTHER}' },
      { key: 'PLAIN', value: 'second' },
      { key: 'MULTI', value: 'line1\nline2' },
    ],
    project: [
      { key: 'PROJECT_ONLY', value: 'value' },
      { key: 'PLAIN', value: 'project' },
    ],
  })

  // An empty file lists no rows.
  await write(f.userEnv, '')
  expect((await actions.list(null, ctx(host(f)))).user).toEqual([])

  // A file that cannot be read reports the file path and keeps the cause.
  await rm(f.userEnv)
  await mkdir(f.userEnv, { recursive: true })
  const failure = await actions.list(null, ctx(host(f))).catch((error: unknown) => error)
  expect(failure).toBeInstanceOf(Error)
  expect((failure as Error).message).toContain(`Cannot read env file ${f.userEnv}`)
  expect((failure as Error).cause).toBeInstanceOf(Error)
})

it('validates set input, appends new keys, rewrites the last assignment and quotes values', async () => {
  const f = await fixture()
  const ctxValue = ctx(host(f))
  const invalid: [unknown, string][] = [
    [null, 'Layer must be user or project'],
    [undefined, 'Layer must be user or project'],
    ['x', 'Layer must be user or project'],
    [['x'], 'Layer must be user or project'],
    [{ layer: 'other', key: 'GOOD', value: 'x' }, 'Layer must be user or project'],
    [{ layer: 'user', key: '', value: 'x' }, 'Start with a letter or _; use only A–Z, a–z, 0–9 and _'],
    [
      { layer: 'user', value: 'x' },
      'Start with a letter or _; use only A–Z, a–z, 0–9 and _',
    ],
    [
      { layer: 'user', key: 5, value: 'x' },
      'Start with a letter or _; use only A–Z, a–z, 0–9 and _',
    ],
    [
      { layer: 'user', key: '1BAD', value: 'x' },
      'Start with a letter or _; use only A–Z, a–z, 0–9 and _',
    ],
    [
      { layer: 'user', key: 'BAD-KEY', value: 'x' },
      'Start with a letter or _; use only A–Z, a–z, 0–9 and _',
    ],
    [{ layer: 'user', key: 'GOOD', value: 5 }, 'Value must be a string'],
    [{ layer: 'user', key: 'GOOD' }, 'Value must be a string'],
  ]
  for (const [args, message] of invalid)
    await expect(actions.set(args as never, ctxValue)).rejects.toThrow(message)
  await expect(readFile(f.userEnv, 'utf8')).rejects.toThrow('ENOENT')

  // A missing layer file creates the folder and file and appends a line.
  expect(await actions.set({ layer: 'user', key: 'GOOD', value: 'plain' }, ctxValue)).toEqual({
    key: 'GOOD',
    value: 'plain',
  })
  expect(await readFile(f.userEnv, 'utf8')).toBe('GOOD=plain\n')
  expect((await stat(f.userEnv)).mode & 0o777).toBe(0o600)
  await actions.set({ layer: 'user', key: 'SECOND', value: 'two' }, ctxValue)
  expect(await readFile(f.userEnv, 'utf8')).toBe('GOOD=plain\nSECOND=two\n')

  // The trusted project layer writes its own file.
  expect(
    await actions.set({ layer: 'project', key: 'PROJECT_KEY', value: 'project' }, ctxValue),
  ).toEqual({ key: 'PROJECT_KEY', value: 'project' })
  expect(await readFile(f.projectEnv, 'utf8')).toBe('PROJECT_KEY=project\n')

  // A file without a trailing newline gets one before the appended line.
  await write(f.userEnv, 'EXISTING=1')
  await actions.set({ layer: 'user', key: 'NEW', value: 'value' }, ctxValue)
  expect(await readFile(f.userEnv, 'utf8')).toBe('EXISTING=1\nNEW=value\n')

  // A row edit rewrites only the key's last assignment as a whole, keeping comments, blank lines,
  // an export prefix, inline comments and every other line's quoting.
  await write(
    f.userEnv,
    [
      '# top comment',
      'export   KEEP_ME = "unchanged"',
      'BLANK=',
      '',
      'TARGET=old',
      'TARGET="first line',
      'second line"',
      "AFTER='single'",
      'VISIBLE=old # keep this',
      'QUOTED_NOTE="old" # keep quoted note',
      'UNQUOTED_NOTE=old',
      'TRAILING_SPACES=old   ',
      'TRAILING_TAB=old\t',
      'EMPTY=   ',
    ].join('\n'),
  )
  await actions.set({ layer: 'user', key: 'TARGET', value: 'a value' }, ctxValue)
  await actions.set({ layer: 'user', key: 'KEEP_ME', value: 'new' }, ctxValue)
  await actions.set({ layer: 'user', key: 'VISIBLE', value: 'new' }, ctxValue)
  await actions.set({ layer: 'user', key: 'QUOTED_NOTE', value: 'new' }, ctxValue)
  await actions.set({ layer: 'user', key: 'UNQUOTED_NOTE', value: 'new' }, ctxValue)
  await actions.set({ layer: 'user', key: 'TRAILING_SPACES', value: 'new' }, ctxValue)
  await actions.set({ layer: 'user', key: 'TRAILING_TAB', value: 'new' }, ctxValue)
  await actions.set({ layer: 'user', key: 'EMPTY', value: 'new' }, ctxValue)
  expect(await readFile(f.userEnv, 'utf8')).toBe(
    [
      '# top comment',
      'export   KEEP_ME=new',
      'BLANK=',
      '',
      'TARGET=old',
      "TARGET='a value'",
      "AFTER='single'",
      'VISIBLE=new # keep this',
      'QUOTED_NOTE=new # keep quoted note',
      'UNQUOTED_NOTE=new',
      'TRAILING_SPACES=new   ',
      'TRAILING_TAB=new\t',
      'EMPTY=new',
    ].join('\n'),
  )

  // Values that need quoting are written in a style the parser reads back unchanged.
  const values: Record<string, string> = {
    SPACED: 'hello world',
    HASH: 'hash#value',
    SINGLE: "quote's",
    DOUBLE: 'say "hi"',
    BOTH: "both'\"",
    BACKTICK: 'back`tick',
    BACKSLASH: 'C:\\path',
    NEWLINE: 'line1\nline2',
    ESCAPE: "single'\\n",
    MIXED: 'a b#c',
  }
  for (const [key, value] of Object.entries(values))
    await actions.set({ layer: 'user', key, value }, ctxValue)
  const content = await readFile(f.userEnv, 'utf8')
  const parsed = parseEnv(content)
  for (const [key, value] of Object.entries(values)) expect(parsed[key]).toBe(value)
  expect(content).toContain("SPACED='hello world'")
  expect(content).toContain("HASH='hash#value'")
  expect(content).toContain('SINGLE="quote\'s"')
  expect(content).toContain("DOUBLE='say \"hi\"'")
  expect(content).toContain("BACKTICK='back`tick'")

  // No quote style can hold a value with ', " and a backtick: it fails and changes nothing.
  const before = await readFile(f.userEnv, 'utf8')
  await expect(
    actions.set({ layer: 'user', key: 'UNWRITABLE', value: 'a\'"`b' }, ctxValue),
  ).rejects.toThrow('This value cannot be written to a .env file')
  expect(await readFile(f.userEnv, 'utf8')).toBe(before)
})

it('removes every assignment of a key and keeps every other line unchanged', async () => {
  const f = await fixture()
  const ctxValue = ctx(host(f))
  await write(
    f.userEnv,
    [
      '# top comment',
      '',
      'KEEP=1',
      'GONE=first',
      'export GONE=second',
      'MULTI="a',
      'b"',
      'GONE=third',
      'TAIL=last',
    ].join('\n'),
  )
  await actions.delete({ layer: 'user', key: 'GONE' }, ctxValue)
  expect(await readFile(f.userEnv, 'utf8')).toBe(
    ['# top comment', '', 'KEEP=1', 'MULTI="a', 'b"', 'TAIL=last'].join('\n'),
  )
  expect((await stat(f.userEnv)).mode & 0o777).toBe(0o600)

  // A key that is not in the file leaves it unchanged, including its mode.
  const unchanged = await readFile(f.userEnv, 'utf8')
  await write(f.userEnv, unchanged)
  await rm(f.userEnv)
  await writeFile(f.userEnv, unchanged, { mode: 0o644 })
  await expect(actions.delete({ layer: 'user', key: 'MISSING' }, ctxValue)).resolves.toEqual({
    key: 'MISSING',
  })
  expect(await readFile(f.userEnv, 'utf8')).toBe(unchanged)
  expect((await stat(f.userEnv)).mode & 0o777).toBe(0o644)

  const invalid: [unknown, string][] = [
    [null, 'Layer must be user or project'],
    [undefined, 'Layer must be user or project'],
    [{ layer: 'other', key: 'KEEP' }, 'Layer must be user or project'],
    [{ layer: 'user', key: '' }, 'Start with a letter or _; use only A–Z, a–z, 0–9 and _'],
    [
      { layer: 'user' },
      'Start with a letter or _; use only A–Z, a–z, 0–9 and _',
    ],
    [
      { layer: 'user', key: 5 },
      'Start with a letter or _; use only A–Z, a–z, 0–9 and _',
    ],
    [
      { layer: 'user', key: 'BAD-KEY' },
      'Start with a letter or _; use only A–Z, a–z, 0–9 and _',
    ],
  ]
  for (const [args, message] of invalid)
    await expect(actions.delete(args as never, ctxValue)).rejects.toThrow(message)

  // A missing layer file stays missing.
  const missing = await fixture()
  await actions.delete({ layer: 'user', key: 'ANYTHING' }, ctx(host(missing)))
  await expect(readFile(missing.userEnv, 'utf8')).rejects.toThrow('ENOENT')
  await expect(
    actions.delete({ layer: 'project', key: 'ANYTHING' }, ctx(host(missing))),
  ).resolves.toEqual({ key: 'ANYTHING' })
  await expect(readFile(missing.projectEnv, 'utf8')).rejects.toThrow('ENOENT')

  await write(f.projectEnv, 'PROJECT_KEY=1\n')
  await expect(
    actions.delete({ layer: 'project', key: 'PROJECT_KEY' }, ctxValue),
  ).resolves.toEqual({ key: 'PROJECT_KEY' })
  expect(await readFile(f.projectEnv, 'utf8')).toBe('')
})

it('is user-only for set and delete, and refuses the project layer while untrusted', async () => {
  expect(userActions).toEqual(['set', 'delete'])
  expect(userActions).not.toContain('list')
  expect(Object.keys(actions)).toEqual(['list', 'set', 'delete'])
  expect(ListAction).toEqual({ extension: 'env', name: 'list' })
  expect(SetAction).toEqual({ extension: 'env', name: 'set' })
  expect(DeleteAction).toEqual({ extension: 'env', name: 'delete' })

  const f = await fixture()
  await write(f.projectEnv, 'KEEP=1\nFOO=old\n')
  for (const untrusted of [host(f, false), bareHost(f)]) {
    const ctxValue = ctx(untrusted)
    await expect(actions.set({ layer: 'project', key: 'FOO', value: 'new' }, ctxValue)).rejects.toThrow(
      "This project's setup is not trusted",
    )
    await expect(actions.delete({ layer: 'project', key: 'FOO' }, ctxValue)).rejects.toThrow(
      "This project's setup is not trusted",
    )
    expect(await readFile(f.projectEnv, 'utf8')).toBe('KEEP=1\nFOO=old\n')
  }
  // The user layer still changes while the project is untrusted.
  await actions.set({ layer: 'user', key: 'USER_KEY', value: 'ok' }, ctx(host(f, false)))
  expect(await readFile(f.userEnv, 'utf8')).toBe('USER_KEY=ok\n')
  await actions.delete({ layer: 'user', key: 'USER_KEY' }, ctx(host(f, false)))
  expect(await readFile(f.userEnv, 'utf8')).toBe('')
  expect(envExtension(host(f)).name).toBe('env')
})

it('writes a file the env controller loads on its next reload', async () => {
  const f = await fixture()
  const key = 'ENV_EXT_RELOAD_VALUE'
  delete process.env[key]
  const controller = await createEnvController({
    userHome: f.userHome,
    projectRoot: f.projectRoot,
    trusted: () => true,
  })
  try {
    await actions.set({ layer: 'user', key, value: 'from-settings' }, ctx(host(f)))
    await controller.reload()
    expect(process.env[key]).toBe('from-settings')
    await actions.delete({ layer: 'user', key }, ctx(host(f)))
    await controller.reload()
    expect(process.env[key]).toBeUndefined()
  } finally {
    await controller.close()
  }
})
