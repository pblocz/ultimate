/**
 * The top-level submodules of an isolated checkout: the same rules as for the superproject, applied to each one that is
 * initialized. A checkout borrows the objects of the source's submodule repository, so prepare needs no network, and its
 * work is kept as a branch with the workspace branch's name in that repository, as the superproject's branch is kept in
 * the source. Never `git submodule deinit`: in a worktree it deletes the source's shared `submodule.<name>.*` config.
 */
import { join } from 'node:path'
import { git } from 'ultimate-project-git-support/run'
import { submodules } from 'ultimate-project-git-support/submodules'
import type { Submodule } from 'ultimate-project-git-support/submodules'

/** A clone of a local repository is quick, but a large one may take longer than git's 30 seconds. */
const slow = (cwd: string) => ({ cwd, timeout: 300_000 })

/** The git directory of the submodule `path` of the checkout `cwd`. */
const gitDir = (cwd: string, path: string) =>
  git(join(cwd, path), 'rev-parse', '--absolute-git-dir')

const hasBranch = async (cwd: string, branch: string) =>
  Boolean(
    await git(cwd, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`).catch(() => ''),
  )

const isAncestor = (cwd: string, ancestor: string, descendant: string) =>
  git(cwd, 'merge-base', '--is-ancestor', ancestor, descendant).then(
    () => true,
    () => false,
  )

/** The branch checked out in `cwd`, or '' when HEAD is detached. */
export const branchOf = (cwd: string) =>
  git(cwd, 'symbolic-ref', '--quiet', '--short', 'HEAD').catch(() => '')

/** Refuse a source with a submodule inside a submodule, before anything is created. */
export async function refuseNested(source: string) {
  for (const { path } of await submodules(source))
    if ((await submodules(join(source, path))).length)
      throw new Error(
        `Submodule ${path} has submodules of its own; nested submodules are not supported`,
      )
}

/**
 * Populate each submodule the `source` has initialized in the new checkout `path`, from the source's submodule
 * repository: no network, objects borrowed with `--reference`, `origin` pointed back at the real remote. With
 * `workspace`, each submodule is put on its branch: for a recreated checkout (`preserve`) at the branch the source's
 * submodule repository already has, when it contains the pointer, else at the pointer. Without it HEAD stays detached
 * at the pointer. A submodule the source has not initialized stays empty; one the checkout has initialized already is
 * left as it is, so a resumed prepare is safe.
 */
export async function populate(
  source: string,
  path: string,
  workspace?: { branch: string; preserve: boolean },
) {
  const done = new Set((await submodules(path)).map((sub) => sub.path))
  for (const sub of await submodules(source)) {
    if (done.has(sub.path)) continue
    const origin = await gitDir(source, sub.path)
    await git(
      slow(path),
      '-c',
      'protocol.file.allow=always',
      '-c',
      `submodule.${sub.name}.url=${origin}`,
      'submodule',
      'update',
      '--init',
      '--reference',
      origin,
      '--',
      sub.path,
    )
    const inside = join(path, sub.path)
    await git(inside, 'remote', 'set-url', 'origin', sub.url)
    if (!workspace) continue
    const pointer = await git(path, 'rev-parse', `HEAD:${sub.path}`)
    const kept = workspace.preserve
      ? await git(
          origin,
          'rev-parse',
          '--verify',
          '--quiet',
          `refs/heads/${workspace.branch}^{commit}`,
        ).catch(() => '')
      : ''
    const start = kept && (await isAncestor(origin, pointer, kept)) ? kept : pointer
    await git(inside, 'checkout', '-q', '-B', workspace.branch, start)
  }
}

/**
 * The uncommitted files of the checkout `path` and of each of its submodules `subs` (untracked ones too, with `all`). An
 * unstaged pointer move of a submodule is not one: its commits are counted by `unlanded` and kept by `keep`.
 */
export async function uncommitted(path: string, subs: Submodule[], all = false) {
  const flag = all ? '--untracked-files=all' : '--untracked-files=normal'
  const moved = new Set(subs.map((sub) => sub.path))
  const lines = (await git(path, 'status', '--porcelain', flag, '--ignore-submodules=dirty'))
    .split('\n')
    // The status is trimmed, so the first line may have lost its leading space: ` M src` reads `M src`.
    .filter((line) => line && !moved.has(line.replace(/^( M|M) /, '').replace(/\/$/, '')))
  for (const sub of subs)
    lines.push(
      ...(await git(join(path, sub.path), 'status', '--porcelain', flag))
        .split('\n')
        .filter(Boolean),
    )
  return lines
}

/**
 * The commits on the HEAD or a local branch of each submodule that the source's submodule repository does not have (the
 * checkout borrows its objects, so the source's refs are its alternate refs). Those of the workspace `branch` do not
 * count when given: `keep` saves them in the source, as the superproject's branch stays there.
 */
export async function unlanded(path: string, subs: Submodule[], branch = '') {
  let count = 0
  for (const sub of subs) {
    const inside = join(path, sub.path)
    const own = branch && (await hasBranch(inside, branch)) ? [`refs/heads/${branch}`] : []
    count += Number(
      await git(
        inside,
        'rev-list',
        '--count',
        'HEAD',
        '--branches',
        '--not',
        '--alternate-refs',
        ...own,
      ),
    )
  }
  return count
}

/**
 * Keep the workspace `branch` of each submodule of the checkout in the source's submodule repository, as the branch with
 * the same name; the branch there may only move forward. Throws when it cannot, so removal does not lose the work.
 */
export async function keep(source: string, path: string, subs: Submodule[], branch: string) {
  if (!branch) return
  for (const sub of subs) {
    const inside = join(path, sub.path)
    if (!(await hasBranch(inside, branch))) continue
    await git(
      slow(await gitDir(source, sub.path)),
      'fetch',
      '-q',
      inside,
      `refs/heads/${branch}:refs/heads/${branch}`,
    ).catch((error: Error) => {
      throw new Error(
        `Could not keep ${branch} of submodule ${sub.path} in ${source}: ${error.message}`,
        {
          cause: error,
        },
      )
    })
  }
}

/**
 * Whether removing the checkout `path` with its submodules `subs` loses nothing, else why not (as an error): the
 * superproject and each submodule have no modified or untracked file (an unstaged pointer move is covered by the kept
 * branch), and every commit of a submodule is in the source's
 * submodule repository once the workspace `branch` is kept there.
 */
export async function protect(source: string, path: string, subs: Submodule[], branch: string) {
  if ((await uncommitted(path, subs, true)).length)
    throw new Error(`'${path}' or a submodule of it contains modified or untracked files`)
  await keep(source, path, subs, branch)
  if (await unlanded(path, subs))
    throw new Error(`A submodule of '${path}' has commits that are not kept in ${source}`)
}

/**
 * Delete the workspace `branch` from the source's submodule repositories where the branch checked out there contains it,
 * by the rule that deletes the superproject's merged branch.
 */
export async function dropMerged(source: string, branch: string) {
  for (const sub of await submodules(source)) {
    const inside = join(source, sub.path)
    const target = await branchOf(inside)
    if (
      target &&
      target !== branch &&
      (await hasBranch(inside, branch)) &&
      (await isAncestor(inside, `refs/heads/${branch}`, target))
    )
      await git(inside, 'branch', '-D', branch)
  }
}

/**
 * Refuse a submission whose submodule changed against `target` unless the pointer committed in the checkout is the tip of
 * the workspace `branch` of that submodule, which is then kept in the source. A wrapper-only change passes untouched.
 */
export async function checkPointers(source: string, path: string, branch: string, target: string) {
  for (const sub of await submodules(path)) {
    const pointer = await git(path, 'rev-parse', `HEAD:${sub.path}`).catch(() => '')
    if (
      !pointer ||
      pointer === (await git(path, 'rev-parse', `${target}:${sub.path}`).catch(() => ''))
    )
      continue
    await keep(source, path, [sub], branch)
    const tip = await git(
      await gitDir(source, sub.path),
      'rev-parse',
      '--verify',
      '--quiet',
      `refs/heads/${branch}`,
    ).catch(() => '')
    if (tip !== pointer)
      throw new Error(
        `Submodule ${sub.path} is committed at ${pointer.slice(0, 12)}, but its workspace branch ${branch} is ${tip ? `at ${tip.slice(0, 12)}` : 'missing'}. Commit the work on ${branch} in ${sub.path}, then commit the pointer bump (git add ${sub.path} && git commit) so the committed pointer is the tip of ${branch}.`,
      )
  }
}

/** The commit the superproject commit `rev` of `cwd` records for the submodule `path`, or '' when it records none. */
export const pointerAt = (cwd: string, rev: string, path: string) =>
  git(cwd, 'rev-parse', '--verify', '--quiet', `${rev}:${path}`).catch(() => '')

/** Whether the repository `cwd` has the commit `sha`. */
const hasCommit = (cwd: string, sha: string) =>
  git(cwd, 'cat-file', '-e', `${sha}^{commit}`).then(
    () => true,
    () => false,
  )

/** The URL of the remote `name` of the submodule `path` in `source`, or '' when it has no such remote. */
export const remoteUrl = (source: string, path: string, name: string) =>
  git(join(source, path), 'remote', 'get-url', name).catch(() => '')

/**
 * Put each submodule of the lander checkout `path` at the pointer its HEAD records, the way the superproject is put at
 * the target tip: reset, detached checkout, clean (ignored files such as installs stay). The commit is fetched from the
 * source's submodule repository when the checkout lacks it; one that is in neither throws, naming the submodule and commit.
 */
export async function atPointers(source: string, path: string) {
  for (const sub of await submodules(path)) {
    const inside = join(path, sub.path)
    const pointer = await git(path, 'rev-parse', `HEAD:${sub.path}`)
    await git(inside, 'reset', '--hard', '-q')
    if (!(await hasCommit(inside, pointer)))
      await git(slow(inside), 'fetch', '-q', await gitDir(source, sub.path), pointer).catch(
        // The commit is not in the source either: the check below names it.
        () => undefined,
      )
    if (!(await hasCommit(inside, pointer)))
      throw new Error(
        `Submodule ${sub.path} is merged to ${pointer}, which is not in its repository in ${source}; commit the work on the workspace branch of ${sub.path} and submit again`,
      )
    await git(inside, 'checkout', '-q', '--detach', '--force', pointer)
    await git(inside, 'clean', '-fdq')
  }
}

/**
 * Fast-forward the branch `target` of the repository `cwd` from `old` to `sha`, taken from `from` first when given: in the
 * checkout that has the branch checked out, so its files follow it, else by moving the ref from `old`. Throws when
 * git refuses.
 */
export async function fastForward(
  cwd: string,
  target: string,
  old: string,
  sha: string,
  from = '',
) {
  if (from) await git(slow(cwd), 'fetch', '-q', from, sha)
  const worktree = (await git(cwd, 'worktree', 'list', '--porcelain'))
    .split('\n\n')
    .map((record) => record.split('\n'))
    .find((record) => record.includes(`branch refs/heads/${target}`))?.[0]
    .slice('worktree '.length)
  if (worktree) await git(worktree, 'merge', '-q', '--ff-only', sha)
  else await git(cwd, 'update-ref', `refs/heads/${target}`, sha, old)
}
