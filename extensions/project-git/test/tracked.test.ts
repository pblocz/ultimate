// fast-test-reason: the chip reads real repositories, so these tests make temporary ones with git init and no stub.
import { execFile } from 'node:child_process'
import { mkdir, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { JsonObject } from '@earendil-works/pi-durable'
import { afterEach, expect, it, vi } from 'vitest'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import { trackedSet } from '../settings.ts'

const run = promisify(execFile)
const NOTICE =
  'trackedRepos must be an array of folder names in the project settings; no repository is tracked'

/** The folders a test made; each one goes when the test ends. */
const roots: string[] = []
afterEach(async () => {
  vi.unstubAllEnvs()
  await Promise.all(roots.splice(0).map(removeTemp))
})

/** A temporary folder with its real path, removed after its test. */
async function root() {
  const path = await realpath(await temp('ultimate-tracked-'))
  roots.push(path)
  return path
}

/** Make `path` a folder, and a Git repository when `repository` holds. */
async function folder(path: string, repository = false) {
  await mkdir(path, { recursive: true })
  if (repository) await run('git', ['init', '-q'], { cwd: path })
  return path
}

/** A host for `trackedSet` over one settings value, with the process-wide resource memory a real host keeps. */
function stub(projectRoot: string, settings: JsonObject = {}) {
  const resources = new Map<string, unknown>()
  const notices: string[] = []
  return {
    projectRoot,
    projectSettings: async () => settings,
    notice: (message: string) => void notices.push(message),
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    notices,
  }
}

it('tracks the project folder inside a repository with its real path and repository root', async () => {
  const home = await root()
  const repository = await folder(join(home, 'repository'), true)
  const project = await folder(join(repository, 'project'))
  expect(await trackedSet(stub(project))).toEqual([{ path: project, root: repository }])
})

it('tracks nothing when the project folder is outside Git', async () => {
  const project = await folder(join(await root(), 'project'))
  expect(await trackedSet(stub(project))).toEqual([])
})

it('resolves a relative trackedRepos entry against the project root', async () => {
  const project = await folder(join(await root(), 'project'))
  const src = await folder(join(project, 'src'), true)
  expect(await trackedSet(stub(project, { trackedRepos: ['src'] }))).toEqual([
    { path: src, root: src },
  ])
})

it('tracks an absolute trackedRepos entry', async () => {
  const home = await root()
  const project = await folder(join(home, 'project'))
  const other = await folder(join(home, 'other'), true)
  expect(await trackedSet(stub(project, { trackedRepos: [other] }))).toEqual([
    { path: other, root: other },
  ])
})

it('tracks a ~/ trackedRepos entry after the project folder, under the home folder', async () => {
  const home = await root()
  const project = await folder(join(home, 'project'), true)
  const x = await folder(join(home, 'x'), true)
  vi.stubEnv('HOME', home)
  expect(await trackedSet(stub(project, { trackedRepos: ['~/x'] }))).toEqual([
    { path: project, root: project },
    { path: x, root: x },
  ])
})

it('tracks the repository root of a trackedRepos entry that is a subfolder of it', async () => {
  const home = await root()
  const project = await folder(join(home, 'project'))
  const repository = await folder(join(home, 'repository'), true)
  const inner = await folder(join(repository, 'inner'))
  expect(await trackedSet(stub(project, { trackedRepos: [inner] }))).toEqual([
    { path: inner, root: repository },
  ])
})

it('collapses two trackedRepos entries of one repository into one', async () => {
  const home = await root()
  const project = await folder(join(home, 'project'))
  const repository = await folder(join(home, 'repository'), true)
  const inner = await folder(join(repository, 'inner'))
  expect(await trackedSet(stub(project, { trackedRepos: [repository, inner] }))).toEqual([
    { path: repository, root: repository },
  ])
})

it('keeps a trackedRepos folder that exists without a repository, and its entry has no root', async () => {
  const project = await folder(join(await root(), 'project'))
  const plain = await folder(join(project, 'plain'))
  expect(await trackedSet(stub(project, { trackedRepos: ['plain'] }))).toEqual([{ path: plain }])
})

it('keeps a trackedRepos folder that does not exist, and its entry has no root', async () => {
  const project = await folder(join(await root(), 'project'))
  expect(await trackedSet(stub(project, { trackedRepos: ['gone'] }))).toEqual([
    { path: join(project, 'gone') },
  ])
})

it('adds nothing and reports once when trackedRepos is not an array of strings', async () => {
  const project = await folder(join(await root(), 'project'))
  const reads = async (value: string | number[]) => {
    const host = stub(project, { trackedRepos: value })
    const first = await trackedSet(host)
    const second = await trackedSet(host)
    return { first, second, notices: host.notices }
  }
  expect([await reads('src'), await reads([1])]).toEqual([
    { first: [], second: [], notices: [NOTICE] },
    { first: [], second: [], notices: [NOTICE] },
  ])
})
