import { chmod, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { afterEach, expect, it } from 'vitest'
import { git } from 'ultimate-project-git-support/run'
import { context } from '@ultimate/server/harness.ts'
import { removeTemps, temp } from '@ultimate/test/helpers.ts'
import {
  arrivedMergeMessage,
  createLander,
  landedText,
  landingMergeMessage,
  landTarget,
  log,
  movedLine,
  reportOf,
  sweepChecks,
} from '../lander.ts'
import type { Landed, LandedSubmodule } from '../types.ts'
import { Workspaces } from '../workspaces.ts'

afterEach(removeTemps)

/** Whether `ancestor` is in the history of `descendant` in `cwd`. */
const contains = (cwd: string, ancestor: string, descendant: string) =>
  git(cwd, 'merge-base', '--is-ancestor', ancestor, descendant).then(
    () => true,
    () => false,
  )

/** A repository whose `main` holds `base.txt`, and the path of a lander checkout beside it. */
async function repository() {
  const root = await temp('ultimate-lander-')
  const source = join(root, 'source')
  await mkdir(source)
  await git(source, 'init', '-q', '-b', 'main')
  await git(source, 'config', 'user.email', 'test@example.com')
  await git(source, 'config', 'user.name', 'Test')
  // A global core.hooksPath would hide the hooks that the tests write into this repository.
  await git(source, 'config', 'core.hooksPath', join(source, '.git/hooks'))
  await writeFile(join(source, 'base.txt'), 'base')
  await git(source, 'add', '.')
  await git(source, 'commit', '-q', '-m', 'base')
  return { root, source, path: join(root, 'lander') }
}
type Repository = Awaited<ReturnType<typeof repository>>

/**
 * One attempt as the lander makes it: its checkout detached at the target tip, the submitted work committed there, and
 * the merge of both that the checks ran on.
 */
async function attempt({ source, path }: Repository, changed = 'work.txt') {
  const base = await git(source, 'rev-parse', 'main')
  await git(source, 'worktree', 'add', '-q', '--detach', path, base)
  await writeFile(join(path, changed), 'submitted')
  await git(path, 'add', '--', changed)
  await git(path, 'commit', '-q', '-m', `change ${changed}`)
  const tip = await git(path, 'rev-parse', 'HEAD')
  await git(path, 'reset', '--hard', '-q', base)
  await git(path, 'merge', '--no-edit', '-q', '-m', `Merge ${tip.slice(0, 7)}`, tip)
  return { base, tip, integrated: await git(path, 'rev-parse', 'HEAD') }
}

/** A commit another writer made on the target while the checks ran. */
async function arrived(source: string, file = 'arrived.txt') {
  await writeFile(join(source, file), 'arrived')
  await git(source, 'add', '--', file)
  await git(source, 'commit', '-q', '-m', `arrive ${file}`)
  return git(source, 'rev-parse', 'main')
}
/** Commit a submodule pointer `sha` in `cwd`, or remove it when `sha` is empty: no submodule repository is needed. */
async function pointer(cwd: string, sha: string) {
  if (sha) await git(cwd, 'update-index', '--add', '--cacheinfo', `160000,${sha},sub`)
  else await git(cwd, 'update-index', '--force-remove', 'sub')
  await git(cwd, 'commit', '-q', '-m', `pointer ${sha.slice(0, 7) || 'removed'}`)
  return git(cwd, 'rev-parse', 'HEAD')
}

/** The landing step of one attempt of `repo`, with the write turn taken at once. */
const land = (
  repo: Repository,
  facts: Awaited<ReturnType<typeof attempt>>,
  { queue = true, subs }: { queue?: boolean; subs?: LandedSubmodule[] } = {},
) =>
  landTarget({
    source: repo.source,
    target: 'main',
    path: repo.path,
    base: facts.base,
    integrated: facts.integrated,
    tip: facts.tip,
    conversationId: 7,
    queue,
    ...(subs ? { subs } : {}),
    hold: (_paths, operation) => operation(),
  })

it('lands an unmoved target as today, with the queue on and with it off', async () => {
  for (const queue of [true, false]) {
    const repo = await repository()
    const facts = await attempt(repo)
    const result = await land(repo, facts, { queue })
    expect(result).toMatchObject({
      result: 'landed',
      base: facts.base,
      sha: facts.integrated,
      arrived: 0,
    })
    expect(await git(repo.source, 'rev-parse', 'main')).toBe(facts.integrated)
    expect(await readFile(join(repo.source, 'work.txt'), 'utf8')).toBe('submitted')
    // A replay after the fast-forward finds the target at the checked commit and lands nothing new.
    expect(await land(repo, facts, { queue })).toEqual(result)
  }
})

it('starts the attempt again on a moved target, with the queue on', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  const moved = await arrived(repo.source)
  expect(await land(repo, facts, { queue: true })).toEqual({ result: 'again' })
  expect(await git(repo.source, 'rev-parse', 'main')).toBe(moved)
})

