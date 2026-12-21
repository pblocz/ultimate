import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { projectExtensionFolders } from '../scripts/check-extension.ts'
import { temp } from './helpers.ts'

it("defaults to each folder directly in the project's .ultimate/extensions/ folder", async () => {
  const project = await temp()
  await mkdir(join(project, '.ultimate/extensions/tool'), { recursive: true })
  await writeFile(join(project, '.ultimate/extensions/tool/server.ts'), 'export default {}\n')
  await mkdir(join(project, '.ultimate/extensions/notes'), { recursive: true })
  await writeFile(join(project, '.ultimate/extensions/notes/README.md'), 'Notes.\n')
  await writeFile(join(project, '.ultimate/extensions/README.md'), 'Not a folder.\n')
  expect(projectExtensionFolders(project)).toEqual([
    join(project, '.ultimate/extensions/notes'),
    join(project, '.ultimate/extensions/tool'),
  ])
})
