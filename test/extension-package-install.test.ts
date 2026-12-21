import { mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { expect, it, vi } from 'vitest'
import { exec } from '../lib/exec.ts'
import { extensionHarness } from './extension-harness.ts'
import { temp, until } from './helpers.ts'

vi.mock('../lib/exec.ts', () => ({ exec: vi.fn<typeof exec>() }))
const command = vi.mocked(exec)

it('does not install dependencies when a folder or manifest changes in a local package', async () => {
  const home = await temp()
  const userHome = join(home, 'user')
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'with-dependency')
  const manifest = {
    name: 'with-dependency',
    dependencies: { dependency: '1.0.0' },
    ultimate: { extensions: ['./*/*'] },
  }
  await mkdir(pkg, { recursive: true })
  await writeFile(join(pkg, 'package.json'), JSON.stringify(manifest))
  await mkdir(join(pkg, 'node_modules'))
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(
    join(userHome, '.ultimate/settings.json'),
    JSON.stringify({ packages: [pkg] }),
  )
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web'] } }),
  )
  const ultimateRoot = join(home, 'ultimate')
  await mkdir(join(ultimateRoot, 'extensions'), { recursive: true })
  await symlink(resolve('node_modules'), join(ultimateRoot, 'node_modules'))
  const server = await extensionHarness({
    ultimateRoot,
    projectRoot,
    userHome,
    home: join(home, 'state'),
    watchSources: true,
  })
  const changes: string[] = []
  const stop = server.watchExtensions((change) => {
    if (change.structure) changes.push(change.file)
  })
  try {
    expect(command).not.toHaveBeenCalled()
    await rm(join(pkg, 'node_modules'), { recursive: true })
    const folder = join(pkg, 'coding/tool')
    await mkdir(folder, { recursive: true })
    await writeFile(
      join(folder, 'server.ts'),
      `export const actions = { value: async () => 'tool' }
export default { name: 'tool' }
`,
    )
    await until(() => changes.includes(join(folder, 'server.ts')))
    await writeFile(
      join(pkg, 'package.json'),
      JSON.stringify({ ...manifest, description: 'changed' }),
    )
    await until(() => changes.includes(join(pkg, 'package.json')))
    await until(
      () =>
        server.extensions
          .list()
          .some((entry) => entry.name === 'tool' && entry.path === folder) &&
        !!server.extensions.action('tool', 'value'),
    )
    expect(
      await server.extensions.invoke('tool', 'value', {}, new AbortController().signal),
    ).toBe('tool')
    expect(command).not.toHaveBeenCalled()
  } finally {
    stop()
    await server.close()
  }
})
