import { existsSync } from 'node:fs'
import { chmod, mkdir, realpath, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { ProjectTrustStore } from '@earendil-works/pi-coding-agent'
import { afterEach, expect, it, vi } from 'vitest'
import { prepareHarness } from '../server/harness.ts'
import type { Notice } from '../shared/protocol.ts'
import { temp } from './helpers.ts'

const baseEnv = { ...process.env }

afterEach(() => {
  vi.unstubAllEnvs()
  for (const key of Object.keys(process.env)) if (!(key in baseEnv)) delete process.env[key]
  for (const [key, value] of Object.entries(baseEnv))
    if (process.env[key] !== value) process.env[key] = value
})

async function fixture() {
  const root = await realpath(await temp('ultimate-env-harness-'))
  const projectRoot = join(root, 'project')
  const userHome = join(root, 'user')
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  return {
    root,
    projectRoot,
    userHome,
    userEnv: join(userHome, '.ultimate/env'),
    projectEnv: join(projectRoot, '.ultimate/env'),
  }
}

async function prepare(f: Awaited<ReturnType<typeof fixture>>, report?: (notice: Notice) => void) {
  await prepareHarness({
    ultimateRoot: resolve('.'),
    projectRoot: f.projectRoot,
    userHome: f.userHome,
    home: join(f.root, 'state'),
    faux: fauxProvider(),
    ...(report ? { report } : {}),
  })
}

it('applies the user and trusted project env files to process.env before prepareHarness returns', async () => {
  const f = await fixture()
  await writeFile(f.userEnv, 'ENV_USER_ONLY=user\nENV_BOTH=user\n')
  await writeFile(f.projectEnv, 'ENV_PROJECT_ONLY=project\nENV_BOTH=project\n')
  new ProjectTrustStore(join(f.userHome, '.ultimate')).set(f.projectRoot, true)
  await prepare(f)
  expect(process.env.ENV_USER_ONLY).toBe('user')
  expect(process.env.ENV_PROJECT_ONLY).toBe('project')
  expect(process.env.ENV_BOTH).toBe('project')
})

it('lets the trusted project beat the user file and both beat the server environment, while an untrusted project stays silent', async () => {
  const trusted = await fixture()
  vi.stubEnv('ENV_PRECEDENCE_SERVER_ONLY', 'server')
  vi.stubEnv('ENV_PRECEDENCE_PROJECT', 'server')
  vi.stubEnv('ENV_PRECEDENCE_USER', 'server')
  await writeFile(trusted.userEnv, 'ENV_PRECEDENCE_USER=user\nENV_PRECEDENCE_PROJECT=user\n')
  await writeFile(
    trusted.projectEnv,
    'ENV_PRECEDENCE_PROJECT=project\nENV_PRECEDENCE_USER_PROJECT_KEY=project\n',
  )
  new ProjectTrustStore(join(trusted.userHome, '.ultimate')).set(trusted.projectRoot, true)
  const trustedNotices: Notice[] = []
  await prepare(trusted, (notice) => trustedNotices.push(notice))
  expect(process.env.ENV_PRECEDENCE_SERVER_ONLY).toBe('server')
  expect(process.env.ENV_PRECEDENCE_USER).toBe('user')
  expect(process.env.ENV_PRECEDENCE_PROJECT).toBe('project')
  expect(process.env.ENV_PRECEDENCE_USER_PROJECT_KEY).toBe('project')
  expect(trustedNotices).toEqual([])

  const untrusted = await fixture()
  await writeFile(untrusted.userEnv, 'ENV_UNTRUSTED_USER=user\n')
  await writeFile(untrusted.projectEnv, 'ENV_UNTRUSTED_PROJECT=project\n')
  const untrustedNotices: Notice[] = []
  await prepare(untrusted, (notice) => untrustedNotices.push(notice))
  expect(process.env.ENV_UNTRUSTED_USER).toBe('user')
  expect(process.env.ENV_UNTRUSTED_PROJECT).toBeUndefined()
  expect(untrustedNotices).toEqual([])
})

it('does not create the user config folder when there is no env or settings file', async () => {
  const root = await temp('ultimate-env-no-files-')
  const projectRoot = join(root, 'project')
  const userHome = join(root, 'user')
  await mkdir(projectRoot)
  await mkdir(userHome)
  await prepareHarness({
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome,
    home: join(root, 'state'),
    faux: fauxProvider(),
  })
  expect(existsSync(join(userHome, '.ultimate'))).toBe(false)
})

it('reports an inaccessible trusted project env path', async () => {
  const f = await fixture()
  new ProjectTrustStore(join(f.userHome, '.ultimate')).set(f.projectRoot, true)
  const projectDir = join(f.projectRoot, '.ultimate')
  await chmod(projectDir, 0o000)
  const notices: Notice[] = []
  try {
    await prepare(f, (notice) => notices.push(notice))
  } finally {
    await chmod(projectDir, 0o700)
  }
  expect(notices).toHaveLength(1)
  expect(notices[0]).toMatchObject({ level: 'error' })
  expect(notices[0]?.message).toContain(f.projectEnv)
})
