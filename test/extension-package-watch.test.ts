import { mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { expect, it } from 'vitest'
import { extensionHarness } from './extension-harness.ts'
import { temp, until } from './helpers.ts'

const source = (name: string, value: string) => `export const actions = { value: async () => ${JSON.stringify(value)} }
export default { name: ${JSON.stringify(name)} }
`

async function extensionFolder(folder: string, value: string, name = basename(folder)) {
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, 'server.ts'), source(name, value))
}

async function localPackage(root: string, manifest: object, folders: [string, string][]) {
  await mkdir(root, { recursive: true })
  await writeFile(join(root, 'package.json'), JSON.stringify(manifest))
  for (const [folder, value] of folders) await extensionFolder(join(root, folder), value)
}

async function projectSettings(projectRoot: string, settings: object = {}) {
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await writeFile(join(projectRoot, '.ultimate/settings.json'), JSON.stringify(settings))
}

async function minimalRoot(home: string) {
  const root = join(home, 'ultimate')
  await mkdir(join(root, 'extensions'), { recursive: true })
  await symlink(resolve('node_modules'), join(root, 'node_modules'))
  return root
}

async function openManager(home: string, userSettings: object, projectRoot: string) {
  await mkdir(join(home, '.ultimate'), { recursive: true })
  await writeFile(join(home, '.ultimate/settings.json'), JSON.stringify(userSettings))
  await mkdir(projectRoot, { recursive: true })
  await projectSettings(projectRoot)
  return extensionHarness({
    ultimateRoot: await minimalRoot(home),
    projectRoot,
    userHome: home,
    home: join(home, 'state'),
    watchSources: true,
  })
}

const valueAction = (name: string) => ({
  invoke: (server: Awaited<ReturnType<typeof extensionHarness>>) =>
    server.extensions.invoke(name, 'value', {}, new AbortController().signal),
})

it('loads a folder added to a local package while the manager runs and keeps another loaded', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'group')
  await localPackage(
    pkg,
    { name: 'group', ultimate: { extensions: ['./*/*'] } },
    [['utility/kept', 'kept']],
  )
  const server = await openManager(home, { packages: [pkg] }, projectRoot)
  try {
    const info = (name: string) =>
      server.extensions.info().find((entry) => entry.name === name)
    await until(() => !!server.extensions.action('kept', 'value'))
    const loadedAt = info('kept')?.server?.loadedAt
    expect(loadedAt).toBeTruthy()

    await extensionFolder(join(pkg, 'coding/tool'), 'tool')
    await until(() =>
      server.extensions
        .list()
        .some((entry) => entry.name === 'tool' && entry.path === join(pkg, 'coding/tool')),
    )
    await until(() => !!server.extensions.action('tool', 'value'))
    expect(await valueAction('tool').invoke(server)).toBe('tool')
    expect(info('tool')?.server?.loadedAt).toBeTruthy()
    expect(info('kept')?.server?.loadedAt).toBe(loadedAt)
  } finally {
    await server.close()
  }
})

it('unloads an extension whose folder is removed from a local package while the manager runs', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'group')
  await localPackage(
    pkg,
    { name: 'group', ultimate: { extensions: ['./*/*'] } },
    [['coding/tool', 'tool']],
  )
  const server = await openManager(home, { packages: [pkg] }, projectRoot)
  try {
    await until(() => !!server.extensions.action('tool', 'value'))
    expect(await valueAction('tool').invoke(server)).toBe('tool')

    await rm(join(pkg, 'coding/tool'), { recursive: true })
    await until(
      () =>
        !server.extensions.list().some((entry) => entry.name === 'tool') &&
        server.extensions.action('tool', 'value') === undefined,
    )
    expect(server.extensions.list().some((entry) => entry.name === 'tool')).toBe(false)
    expect(server.extensions.action('tool', 'value')).toBeUndefined()
  } finally {
    await server.close()
  }
})

