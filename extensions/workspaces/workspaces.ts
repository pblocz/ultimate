import { createHash } from 'node:crypto'
import { lstat, mkdir, readdir, realpath, rm } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import type { Context } from '@earendil-works/chord/context'
import {
  configure,
  defineDoc,
  defineTask,
  InboxDoc,
  LiveDoc,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import type { ConversationId, Cursor, TaskId, Tx } from '@earendil-works/pi-durable'
import { exec } from '@ultimate/lib/exec.ts'
import { git } from 'ultimate-project-git-support/run'
import { isolatable } from 'ultimate-project-git-support/checkout'
import { submodules } from 'ultimate-project-git-support/submodules'
import type { Submodule } from 'ultimate-project-git-support/submodules'
import { needsRestart as restartNeeded } from '@ultimate/lib/layers.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { ConversationsApi } from '@ultimate/ext/conversations/api.ts'
import { Started } from '@ultimate/ext/messages/api.ts'
import { Submitted } from './parked.ts'
import type { SubmitWait } from './parked.ts'
import { WorkspacesDoc } from './refs.ts'
import { setup } from './setup.ts'
import {
  addCheckout,
  clearCheckout,
  hasAddCommand,
  removeCheckout,
  removeWorktree,
  treeName,
  treePath,
} from './tree.ts'
import {
  branchOf,
  checkPointers,
  dropMerged,
  hasCommit,
  keep,
  pointerAt,
  populate,
  rewind,
  uncommitted,
  unlanded,
} from './submodules.ts'
import { contains, createLander, landerCheckout, landerPath, legacyReport, log } from './lander.ts'
import { GateRecord, gatesOf, overrideReasons, overrideRefusal, recordSubmission } from './gates.ts'
import { isolation, landingRepository, repositoryOf, unlisted } from './repository.ts'
import { readFolders } from '@ultimate/lib/folders-settings.ts'
import type {
  LandResult,
  SubmitResult,
  WorkspaceIndex,
  WorkspaceDisk,
  WorkspaceInfo,
  WorkspaceStats,
} from './types.ts'
import type { KeptWork } from '@ultimate/ext/conversations/types.ts'

export const Workspaces = defineDoc<WorkspaceIndex>({
  kind: WorkspacesDoc.kind,
  checkpointWhen: () => false,
  version: 4,
  scope: 'conversation',
  history: 'latest',
  fork: 'initial',
  initial: () => ({ items: {}, queue: [], landers: {}, landerConversations: {}, results: {} }),
  migrate: (value, from) => {
    if (from < 3)
      return {
        ...(from < 2
          ? { items: (value as Pick<WorkspaceIndex, 'items'>).items, queue: [], landers: {} }
          : (value as Pick<WorkspaceIndex, 'items' | 'queue' | 'landers'>)),
        landerConversations: {},
        results: {},
      }
    // Version 4 records each submission's steps; earlier ones start without.
    const index = value as WorkspaceIndex
    return {
      ...index,
      queue: index.queue.map((item) => ({ ...item, steps: [] })),
      results: Object.fromEntries(
        Object.entries(index.results).map(([id, result]) => [
          id,
          { ...result, tip: id.split('-')[1], steps: [] },
        ]),
      ),
    }
  },
})
/**
 * Lander tasks started by this version of the code. A reload that changes it imports this module anew with an empty
 * set, so a fault of a task outside it is the previous code's.
 */
const started = new Set<number>()
/** The lander task for `source` if it can still process submissions. */
async function activeLander(tx: Tx, index: WorkspaceIndex, source: string) {
  const running = index.landers[source]
  const live = running === undefined ? undefined : await tx.task(running as TaskId)
  return live && live.state.status !== 'terminal' && live.state.status !== 'completing'
    ? live
    : undefined
}
type Host = Pick<
  ExtensionHost,
  | 'harness'
  | 'home'
  | 'userHome'
  | 'ultimateRoot'
  | 'projectRoot'
  | 'projectSettings'
  | 'need'
  | 'want'
  | 'resource'
  | 'extensions'
  | 'metadata'
  | 'doc'
  | 'notice'
  | 'emit'
>
/** The uncommitted files of a checkout; with submodules, also theirs (see `uncommitted`). */
async function uncommittedCount(path: string, subs: Submodule[]) {
  const lines = subs.length
    ? await uncommitted(path, subs)
    : await git(path, 'status', '--porcelain')
  return (Array.isArray(lines) ? lines : lines.split('\n').filter(Boolean)).length
}
async function changes(
  id: ConversationId,
  workspace: WorkspaceIndex['items'][string],
): Promise<KeptWork> {
  const subs = await submodules(workspace.path)
  return {
    id,
    uncommitted: await uncommittedCount(workspace.path, subs),
    unlanded:
      Number(
        await git(
          workspace.path,
          'rev-list',
          '--count',
          `${workspace.target}..${workspace.branch}`,
          `${workspace.target}..HEAD`,
        ),
      ) + (await unlanded(workspace.path, subs)),
  }
}
async function onDisk(path: string) {
  return lstat(path).then(
    () => true,
    (error: NodeJS.ErrnoException) => {
      if (error.code !== 'ENOENT') throw error
      return false
    },
  )
}
/**
 * The work only a checkout folder holds, which removing it would lose: uncommitted changes, and commits on its HEAD that
 * neither its branch nor the target has (detached work). Commits on its branch stay in the source with the branch, and
 * recreating the checkout checks that branch out again. The same holds inside each initialized submodule: commits on
 * its HEAD or other local branches that the source's submodule repository lacks count. A folder Git no longer lists as a worktree (ignored files left
 * after `git worktree remove`) is not a repository to inspect, and holds none.
 */
async function atRisk(
  id: ConversationId,
  workspace: Pick<WorkspaceIndex['items'][string], 'path' | 'branch' | 'target'>,
): Promise<KeptWork> {
  const branch = (await git(workspace.path, 'branch', '--list', workspace.branch))
    ? [workspace.branch]
    : []
  const subs = await submodules(workspace.path)
  return {
    id,
    uncommitted: await uncommittedCount(workspace.path, subs),
    // A submodule's workspace branch is kept in the source's submodule repository before removal, so it stays out.
    unlanded:
      Number(
        await git(
          workspace.path,
          'rev-list',
          '--count',
          'HEAD',
          '--not',
          workspace.target,
          ...branch,
        ),
      ) + (await unlanded(workspace.path, subs, workspace.branch)),
  }
}
const held = (
  id: ConversationId,
  workspace: WorkspaceIndex['items'][string],
  registered: boolean,
): Promise<KeptWork> =>
  registered ? atRisk(id, workspace) : Promise.resolve({ id, uncommitted: 0, unlanded: 0 })
/** Whether the source lists the path as a worktree; throws when the source cannot tell, so callers never guess. */
async function listedBySource(workspace: WorkspaceIndex['items'][string]) {
  return (await git(workspace.source, 'worktree', 'list', '--porcelain'))
    .split('\n\n')
    .some((entry) => entry.split('\n').includes(`worktree ${workspace.path}`))
}
/** Whether the folder at the path holds only what the source's ignore rules ignore, such as `.vite/` or `node_modules/`. */
async function onlyIgnored(workspace: WorkspaceIndex['items'][string]) {
  const entries = await readdir(workspace.path, { withFileTypes: true })
  if (!entries.length) return true
  const paths = entries.map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name))
  const ignored = await git(workspace.source, 'check-ignore', '--no-index', '--', ...paths).catch(
    () => '',
  )
  const matched = new Set(ignored.split('\n'))
  return paths.every((path) => matched.has(path))
}
async function registeredCheckout(workspace: WorkspaceIndex['items'][string]) {
  if (!(await onDisk(workspace.path))) return false
  const listed = await git(workspace.path, 'worktree', 'list', '--porcelain').catch(
    // A folder Git cannot inspect is not a usable registered checkout.
    () => '',
  )
  return listed
    .split('\n\n')
    .some((entry) => entry.split('\n').includes(`worktree ${workspace.path}`))
}
/** The conversation recorded as branch `id`'s starter in `Started`, which hears its landing. */
export async function starterOf(
  host: Pick<ExtensionHost, 'harness'>,
  id: ConversationId,
  context: Context,
) {
  return (await host.harness().snapshot(Started, id, context))?.by
}

