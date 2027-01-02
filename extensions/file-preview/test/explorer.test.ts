/** The Files panel's server reads: the roots it offers and the entries of one folder. */
import { chmod, mkdir, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import type { ActionContext } from '@ultimate/server/actions.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import { actions, compareEntries, pollActions, userActions } from '../server.ts'

const cleanup: string[] = []
afterEach(async () => {
  for (const folder of cleanup.splice(0)) await removeTemp(folder)
})

async function base() {
  const folder = await temp()
  cleanup.push(folder)
  return folder
}

/** A context whose conversation 7 works in `cwd`, with the project root, home and `folders` setting given. */
function context({
  cwd,
  projectRoot,
  userHome,
  settings = {},
  conversationId = 7,
}: {
  cwd: string
  projectRoot: string
  userHome: string
  settings?: unknown
  conversationId?: number
}) {
  return {
    conversationId,
    host: {
      // Another conversation first, so a read that takes the wrong one answers its folder.
      conversations: () => [
        { id: 8, cwd: '/elsewhere', busy: false },
        { id: 7, cwd, busy: false },
      ],
      projectRoot,
      userHome,
      projectSettings: async () => settings,
    },
    signal: new AbortController().signal,
  } as unknown as ActionContext
}

it('answers the roots in order: the conversation, the project, each existing listed folder, home, then /', async () => {
  const root = await base()
  for (const folder of ['conv', 'project', 'two', 'home']) await mkdir(join(root, folder))
  const ctx = context({
    cwd: join(root, 'conv'),
    projectRoot: join(root, 'project'),
    userHome: join(root, 'home'),
    settings: { folders: { [join(root, 'two')]: {}, [join(root, 'missing')]: {} } },
  })

  expect(await actions.roots(null, ctx)).toEqual({
    roots: [
      {
        kind: 'conversation',
        key: 'conversation',
        label: 'This conversation',
        path: join(root, 'conv'),
      },
      { kind: 'project', key: 'project', label: 'Project', path: join(root, 'project') },
      {
        kind: 'folder',
        key: `folder:${join(root, 'two')}`,
        label: 'two',
        path: join(root, 'two'),
      },
      { kind: 'home', key: 'home', label: 'Home', path: join(root, 'home') },
      { kind: 'system', key: 'system', label: 'File system', path: '/' },
    ],
  })
})

it('shows a folder that two roots share once, with the first label', async () => {
  const root = await base()
  for (const folder of ['project', 'home']) await mkdir(join(root, folder))
  const ctx = context({
    cwd: join(root, 'project'),
    projectRoot: join(root, 'project'),
    userHome: join(root, 'home'),
    settings: { folders: { [join(root, 'home')]: {} } },
  })

  const { roots } = await actions.roots(null, ctx)
  // The conversation folder is the project root, so `Project` goes; the listed home folder comes before `Home`.
  expect(roots.map((one) => [one.label, one.path])).toEqual([
    ['This conversation', join(root, 'project')],
    ['home', join(root, 'home')],
    ['File system', '/'],
  ])
})

it('offers the project root as this conversation for a conversation it does not list, and keeps gone folders apart', async () => {
  const root = await base()
  await mkdir(join(root, 'home'))
  const ctx = context({
    cwd: join(root, 'gone-conv'),
    projectRoot: join(root, 'gone-project'),
    userHome: join(root, 'home'),
    conversationId: 99,
  })
  expect((await actions.roots(null, ctx)).roots.map((one) => [one.label, one.path])).toEqual([
    ['This conversation', join(root, 'gone-project')],
    ['Home', join(root, 'home')],
    ['File system', '/'],
  ])

  // Two folders that are gone are still two folders.
  const apart = context({
    cwd: join(root, 'gone-conv'),
    projectRoot: join(root, 'gone-project'),
    userHome: join(root, 'home'),
  })
  expect((await actions.roots(null, apart)).roots.map((one) => one.label)).toEqual([
    'This conversation',
    'Project',
    'Home',
    'File system',
  ])
})

it('names a listed folder that is the file system root by its path', async () => {
  const root = await base()
  for (const folder of ['conv', 'project', 'home']) await mkdir(join(root, folder))
  const ctx = context({
    cwd: join(root, 'conv'),
    projectRoot: join(root, 'project'),
    userHome: join(root, 'home'),
    settings: { folders: { '/': {} } },
  })
  const { roots } = await actions.roots(null, ctx)
  expect(roots.at(2)).toMatchObject({ kind: 'folder', label: '/', path: '/' })
})

it('still answers the other roots when the folders setting does not parse', async () => {
  const root = await base()
  for (const folder of ['conv', 'project', 'home']) await mkdir(join(root, folder))
  const ctx = context({
    cwd: join(root, 'conv'),
    projectRoot: join(root, 'project'),
    userHome: join(root, 'home'),
    settings: { folders: ['not', 'a', 'map'] },
  })

  const { roots } = await actions.roots(null, ctx)
  expect(roots.map((one) => one.label)).toEqual([
    'This conversation',
    'Project',
    'Home',
    'File system',
  ])
})

it('lists folders first, then files, each in case-insensitive name order, with dotfiles and links', async () => {
  const root = await base()
  const folder = join(root, 'list')
  await mkdir(folder)
  await mkdir(join(folder, 'a'))
  await mkdir(join(folder, 'B'))
  await mkdir(join(root, 'target'))
  await symlink(join(root, 'target'), join(folder, 'c-link'))
  for (const file of ['.hidden', 'a.txt', 'B.txt']) await writeFile(join(folder, file), '')
  await symlink(join(root, 'gone'), join(folder, 'd-link'))
  const ctx = context({ cwd: root, projectRoot: root, userHome: root })

  expect(await actions.list({ path: folder }, ctx)).toEqual({
    state: 'listed',
    path: folder,
    entries: [
      { name: 'a', kind: 'folder' },
      { name: 'B', kind: 'folder' },
      { name: 'c-link', kind: 'folder' },
      { name: '.hidden', kind: 'file' },
      { name: 'a.txt', kind: 'file' },
      { name: 'B.txt', kind: 'file' },
      { name: 'd-link', kind: 'file' },
    ],
    total: 7,
  })
})

it('orders folders before files, then names without case, then names as written', () => {
  const folder = (name: string) => ({ name, kind: 'folder' as const })
  const file = (name: string) => ({ name, kind: 'file' as const })
  expect(compareEntries(file('a'), folder('z'))).toBe(1)
  expect(compareEntries(folder('z'), file('a'))).toBe(-1)
  expect(compareEntries(file('b'), file('A'))).toBe(1)
  expect(compareEntries(file('A'), file('b'))).toBe(-1)
  expect(compareEntries(file('a'), file('A'))).toBe(1)
  expect(compareEntries(file('A'), file('a'))).toBe(-1)
  expect(compareEntries(file('a'), file('a'))).toBe(0)
})

it('lists the first 1000 entries in the sort order, with the total', async () => {
  const root = await base()
  const names = Array.from({ length: 1001 }, (_, index) => `f${String(index + 1).padStart(4, '0')}`)
  // Written in reverse, so a cut before the sort keeps other names than a cut after it.
  for (const name of names.toReversed()) await writeFile(join(root, name), '')
  const ctx = context({ cwd: root, projectRoot: root, userHome: root })

  const answer = await actions.list({ path: root }, ctx)
  expect(answer.state).toBe('listed')
  if (answer.state !== 'listed') return
  expect(answer.total).toBe(1001)
  expect(answer.entries.map((entry) => entry.name)).toEqual(names.slice(0, 1000))
})

it('answers unreadable for a folder it cannot read or that is gone, and refuses a relative path', async () => {
  const root = await base()
  const locked = join(root, 'locked')
  await mkdir(locked)
  await chmod(locked, 0o000)
  const ctx = context({ cwd: root, projectRoot: root, userHome: root })
  try {
    expect(await actions.list({ path: locked }, ctx)).toEqual({ state: 'unreadable', path: locked })
  } finally {
    await chmod(locked, 0o755)
  }
  const gone = join(root, 'gone')
  expect(await actions.list({ path: gone }, ctx)).toEqual({ state: 'unreadable', path: gone })
  await expect(actions.list({ path: 'src' }, ctx)).rejects.toThrow('Expected { path }')
  // An agent or a stale page can send any value; the action checks it itself.
  const sent: unknown[] = [{}, null]
  for (const args of sent)
    await expect(actions.list(args as { path: string }, ctx)).rejects.toThrow('Expected { path }')
})

it('keeps the roots and the list for the person in the panel, and polls the list', () => {
  expect(userActions).toEqual(expect.arrayContaining(['read', 'roots', 'list']))
  expect(pollActions).toEqual(['list'])
})
