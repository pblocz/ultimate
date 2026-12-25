import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { ProjectTrustStore } from '@earendil-works/pi-coding-agent'
import { discoverAgents } from '@ultimate/lib/agents.ts'
import { prepareHarness } from '@ultimate/server/harness.ts'
import { defaultOff } from '@ultimate/shared/extension-api.ts'
import { managerAgentFolders, removeTemp, temp } from '@ultimate/test/helpers.ts'

const directories: string[] = []
afterEach(async () => {
  for (const directory of directories.splice(0)) await removeTemp(directory)
})
async function fixture() {
  const root = await temp('ultimate-feature-definitions-')
  directories.push(root)
  const project = join(root, 'project')
  const userHome = join(root, 'user')
  await mkdir(project)
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  new ProjectTrustStore(join(userHome, '.ultimate')).set(project, true)
  const prepared = await prepareHarness({
    ultimateRoot: resolve('.'),
    projectRoot: project,
    userHome,
    home: join(root, 'state'),
    faux: fauxProvider({ models: [{ id: 'faux-1', reasoning: true }] }),
  })
  return {
    project,
    userHome,
    // Read anew each time, as the manager lists the enabled extensions after a settings change.
    discover: async () => {
      const roots = { ultimateRoot: resolve('.'), projectRoot: project, userHome }
      const folders = await managerAgentFolders(roots)
      return discoverAgents({ ...roots, agentFolders: () => folders }, prepared.modelRuntime)
    },
  }
}

/**
 * The bundled definitions, read from the folders: the clone's own `agents/` and the `agents/` folder of every extension
 * that is on by default. The folders say which extension owns which definition, so no test list goes stale when an
 * extension adds one.
 */
async function bundled() {
  const owners: string[] = []
  for (const entry of await readdir(resolve('extensions'), { withFileTypes: true }))
    if (
      entry.isDirectory() &&
      !defaultOff.includes(entry.name) &&
      (await readdir(resolve('extensions', entry.name))).includes('agents')
    )
      owners.push(entry.name)
  const folders = [
    resolve('agents'),
    ...owners.map((owner) => resolve('extensions', owner, 'agents')),
  ]
  const files = await Promise.all(
    folders.map(async (folder) =>
      (await readdir(folder))
        .filter((file) => file.endsWith('.md'))
        .map((file) => join(folder, file)),
    ),
  )
  return { owners, files: files.flat() }
}
it('supplies bundled definitions only through their enabled owners', async () => {
  const f = await fixture()
  expect((await readdir(resolve('agents'))).toSorted()).toEqual(['assistant.md', 'scout.md'])
  const found = await f.discover()
  expect(found.errors).toEqual([])
  const { owners, files } = await bundled()
  expect(found.definitions.map((definition) => definition.path).toSorted()).toEqual(
    files.toSorted(),
  )
  await writeFile(
    join(f.userHome, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: owners } }),
  )
  const disabled = await f.discover()
  expect(disabled.errors).toEqual([])
  expect(disabled.definitions.map((definition) => definition.path)).toEqual([
    resolve('agents', 'assistant.md'),
    resolve('agents', 'scout.md'),
  ])
})
it('preserves user and project overlays on extension-owned definitions', async () => {
  const f = await fixture()
  const user = join(f.userHome, '.ultimate/agents/worker.md')
  const project = join(f.project, '.ultimate/agents/worker.md')
  await mkdir(join(f.userHome, '.ultimate/agents'), { recursive: true })
  await mkdir(join(f.project, '.ultimate/agents'), { recursive: true })
  await writeFile(
    user,
    '---\nname: worker\naddTools: [todo]\nfamily: lead\nisolate: none\n---\nUser addition.\n',
  )
  await writeFile(
    project,
    '---\nname: worker\naddTools: [recall]\nthinking: high\n---\nProject addition.\n',
  )
  const found = await f.discover()
  expect(found.errors).toEqual([])
  const worker = found.definitions.find((definition) => definition.name === 'worker')!
  expect(worker).toMatchObject({
    family: 'lead',
    thinking: 'high',
    isolate: 'none',
    source: 'builtin',
    addTools: ['todo', 'recall'],
    overlays: [user, project],
    denyTools: ['instance'],
  })
  expect(worker.instructions).toContain('You implement one bounded task')
  expect(worker.instructions.indexOf('User addition.')).toBeLessThan(
    worker.instructions.indexOf('Project addition.'),
  )
})
it('lets a project definition replace an extension-owned definition', async () => {
  const f = await fixture()
  const file = join(f.project, '.ultimate/agents/worker.md')
  await mkdir(join(f.project, '.ultimate/agents'), { recursive: true })
  await writeFile(
    file,
    '---\nname: worker\ndescription: Project worker\nmodel: faux/faux-1\ntools: [read]\n---\nProject replacement.\n',
  )
  const found = await f.discover()
  expect(found.errors).toEqual([])
  expect(found.definitions.find((definition) => definition.name === 'worker')).toMatchObject({
    source: 'project',
    path: file,
    tools: ['read'],
    instructions: 'Project replacement.',
    model: { provider: 'faux', modelId: 'faux-1' },
  })
  expect(found.replaced).toContainEqual({ name: 'worker', path: file, source: 'project' })
})

it('discovers the coordinator from lineage, whatever the coding workflow does', async () => {
  const f = await fixture()
  const settings = join(f.userHome, '.ultimate/settings.json')
  await writeFile(settings, JSON.stringify({ extensions: { disable: ['coding-workflow'] } }))
  const withoutCoding = await f.discover()
  expect(withoutCoding.errors).toEqual([])
  const coordinator = withoutCoding.definitions.find(
    (definition) => definition.name === 'coordinator',
  )
  expect(coordinator).toMatchObject({
    path: resolve('extensions/lineage/agents/coordinator.md'),
    family: 'default',
  })
  // With lineage off, nobody supplies it: no other extension defines a coordinator.
  await writeFile(settings, JSON.stringify({ extensions: { disable: ['lineage'] } }))
  expect(
    (await f.discover()).definitions.find((definition) => definition.name === 'coordinator'),
  ).toBeUndefined()
})