export function workspaces(host: Host) {
  const queues = host.resource('workspaces.land', () => new Map<string, Promise<unknown>>())
  /** Runs writes to one source checkout one at a time, across synchronous landing and the lander. */
  async function serial<T>(source: string, operation: () => Promise<T>): Promise<T> {
    const queued = (queues.get(source) ?? Promise.resolve())
      .catch(
        // The previous caller receives its failure; it must not poison the next queued operation.
        () => undefined,
      )
      .then(operation)
    queues.set(source, queued)
    try {
      return await queued
    } finally {
      if (queues.get(source) === queued) queues.delete(source)
    }
  }
  const disk = host.resource(
    'workspaces.disk',
    (): { last?: WorkspaceDisk; running?: Promise<WorkspaceDisk> } => ({}),
  )
  /** The settings of the repository of checkout `source`: the project's, or its `folders` entry's. */
  const settingsFor = async (source: string) => (await repositoryOf(host, source)).settings
  const Lander = createLander(host, Workspaces, serial, {
    repository: (source) => landingRepository(host, source),
    // The starter is the `Started` document's, so a recorded starter hears its landing without `lineage`.
    starter: (id, context) => starterOf(host, id, context),
    conclude: (tx, id, beforeWrite) =>
      host.need(ConversationsApi).concludeIn(tx, [id], { beforeWrite }),
    stop: (id, options, ctx) => host.need(ConversationsApi).stopConcluded([id], options, ctx),
    release: (id, context) => release([id], context),
  })
  /** Start the lander task of `source` in its lander conversation. Call only after checking `activeLander`, before any write. */
  const startLander = async (tx: Tx, index: WorkspaceIndex, source: string) => {
    // Not background: the task is the lander conversation's work, so it shows as working while it lands.
    index.landers[source] = await tx.createTask(
      Lander,
      { source },
      {
        conversationId: index.landerConversations[source] as ConversationId,
        ownership: { kind: 'conversation' },
      },
    )
    started.add(index.landers[source])
  }
  /**
   * The lander conversation of `source`, created once with title "@lander" ("@lander <folder>" for another repository
   * than the project's) and label `lander`, and marked standing so it is never concluded; its cwd is the lander's
   * checkout. Reads before writes, as a transaction requires: call it before anything else writes.
   */
  async function ensureLander(
    tx: Tx,
    index: WorkspaceIndex,
    source: string,
    target: string,
    /** `landerPath()` of `source`, resolved before the transaction. */
    path: string,
    /** The folder that names another repository than the project's. */
    folder?: string,
  ) {
    const title = folder === undefined ? '@lander' : `@lander ${folder}`
    const known = index.landerConversations[source] as ConversationId | undefined
    if (known !== undefined && (await tx.conversation(known))) {
      ;(await tx.doc(host.metadata, known)).title = title
      await host.need(ConversationsApi).setStanding(tx, known, true)
      return known
    }
    const lander = (await tx.createConversation({ ownership: { kind: 'ownerless' } })).id
    await configure(tx, lander, { cwd: path })
    Object.assign(await tx.doc(host.metadata, lander), {
      title,
      label: 'lander',
    })
    await host.need(ConversationsApi).setStanding(tx, lander, true)
    index.landerConversations[source] = lander
    return lander
  }
  /**
   * Make sure the project's checkout has its lander conversation. Idempotent; a project that cannot be isolated (outside
   * Git, or before its first commit) has none until it can.
   */
  async function standLander(context: Context) {
    // Landers stay standing even when preparing the checkout below fails.
    await host.harness().commit(async (tx) => {
      const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
      for (const id of Object.values(index.landerConversations) as ConversationId[])
        if (await tx.conversation(id)) await host.need(ConversationsApi).setStanding(tx, id, true)
    }, context)
    const checkout = await isolatable(host.projectRoot)
    const { source, target } = 'source' in checkout ? checkout : {}
    // The conversation's cwd exists from the start, at the target tip, so it can answer before any submission.
    const path =
      source && target && (await landerCheckout(host.home, source, await settingsFor(source)))
    await host.harness().commit(async (tx) => {
      const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
      const landers: ConversationId[] = []
      for (const id of Object.values(index.landerConversations) as ConversationId[])
        if (await tx.conversation(id)) landers.push(id)
      if (source && target && path) {
        const own = await ensureLander(tx, index, source, target, path)
        if (!landers.includes(own)) landers.push(own)
      }
      // A lander keeps its `@lander` title: no automatic summaries.
      for (const id of landers)
        await host.need(ConversationsApi).setAutomaticSummaries(tx, id, false)
    }, context)
  }
  /**
   * Restart the lander of every source whose queue holds submissions but whose task ended without draining it, as a
   * task faulted by a reload of this code does. Idempotent: a source with a live task keeps it.
   */
  async function resume(context: Context) {
    const restarted = await host.harness().commit(async (tx) => {
      const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
      const sources = [...new Set(index.queue.map((item) => item.source))].filter(
        (source) => index.landerConversations[source] !== undefined,
      )
      const stopped: string[] = []
      for (const source of sources)
        if (!(await activeLander(tx, index, source))) stopped.push(source)
      for (const source of stopped) {
        for (const item of index.queue)
          if (item.source === source) {
            item.state = 'queued'
            delete item.step
          }
        await startLander(tx, index, source)
      }
      return stopped.length
    }, context)
    if (restarted) host.harness().resume()
  }
  const get = async (id: ConversationId, context: Context) =>
    (await host.harness().snapshot(Workspaces, ROOT_CONVERSATION_ID, context))?.items[String(id)]
  const Preparation = defineTask<
    { id: ConversationId; reset?: boolean; preserve?: boolean },
    { phase: 'prepare' },
    null
  >({
    name: 'workspaces.prepare',
    version: 1,
    initial: () => ({ phase: 'prepare' }),
    phases: {
      prepare: async (task, runtime, context) => {
        const workspace = (await get(task.input.id, context))!
        let created = false
        try {
          // Git reads every `.git/worktrees/<name>` on list and add, and fails on one a concurrent add has only half
          // written ("failed to read .git/worktrees/<name>/locked"), so preparations of one source take turns.
          await serial(workspace.source, async () => {
            const list = async () =>
              (await git(workspace.source, 'worktree', 'list', '--porcelain'))
                .split('\n\n')
                .find((entry) => entry.split('\n').includes(`worktree ${workspace.path}`))
            let registered = await list()
            const resumed = await runtime.memo<boolean>('started', context)
            const settings = await settingsFor(workspace.source)
            // A crash during a configured add command can leave its half-made checkout. It is this preparation's own:
            // `started` is recorded only after the path was found free. Clear it and run the command again.
            if (
              resumed &&
              hasAddCommand(settings) &&
              (registered
                ? !registered.split('\n').includes(`branch refs/heads/${workspace.branch}`)
                : await onDisk(workspace.path))
            ) {
              await clearCheckout(workspace.source, workspace.path)
              registered = await list()
            }
            if (registered) {
              if (
                !resumed ||
                !registered.split('\n').includes(`branch refs/heads/${workspace.branch}`)
              )
                throw new Error(`Workspace path already exists: ${workspace.path}`)
              // A crash after the worktree was added may have left its submodules empty.
              await populate(workspace.source, workspace.path, {
                branch: workspace.branch,
                preserve: Boolean(task.input.preserve),
              })
            } else {
              if (
                await lstat(workspace.path).catch((error: NodeJS.ErrnoException) => {
                  if (error.code !== 'ENOENT') throw error
                  return undefined
                })
              )
                throw new Error(`Workspace path already exists: ${workspace.path}`)
              if (await git(workspace.source, 'branch', '--list', workspace.branch)) {
                if (
                  !task.input.reset &&
                  (!resumed ||
                    (await git(workspace.source, 'rev-parse', workspace.branch)) !== workspace.base)
                )
                  throw new Error(`Workspace branch already exists: ${workspace.branch}`)
                if (!task.input.reset) await git(workspace.source, 'branch', '-D', workspace.branch)
              }
              await runtime.memo('started', true, context)
              created = true
              await addCheckout(
                settings,
                workspace.source,
                workspace.path,
                treeName(workspace.branch),
                task.input.preserve
                  ? [workspace.branch]
                  : [task.input.reset ? '-B' : '-b', workspace.branch, workspace.base],
                { branch: workspace.branch, preserve: Boolean(task.input.preserve) },
              )
            }
          })
          created = true
          await setup(
            workspace.source,
            workspace.path,
            await settingsFor(workspace.source),
            runtime.signal,
          )
          await runtime.commit(async (tx) => {
            ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(task.input.id)].state =
              'ready'
            return { status: 'terminal', outcome: { status: 'completed', result: null } }
          }, context)
        } catch (error) {
          if (runtime.signal.aborted) throw error
          await serial(workspace.source, async () => {
            // Remove only the registered checkout created for this record, never an existing path.
            const registered = (await git(workspace.source, 'worktree', 'list', '--porcelain'))
              .split('\n\n')
              .find(
                (entry) =>
                  entry.split('\n').includes(`worktree ${workspace.path}`) &&
                  entry.split('\n').includes(`branch refs/heads/${workspace.branch}`),
              )
            if (created) {
              if (registered)
                await removeCheckout(
                  await settingsFor(workspace.source),
                  workspace.source,
                  workspace.path,
                  treeName(workspace.branch),
                  workspace.branch,
                ).catch(
                  // Best-effort rollback: the preparation error is recorded below and must not be replaced.
                  () => undefined,
                )
              if (
                !task.input.preserve &&
                (await git(workspace.source, 'rev-parse', workspace.branch).catch(() => '')) ===
                  workspace.base
              )
                // Best-effort rollback: the preparation error is recorded below and must not be replaced.
                await git(workspace.source, 'branch', '-D', workspace.branch).catch(() => undefined)
            }
          })
          await runtime.commit(async (tx) => {
            const saved = (await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[
              String(task.input.id)
            ]
            saved.state = 'failed'
            saved.error = (error instanceof Error ? error.message : String(error)).slice(-4000)
            return { status: 'terminal', outcome: { status: 'completed', result: null } }
          }, context)
        }
      },
    },
    abort: (task, runtime, context) =>
      runtime.commit(async (tx) => {
        const saved = (await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(task.input.id)]
        saved.state = 'failed'
        saved.error = 'Workspace preparation aborted'
        return { status: 'terminal', outcome: { status: 'aborted' } }
      }, context),
  })
  async function busy(id: ConversationId, context: Context) {
    if ((await host.harness().snapshot(LiveDoc, id, context))?.run)
      return 'Conversation is running; wait or stop it before landing or removal'
    if ((await host.harness().snapshot(InboxDoc, id, context))?.items.length)
      return 'Conversation has queued input; wait or cancel it first'
    return undefined
  }
  async function idle(id: ConversationId, context: Context) {
    const reason = await busy(id, context)
    if (reason) throw new Error(reason)
  }
  async function candidates(ids: number[], context: Context) {
    const owned = new Set(ids)
    const parents = new Map<number, number>()
    await host.harness().commit(async (tx) => {
      const rows = []
      let cursor: Cursor | undefined
      do {
        const page = await tx.scanConversations({}, 256, cursor)
        rows.push(...page.items)
        for (const row of page.items) if (row.owner) parents.set(row.id, row.owner.conversationId)
        cursor = page.next
      } while (cursor !== undefined)
      let size: number
      do {
        size = owned.size
        for (const row of rows)
          if (row.owner && owned.has(row.owner.conversationId)) owned.add(row.id)
      } while (size !== owned.size)
    }, context)
    const depth = (id: number): number => {
      let value = 0
      for (let parent = parents.get(id); parent !== undefined; parent = parents.get(parent)) value++
      return value
    }
    return {
      ids: ([...owned] as ConversationId[]).toSorted((a, b) => depth(b) - depth(a)),
      parents,
    }
  }
  async function presentCheckout(id: ConversationId, context: Context) {
    const workspace = await get(id, context)
    if (!workspace || !['ready', 'failed', 'removed'].includes(workspace.state)) return undefined
    return (await onDisk(workspace.path)) ? workspace : undefined
  }
  /**
   * The checkout recorded for `id` that release would act on: a registered worktree, or the leftover folder of one Git
   * already removed (ignored files such as `.wrangler/` after `git worktree remove`) while a ready record still claims
   * it. Registration is read from the source, and a failure to read it throws, so a folder whose own `.git` is broken
   * never counts as a leftover. A removed or failed record's unregistered folder may be someone else's.
   */
  async function recordedCheckout(id: ConversationId, context: Context) {
    const workspace = await presentCheckout(id, context)
    if (!workspace) return undefined
    const registered = await listedBySource(workspace)
    if (!registered && workspace.state !== 'ready') return undefined
    return { workspace, registered }
  }
  /** The commits and uncommitted changes of each ready worktree among `ids`, without their subagents'. */
  async function progress(ids: number[], context: Context): Promise<KeptWork[]> {
    const result = await Promise.all(
      ids.map(async (id) => {
        const workspace = await get(id as ConversationId, context)
        // Its `.git` file, not `git worktree list`: the sidebar asks often, and every git process blocks the host while
        // it forks. `git worktree remove` deletes that file and leaves only ignored files behind.
        if (workspace?.state !== 'ready' || !(await onDisk(join(workspace.path, '.git'))))
          return undefined
        return changes(id as ConversationId, workspace).catch(
          // A checkout gone from disk or mid-removal has nothing to show.
          () => undefined,
        )
      }),
    )
    return result.filter((item) => item !== undefined)
  }
  async function pending(ids: number[], context: Context): Promise<KeptWork[]> {
    const result: KeptWork[] = []
    for (const id of (await candidates(ids, context)).ids) {
      const checkout = await recordedCheckout(id, context)
      // Concluding keeps a branch's commits; the warning still names them, since they have not landed.
      if (!checkout?.registered) continue
      const item = await changes(id, checkout.workspace)
      if (item.uncommitted || item.unlanded) result.push(item)
    }
    return result
  }
  /** Finish an interrupted removal, or keep newly found work and make the checkout usable again. */
  async function finishRemoval(
    id: ConversationId,
    workspace: WorkspaceIndex['items'][string],
    context: Context,
  ) {
    let item: KeptWork = { id, uncommitted: 0, unlanded: 0 }
    try {
      if (await listedBySource(workspace)) {
        item = await atRisk(id, workspace)
        if (item.uncommitted || item.unlanded) {
          await host.harness().commit(async (tx) => {
            ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(id)].state = 'ready'
          }, context)
          return item
        }
        // Never force: Git refuses uncommitted changes made since the status check; with submodules the same check runs
        // inside each of them before the one `--force` Git needs for them.
        await removeCheckout(
          await settingsFor(workspace.source),
          workspace.source,
          workspace.path,
          treeName(workspace.branch),
          workspace.branch,
        )
      } else if (await onDisk(workspace.path)) {
        // A process left running in the released checkout (a dev server) can re-create ignored state there; any
        // other folder at the path is not ours to remove.
        if (!(await onlyIgnored(workspace)))
          throw new Error(`Workspace path is not a registered checkout: ${workspace.path}`)
        await rm(workspace.path, { recursive: true, force: true })
      }
      if (await git(workspace.source, 'branch', '--list', workspace.branch)) {
        const merged = await git(
          workspace.source,
          'merge-base',
          '--is-ancestor',
          workspace.branch,
          workspace.target,
        ).then(
          () => true,
          () => false,
        )
        if (merged) await git(workspace.source, 'branch', '-D', workspace.branch)
      }
      await dropMerged(workspace.source, workspace.branch)
      return undefined
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      const present = await registeredCheckout(workspace)
      await host.harness().commit(async (tx) => {
        const saved = (await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(id)]
        saved.state = present ? 'ready' : 'removed'
        saved.error = reason
      }, context)
      return { ...item, reason }
    }
  }

  async function release(
    ids: number[],
    context: Context,
    signal?: AbortSignal,
  ): Promise<KeptWork[]> {
    const kept: KeptWork[] = []
    if (signal?.aborted) return kept
    const graph = await candidates(ids, context)
    const retained = new Map<number, number>()
    for (const id of graph.ids) {
      if (signal?.aborted) break
      const record = await get(id, context)
      if (!record) continue
      await serial(record.source, async () => {
        if (signal?.aborted) return
        const workspace = (await get(id, context))!
        if (workspace.state === 'preparing') {
          kept.push({ id, uncommitted: 0, unlanded: 0, busy: 'Workspace is preparing' })
          return
        }
        const checkout = await recordedCheckout(id, context)
        const present = Boolean(checkout)
        const registered = Boolean(checkout?.registered)
        const item: KeptWork = present
          ? await held(id, workspace, registered)
          : { id, uncommitted: 0, unlanded: 0 }
        if (retained.has(id)) item.descendant = retained.get(id)
        const reason = await host.harness().commit(async (tx) => {
          const live = await tx.doc(LiveDoc, id)
          const inbox = await tx.doc(InboxDoc, id)
          const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
          if (live.run) return 'Conversation is running; wait or stop it before removal'
          if (inbox.items.length) return 'Conversation has queued input; wait or cancel it first'
          const sources = new Set([workspace.path])
          let size: number
          do {
            size = sources.size
            for (const [child, descendant] of Object.entries(index.items)) {
              if (!sources.has(descendant.source)) continue
              sources.add(descendant.path)
              if (descendant.state !== 'removed') item.descendant = Number(child)
            }
          } while (size !== sources.size)
          if (!item.uncommitted && !item.unlanded && !item.descendant)
            index.items[String(id)].state = 'removed'
          else if (registered && index.items[String(id)].state === 'removed')
            index.items[String(id)].state = 'ready'
          return undefined
        }, context)
        if (reason) item.busy = reason
        if (item.uncommitted || item.unlanded || item.busy || item.descendant) {
          kept.push(item)
          return
        }
        if (
          !present &&
          !(await lstat(workspace.source).catch((error: NodeJS.ErrnoException) => {
            if (error.code !== 'ENOENT') throw error
            return undefined
          }))
        )
          return
        // Git already removed this worktree; what remains in its folder is not tracked by any checkout.
        if (present && !registered) await rm(workspace.path, { recursive: true, force: true })
        const remaining = await finishRemoval(id, workspace, context)
        if (remaining) kept.push(remaining)
      })
      if (kept.some((item) => item.id === id))
        for (
          let parent = graph.parents.get(id);
          parent !== undefined;
          parent = graph.parents.get(parent)
        )
          retained.set(parent, id)
    }
    return kept
  }
  /**
   * Remove checkouts in `<home>/worktrees` that no record knows: an earlier run made them, and its concluded list is
   * gone. Each must be a clean, registered worktree whose branch keeps its commits; one with uncommitted changes or
   * detached commits stays. Configured checkout paths are left to their owner. Each repository a checkout can come
   * from judges its own: the project's, each one the project's `folders` setting lists, and each one with a lander.
   */
  async function sweep(context: Context, signal?: AbortSignal) {
    const directory = join(host.home, 'worktrees')
    const names = await readdir(directory).catch((error: NodeJS.ErrnoException) => {
      // No worktree was ever made in this home.
      if (error.code === 'ENOENT') return []
      throw error
    })
    if (!names.length) return []
    const index = await host.harness().snapshot(Workspaces, ROOT_CONVERSATION_ID, context)
    const folders = await readFolders(await host.projectSettings(), host.projectRoot)
    // The project's first, so its checkouts are judged against its target, as before other repositories counted.
    const repositories = new Map<string, string>()
    for (const folder of [
      host.projectRoot,
      ...folders.keys(),
      ...Object.keys(index?.landerConversations ?? {}),
    ]) {
      const checkout = await isolatable(folder)
      if ('source' in checkout && !repositories.has(checkout.source))
        repositories.set(checkout.source, checkout.target)
    }
    if (!repositories.size) return []
    // Recorded checkouts and every source's lander checkout, which a configured layout may put in this folder.
    const known = new Set([
      ...Object.values(index?.items ?? {}).map((workspace) => workspace.path),
      ...(await Promise.all(
        [
          ...new Set([...repositories.keys(), ...Object.keys(index?.landerConversations ?? {})]),
        ].map(async (lander) => landerPath(host.home, lander, await settingsFor(lander))),
      )),
    ])
    const root = await realpath(directory)
    const kept: string[] = []
    for (const name of names) {
      if (signal?.aborted) break
      const path = join(root, name)
      if (known.has(path)) continue
      for (const [source, target] of repositories) {
        const judged = await serial(source, async () => {
          const record = (await git(source, 'worktree', 'list', '--porcelain'))
            .split('\n\n')
            .map((lines) => lines.split('\n'))
            .find((lines) => lines[0] === `worktree ${path}`)
          // Not a worktree of this repository: not its to judge.
          if (!record) return false
          const branch = record
            .find((line) => line.startsWith('branch refs/heads/'))
            ?.slice('branch refs/heads/'.length)
          // A detached checkout counts its HEAD's commits not on the target as work only it holds.
          const work = await atRisk(0 as ConversationId, { path, branch: branch ?? '', target })
          if (work.uncommitted || work.unlanded) {
            kept.push(path)
            return true
          }
          await removeWorktree(source, path, branch)
          if (branch && (await contains(source, branch, target)))
            await git(source, 'branch', '-D', branch)
          if (branch) await dropMerged(source, branch)
          return true
        })
        if (judged) break
      }
    }
    if (kept.length)
      host.notice(`Kept ${kept.length} unrecorded worktrees with changes: ${kept.join(', ')}`)
    return kept
  }
  /** Fast-forward subagent `id`'s source (its owner's worktree) to its tip; `subagent land` calls it. */
  async function land(id: ConversationId, context: Context): Promise<LandResult> {
    const record = await get(id, context)
    if (!record) throw new Error('Conversation has no workspace')
    return serial(record.source, async () => {
      const workspace = (await get(id, context))!
      const source = workspace.source
      await idle(id, context)
      if (workspace.state !== 'ready') throw new Error(`Workspace is ${workspace.state}`)
      const dirty = await git(workspace.path, 'status', '--porcelain')
      if (dirty) throw new Error(`Worktree is dirty:\n${dirty}`)
      if (
        (await git(source, 'symbolic-ref', '--short', 'HEAD').catch(() => '')) !== workspace.target
      )
        throw new Error(`Target branch changed; check out ${workspace.target} first`)
      if ((await git(workspace.path, 'symbolic-ref', '--short', 'HEAD')) !== workspace.branch)
        throw new Error('Workspace branch changed')
      const tip = await git(workspace.path, 'rev-parse', 'HEAD')
      const head = await git(source, 'rev-parse', 'HEAD')
      const integrated = await git(source, 'merge-base', '--is-ancestor', tip, head).then(
        () => true,
        () => false,
      )
      let result: LandResult = {
        text: 'Nothing to land.',
        landed: tip,
        commits: [],
        paths: [],
        files: [],
      }
      if (!integrated) {
        if (
          !(await git(source, 'merge-base', '--is-ancestor', head, tip).then(
            () => true,
            () => false,
          ))
        )
          throw new Error(
            `Target moved or diverged; update the workspace onto ${workspace.target} and verify again`,
          )
        const commits = (await git(workspace.path, 'log', '--oneline', `${head}..${tip}`))
          .split('\n')
          .filter(Boolean)
        const files = (await git(workspace.path, 'diff', '--numstat', '--no-renames', head, tip))
          .split('\n')
          .filter(Boolean)
          .map((line) => {
            // Binary files count `-` lines.
            const [added, removed, path] = line.split('\t')
            return { path, added: Number(added) || 0, removed: Number(removed) || 0 }
          })
        // Each submodule the worker moved: its commits come into the owner's submodule repository, which then fast-forwards
        // as the owner's superproject does. Every check comes before anything moves.
        const moves: {
          path: string
          inside: string
          old: string
          here: string
          pointer: string
        }[] = []
        for (const sub of await submodules(workspace.path)) {
          const pointer = await pointerAt(workspace.path, tip, sub.path)
          const old = await pointerAt(source, 'HEAD', sub.path)
          if (!pointer || pointer === old) continue
          const inside = join(source, sub.path)
          await keep(source, workspace.path, [sub], workspace.branch)
          if (!(await branchOf(inside)))
            throw new Error(
              `Submodule ${sub.path} is not on a branch; check one out in ${inside} first`,
            )
          const sdirty = await git(inside, 'status', '--porcelain')
          if (sdirty) throw new Error(`Submodule ${sub.path} is dirty:\n${sdirty}`)
          const here = await git(inside, 'rev-parse', 'HEAD')
          if (!(await hasCommit(inside, pointer)))
            throw new Error(
              `Submodule ${sub.path}: the workspace is committed at ${pointer.slice(0, 12)}, which is not in the repository of ${inside} even after keeping ${workspace.branch}; commit the work on ${workspace.branch} in ${sub.path} and verify again`,
            )
          if (here !== pointer && !(await contains(inside, here, pointer)))
            throw new Error(
              `Target moved or diverged in submodule ${sub.path}; update the workspace onto it and verify again`,
            )
          moves.push({ path: sub.path, inside, old, here, pointer })
        }
        const needsRestartIn = async (paths: string[]) => {
          const root = await realpath(host.ultimateRoot)
          if ((await realpath(source)) === root && restartNeeded(paths)) return true
          for (const move of moves)
            if (
              (await realpath(move.inside)) === root &&
              restartNeeded(
                paths
                  .filter((path) => path.startsWith(`${move.path}/`))
                  .map((path) => path.slice(move.path.length + 1)),
              )
            )
              return true
          return false
        }
        for (const move of moves)
          for (const line of (
            await git(move.inside, 'diff', '--numstat', '--no-renames', move.old, move.pointer)
          )
            .split('\n')
            .filter(Boolean)) {
            const [added, removed, path] = line.split('\t')
            files.push({
              path: `${move.path}/${path}`,
              added: Number(added) || 0,
              removed: Number(removed) || 0,
            })
          }
        const needsRestart = await needsRestartIn(files.map((file) => file.path))
        // All or nothing: a refusal puts each moved submodule back, keeping its local changes.
        const moved: typeof moves = []
        try {
          for (const move of moves) {
            await git(move.inside, 'merge', '-q', '--ff-only', move.pointer)
            moved.push(move)
          }
          await git(source, 'merge', '--ff-only', tip)
        } catch (error) {
          for (const move of moved.toReversed())
            await rewind(move.inside, await branchOf(move.inside), move.here, move.pointer).catch(
              (reason: unknown) => {
                throw new Error(
                  `${(error as Error).message}\nCould not move submodule ${move.path} back to ${move.here.slice(0, 12)}: ${String(reason)}`,
                  { cause: error },
                )
              },
            )
          throw error
        }
        result = {
          text: `Landed commits:\n${commits.join('\n')}\nChanged files:\n${files.map((file) => `${file.path} +${file.added} -${file.removed}`).join('\n')}${needsRestart ? '\nNeeds restart.' : ''}`,
          landed: tip,
          commits,
          paths: files.map((file) => file.path),
          files,
          ...(needsRestart ? { needsRestart: true } : {}),
        }
      }
      await host.harness().commit(async (tx) => {
        ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(id)].landed = tip
      }, context)
      return result
    })
  }
  async function submit(
    id: ConversationId,
    divergence: string,
    context: Context,
    wait?: SubmitWait,
    /** The reasons an override submit names for the gates that failed its normal submit, by gate ID. */
    override?: Record<string, string>,
  ): Promise<SubmitResult> {
    if (!divergence?.trim())
      throw new Error(
        "Submitting requires divergence: describe changes from the original request, or say 'None'.",
      )
    divergence = divergence.trim()
    const reasons = overrideReasons(override)
    const workspace = await get(id, context)
    if (!workspace) throw new Error('Conversation has no workspace')
    if (workspace.state !== 'ready') throw new Error(`Workspace is ${workspace.state}`)
    // Before the dirty check, whose message would hide an unbumped pointer, and before anything is queued or a parked
    // receipt returned: a changed submodule's branch is kept in the source and its tip must be the committed pointer.
    await checkPointers(workspace.source, workspace.path, workspace.branch, workspace.target)
    const dirty = await git(workspace.path, 'status', '--porcelain')
    if (dirty) throw new Error(`Worktree is dirty:\n${dirty}`)
    if ((await git(workspace.path, 'symbolic-ref', '--short', 'HEAD')) !== workspace.branch)
      throw new Error('Workspace branch changed')
    const tip = await git(workspace.path, 'rev-parse', 'HEAD')
    const repository = await repositoryOf(host, workspace.source)
    // Another repository lands with its own checks only: one the project no longer lists has none.
    if (!repository.listed) throw new Error(unlisted(repository.folder ?? workspace.source))
    const path = await landerPath(host.home, workspace.source, repository.settings)
    const subject = await host.need(ConversationsApi).subject(id, context)
    const result = await host.harness().commit(async (tx) => {
      const receipt = wait && (await tx.doc(Submitted, wait.task))
      if (receipt?.park && receipt.park.wait.key === wait?.key) return { ...receipt.park.submitted }
      const row = await tx.conversation(id)
      if (!row || row.owner)
        throw new Error('Only a top-level main conversation submits its own workspace')
      const at = (await tx.scanEntries({ conversationId: id }, 1)).items[0]?.id
      if (at === undefined)
        throw new Error('Submitting requires a conversation entry for its breadcrumb')
      const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
      if (Object.values(index.landerConversations).includes(id))
        throw new Error('Only a top-level main conversation submits its own workspace')
      const { source, target } = index.items[String(id)]
      // Reads first: a transaction cannot read tables after its first write.
      const record = await tx.doc(GateRecord, id)
      const running = await activeLander(tx, index, source)
      const legacy = legacyReport(source, running?.state.checkpoint)
      const queued = index.queue.find(
        (item) =>
          item.conversationId === id &&
          item.tip === tip &&
          (item.report || item.state === 'queued' || wait !== undefined),
      )
      const resumed =
        !queued && legacy?.conversationId === id && legacy.tip === tip ? legacy : undefined
      // Only a new queue entry captures gates or uses the latest normal verdict to admit an override.
      const captured = queued || resumed ? [] : [...gatesOf(host).keys()]
      const request = { tip, source, target }
      if (reasons && !queued && !resumed) {
        const refusal = overrideRefusal(record, request, reasons, (gate) => captured.includes(gate))
        if (refusal) throw new Error(refusal)
      }
      const previous = (queued ?? resumed)?.wait
      if (wait && previous && (previous.task !== wait.task || previous.key !== wait.key)) {
        const tool = await tx.task(previous.task)
        if (
          tool &&
          !tool.abortRequested &&
          tool.state.status !== 'terminal' &&
          tool.state.status !== 'completing' &&
          Date.now() < previous.until
        )
          throw new Error('Another workspace submit call is still waiting for this tip to land.')
      }
      const lander = await ensureLander(tx, index, source, target, path, repository.folder)
      const entry = queued ??
        resumed ?? {
          id: `${id}-${tip.slice(0, 7)}-${Date.now().toString(36)}`,
          conversationId: id,
          source,
          target,
          ...(repository.folder === undefined ? {} : { folder: repository.folder }),
          tip,
          at,
          divergence,
          state: 'queued' as const,
          ...(subject ? { subject } : {}),
          steps: [],
          gates: captured,
          ...(reasons ? { override: reasons } : {}),
        }
      if (wait) entry.wait = wait
      if (resumed) index.queue.unshift(resumed)
      else if (!queued) {
        await log(tx, lander, entry, { step: 'queued' })
        index.queue.push(entry)
        // Only a submission that enters the queue counts: an identical call takes over its wait without a new attempt,
        // and never changes the reasons it submitted.
        recordSubmission(record, request, entry.id, reasons !== undefined)
      }
      if (!running) await startLander(tx, index, source)
      const position = index.queue
        .filter((item) => item.source === source)
        .findIndex((item) => item.id === entry.id)
      const submitted = {
        id: entry.id,
        position: position + 1,
        lander,
        text: `Submitted ${tip.slice(0, 7)} as ${entry.id}, position ${position + 1} in the ${target} queue. A failure returns to the waiting call or arrives as input if the call ended. A landing concludes you and wakes your starter, if any, with the landing card. Log: lander conversation #${lander}.`,
      }
      if (receipt && wait) receipt.park = { wait, submitted }
      return submitted
    }, context)
    host.harness().resume()
    return result
  }
  async function unavailable(id: ConversationId, context: Context) {
    let workspace = await get(id, context)
    if (!workspace) return undefined
    if (workspace.state === 'failed') {
      // Each tool call retries a failed setup, so a fixed environment (PATH, a lockfile) takes effect in place.
      const kept = await ready(id, context, true)
      if (kept) return `Workspace setup failed and its checkout keeps changes: ${kept.reason ?? ''}`
      workspace = (await get(id, context))!
      if (workspace.state === 'failed')
        return `Workspace setup failed: ${workspace.error}; fix the cause, then call a tool again to retry the setup`
    }
    if (workspace.state === 'removed') {
      // A released checkout comes back on its first tool call, also mid-run.
      const kept = await ready(id, context)
      if (kept) return `Workspace is removed: ${kept.reason ?? 'its checkout keeps changes'}`
      workspace = (await get(id, context))!
    }
    if (workspace.state !== 'ready')
      return `Workspace is ${workspace.state}: ${workspace.error ?? 'checkout is not ready; send a new input to retry'}`
    if (!(await registeredCheckout(workspace)))
      return `Workspace checkout is missing or unregistered: ${workspace.path}${workspace.error ? `; ${workspace.error}` : ''}`
    return undefined
  }
  /**
   * Recreate a released checkout before the conversation uses it again, and with `retryFailed` also a failed setup whose
   * checkout the failure rolled back (a path still there, as a foreign folder, stays failed).
   */
  async function ready(
    id: ConversationId,
    context: Context,
    retryFailed = false,
  ): Promise<KeptWork | undefined> {
    const record = await get(id, context)
    if (!record) return undefined
    const harness = host.harness()
    const index = await harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context)
    const parent = Object.entries(index?.items ?? {}).find(
      ([, workspace]) => workspace.path === record.source,
    )?.[0]
    const recreate = () =>
      serial(record.source, async () => {
        if (parent && (await get(Number(parent) as ConversationId, context))?.state !== 'ready')
          return true
        const workspace = (await get(id, context))!
        if (workspace.state === 'ready' && !(await presentCheckout(id, context))) {
          await harness.commit(async (tx) => {
            ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(id)].state = 'removed'
          }, context)
        } else if (
          workspace.state !== 'removed' &&
          !(
            retryFailed &&
            workspace.state === 'failed' &&
            !(await lstat(workspace.path).catch((error: NodeJS.ErrnoException) => {
              if (error.code !== 'ENOENT') throw error
              return undefined
            }))
          )
        )
          return false
        const remaining = await finishRemoval(id, workspace, context)
        if (remaining) return remaining
        const exists = Boolean(await git(workspace.source, 'branch', '--list', workspace.branch))
        const preserve =
          exists &&
          !(await git(
            workspace.source,
            'merge-base',
            '--is-ancestor',
            workspace.branch,
            workspace.target,
          ).then(
            () => true,
            () => false,
          ))
        const base = await git(
          workspace.source,
          'rev-parse',
          preserve ? workspace.branch : workspace.target,
        )
        return harness.commit(async (tx) => {
          const savedIndex = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
          if (parent) {
            const source = savedIndex.items[parent]
            if (
              source.state !== 'ready' ||
              !(await lstat(source.path).catch((error: NodeJS.ErrnoException) => {
                if (error.code !== 'ENOENT') throw error
                return undefined
              }))
            )
              return true
          }
          const saved = savedIndex.items[String(id)]
          saved.base = base
          saved.state = 'preparing'
          delete saved.error
          delete saved.landed
          await tx.createTask(
            Preparation,
            { id, reset: true, preserve },
            { conversationId: id, ownership: { kind: 'conversation' }, background: true },
          )
          return false
        }, context)
      })
    let retry: boolean | KeptWork
    do {
      if (parent) {
        const parentId = Number(parent) as ConversationId
        await ready(parentId, context)
        const source = (await get(parentId, context))!
        if (source.state === 'failed')
          throw new Error(`Source workspace #${parent} setup failed: ${source.error}`)
        retry = await serial(source.source, recreate)
      } else retry = await recreate()
    } while (retry === true)
    if (typeof retry === 'object') return retry
    if ((await get(id, context))?.state !== 'preparing') return undefined
    harness.resume()
    const task = await harness.commit(
      async (tx) =>
        (
          await tx.scanTasks(
            { conversationId: id, kind: Preparation.definition.name, order: 'descending' },
            1,
          )
        ).items[0],
      context,
    )
    if (task) await harness.waitForTask(task.id, context)
    return undefined
  }
  return {
    Preparation,
    Lander,
    resume,
    standLander,
    started,
    get,
    unavailable,
    land,
    submit,
    submitting: async (tx: Tx, id: ConversationId) => {
      const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
      if (index.queue.some((item) => item.conversationId === id)) return true
      const source = index.items[String(id)]?.source
      if (!source) return false
      const lander = await activeLander(tx, index, source)
      return legacyReport(source, lander?.state.checkpoint)?.conversationId === id
    },
    pending,
    progress,
    release,
    sweep,
    async create(tx: Tx, id: ConversationId, cwd: string) {
      if (
        !host.extensions().some((extension) => extension.name === 'workspaces' && extension.enabled)
      )
        throw new Error('Enable workspaces to create an isolated conversation')
      const checkout = await isolation(host, cwd)
      if ('reason' in checkout) throw new Error(checkout.reason)
      const { source, target, repository } = checkout
      const index = await tx.doc(Workspaces, ROOT_CONVERSATION_ID)
      if (index.items[String(id)]) throw new Error('Conversation already has a workspace')
      const branch = `ultimate/${createHash('sha256').update(host.home).digest('hex').slice(0, 6)}-${id}`
      let path = await treePath(repository.settings, treeName(branch))
      if (!path) {
        await mkdir(join(host.home, 'worktrees'), { recursive: true })
        path = join(await realpath(join(host.home, 'worktrees')), String(id))
      }
      index.items[String(id)] = {
        path,
        branch,
        base: await git(source, 'rev-parse', `refs/heads/${target}`),
        source,
        target,
        state: 'preparing',
        ...(repository.folder === undefined ? {} : { folder: repository.folder }),
      }
      // A project in a subfolder of its repository opens in the same subfolder of its checkout.
      const below = relative(source, await realpath(cwd))
      await configure(tx, id, {
        cwd:
          below === '..' || below.startsWith(`..${sep}`) || isAbsolute(below)
            ? path
            : join(path, below),
      })
      await tx.createTask(
        Preparation,
        { id },
        { conversationId: id, ownership: { kind: 'conversation' }, background: true },
      )
      return index.items[String(id)]
    },
    ready,
    async info(id: ConversationId, context: Context): Promise<WorkspaceInfo | null> {
      const workspace = await get(id, context)
      if (!workspace) return null
      return {
        ...workspace,
        ahead: await git(workspace.source, 'rev-list', '--count', `HEAD..${workspace.branch}`).then(
          Number,
          () => null,
        ),
        tip: await git(workspace.path, 'rev-parse', 'HEAD').catch(() => null),
        sourceTip: await git(workspace.source, 'rev-parse', 'HEAD').catch(() => null),
        currentBranch: await git(workspace.path, 'symbolic-ref', '--short', 'HEAD').catch(
          () => null,
        ),
        sourceBranch: await git(workspace.source, 'symbolic-ref', '--short', 'HEAD').catch(
          () => null,
        ),
      }
    },
    async discard(id: ConversationId, context: Context) {
      await idle(id, context)
      const workspace = await get(id, context)
      if (!workspace) throw new Error('Conversation has no workspace')
      if (workspace.state === 'preparing') throw new Error('Workspace is preparing')
      if (workspace.state !== 'removed') {
        if (await listedBySource(workspace))
          await removeCheckout(
            await settingsFor(workspace.source),
            workspace.source,
            workspace.path,
            treeName(workspace.branch),
            workspace.branch,
          )
        await host.harness().commit(async (tx) => {
          ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(id)].state = 'removed'
        }, context)
      }
      return { text: `Discarded isolate; kept branch ${workspace.branch}.` }
    },
    /** Counts of the checkouts by state and by what their commits are, and the disk the worktrees directory takes. */
    async stats(context: Context): Promise<WorkspaceStats> {
      const items = Object.values(
        (await host.harness().snapshot(Workspaces, ROOT_CONVERSATION_ID, context))?.items ?? {},
      )
      const stats: WorkspaceStats = {
        total: items.length,
        ready: 0,
        preparing: 0,
        failed: 0,
        removed: 0,
        landed: 0,
        ahead: 0,
        fresh: 0,
        dirty: 0,
      }
      await Promise.all(
        items.map(async (workspace) => {
          stats[workspace.state]++
          if (workspace.state !== 'ready') return
          const tip = await git(workspace.path, 'rev-parse', 'HEAD').catch(() => '')
          if (await git(workspace.path, 'status', '--porcelain').catch(() => '')) stats.dirty++
          if (!tip || tip === workspace.base) stats.fresh++
          else if (
            await git(
              workspace.source,
              'merge-base',
              '--is-ancestor',
              tip,
              `refs/heads/${workspace.target}`,
            ).then(
              () => true,
              () => false,
            )
          )
            stats.landed++
          else stats.ahead++
        }),
      )
      return stats
    },
    /**
     * The disk the worktrees directory takes: `bytes` counts every checkout's blocks, `real` counts blocks shared
     * between them once (btrfs only, null elsewhere). Measuring takes seconds, so one runs at a time and its result is
     * reused for a minute.
     */
    disk(): Promise<WorkspaceDisk> {
      if (disk.last && Date.now() - disk.last.at < 60_000) return Promise.resolve(disk.last)
      if (disk.running) return disk.running
      const directory = join(host.home, 'worktrees')
      const promise: Promise<WorkspaceDisk> = Promise.all([
        exec('du', ['-sk', directory], { timeout: 120_000 }).then(
          ({ stdout }) => Number(stdout.split('\t')[0]) * 1024,
          () => null,
        ),
        exec('btrfs', ['filesystem', 'du', '-s', '--raw', directory], {
          timeout: 120_000,
        }).then(
          ({ stdout }) => {
            // Total, Exclusive, Set shared, Filename.
            const [, exclusive, shared] = stdout.trim().split('\n').at(-1)!.trim().split(/\s+/)
            return Number(exclusive) + Number(shared)
          },
          () => null,
        ),
      ])
        .then(([bytes, real]) => (disk.last = { bytes, real, at: Date.now() }))
        .finally(() => (disk.running = undefined))
      disk.running = promise
      return promise
    },
  }
}
