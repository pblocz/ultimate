import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { beforeEach, expect, it, vi } from 'vitest'
import { exec } from '../lib/exec.ts'
import { installPackages, packageFolders, parsePackageSource } from '../server/extension-packages.ts'
import type { InstalledPackage } from '../server/extension-packages.ts'
import { temp } from './helpers.ts'

vi.mock('../lib/exec.ts', () => ({ exec: vi.fn<typeof exec>() }))
const command = vi.mocked(exec)

beforeEach(() => {
  command.mockReset().mockResolvedValue({ stdout: '', stderr: '' })
})

it('reads the npm, Git and local source forms that Pi reads', () => {
  expect(parsePackageSource('npm:@scope/tools@1.2.3')).toEqual({
    type: 'npm',
    spec: '@scope/tools@1.2.3',
    name: '@scope/tools',
  })
  expect(parsePackageSource('npm:tools')).toEqual({ type: 'npm', spec: 'tools', name: 'tools' })
  expect(parsePackageSource('git:github.com/team/tools@v1')).toEqual({
    type: 'git',
    repo: 'https://github.com/team/tools',
    host: 'github.com',
    path: 'team/tools',
    ref: 'v1',
  })
  expect(parsePackageSource('git:git@github.com:team/tools.git')).toEqual({
    type: 'git',
    repo: 'git@github.com:team/tools',
    host: 'github.com',
    path: 'team/tools',
  })
  expect(parsePackageSource('https://git.example.com/group/team/tools.git@main')).toEqual({
    type: 'git',
    repo: 'https://git.example.com/group/team/tools.git',
    host: 'git.example.com',
    path: 'group/team/tools',
    ref: 'main',
  })
  expect(parsePackageSource('ssh://git@example.com:2222/team/tools')).toMatchObject({
    type: 'git',
    host: 'example.com',
    path: 'team/tools',
  })
  expect(parsePackageSource('./tools')).toEqual({ type: 'local', path: './tools' })
  expect(parsePackageSource('file:///srv/tools')).toEqual({ type: 'local', path: '/srv/tools' })
})

it('refuses a source that names nothing installable', () => {
  expect(() => parsePackageSource('npm:')).toThrow('not an npm package name')
  expect(() => parsePackageSource('npm:Bad Name')).toThrow('not an npm package name')
  expect(() => parsePackageSource('git:team/tools')).toThrow('no Git host')
  for (const source of [
    'git:github.com/tools',
    'git:github.com/team/../tools',
    'git:github.com/team/tools@',
  ])
    expect(() => parsePackageSource(source)).toThrow(`${source}: not a Git repository source`)
  expect(() => parsePackageSource('github:team/tools')).toThrow('unknown source type')
})

async function localPackage(manifest?: object, lock?: string) {
  const home = await temp()
  const base = join(home, '.ultimate')
  const root = join(base, 'extensions/tools')
  await mkdir(root, { recursive: true })
  if (manifest) await writeFile(join(root, 'package.json'), JSON.stringify(manifest))
  if (lock) await writeFile(join(root, lock), '')
  const entry = { source: './extensions/tools', base, scope: 'user' as const }
  const install = () => installPackages([entry], { userHome: home, projectRoot: home })
  return { entry, root, install }
}

const runtime = { dependencies: { tool: '1.0.0' }, devDependencies: { test: '2.0.0' } }

it.each([
  ['package-lock.json', 'npm', ['ci', '--omit=dev']],
  ['pnpm-lock.yaml', 'pnpm', ['install', '--frozen-lockfile', '--prod', '--ignore-workspace']],
  [undefined, 'npm', ['install', '--no-package-lock', '--omit=dev']],
] as const)('installs runtime dependencies for lock file %s', async (lock, manager, args) => {
  const { install, entry, root } = await localPackage(runtime, lock)
  expect(await install()).toEqual({
    installed: [{ ...entry, root }],
    failures: [],
    pendingLocals: [],
  })
  expect(command).toHaveBeenCalledExactlyOnceWith(
    manager,
    expect.arrayContaining(manager === 'npm' ? [...args, '--prefix', root] : [...args]),
    expect.objectContaining({ cwd: root }),
  )
})

it.each([undefined, { devDependencies: { test: '2.0.0' } }, { dependencies: {} }])(
  'skips the install without runtime dependencies: %j',
  async (manifest) => {
    const { install, entry, root } = await localPackage(manifest)
    expect(await install()).toEqual({
      installed: [{ ...entry, root }],
      failures: [],
      pendingLocals: manifest ? [] : [{ root, path: join(root, 'package.json') }],
    })
    expect(command).not.toHaveBeenCalled()
  },
)

it('leaves existing node_modules in place', async () => {
  const { install, entry, root } = await localPackage(runtime, 'package-lock.json')
  const modules = join(root, 'node_modules')
  await mkdir(modules)
  expect(await install()).toEqual({
    installed: [{ ...entry, root }],
    failures: [],
    pendingLocals: [],
  })
  expect(command).not.toHaveBeenCalled()
  expect(existsSync(modules)).toBe(true)
})

async function manifestPackage(manifest: object, folders: string[]) {
  const root = await temp()
  await writeFile(join(root, 'package.json'), JSON.stringify(manifest))
  for (const folder of folders) await mkdir(join(root, folder), { recursive: true })
  const pkg: InstalledPackage = { source: root, scope: 'user', base: root, root }
  return { root, pkg }
}

it('does not match a folder inside node_modules with a manifest pattern', async () => {
  const { root, pkg } = await manifestPackage(
    { name: 'group', ultimate: { extensions: ['./*/*'] } },
    ['coding/tool', 'node_modules/dep/lib'],
  )
  expect(await packageFolders(pkg)).toEqual([join(root, 'coding/tool')])
})

it('finds an extension folder inside node_modules named by an exact path', async () => {
  const { root, pkg } = await manifestPackage(
    {
      name: 'template',
      ultimate: {
        extensions: [
          'node_modules/ext-one/extensions/one',
          '../ext-one/extensions/one',
        ],
      },
    },
    ['node_modules/ext-one/extensions/one'],
  )
  expect(await packageFolders(pkg)).toEqual([
    join(root, 'node_modules/ext-one/extensions/one'),
  ])
})

it('skips a failed package, reports its output tail and retries the install', async () => {
  const { install, entry, root } = await localPackage(runtime)
  const modules = join(root, 'node_modules')
  command.mockImplementationOnce(async () => {
    await mkdir(modules)
    throw Object.assign(new Error('install failed'), { stderr: '0\n1\n2\n3\n4\n5\n' })
  })
  expect(await install()).toEqual({
    installed: [],
    failures: [{ source: entry.source, scope: entry.scope, message: '1\n2\n3\n4\n5' }],
    pendingLocals: [],
  })
  expect(existsSync(modules)).toBe(false)
  expect(await install()).toEqual({
    installed: [{ ...entry, root }],
    failures: [],
    pendingLocals: [],
  })
  expect(command).toHaveBeenCalledTimes(2)
})
