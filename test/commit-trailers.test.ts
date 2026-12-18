import { mkdir, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ProjectTrustStore } from '@earendil-works/pi-coding-agent'
import { afterEach, expect, it } from 'vitest'
import { commitTrailers } from '../lib/commit-trailers.ts'
import { projectSettings } from '../server/project-setup.ts'
import { removeTemps, temp } from './helpers.ts'

afterEach(removeTemps)

it('resolves commitTrailers from the user and the trusted project settings and rereads changed files', async () => {
  const root = await realpath(await temp('ultimate-commit-trailers-'))
  const userHome = join(root, 'home')
  const projectRoot = join(root, 'project')
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  const userPath = join(userHome, '.ultimate/settings.json')
  const projectPath = join(projectRoot, '.ultimate/settings.json')
  const notices: string[] = []
  const resources = new Map<string, unknown>()
  const host = {
    userHome,
    projectSettings: () =>
      projectSettings(projectRoot, userHome, (message) => void notices.push(message)),
    notice: (message: string) => void notices.push(message),
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  }
  const write = (path: string, value: unknown) => writeFile(path, JSON.stringify(value))

  // No settings file, and an invalid one, count as unset: the trailer is on.
  expect(await commitTrailers(host)).toBe(true)
  await writeFile(userPath, '{')
  expect(await commitTrailers(host)).toBe(true)

  // The user value false turns it off with no project value.
  await write(userPath, { commitTrailers: false })
  expect(await commitTrailers(host)).toBe(false)

  // The user value true over an untrusted project's false: the project value is ignored.
  await write(userPath, { commitTrailers: true })
  await write(projectPath, { commitTrailers: false })
  expect(await commitTrailers(host)).toBe(true)
  const trust = new ProjectTrustStore(join(userHome, '.ultimate'))
  trust.set(projectRoot, true)
  expect(await commitTrailers(host)).toBe(false)

  // The trusted project value true overrides the user value false.
  await write(userPath, { commitTrailers: false })
  await write(projectPath, { commitTrailers: true })
  expect(await commitTrailers(host)).toBe(true)

  // A value that is not a boolean is unset in its layer, falls through to the user value, and reports one notice.
  await write(userPath, { commitTrailers: false })
  await write(projectPath, { commitTrailers: 'no' })
  expect(await commitTrailers(host)).toBe(false)
  expect(await commitTrailers(host)).toBe(false)
  expect(notices).toEqual([
    'Invalid commitTrailers "no" in project settings: expected true or false; ignoring it',
  ])

  // A rewritten settings file gives its new value on the next read.
  await write(projectPath, { commitTrailers: false })
  expect(await commitTrailers(host)).toBe(false)
  await write(projectPath, { commitTrailers: true })
  expect(await commitTrailers(host)).toBe(true)

  // An invalid user value is unset too, falls through to the default on, and reports its own notice once.
  await write(projectPath, {})
  await write(userPath, { commitTrailers: 1 })
  expect(await commitTrailers(host)).toBe(true)
  expect(await commitTrailers(host)).toBe(true)
  expect(notices).toEqual([
    'Invalid commitTrailers "no" in project settings: expected true or false; ignoring it',
    'Invalid commitTrailers 1 in user settings: expected true or false; ignoring it',
  ])
  expect([...resources.keys()]).toEqual(['settings.reported'])
})