it('lands on a moved target with the queue off, without a new attempt', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  const moved = await arrived(repo.source)
  const result = await land(repo, facts, { queue: false })
  expect(result).toMatchObject({ result: 'landed', base: moved, arrived: 1 })
  if (result.result !== 'landed') return
  // The target holds the moved tip and the submitted work, and no check ran again.
  expect(await git(repo.source, 'rev-parse', 'main')).toBe(result.sha)
  expect(await contains(repo.source, moved, result.sha)).toBe(true)
  expect(await contains(repo.source, facts.tip, result.sha)).toBe(true)
  expect(await readFile(join(repo.source, 'work.txt'), 'utf8')).toBe('submitted')
  expect(await readFile(join(repo.source, 'arrived.txt'), 'utf8')).toBe('arrived')
  // The merge commit names the submitted tip and the conversation that made it.
  expect(await git(repo.source, 'log', '-1', '--format=%B', result.sha)).toBe(
    `Merge main into ${facts.tip.slice(0, 7)}\n\nUltimate-Conversation: 7`,
  )
})

it('reports the landing of an attempt that crashed before recording it, with the queue off', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  const moved = await arrived(repo.source)
  const first = await land(repo, facts, { queue: false })
  expect(first).toMatchObject({ result: 'landed', base: moved, arrived: 1 })
  // The lander stopped before it recorded that landing, so the next attempt finds the target already holding it, and
  // records the landing the stopped attempt would have.
  expect(await land(repo, facts, { queue: false })).toEqual(first)
})

it('starts the attempt again when the target was rewritten under the checks, with the queue off', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  // The target's history was rewritten: the commit the checks started from is no longer in it.
  await git(repo.source, 'commit', '-q', '--amend', '-m', 'rewritten')
  const rewritten = await git(repo.source, 'rev-parse', 'main')
  expect(await contains(repo.source, facts.base, rewritten)).toBe(false)
  expect(await land(repo, facts, { queue: false })).toEqual({ result: 'again' })
  expect(await git(repo.source, 'rev-parse', 'main')).toBe(rewritten)
})

it('fails the submission when the checkout of the target refuses the fast-forward', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  // An untracked file where the landing writes one: git refuses to fast-forward that checkout.
  await writeFile(join(repo.source, 'work.txt'), 'mine')
  const result = await land(repo, facts)
  expect(result).toMatchObject({ result: 'refused', path: '', sha: facts.integrated })
  if (result.result !== 'refused') return
  expect(result.reason).toContain('untracked working tree files would be overwritten')
  // No submodule moved, so nothing is put back, and the reason names only git's refusal.
  expect(result.reason).not.toContain('Could not move back')
  expect(result.reason).not.toContain('undefined')
  expect(await git(repo.source, 'rev-parse', 'main')).toBe(facts.base)
})

it('fails the submission when an arrived commit lands on a checkout that refuses the fast-forward', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  await arrived(repo.source)
  // An untracked file where the landing writes one: git refuses to fast-forward the checkout of the target.
  await writeFile(join(repo.source, 'work.txt'), 'mine')
  const result = await land(repo, facts, { queue: false })
  expect(result.result).toBe('refused')
  if (result.result !== 'refused') return
  // The target's own checkout refused it, not a submodule's.
  expect(result.path).toBe('')
  expect(result.reason).toContain('untracked working tree files would be overwritten')
  expect(result.reason).not.toContain('Could not move back')
})

it('holds the write turn of the source and of each submodule a landing moves', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  const held: string[][] = []
  const hold = async <T>(paths: string[], operation: () => Promise<T>): Promise<T> => {
    held.push(paths)
    return operation()
  }
  const input = {
    source: repo.source,
    target: 'main',
    path: repo.path,
    base: facts.base,
    integrated: facts.integrated,
    tip: facts.tip,
    conversationId: 7,
    queue: true,
    hold,
  }
  expect((await landTarget(input)).result).toBe('landed')
  // A submission that changes a submodule starts again before it touches that submodule's repository.
  await arrived(repo.source)
  const subs = [{ path: 'sub', target: 'main', base: facts.base, sha: facts.tip }]
  expect((await landTarget({ ...input, subs })).result).toBe('again')
  expect(held).toEqual([[repo.source], [repo.source, join(repo.source, 'sub')]])
})

