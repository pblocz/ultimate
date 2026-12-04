import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { afterEach, expect, it } from 'vitest'
import { context, prepareHarness } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { git } from 'ultimate-project-git-support/run'
import { temp } from '@ultimate/test/helpers.ts'
import workspaceExtension from '../../server.ts'
import { Workspaces, workspaces } from '../../workspaces.ts'
import { checkPointers } from '../../submodules.ts'

// Commits in temporary repositories need an identity, and a local submodule URL needs the file protocol.
process.env.GIT_AUTHOR_NAME = process.env.GIT_COMMITTER_NAME = 'Test'
process.env.GIT_AUTHOR_EMAIL = process.env.GIT_COMMITTER_EMAIL = 'test@example.com'
process.env.GIT_CONFIG_COUNT = '1'
process.env.GIT_CONFIG_KEY_0 = 'protocol.file.allow'
process.env.GIT_CONFIG_VALUE_0 = 'always'

const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0)) await close()
})

/**
 * A superproject set up like the real wrapper: a bare remote for the submodule `src`, a seed superproject, then a plain
 * `git clone` and `git submodule update --init`, so the source's config has `submodule.src.active=true`.
 */
async function fixture(setup: string[] = []) {
  const directory = await temp('ultimate-submodules-')
  const remote = join(directory, 'sub.git')
  const seed = join(directory, 'seed')
  const projectRoot = join(directory, 'project')
  await git(directory, 'init', '-q', '--bare', '-b', 'main', remote)
  await git(directory, 'clone', '-q', remote, 'sub-seed')
  await writeFile(join(directory, 'sub-seed/app.txt'), 'one')
  await git(join(directory, 'sub-seed'), 'add', '.')
  await git(join(directory, 'sub-seed'), 'commit', '-q', '-m', 'sub')
  await git(join(directory, 'sub-seed'), 'push', '-q', 'origin', 'main')
  await mkdir(seed)
  await git(seed, 'init', '-q', '-b', 'main')
  await git(seed, 'submodule', 'add', '-q', remote, 'src')
  await writeFile(join(seed, 'wrapper.txt'), 'wrapper')
  await git(seed, 'add', '.')
  await git(seed, 'commit', '-q', '-m', 'wrapper')
  await git(directory, 'clone', '-q', seed, projectRoot)
  await git(projectRoot, 'submodule', 'update', '--init', '-q')
  const paths = { directory, projectRoot, home: join(directory, 'state') }
  const prepared = await prepareHarness({
    ...paths,
    userHome: directory,
    ultimateRoot: projectRoot,
  })
  let opened: Awaited<ReturnType<typeof prepared.open>>
  const resources = new Map<string, unknown>()
  const closers: (() => Promise<void>)[] = []
  const host = {
    ...prepared,
    harness: () => opened.harness,
    metadata: Metadata,
    implement: () => {},
    need: () => ({}),
    want: () => undefined,
    projectSettings: async () => ({ isolates: { worktree: { setup } } }),
    extensions: () => [{ name: 'workspaces', enabled: true }],
    resource<T>(key: string, create: () => T): T {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onOpen: () => {},
    onClose: (close: () => Promise<void>) => closers.push(close),
  } as unknown as ExtensionHost
  prepared.registry.install(workspaceExtension(host))
  opened = await prepared.open()
  cleanup.push(async () => {
    for (const close of closers) await close()
    await opened.close()
  })
  const service = workspaces(host)
  return {
    ...paths,
    remote,
    service,
    sub: join(projectRoot, 'src'),
    /** The source's submodule git directory. */
    modules: join(projectRoot, '.git/modules/src'),
    async create() {
      const id = await opened.harness.commit(async (tx) => {
        const child = await tx.createConversation({ ownership: { kind: 'ownerless' } })
        await service.create(tx, child.id, projectRoot)
        return child.id
      }, context)
      await service.ready(id, context)
      return { id, workspace: (await service.get(id, context))! }
    },
    index: async () => (await opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!,
  }
}

/** Commit a file in `path` and return the new commit. */
async function commit(path: string, name = 'change.txt') {
  await writeFile(join(path, name), name)
  await git(path, 'add', '.')
  await git(path, 'commit', '-q', '-m', name)
  return git(path, 'rev-parse', 'HEAD')
}
/** Run `run` with the environment's git identity removed and a global identity of someone else in its place. */
async function withGlobalIdentity<T>(run: () => Promise<T>) {
  const file = join(await temp('ultimate-identity-'), 'gitconfig')
  await writeFile(file, '[user]\n\tname = Global Person\n\temail = global@example.com\n')
  const keys = [
    'GIT_AUTHOR_NAME',
    'GIT_AUTHOR_EMAIL',
    'GIT_COMMITTER_NAME',
    'GIT_COMMITTER_EMAIL',
    'GIT_CONFIG_GLOBAL',
  ]
  const saved = keys.map((key) => [key, process.env[key]] as const)
  for (const key of keys) delete process.env[key]
  process.env.GIT_CONFIG_GLOBAL = file
  try {
    return await run()
  } finally {
    for (const [key, value] of saved)
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
  }
}
const submoduleConfig = (source: string) => git(source, 'config', '--get-regexp', '^submodule\\.')
const clean = (path: string) =>
  git(path, 'status', '--porcelain', '--untracked-files=all', '--ignore-submodules=none')

it('prepare populates the submodule offline and a setup command sees its files', async () => {
  const f = await fixture(['cp src/app.txt ../seen.txt'])
  // The submodule's remote is unreachable from here on: preparing must not need the network.
  await rename(f.remote, `${f.remote}.offline`)
  const { workspace } = await f.create()
  expect(workspace.state).toBe('ready')
  expect(await readFile(join(workspace.path, 'src/app.txt'), 'utf8')).toBe('one')
  expect(await readFile(join(workspace.path, '../seen.txt'), 'utf8')).toBe('one')
  expect(await clean(workspace.path)).toBe('')
  // On the workspace branch at the pointer, with the real remote restored for later pushes.
  expect(await git(join(workspace.path, 'src'), 'branch', '--show-current')).toBe(workspace.branch)
  expect(await git(join(workspace.path, 'src'), 'rev-parse', 'HEAD')).toBe(
    await git(workspace.path, 'rev-parse', 'HEAD:src'),
  )
  expect(await git(join(workspace.path, 'src'), 'remote', 'get-url', 'origin')).toBe(f.remote)
})

it('counts submodule commits without a pointer bump as unlanded, and release keeps work only the checkout holds', async () => {
  const f = await fixture()
  const { id, workspace } = await f.create()
  const inside = join(workspace.path, 'src')
  // A commit on the workspace branch is counted, and kept in the source with the branch on release (like the superproject's).
  const onBranch = await commit(inside, 'branch.txt')
  expect(await f.service.progress([id], context)).toEqual([{ id, uncommitted: 0, unlanded: 1 }])
  // A commit on another local branch, and one on a detached HEAD, exist only in the checkout.
  await git(inside, 'checkout', '-q', '-b', 'side')
  const side = await commit(inside, 'side.txt')
  await git(inside, 'checkout', '-q', workspace.branch)
  expect(await f.service.progress([id], context)).toEqual([{ id, uncommitted: 0, unlanded: 2 }])
  expect(await f.service.release([id], context)).toEqual([{ id, uncommitted: 0, unlanded: 1 }])
  expect((await f.service.get(id, context))!.state).toBe('ready')
  await access(inside)
  await git(inside, 'branch', '-D', 'side')
  // Only the workspace branch is left: kept in the source's submodule repository, so the checkout can go.
  expect(await f.service.release([id], context)).toEqual([])
  await expect(access(workspace.path)).rejects.toThrow('ENOENT')
  expect(await git(f.modules, 'rev-parse', `refs/heads/${workspace.branch}`)).toBe(onBranch)
  expect(await git(f.modules, 'cat-file', '-t', side).catch(() => 'missing')).toBe('missing')
})

it('releases a clean checkout without touching the source, keeps the submodule branch and recreates from it', async () => {
  const f = await fixture()
  const { id, workspace } = await f.create()
  const inside = join(workspace.path, 'src')
  const before = {
    config: await submoduleConfig(f.projectRoot),
    head: await git(f.sub, 'rev-parse', 'HEAD'),
    files: await readFile(join(f.sub, 'app.txt'), 'utf8'),
    status: await git(f.projectRoot, 'submodule', 'status'),
  }
  const tip = await commit(inside, 'feature.txt')
  await git(workspace.path, 'add', 'src')
  await git(workspace.path, 'commit', '-q', '-m', 'bump src')
  expect(await f.service.release([id], context)).toEqual([])
  expect((await f.service.get(id, context))!.state).toBe('removed')
  await expect(access(workspace.path)).rejects.toThrow('ENOENT')
  expect(await git(f.projectRoot, 'worktree', 'list', '--porcelain')).not.toContain(workspace.path)
  // The source's submodule config, HEAD and files are the same; the branch of the work is in its repository.
  expect(await submoduleConfig(f.projectRoot)).toBe(before.config)
  expect(await git(f.sub, 'rev-parse', 'HEAD')).toBe(before.head)
  expect(await readFile(join(f.sub, 'app.txt'), 'utf8')).toBe(before.files)
  expect(await git(f.projectRoot, 'submodule', 'status')).toBe(before.status)
  expect(await git(f.modules, 'rev-parse', `refs/heads/${workspace.branch}`)).toBe(tip)
  // Recreation checks the kept branch out again, in the superproject and the submodule.
  await f.service.ready(id, context)
  expect((await f.service.get(id, context))!.state).toBe('ready')
  expect(await git(inside, 'branch', '--show-current')).toBe(workspace.branch)
  expect(await git(inside, 'rev-parse', 'HEAD')).toBe(tip)
  expect(await readFile(join(inside, 'feature.txt'), 'utf8')).toBe('feature.txt')
  expect(await clean(workspace.path)).toBe('')
})

it('refuses to submit while the submodule tip is not the committed pointer, and passes a wrapper-only change', async () => {
  const f = await fixture()
  const { id, workspace } = await f.create()
  const inside = join(workspace.path, 'src')
  // A wrapper-only change: no submodule change against the target, and no branch made in the source's submodule.
  await commit(workspace.path, 'wrapper-only.txt')
  await checkPointers(workspace.source, workspace.path, workspace.branch, workspace.target)
  expect(await git(f.modules, 'branch', '--list', workspace.branch)).toBe('')
  // The pointer bump is committed, then the submodule moves on: its tip is not the committed pointer.
  const bumped = await commit(inside, 'one.txt')
  await git(workspace.path, 'add', 'src')
  await git(workspace.path, 'commit', '-q', '-m', 'bump src')
  await commit(inside, 'two.txt')
  await expect(f.service.submit(id, 'None', context)).rejects.toThrow(
    `Submodule src is committed at ${bumped.slice(0, 12)}`,
  )
  expect((await f.index()).queue).toHaveLength(0)
})

it("commits in the submodule checkout with the identity of the source's submodule, not the global one", async () => {
  const f = await fixture()
  await git(f.sub, 'config', 'user.name', 'Source Person')
  await git(f.sub, 'config', 'user.email', 'source@example.com')
  await withGlobalIdentity(async () => {
    const { workspace } = await f.create()
    const inside = join(workspace.path, 'src')
    await commit(inside, 'mine.txt')
    expect(await git(inside, 'log', '-1', '--format=%an <%ae> | %cn <%ce>')).toBe(
      'Source Person <source@example.com> | Source Person <source@example.com>',
    )
  })
})
