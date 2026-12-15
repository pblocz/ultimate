/**
 * Onboarding's enablement: a built-in optional extension, on by default. User settings can turn it off, and a host
 * with it off loads no action and no web facet from it.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { expect, it } from 'vitest'
import { discoverExtensions } from '@ultimate/server/discovery.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { facetsOf, removeTemp, temp } from '@ultimate/test/helpers.ts'

it.concurrent('ships as a built-in, on by default, outside the core tier', async () => {
  const home = await temp('ultimate-onboarding-tier-')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot)
  try {
    const entry = (await discoverExtensions(resolve('.'), projectRoot, home)).find(
      (each) => each.name === 'onboarding',
    )
    expect(entry).toMatchObject({ source: 'builtin', enabled: true })
    expect(entry?.core).toBeUndefined()
  } finally {
    await removeTemp(home)
  }
})

it.concurrent('turns off from extensions.disable in the user settings', async () => {
  const home = await temp('ultimate-onboarding-disable-')
  const projectRoot = join(home, 'project')
  await mkdir(join(home, '.ultimate'), { recursive: true })
  await mkdir(projectRoot)
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['onboarding'] } }),
  )
  try {
    const entry = (await discoverExtensions(resolve('.'), projectRoot, home)).find(
      (each) => each.name === 'onboarding',
    )
    expect(entry).toMatchObject({ enabled: false })
    expect(entry?.core).toBeUndefined()
  } finally {
    await removeTemp(home)
  }
})

it('loads no onboarding action or web facet on a host with it off', async () => {
  const home = await temp('ultimate-onboarding-host-')
  const projectRoot = join(home, 'project')
  await mkdir(join(home, '.ultimate'), { recursive: true })
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['onboarding'] } }),
  )
  // This fixture has no browser channel: `web` is off, as in the other extension-manager tests.
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web', 'update'] } }),
  )
  const server = await extensionHarness({
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome: home,
    home: join(home, 'state'),
  })
  try {
    const info = server.extensions.info()
    expect.soft(info.find((entry) => entry.name === 'onboarding')).toMatchObject({ enabled: false })
    expect.soft(info.every((entry) => !entry.server?.error)).toBe(true)
    expect.soft(server.system().extensionDiagnostics).toEqual([])
    expect.soft(server.extensions.action('onboarding', 'status')).toBeUndefined()
    expect.soft(server.extensions.action('onboarding', 'firstRunDone')).toBeUndefined()
    expect
      .soft(facetsOf(server).some((path) => path.includes('/extensions/onboarding/')))
      .toBe(false)
  } finally {
    await server.close()
    await removeTemp(home)
  }
})