it('lists only the submission in a landing on a moved target', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  await arrived(repo.source)
  const result = await land(repo, facts, { queue: false })
  expect(result).toMatchObject({
    result: 'landed',
    commits: [`${facts.tip.slice(0, 7)} change work.txt`],
    paths: ['work.txt'],
  })
})

it('starts the attempt again when the target moved on past an unrecorded landing, with the queue off', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  await arrived(repo.source)
  expect((await land(repo, facts, { queue: false })).result).toBe('landed')
  // Another commit on top of the unrecorded landing: the target is no longer at the commit that attempt made.
  const later = await arrived(repo.source, 'later.txt')
  expect(await land(repo, facts, { queue: false })).toEqual({ result: 'again' })
  expect(await git(repo.source, 'rev-parse', 'main')).toBe(later)
})

it('starts the attempt again when the target merged another branch over an unrecorded landing, with the queue off', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  await arrived(repo.source)
  expect((await land(repo, facts, { queue: false })).result).toBe('landed')
  // Another writer merges a branch into the target, on top of the landing the lander never recorded, so the target is
  // a merge whose first parent is not the commit the checks ran on.
  await git(repo.source, 'checkout', '-q', '-b', 'side', facts.base)
  await arrived(repo.source, 'side.txt')
  await git(repo.source, 'checkout', '-q', 'main')
  await git(repo.source, 'merge', '-q', '--no-ff', '-m', 'merge side', 'side')
  const later = await git(repo.source, 'rev-parse', 'main')
  expect(await land(repo, facts, { queue: false })).toEqual({ result: 'again' })
  expect(await git(repo.source, 'rev-parse', 'main')).toBe(later)
})

it('fails the submission when the merge of the arrived commits fails without a conflict', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  await arrived(repo.source)
  // A hook that refuses the merge commit: git stops with no conflicting path.
  const hook = join(repo.source, '.git/hooks/pre-merge-commit')
  await writeFile(hook, '#!/bin/sh\necho refused by the hook >&2\nexit 1\n')
  await chmod(hook, 0o755)
  const result = await land(repo, facts, { queue: false })
  expect(result.result).toBe('failed')
  if (result.result !== 'failed') return
  expect(result.reason).toContain('refused by the hook')
})

it('starts the attempt again when a commit landed on an unrecorded unmoved landing', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  expect((await land(repo, facts, { queue: false })).result).toBe('landed')
  // Another writer commits on the landed commit before the lander records it: the replay finds no arrived tip.
  const later = await arrived(repo.source, 'later.txt')
  expect(await land(repo, facts, { queue: false })).toEqual({ result: 'again' })
  expect(await git(repo.source, 'rev-parse', 'main')).toBe(later)
})

it('leaves the target where it was when an arrived commit conflicts with the submission', async () => {
  const repo = await repository()
  const facts = await attempt(repo, 'base.txt')
  const moved = await arrived(repo.source, 'base.txt')
  expect(await land(repo, facts, { queue: false })).toEqual({
    result: 'conflict',
    paths: ['base.txt'],
  })
  expect(await git(repo.source, 'rev-parse', 'main')).toBe(moved)
})

it('starts the attempt again when the target moves again before the fast-forward, with the queue off', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  await arrived(repo.source)
  // Another writer commits on the target while the lander merges the arrived commits: git runs `post-merge` then. The
  // hook runs in the lander's checkout, so it drops the git directory git gave it to commit in the source.
  const hook = join(repo.source, '.git/hooks/post-merge')
  await writeFile(
    hook,
    `#!/bin/sh\nunset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE\ncd '${repo.source}' && git commit -q --allow-empty -m 'arrived again'\n`,
  )
  await chmod(hook, 0o755)
  expect(await land(repo, facts, { queue: false })).toEqual({ result: 'again' })
  // Nothing landed: the target is where the other writer left it.
  expect(await git(repo.source, 'log', '-1', '--format=%s', 'main')).toBe('arrived again')
  expect(
    await stat(join(repo.source, 'work.txt')).then(
      () => 'landed',
      () => 'not landed',
    ),
  ).toBe('not landed')
})

it('starts the attempt again when the submission changes a submodule, with the queue off', async () => {
  const repo = await repository()
  const facts = await attempt(repo)
  const moved = await arrived(repo.source)
  const subs = [{ path: 'sub', target: 'main', base: facts.base, sha: facts.tip }]
  expect(await land(repo, facts, { queue: false, subs })).toEqual({ result: 'again' })
  expect(await git(repo.source, 'rev-parse', 'main')).toBe(moved)
})

