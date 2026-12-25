import { link, mkdir, realpath, stat, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, expect, it } from 'vitest'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import { isSendDenied } from '../deny.ts'
import { inspectFile } from '../registry.ts'

const base = await temp('ultimate-files-deny-')
afterAll(() => removeTemp(base))

const userHome = join(base, 'user')
const projectRoot = join(base, 'project')
await mkdir(join(userHome, '.ultimate'), { recursive: true })
await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
const secrets = join(userHome, '.ultimate/secrets.json')
const userEnv = join(userHome, '.ultimate/env')
const projectEnv = join(projectRoot, '.ultimate/env')
const envFile = join(projectRoot, '.env')
const envLocal = join(projectRoot, '.env.local')
const hard = join(projectRoot, 'hard-link.txt')
const linked = join(projectRoot, 'symlink.txt')
for (const [path, text] of [
  [secrets, '{"token":"x"}'],
  [userEnv, 'A=1\n'],
  [projectEnv, 'B=2\n'],
  [envFile, 'C=3\n'],
  [envLocal, 'D=4\n'],
] as const)
  await writeFile(path, text)
await link(secrets, hard)
await symlink(secrets, linked)

const roots = { userHome, projectRoot }

it.each([
  ['secrets.json', secrets],
  ['the user env file', userEnv],
  ['the project env file', projectEnv],
  ['.env', envFile],
  ['.env.local', envLocal],
  ['a hard link to secrets.json', hard],
  ['a symlink to secrets.json', linked],
])('refuses to send %s while preview still accepts it', async (_name, path) => {
  await expect(inspectFile(path, 'send', roots)).rejects.toThrow(
    `This file cannot be sent: ${path}`,
  )
  await expect(inspectFile(path, 'preview', roots)).resolves.toMatchObject({
    path: await realpath(path),
  })
})

it('allows a send of an ordinary file, also when the fixed private files do not exist', async () => {
  const allowedBase = await temp('ultimate-files-allowed-')
  const allowedProject = join(allowedBase, 'project')
  const allowedHome = join(allowedBase, 'user')
  await mkdir(allowedProject, { recursive: true })
  await mkdir(allowedHome, { recursive: true })
  const path = join(allowedProject, 'report.pdf')
  await writeFile(path, '%PDF-1.4\n')
  await expect(
    inspectFile(path, 'send', { userHome: allowedHome, projectRoot: allowedProject }),
  ).resolves.toMatchObject({
    path: await realpath(path),
    name: 'report.pdf',
    mimeType: 'application/pdf',
  })
  await expect(inspectFile(path, 'send', roots)).resolves.toMatchObject({ name: 'report.pdf' })
})

it('matches a fixed private file by real path and by device and inode separately', async () => {
  const secretsReal = await realpath(secrets)
  const secretsInfo = await stat(secrets)
  expect(await isSendDenied(secretsReal, { device: -1, inode: -1 }, roots)).toBe(true)
  expect(await isSendDenied('/other/file.txt', { device: secretsInfo.dev, inode: -1 }, roots)).toBe(
    false,
  )
  expect(await isSendDenied('/other/file.txt', { device: -1, inode: secretsInfo.ino }, roots)).toBe(
    false,
  )
})