it("applies new patterns from a local package's package.json while the manager runs", async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'group')
  await localPackage(
    pkg,
    { name: 'group', ultimate: { extensions: ['./coding/*'] } },
    [
      ['coding/kept', 'kept'],
      ['coding/dropped', 'dropped'],
    ],
  )
  const server = await openManager(home, { packages: [pkg] }, projectRoot)
  try {
    const info = (name: string) =>
      server.extensions.info().find((entry) => entry.name === name)
    await until(
      () => !!server.extensions.action('kept', 'value') && !!server.extensions.action('dropped', 'value'),
    )
    const loadedAt = info('kept')?.server?.loadedAt
    expect(loadedAt).toBeTruthy()
    await extensionFolder(join(pkg, 'utility/new'), 'new')
    await writeFile(
      join(pkg, 'package.json'),
      JSON.stringify({
        name: 'group',
        ultimate: { extensions: ['./coding/kept', './utility/*'] },
      }),
    )
    await until(
      () =>
        server.extensions
          .list()
          .some((entry) => entry.name === 'new' && entry.path === join(pkg, 'utility/new')) &&
        !server.extensions.list().some((entry) => entry.name === 'dropped') &&
        server.extensions.action('dropped', 'value') === undefined &&
        !!server.extensions.action('new', 'value'),
    )
    expect(await valueAction('new').invoke(server)).toBe('new')
    expect(info('dropped')).toBeUndefined()
    expect(server.extensions.action('dropped', 'value')).toBeUndefined()
    expect(info('kept')?.server?.loadedAt).toBe(loadedAt)
  } finally {
    await server.close()
  }
})

it('reloads an edited file in a package extension while the manager runs', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'group')
  await localPackage(
    pkg,
    { name: 'group', ultimate: { extensions: ['./coding/*'] } },
    [['coding/tool', 'first']],
  )
  const server = await openManager(home, { packages: [pkg] }, projectRoot)
  try {
    await until(() => !!server.extensions.action('tool', 'value'))
    expect(await valueAction('tool').invoke(server)).toBe('first')
    await writeFile(
      join(pkg, 'coding/tool/server.ts'),
      source('tool', 'edited'),
    )
    await until(async () => (await valueAction('tool').invoke(server)) === 'edited')
  } finally {
    await server.close()
  }
})

it('unloads a package extension server facet when its server.ts is removed', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'group')
  await localPackage(
    pkg,
    { name: 'group', ultimate: { extensions: ['./coding/*'] } },
    [['coding/tool', 'tool']],
  )
  const server = await openManager(home, { packages: [pkg] }, projectRoot)
  try {
    await until(() => !!server.extensions.action('tool', 'value'))
    await rm(join(pkg, 'coding/tool/server.ts'))
    await until(
      () =>
        server.extensions.action('tool', 'value') === undefined &&
        server.extensions.info().find((entry) => entry.name === 'tool')?.server === undefined,
    )
    expect(server.extensions.action('tool', 'value')).toBeUndefined()
    expect(
      server.extensions.info().find((entry) => entry.name === 'tool')?.server,
    ).toBeUndefined()
  } finally {
    await server.close()
  }
})

it('applies new package patterns to a folder that already exists', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'group')
  await localPackage(
    pkg,
    { name: 'group', ultimate: { extensions: ['./coding/*'] } },
    [
      ['coding/kept', 'kept'],
      ['coding/dropped', 'dropped'],
      ['utility/new', 'new'],
    ],
  )
  const server = await openManager(home, { packages: [pkg] }, projectRoot)
  try {
    const info = (name: string) =>
      server.extensions.info().find((entry) => entry.name === name)
    await until(
      () => !!server.extensions.action('kept', 'value') && !!server.extensions.action('dropped', 'value'),
    )
    const loadedAt = info('kept')?.server?.loadedAt
    expect(loadedAt).toBeTruthy()
    await writeFile(
      join(pkg, 'package.json'),
      JSON.stringify({
        name: 'group',
        ultimate: { extensions: ['./coding/kept', './utility/*'] },
      }),
    )
    await until(
      () =>
        server.extensions
          .list()
          .some((entry) => entry.name === 'new' && entry.path === join(pkg, 'utility/new')) &&
        !server.extensions.list().some((entry) => entry.name === 'dropped') &&
        server.extensions.action('dropped', 'value') === undefined &&
        !!server.extensions.action('new', 'value'),
    )
    expect(await valueAction('new').invoke(server)).toBe('new')
    expect(server.extensions.action('dropped', 'value')).toBeUndefined()
    expect(info('kept')?.server?.loadedAt).toBe(loadedAt)
  } finally {
    await server.close()
  }
})

it('loads a nested extension created inside another package extension folder', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'group')
  await localPackage(
    pkg,
    { name: 'group', ultimate: { extensions: ['./coding/*', './coding/*/*'] } },
    [['coding/parent', 'parent']],
  )
  const server = await openManager(home, { packages: [pkg] }, projectRoot)
  try {
    const info = (name: string) =>
      server.extensions.info().find((entry) => entry.name === name)
    await until(() => !!server.extensions.action('parent', 'value'))
    const parentRecord = info('parent')
    expect(parentRecord?.server?.loadedAt).toBeTruthy()
    const child = join(pkg, 'coding/parent/child')
    await extensionFolder(child, 'child')
    await until(() =>
      server.extensions
        .list()
        .some((entry) => entry.name === 'child' && entry.path === child),
    )
    await until(() => !!server.extensions.action('child', 'value'))
    await until(() => info('parent') !== parentRecord)
    expect(await valueAction('child').invoke(server)).toBe('child')
  } finally {
    await server.close()
  }
})