it('starts the attempt again when an arrived commit moves a submodule pointer, with the queue off', async () => {
  // Each form `git diff --raw` prints for a submodule pointer: added, changed and removed.
  for (const form of ['added', 'changed', 'removed'] as const) {
    const repo = await repository()
    if (form !== 'added') await pointer(repo.source, await git(repo.source, 'rev-parse', 'main'))
    const facts = await attempt(repo)
    // A commit that arrives on the target names another submodule commit, which only a landing could move; its other
    // change is one a landing merges without help.
    await pointer(repo.source, form === 'removed' ? '' : facts.base)
    await writeFile(join(repo.source, 'arrived.txt'), 'arrived')
    await git(repo.source, 'add', 'arrived.txt')
    await git(repo.source, 'commit', '-q', '-m', 'arrive a file')
    const moved = await git(repo.source, 'rev-parse', 'main')
    const result = await land(repo, facts, { queue: false })
    expect({ form, ...result }).toEqual({ form, result: 'again' })
    expect({ form, head: await git(repo.source, 'rev-parse', 'main') }).toEqual({
      form,
      head: moved,
    })
  }
})

it('writes no Ultimate-Conversation trailer on the lander merges when commitTrailers is off', async () => {
  const repo = await repository()
  await git(repo.source, 'checkout', '-q', '-b', 'work')
  await writeFile(join(repo.source, 'work.txt'), 'submitted')
  await git(repo.source, 'add', '--', 'work.txt')
  await git(repo.source, 'commit', '-q', '-m', 'change work.txt')
  const tip = await git(repo.source, 'rev-parse', 'HEAD')
  await git(repo.source, 'checkout', '-q', 'main')
  // The target moved after the branch forked, so the lander merges the submission instead of fast-forwarding it.
  await writeFile(join(repo.source, 'moved.txt'), 'moved')
  await git(repo.source, 'add', '--', 'moved.txt')
  await git(repo.source, 'commit', '-q', '-m', 'move target')
  const entry = {
    id: 'sub1',
    conversationId: 7,
    source: repo.source,
    target: 'main',
    tip,
    at: 3,
    divergence: 'None',
    state: 'landing',
    subject: { title: 'Test submission' },
    steps: [],
  }
  const index = {
    items: { '7': {} },
    queue: [entry],
    landers: {},
    landerConversations: {},
    results: {},
  }
  const resources = new Map<string, unknown>()
  const host = {
    home: repo.root,
    ultimateRoot: repo.root,
    projectRoot: repo.source,
    userHome: join(repo.root, 'user-home'),
    projectSettings: async () => ({ commitTrailers: false }),
    notice: () => {},
    resource: (key: string, create: () => unknown) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key)
    },
    emit: async () => undefined,
    metadata: 'metadata',
    doc: () => undefined,
    harness: () => undefined,
  }
  const tx = {
    doc: async (token: unknown) => (token === Workspaces ? index : {}),
    appendEntry: async () => 0,
  }
  const memos = new Map<string, unknown>()
  let arrivedAdded = false
  const arrive = async () => {
    if (arrivedAdded) return
    arrivedAdded = true
    await writeFile(join(repo.source, 'arrived.txt'), 'arrived')
    await git(repo.source, 'add', '--', 'arrived.txt')
    await git(repo.source, 'commit', '-q', '-m', 'arrive')
  }
  const runtime = {
    conversationId: 2,
    signal: new AbortController().signal,
    snapshot: async (token: unknown, id: unknown) =>
      token === Workspaces && id === ROOT_CONVERSATION_ID ? index : undefined,
    memo: async (...args: unknown[]) => {
      const [key, value] = args
      if (args.length >= 3) {
        memos.set(key as string, value)
        if ((key as string).startsWith('prepared:')) await arrive()
        return value
      }
      return memos.get(key as string)
    },
    commit: async (change: unknown) =>
      typeof change === 'function' ? await (change as (tx: unknown) => unknown)(tx) : change,
  }
  const task = createLander(host as never, Workspaces, (_source, operation) => operation(), {
    starter: async () => undefined,
    conclude: async () => false,
    stop: async () => {},
    release: async () => undefined,
    repository: async () => ({ settings: { lander: { queue: false } } }),
  })
  const record = {
    input: { source: repo.source },
    state: { status: 'running', checkpoint: { phase: 'land', id: 'sub1', attempt: 1 } },
    conversationId: 2,
  }
  const outcome = await task.definition.phases.land(record as never, runtime as never, context)
  expect(outcome).toMatchObject({ status: 'running', checkpoint: { phase: 'report', id: 'sub1' } })
  // Both merge commits carry no trailer: the merge on the target and the merge with the moved target.
  expect(await git(repo.source, 'log', '-1', '--format=%B', 'main')).toBe(
    `Merge main into ${tip.slice(0, 7)}`,
  )
  expect(await git(repo.source, 'log', '-1', '--format=%B', 'main^1')).toBe(
    `Merge ${tip.slice(0, 7)} from #7 into main`,
  )
  // The message builders keep the trailer with the setting on.
  expect(landingMergeMessage(tip, 7, 'main', true)).toBe(
    `Merge ${tip.slice(0, 7)} from #7 into main\n\nUltimate-Conversation: 7`,
  )
  expect(arrivedMergeMessage('main', tip, 7, true)).toBe(
    `Merge main into ${tip.slice(0, 7)}\n\nUltimate-Conversation: 7`,
  )
})

