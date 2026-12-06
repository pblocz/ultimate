/**
 * Which repository a checkout belongs to, as the project sees it. The project's repository and its checkouts use the
 * project's settings. Another repository (a submodule, a folder outside the project) uses its entry in the project's
 * `folders` setting, and is isolated only with one.
 */
import { realpath } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import { git } from 'ultimate-project-git-support/run'
import { isolatable } from 'ultimate-project-git-support/checkout'
import { githubRepo } from 'ultimate-project-git-support/github'
import { submodules } from 'ultimate-project-git-support/submodules'
import { isWithin, readFolders, withFolder } from '@ultimate/lib/folders-settings.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'

type Host = Pick<ExtensionHost, 'projectRoot' | 'projectSettings'>

/** The Git directory a repository and all its worktrees share, as a real path; undefined outside Git. */
const commonDir = (cwd: string) =>
  git(cwd, 'rev-parse', '--git-common-dir')
    .then((dir) => realpath(resolve(cwd, dir)))
    .catch(() => undefined)

export type Repository = {
  /** The settings its checkouts and its lander use. */
  settings: JsonObject
  /** Names another repository: relative to the project root, absolute outside it. Absent for the project's. */
  folder?: string
  /** Whether it may be isolated: the project's repository, or one the project's `folders` setting lists. */
  listed: boolean
}

/** Why another repository the project's `folders` setting does not list cannot be isolated or land. */
export const unlisted = (folder: string) =>
  `${folder} is another repository; list it in the project's folders setting to isolate it`

/** The repository of the checkout `source`. */
export async function repositoryOf(host: Host, source: string): Promise<Repository> {
  const settings = await host.projectSettings()
  const own = await commonDir(source)
  // A source Git cannot read any more keeps the project's settings, as every source did before `folders`.
  if (!own || own === (await commonDir(host.projectRoot))) return { settings, listed: true }
  const root = await realpath(host.projectRoot)
  // The listed folder names the repository, also for a checkout of it elsewhere.
  const name = (path: string) => (isWithin(root, path) ? relative(root, path) : path)
  // An entry names a repository by its top folder; one below it names no repository.
  const top = (path: string) =>
    git(path, 'rev-parse', '--show-toplevel')
      .then((dir) => realpath(dir))
      .catch(
        // Outside Git a folder is no repository's top.
        () => undefined,
      )
  for (const [path, entry] of await readFolders(settings, host.projectRoot))
    if ((await commonDir(path)) === own && (await top(path)) === path)
      return { settings: withFolder(settings, entry), folder: name(path), listed: true }
  return { settings: withFolder(settings, {}), folder: name(source), listed: false }
}

/** The checkout an isolate of `cwd` would branch from with its repository, or why it cannot have one. */
export async function isolation(
  host: Host,
  cwd: string,
): Promise<
  { source: string; target: string; repository: Repository } | { reason: string; unlisted?: true }
> {
  const checkout = await isolatable(cwd)
  if ('reason' in checkout) return checkout
  const repository = await repositoryOf(host, checkout.source)
  if (!repository.listed)
    return { reason: unlisted(repository.folder ?? checkout.source), unlisted: true as const }
  return { ...checkout, repository }
}

/**
 * What a landing reports about the repository of `source`: its settings, and for another repository its folder, its
 * GitHub name, whether it is a submodule of the project's repository, whose pointer then stays behind, and why it may
 * not land when the project no longer lists it.
 */
export async function landingRepository(host: Host, source: string) {
  const repository = await repositoryOf(host, source)
  if (repository.folder === undefined) return repository
  const project = await isolatable(host.projectRoot)
  return {
    ...repository,
    ...(repository.listed ? {} : { refused: unlisted(repository.folder) }),
    github: (await githubRepo(source)) ?? null,
    pointer:
      'source' in project &&
      (await submodules(project.source)).some((sub) => join(project.source, sub.path) === source),
  }
}