it('loads a nested extension matched under an extension test folder', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'group')
  await localPackage(
    pkg,
    { name: 'group', ultimate: { extensions: ['./coding/*', './coding/*/test/*'] } },
    [['coding/parent', 'parent']],
  )
  const server = await openManager(home, { packages: [pkg] }, projectRoot)
  try {
    const info = (name: string) =>
      server.extensions.info().find((entry) => entry.name === name)
    await until(() => !!server.extensions.action('parent', 'value'))
    const parentRecord = info('parent')
    expect(parentRecord?.server?.loadedAt).toBeTruthy()
    const nested = join(pkg, 'coding/parent/test/nested')
    await extensionFolder(nested, 'nested')
    await until(() =>
      server.extensions
        .list()
        .some((entry) => entry.name === 'nested' && entry.path === nested),
    )
    await until(() => !!server.extensions.action('nested', 'value'))
    expect(await valueAction('nested').invoke(server)).toBe('nested')
    const changes: string[] = []
    const stop = server.watchExtensions((change) => {
      if (change.structure) changes.push(change.file)
    })
    const note = join(pkg, 'coding/parent/test/note.txt')
    await writeFile(note, 'note')
    await until(() => changes.includes(note))
    stop()
    expect(info('parent')).toBe(parentRecord)
  } finally {
    await server.close()
  }
})

it('reloads an edited file in a nested extension below its parent folder', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const firstPackage = join(home, 'first-group')
  const secondPackage = join(home, 'second-group')
  for (const [root, parent] of [
    [firstPackage, 'aaa'],
    [secondPackage, 'zzz'],
  ] as const)
    await localPackage(
      root,
      { name: parent, ultimate: { extensions: ['./coding/*', './coding/*/test/*'] } },
      [[`coding/${parent}`, 'parent']],
    )
  const server = await openManager(
    home,
    { packages: [firstPackage, secondPackage] },
    projectRoot,
  )
  try {
    await until(
      () =>
        !!server.extensions.action('aaa', 'value') && !!server.extensions.action('zzz', 'value'),
    )
    const nested = [
      [join(firstPackage, 'coding/aaa/test/mmmm'), 'mmmm'],
      [join(secondPackage, 'coding/zzz/test/bbbb'), 'bbbb'],
    ] as const
    for (const [folder, name] of nested) await extensionFolder(folder, 'first', name)
    for (const [, name] of nested)
      await until(() => !!server.extensions.action(name, 'value'))
    for (const [, name] of nested)
      expect(await valueAction(name).invoke(server)).toBe('first')
    for (const [folder, name] of nested)
      await writeFile(join(folder, 'server.ts'), source(name, 'edited'))
    for (const [, name] of nested)
      await until(async () => (await valueAction(name).invoke(server)) === 'edited')
    for (const [, name] of nested)
      expect(await valueAction(name).invoke(server)).toBe('edited')
  } finally {
    await server.close()
  }
})

it('keeps a package extension record unchanged for a sibling folder sharing its path prefix', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'group')
  await localPackage(
    pkg,
    { name: 'group', ultimate: { extensions: ['./coding/*'] } },
    [['coding/aaa', 'parent']],
  )
  const server = await openManager(home, { packages: [pkg] }, projectRoot)
  try {
    const info = (name: string) =>
      server.extensions.info().find((entry) => entry.name === name)
    await until(() => !!server.extensions.action('aaa', 'value'))
    const parentRecord = info('aaa')
    expect(parentRecord?.server?.loadedAt).toBeTruthy()
    const changes: string[] = []
    const stop = server.watchExtensions((change) => {
      if (change.structure) changes.push(change.file)
    })
    const note = join(pkg, 'coding/aaa-other/note.txt')
    await mkdir(join(pkg, 'coding/aaa-other'), { recursive: true })
    await writeFile(note, 'note')
    await until(() => changes.includes(note))
    stop()
    expect(info('aaa')).toBe(parentRecord)
  } finally {
    await server.close()
  }
})

