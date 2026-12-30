import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { temp } from '@ultimate/test/helpers.ts'
import { extensionRules, rulesOf, rulesService } from '../registry.ts'
import { layerRules, readBannedPatterns, readPermissionRules } from '../settings.ts'

const user = { kind: 'user' as const }

it('parses valid entries and skips each invalid entry with a notice naming the file and the entry', () => {
  const notices: string[] = []
  const file = '/project/.ultimate/settings.json'
  expect(
    layerRules(
      {
        cliPermissions: {
          allow: ['a *'],
          soft: ['b *', { pattern: 'c *', message: 'Use d.' }],
          hard: [{ pattern: 'd *' }],
        },
      },
      user,
      file,
      (message) => notices.push(message),
    ),
  ).toStrictEqual([
    { pattern: 'a *', level: 'allow', source: user },
    { pattern: 'b *', level: 'soft', source: user },
    { pattern: 'c *', level: 'soft', message: 'Use d.', source: user },
    { pattern: 'd *', level: 'hard', source: user },
  ])
  expect(notices).toEqual([])

  const invalid: unknown[] = [
    '',
    '   ',
    { pattern: '' },
    { pattern: '   ' },
    { pattern: 5 },
    { pattern: 'x', message: 5 },
    42,
    null,
    [],
  ]
  expect(
    layerRules({ cliPermissions: { soft: invalid as never } }, user, file, (message) =>
      notices.push(message),
    ),
  ).toEqual([])
  expect(notices).toHaveLength(invalid.length)
  for (const [index, entry] of invalid.entries()) {
    expect(notices[index]).toContain(file)
    expect(notices[index]).toContain(JSON.stringify(entry))
  }
})

it('skips an invalid cliPermissions value or level list with a notice, and ignores a missing key', () => {
  const notices: string[] = []
  const report = (message: string) => notices.push(message)
  expect(layerRules({}, user, 'settings.json', report)).toEqual([])
  expect(notices).toEqual([])
  for (const value of [null, [], 'rules', 3]) {
    expect(layerRules({ cliPermissions: value }, user, 'settings.json', report)).toEqual([])
    expect(notices.at(-1)).toContain(JSON.stringify(value))
    expect(notices.at(-1)).toContain('settings.json')
  }
  const before = notices.length
  expect(layerRules({ cliPermissions: { soft: 'sudo *' } }, user, 'settings.json', report)).toEqual(
    [],
  )
  expect(notices).toHaveLength(before + 1)
  expect(notices.at(-1)).toContain('cliPermissions.soft')
  expect(notices.at(-1)).toContain('"sudo *"')
})

it('reads both files, reports a project invalid entry once with the project file, and catches a broken user file', async () => {
  const root = await temp('ultimate-cli-permissions-settings-')
  const userHome = join(root, 'home')
  const projectRoot = join(root, 'project')
  const userFile = join(userHome, '.ultimate/settings.json')
  const projectFile = join(projectRoot, '.ultimate/settings.json')
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(userFile, '{not json')
  const resources = new Map<string, unknown>()
  const notices: string[] = []
  const host = {
    userHome,
    projectRoot,
    projectSettings: async (): Promise<JsonObject> => ({
      cliPermissions: { soft: ['project *', 42] },
    }),
    notice: (message: string) => void notices.push(message),
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  } as unknown as ExtensionHost
  expect(await readPermissionRules(host)).toStrictEqual([
    { pattern: 'project *', level: 'soft', source: { kind: 'project' } },
  ])
  expect(await readPermissionRules(host)).toStrictEqual([
    { pattern: 'project *', level: 'soft', source: { kind: 'project' } },
  ])
  expect(notices).toHaveLength(1)
  expect(notices[0]).toContain(projectFile)
  expect(notices[0]).toContain('42')
})

it('rejects an invalid cliPermissions.banned value in its layer with one notice and uses the defaults', async () => {
  for (const banned of ['sudo *', ['sudo *', '  '], ['sudo *', 5]]) {
    const root = await temp('ultimate-cli-permissions-banned-')
    const userHome = join(root, 'home')
    const userFile = join(userHome, '.ultimate/settings.json')
    await mkdir(join(userHome, '.ultimate'), { recursive: true })
    await writeFile(userFile, JSON.stringify({ cliPermissions: { banned } }))
    const resources = new Map<string, unknown>()
    const notices: string[] = []
    const host = {
      userHome,
      projectSettings: async (): Promise<JsonObject> => ({}),
      notice: (message: string) => void notices.push(message),
      resource: <T>(key: string, create: () => T): T => {
        if (!resources.has(key)) resources.set(key, create())
        return resources.get(key) as T
      },
    } as unknown as ExtensionHost
    expect(await readBannedPatterns(host)).toEqual([
      'sudo *',
      'sudo bash *',
      'sudo bash -c *',
      'sudo sh *',
      'sudo sh -c *',
      'sudo rm *',
      'sudo rm -rf *',
      'sudo su *',
    ])
    expect(notices).toHaveLength(1)
    expect(notices[0]).toContain('cliPermissions.banned')
    expect(notices[0]).toContain('expected a list of non-empty pattern strings')
  }
})

it('validates registrations, copies rules, clears them on release and ignores a stale remover', async () => {
  const resources = new Map<string, unknown>()
  const releases: (() => Promise<void>)[] = []
  const host = {
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onRelease: (callback: () => Promise<void>) => void releases.push(callback),
  }
  const service = rulesService(host)
  expect(() => service.register('   ', [])).toThrow('Expected an extension name')
  expect(() => service.register('x', [{ pattern: '   ', level: 'soft' }])).toThrow(
    'needs a pattern',
  )
  expect(() => service.register('x', [{ pattern: 5 as never, level: 'soft' }])).toThrow(
    'needs a pattern',
  )
  expect(() => service.register('x', [{ pattern: 'sudo *', level: 'other' as never }])).toThrow(
    'level soft or hard',
  )
  expect(() => service.register('x', [{ pattern: 'sudo *', level: 'allow' as never }])).toThrow(
    'An extension cannot register an allow rule',
  )
  expect(() =>
    service.register('x', [{ pattern: 'sudo *', level: 'soft', message: 5 as never }]),
  ).toThrow('message must be a string')
  expect(rulesOf(host).size).toBe(0)

  const removeOld = service.register('x', [{ pattern: 'old *', level: 'soft' }])
  expect(() => service.register('x', [])).toThrow(
    'CLI permission rules for x are already registered',
  )
  expect(extensionRules(host)).toStrictEqual([
    { pattern: 'old *', level: 'soft', source: { kind: 'extension', name: 'x' } },
  ])
  removeOld()
  expect(extensionRules(host)).toEqual([])
  expect(rulesOf(host).size).toBe(0)
  removeOld()

  const removeStale = service.register('x', [{ pattern: 'old *', level: 'soft' }])
  for (const release of releases) await release()
  expect(extensionRules(host)).toEqual([])
  service.register('x', [
    { pattern: 'new *', level: 'hard', message: 'Use new.' },
    { pattern: 'other *', level: 'soft' },
  ])
  removeStale()
  expect(extensionRules(host)).toStrictEqual([
    {
      pattern: 'new *',
      level: 'hard',
      message: 'Use new.',
      source: { kind: 'extension', name: 'x' },
    },
    { pattern: 'other *', level: 'soft', source: { kind: 'extension', name: 'x' } },
  ])
})