it('reports a landing on a moved target: it moved, how many commits arrived, and no check ran again', () => {
  const landed: Landed = {
    sha: 'b'.repeat(40),
    base: 'a'.repeat(40),
    commits: ['1234567 change work.txt', '89abcde add notes.txt'],
    paths: ['work.txt', 'notes.txt'],
    flaky: ['pnpm test'],
    arrived: 3,
  }
  const text = landedText('main', landed, landed.sha, [movedLine('main', 3), 'Not pushed.'])
  const report = reportOf({ id: '1-abcd1234', conversationId: 7, tip: 'c'.repeat(40) }, text, 12)
  expect(report).toBe(
    `[lander] Submission 1-abcd1234 (#7, ccccccc) landed as bbbbbbb on main.\nCommits:\n1234567 change work.txt\n89abcde add notes.txt\nFlaky: pnpm test\nmain moved during the checks: 3 commits arrived; no check ran again.\nNot pushed.\nLog: lander conversation #12.`,
  )
  expect(text).toContain('main moved during the checks')
  expect(text).toContain('3 commits arrived')
  expect(text).toContain('no check ran again')
  expect(movedLine('main', 1)).toBe(
    'main moved during the checks: 1 commit arrived; no check ran again.',
  )
})

it('records lander log entries under the stored lander kind', async () => {
  const kinds: unknown[] = []
  await log(
    { appendEntry: async (entry: unknown) => (kinds.push(entry), 0) } as never,
    2 as never,
    {
      id: 'sub1',
      conversationId: 7,
      tip: 'a'.repeat(40),
      target: 'main',
      at: 0,
      divergence: 'None',
      subject: { title: 'Test submission' },
      steps: [],
    },
    { step: 'started' },
  )
  expect(kinds).toEqual([expect.objectContaining({ kind: 'ultimate.lander' })])
})

it('delivers the landing report under its stored entry kind', async () => {
  const task = createLander({} as never, Workspaces, (_source, operation) => operation(), {
    starter: async () => undefined,
    conclude: async () => false,
    stop: async () => {},
    release: async () => undefined,
  })
  const written: unknown[] = []
  await task.definition.phases.deliver(
    {
      input: { source: '/repo' },
      state: {
        checkpoint: {
          id: 'sub1',
          conversationId: 7,
          text: 'Report',
          outcome: { outcome: 'landed', divergence: 'None' },
          concluded: false,
          taken: false,
        },
      },
    } as never,
    {
      conversation: async () => ({ submit: async (input: unknown) => written.push(input) }),
      commit: async () => {},
    } as never,
    context,
  )
  expect(written).toHaveLength(1)
  expect((written[0] as { entry: { kind: string } }).entry.kind).toBe('workspaces.lander-report')
})

it('sweeps stale check pid files and temp folders under the project home', async () => {
  const home = await temp('ultimate-lander-checks-')
  const live = `${process.pid}-live`
  await mkdir(join(home, 'lander-checks'), { recursive: true })
  await mkdir(join(home, 'lander-tmp', live), { recursive: true })
  await mkdir(join(home, 'lander-tmp', '0-stale'), { recursive: true })
  await writeFile(join(home, 'lander-checks', '00000001.pid'), String(2 ** 30))
  await writeFile(join(home, 'lander-checks', `${live}.pid`), String(process.pid))
  await writeFile(join(home, 'outside.pid'), String(2 ** 30))
  await sweepChecks(home)
  expect(await readdir(join(home, 'lander-checks'))).toEqual([`${live}.pid`])
  expect(await readdir(join(home, 'lander-tmp'))).toEqual([live])
  expect(await readdir(home)).toContain('outside.pid')
})
