import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { createProjectAccess } from '@ultimate/server/project-setup.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import instanceExtension from '../server.ts'

const removedTool = ['browser', 'screenshot'].join('/')
const homes: string[] = []
afterEach(async () => {
  for (const home of homes.splice(0)) await removeTemp(home)
})

/** The rendered `test_core_changes` section for a project at `projectRoot` and an Ultimate checkout at `ultimateRoot`. */
async function sectionText(projectRoot: string, ultimateRoot: string) {
  const home = await temp()
  homes.push(home)
  const userHome = join(home, 'user')
  await mkdir(userHome, { recursive: true })
  await mkdir(projectRoot, { recursive: true })
  const resources = new Map<string, unknown>()
  const host = {
    ultimateRoot,
    projectRoot,
    userHome,
    home,
    projectSettings: async () => ({}),
    projectAccess: createProjectAccess(projectRoot, userHome),
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    notice() {},
    need: () => undefined,
    implement() {},
    want: () => undefined,
    onClose() {},
    onOpen() {},
  } as unknown as ExtensionHost
  const section = instanceExtension(host).sections!.find(
    (entry) => entry.key === 'test_core_changes',
  )!
  return (await section.render({} as never, context)) ?? ''
}

it('names the drive-browser skill in check-core-changes advice for an Ultimate checkout', async () => {
  const home = await temp()
  homes.push(home)
  const root = join(home, 'ultimate')
  await mkdir(root, { recursive: true })
  const text = await sectionText(root, root)
  expect(text).toContain('drive-browser')
  expect(text).not.toContain(removedTool)
})

it('names the drive-browser skill in check-project advice for another project', async () => {
  const home = await temp()
  homes.push(home)
  const ultimateRoot = join(home, 'ultimate')
  const projectRoot = join(home, 'project')
  await mkdir(ultimateRoot, { recursive: true })
  const text = await sectionText(projectRoot, ultimateRoot)
  expect(text).toContain('drive-browser')
  expect(text).not.toContain(removedTool)
})