it('emits no extension change for structure events under a non-package extension test folder', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  await extensionFolder(join(projectRoot, '.ultimate/extensions/project-a'), 'project')
  const server = await openManager(home, {}, projectRoot)
  try {
    await until(() => !!server.extensions.action('project-a', 'value'))
    const changes: string[] = []
    const stop = server.watchExtensions((change) => {
      if (change.structure) changes.push(change.file)
    })
    const folder = join(projectRoot, '.ultimate/extensions/project-a')
    const note = join(folder, 'test/note.txt')
    const facet = join(folder, 'server.ts')
    server.vite!.watcher.emit('add', note)
    server.vite!.watcher.emit('unlink', facet)
    await until(() => changes.includes(facet))
    stop()
    expect(changes.some((file) => file.includes('/project-a/test/'))).toBe(false)
  } finally {
    await server.close()
  }
})

it('keeps a settings-reloading package extension loaded on an unrelated structure change', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const pkg = join(home, 'group')
  await localPackage(
    pkg,
    { name: 'group', ultimate: { extensions: ['./coding/*'] } },
    [['coding/sensitive', 'sensitive']],
  )
  const sensitive = join(pkg, 'coding/sensitive/server.ts')
  await writeFile(
    sensitive,
    `export const reloadOnSettings = true
export const actions = { value: async () => 'sensitive' }
export default { name: 'sensitive' }
`,
  )
  await extensionFolder(join(projectRoot, '.ultimate/extensions/project-a'), 'project')
  const server = await openManager(home, { packages: [pkg] }, projectRoot)
  try {
    const info = (name: string) =>
      server.extensions.info().find((entry) => entry.name === name)
    await until(
      () =>
        !!server.extensions.action('sensitive', 'value') &&
        !!server.extensions.action('project-a', 'value'),
    )
    const loadedAt = info('sensitive')?.server?.loadedAt
    expect(loadedAt).toBeTruthy()
    await rm(join(projectRoot, '.ultimate/extensions/project-a/server.ts'))
    await until(
      () =>
        server.extensions.action('project-a', 'value') === undefined &&
        info('project-a')?.server === undefined,
    )
    expect(info('sensitive')?.server?.loadedAt).toBe(loadedAt)
  } finally {
    await server.close()
  }
})

it('keeps the later package folder for a duplicate extension name and reports both folders', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const first = join(home, 'first')
  const second = join(home, 'second')
  await localPackage(first, { name: 'first' }, [['extensions/tool', 'first']])
  await localPackage(second, { name: 'second' }, [['extensions/tool', 'second']])
  const server = await openManager(home, { packages: [first, second] }, projectRoot)
  try {
    const firstFolder = join(first, 'extensions/tool')
    const secondFolder = join(second, 'extensions/tool')
    await until(() => !!server.extensions.action('tool', 'value'))
    expect(server.extensions.info().find((entry) => entry.name === 'tool')?.path).toBe(
      secondFolder,
    )
    expect(await valueAction('tool').invoke(server)).toBe('second')
    await until(() =>
      server
        .system()
        .extensionDiagnostics.some(
          (message) => message.includes(firstFolder) && message.includes(secondFolder),
        ),
    )
    expect(
      server
        .system()
        .extensionDiagnostics.some(
          (message) => message.includes(firstFolder) && message.includes(secondFolder),
        ),
    ).toBe(true)
  } finally {
    await server.close()
  }
})

it('replaces a user package extension with a project package one without a duplicate notice', async () => {
  const home = await temp()
  const projectRoot = join(home, 'project')
  const userPackage = join(home, 'user-tools')
  const projectPackage = join(home, 'project-tools')
  await localPackage(userPackage, { name: 'user-tools' }, [['extensions/tool', 'user']])
  await localPackage(projectPackage, { name: 'project-tools' }, [
    ['extensions/tool', 'project'],
  ])
  await mkdir(join(home, '.ultimate'), { recursive: true })
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ packages: [userPackage] }),
  )
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({ packages: [projectPackage] }),
  )
  const server = await extensionHarness({
    ultimateRoot: await minimalRoot(home),
    projectRoot,
    userHome: home,
    home: join(home, 'state'),
    watchSources: true,
  })
  try {
    await until(() => !!server.extensions.action('tool', 'value'))
    expect(server.extensions.info().find((entry) => entry.name === 'tool')?.path).toBe(
      join(projectPackage, 'extensions/tool'),
    )
    expect(await valueAction('tool').invoke(server)).toBe('project')
    const userFolder = join(userPackage, 'extensions/tool')
    const projectFolder = join(projectPackage, 'extensions/tool')
    expect(
      server
        .system()
        .extensionDiagnostics.some(
          (message) => message.includes(userFolder) && message.includes(projectFolder),
        ),
    ).toBe(false)
    expect(server.system().extensionDiagnostics).toEqual([])
  } finally {
    await server.close()
  }
})
