import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { expect, it } from 'vitest'
import { fauxServer, temp, until } from '../helpers.ts'

it('builds the classes of a project extension folder created while the host runs', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const extensions = join(projectRoot, '.ultimate/extensions')
  await mkdir(extensions, { recursive: true })
  await mkdir(join(home, '.ultimate'))
  // Keep the web channel and core facets. The other built-in facets do not affect project class discovery.
  const disable = (await readdir(resolve('extensions'), { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && entry.name !== 'web')
    .map((entry) => entry.name)
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable } }),
  )

  const server = await fauxServer({
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome: home,
    home: join(home, 'state'),
  })
  try {
    const css = async () => {
      const page = await fetch(server.url)
      expect(page.ok).toBe(true)
      const sheet = /href="(\/assets\/[^" ]+\.css)"/.exec(await page.text())![1]
      const asset = await fetch(server.url + sheet)
      expect(asset.ok).toBe(true)
      return asset.text()
    }
    expect(await css()).not.toContain('37deg')
    const scratch = join(home, 'scratch')
    await mkdir(scratch)
    await writeFile(
      join(scratch, 'web.tsx'),
      'export const Chevron = () => <span className="rotate-[37deg]" />\n',
    )
    // Publish a complete facet before the watcher reports it. Do not request a build before discovery.
    await rename(scratch, join(extensions, 'scratch'))
    await until(() =>
      server.extensions.list().some((entry) => entry.name === 'scratch' && entry.enabled),
    )
    // No page is open: a page load after the change builds the new bundle.
    await until(async () => (await css()).includes('37deg'))
    const bundles = await readdir(join(home, 'state/web'))
    const manifest = JSON.parse(await readFile(join(home, 'state/web/manifest.json'), 'utf8'))
    expect(bundles).toContain(manifest.id)
  } finally {
    await server.close()
  }
})
