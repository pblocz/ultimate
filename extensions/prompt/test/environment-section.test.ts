/**
 * The environment section names the two env files with the host paths, the Secrets section reference, the PATH keys and
 * the installed env reference, for a conversation in any working folder.
 */
import type { Context } from '@earendil-works/chord/context'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import prompt from '../server.ts'

const userHome = '/home/test-user'
const projectRoot = '/srv/shared-workspace'
const ultimateRoot = '/opt/ultimate'

async function renderEnvironment(cwd: string, url?: string) {
  const host = {
    userHome,
    projectRoot,
    ultimateRoot,
    system: () => ({ process: { url } }),
  } as unknown as ExtensionHost
  const section = prompt(host).sections!.find((item) => item.key === 'environment')!
  const text = await section.render(
    { agent: { cwd } } as unknown as Parameters<typeof section.render>[0],
    {} as Context,
  )
  return text ?? ''
}

it('names the user home and shared workspace env files, not the working folder one', async () => {
  const cwd = '/home/test-user/another-checkout'
  const text = await renderEnvironment(cwd)
  expect(text).toContain(join(userHome, '.ultimate/env'))
  expect(text).toContain(join(projectRoot, '.ultimate/env'))
  expect(text).not.toContain(join(cwd, '.ultimate/env'))
})

it('leaves out the UI line when the host serves no web channel', async () => {
  const text = await renderEnvironment('/home/test-user/another-checkout')
  expect(text).toContain('\nCommands and paths use the server process environment')
})

it('names the UI address when the host serves a web channel', async () => {
  const text = await renderEnvironment('/home/test-user/another-checkout', 'http://127.0.0.1:4747')
  expect(text).toContain('UI: http://127.0.0.1:4747 (shared host)')
})

it('states trust, secrets, blocked PATH and the installed env reference', async () => {
  const text = await renderEnvironment('/home/test-user/another-checkout')
  expect(text).toContain('only when the project is trusted')
  expect(text).toContain('Secrets section of the Settings page (⌘K → Secrets…)')
  expect(text).toContain('${SECRET_NAME}')
  expect(text).toContain('Direct PATH is blocked')
  expect(text).toContain('PATH_PREPEND')
  expect(text).toContain('PATH_APPEND')
  expect(text).toContain(`${join(ultimateRoot, 'docs/settings.md')}#environment-files`)
})
