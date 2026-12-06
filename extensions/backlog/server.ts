import { createHash } from 'node:crypto'
import { readdir, realpath, stat } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { defineExtension, defineTool } from '@earendil-works/pi-durable'
import { arr, int, obj, opt, str } from '@earendil-works/pi-schema'
import { implementAction } from '@ultimate/lib/actions.ts'
import { exec } from '@ultimate/lib/exec.ts'
import { strEnum } from '@ultimate/lib/schema.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import {
  AddMilestoneAction,
  ArchiveTaskAction,
  BoardAction,
  CreateTaskAction,
  LocationAction,
  RemoveMilestoneAction,
  TaskAction,
} from './refs.ts'
import type {
  Board,
  LedgerLocation,
  Milestone,
  ReadError,
  ReadResult,
  TaskDetail,
  TaskSummary,
  WriteResult,
} from './refs.ts'

type Host = Pick<ExtensionHost, 'projectRoot' | 'projectSettings' | 'resource'>
type Context = Pick<ActionContext, 'exec' | 'signal'> & {
  host: Pick<ActionContext['host'], 'projectRoot' | 'projectSettings' | 'resource'>
}

/** Runs a program without a shell and returns its standard output. The Backlog CLI and git both go through it. */
type Run = (command: string, args: string[], cwd: string) => Promise<string>

/** What a read or a write works from: the project settings, and a way to run the CLI and git. */
type Source = { host: Host; run: Run; signal?: AbortSignal }

/** The ledger folder, and the checkout that holds it: where a write is committed. */
type Ledger = {
  /** The ledger's folder in the main worktree, so a linked worktree writes the main checkout's ledger. */
  root: string
  /** The checkout that holds `root`; null when git knows no checkout that holds it. */
  checkout: string | null
  /** The branch of `checkout`; null on a detached HEAD or without a known checkout. */
  branch: string | null
}

const TIMEOUT = 30_000
const MAX_BUFFER = 4 * 1024 * 1024

const codeOf = (error: unknown) =>
  error instanceof Error ? (error as NodeJS.ErrnoException).code : undefined
const missing = (error: unknown) => ['ENOENT', 'ENOTDIR'].includes(codeOf(error) ?? '')

/** The CLI's own last words, for a message that says why it failed. */
function reasonOf(error: unknown) {
  const stderr = (error as { stderr?: unknown } | null)?.stderr
  const text =
    (typeof stderr === 'string' && stderr.trim()) ||
    (error instanceof Error ? error.message : '')
  return text.trim().split(/\r?\n/).slice(-3).join(' ').slice(0, 300)
}

/** The ledger folder from `backlog.root`, resolved against the project root: `backlog/` when unset. */
async function configuredRoot(host: Host) {
  const settings = (await host.projectSettings()).backlog
  const root =
    settings && typeof settings === 'object' && !Array.isArray(settings) && settings.root
      ? settings.root
      : undefined
  return resolve(host.projectRoot, typeof root === 'string' && root.trim() ? root : 'backlog')
}

/** The path git reported, resolved so that it compares with the ledger's own resolved path. */
async function canonical(path: string) {
  try {
    return await realpath(path)
  } catch {
    // A path that does not exist cannot hold the ledger, so comparing it as given is enough.
    return path
  }
}

/** The worktrees of the repository that holds `dir`, main worktree first; empty when git knows none. */
async function worktrees(run: Run, dir: string) {
  let stdout: string
  try {
    stdout = await run('git', ['worktree', 'list', '--porcelain'], dir)
  } catch {
    // No git, or no repository: reads still work in place, and a write says it cannot commit.
    return []
  }
  const found: { path: string; branch: string | null }[] = []
  for (const line of stdout.split(/\r?\n/)) {
    if (line.startsWith('worktree ')) {
      found.push({ path: line.slice('worktree '.length), branch: null })
    } else if (line.startsWith('branch refs/heads/')) {
      const current = found.at(-1)
      if (current) current.branch = line.slice('branch refs/heads/'.length)
    }
  }
  return found
}

/** The checkout that holds `dir`: its working tree, its branch, and whether it is the main worktree. */
type Checkout = { tree: string; branch: string | null; main: boolean }

async function checkoutOf(run: Run, dir: string): Promise<Checkout | null> {
  let paths: string
  try {
    paths = await run('git', ['rev-parse', '--show-toplevel', '--git-dir', '--git-common-dir'], dir)
  } catch {
    // No git, or no checkout that holds the ledger: reads still work in place, and a write says it cannot commit.
    return null
  }
  const [tree = '', gitDir = '', commonDir = ''] = paths.trim().split(/\r?\n/)
  // A linked worktree keeps its own git directory; the main worktree shares the repository's one.
  const main = (await canonical(resolve(dir, gitDir))) === (await canonical(resolve(dir, commonDir)))
  return { tree: resolve(dir, tree), branch: await branchOf(run, dir), main }
}

/** The branch the checkout at `dir` has checked out; null on a detached HEAD. */
async function branchOf(run: Run, dir: string) {
  try {
    return (await run('git', ['symbolic-ref', '--short', '--quiet', 'HEAD'], dir)).trim() || null
  } catch {
    // A detached HEAD names no branch, and a write there has nowhere to commit.
    return null
  }
}

/** The main worktree: the one git names first, and its branch. */
async function mainWorktree(run: Run, dir: string) {
  const [first] = await worktrees(run, dir)
  if (!first) return null
  const path = await canonical(first.path)
  if (await maybeStat(join(path, '.git'))) return { tree: path, branch: first.branch }
  // git names a submodule's main worktree by its git directory, whose own config says where the working tree is.
  try {
    const configured = (
      await run('git', ['--git-dir', path, 'config', '--get', 'core.worktree'], dir)
    ).trim()
    if (!configured) return null
    return { tree: await canonical(resolve(path, configured)), branch: first.branch }
  } catch {
    // No git directory there, and no configured working tree: git named no usable checkout.
    return null
  }
}

/**
 * Where the ledger is, and which checkout holds it. A ledger inside a linked worktree moves to the copy in the main
 * worktree, with the same path relative to the checkout: the worktree stays clean and the ledger stays one ledger.
 */
async function locate(run: Run, host: Host): Promise<Ledger> {
  const root = await canonical(await configuredRoot(host))
  const here = await checkoutOf(run, root)
  if (!here) return { root, checkout: null, branch: null }
  if (here.main) return { root, checkout: here.tree, branch: here.branch }
  const main = await mainWorktree(run, root)
  if (!main) return { root, checkout: null, branch: null }
  return {
    root: resolve(main.tree, relative(here.tree, root)),
    checkout: main.tree,
    branch: main.branch,
  }
}

/** A failure with a message the surface can show: a missing ledger, a missing CLI, or a CLI that failed. */
class Failure extends Error {
  readonly state: ReadError['state']

  constructor(state: ReadError['state'], message: string) {
    super(message)
    this.state = state
  }
}

async function maybeStat(path: string) {
  try {
    return await stat(path, { bigint: true })
  } catch (error) {
    if (!missing(error)) throw error
    return null
  }
}

async function ledgerConfig(root: string) {
  const config = await maybeStat(join(root, 'config.yml'))
  if (!config?.isFile()) {
    throw new Failure(
      'missing-ledger',
      'No Backlog ledger found. Set backlog.root to the folder that contains config.yml.',
    )
  }
  return config
}

async function cli(source: Source, cwd: string, ...args: string[]) {
  try {
    return await source.run('backlog', args, cwd)
  } catch (error) {
    source.signal?.throwIfAborted()
    if (codeOf(error) === 'ENOENT') {
      throw new Failure(
        'missing-cli',
        'Backlog CLI not found. Install Backlog.md on the Ultimate host.',
      )
    }
    throw new Failure(
      'failed',
      `The Backlog CLI could not run “backlog ${args.join(' ')}”. ${reasonOf(error)}`.trim(),
    )
  }
}

async function read<T>(
  source: Source,
  load: (ledger: Ledger) => Promise<T>,
): Promise<ReadResult<T>> {
  try {
    const data = await load(await locate(source.run, source.host))
    return { state: 'ready', data }
  } catch (error) {
    if (error instanceof Failure) return { state: error.state, message: error.message }
    return {
      state: 'failed',
      message: 'Could not read the ledger. Check its files and the Backlog CLI output.',
    }
  }
}

/** Directory times detect adds and removes; file times also detect edits made in place. */
async function revisionOf(root: string) {
  const config = await ledgerConfig(root)
  const stamp = (entry: Awaited<ReturnType<typeof maybeStat>>) =>
    entry ? `${entry.ino}:${entry.mtimeNs}:${entry.ctimeNs}` : ''
  const groups = await Promise.all(
    ['tasks', 'milestones'].map(async (folder) => {
      const path = join(root, folder)
      const dir = await maybeStat(path)
      if (!dir) return []
      const names = (await readdir(path)).filter((name) => name.endsWith('.md')).toSorted()
      const files = await Promise.all(
        names.map(async (name) => [name, stamp(await maybeStat(join(path, name)))]),
      )
      return [stamp(dir), files]
    }),
  )
  return createHash('sha256')
    .update(JSON.stringify([root, stamp(config), groups]))
    .digest('hex')
}

function taskSummary(task: TaskSummary): TaskSummary {
  const {
    id,
    title,
    status,
    priority,
    labels,
    milestone,
    acceptanceCriteriaCompleted,
    acceptanceCriteriaCount,
  } = task
  if (
    typeof id !== 'string' ||
    typeof title !== 'string' ||
    typeof status !== 'string' ||
    !Array.isArray(labels)
  ) {
    throw new Error('Invalid task in Backlog CLI output')
  }
  return {
    id,
    title,
    status,
    priority,
    labels,
    milestone,
    acceptanceCriteriaCompleted,
    acceptanceCriteriaCount,
  }
}

function milestonesOf(stdout: string): Milestone[] {
  return stdout
    .trim()
    .split(/\r?\n/)
    .flatMap((line) => {
      const text = line.trim()
      if (!text || text === '(none)' || /^(Active|Completed) milestones \(\d+\):$/.test(text))
        return []
      const match = /^([^:\s]+): (.+) \((\d+)\/(\d+) done\)$/.exec(text)
      if (!match) throw new Error('Invalid milestone in Backlog CLI output')
      return [{ id: match[1], title: match[2], done: Number(match[3]), total: Number(match[4]) }]
    })
}

let cached: Board | undefined

const actionSource = (ctx: Context): Source => ({
  host: ctx.host,
  signal: ctx.signal,
  run: async (command, args, cwd) =>
    (await ctx.exec(command, args, { cwd, timeout: TIMEOUT })).stdout,
})

export const actions = {
  [BoardAction.name]: implementAction(BoardAction, (_args, ctx: Context) => {
    const source = actionSource(ctx)
    return read(source, async ({ root }) => {
      const revision = await revisionOf(root)
      if (cached?.revision === revision) return cached
      const [list, order, milestones] = await Promise.all([
        cli(source, root, 'task', 'list', '--json'),
        cli(source, root, 'config', 'get', 'statuses'),
        cli(source, root, 'milestone', 'list', '--show-completed', '--plain'),
      ])
      const { kind, tasks } = JSON.parse(list) as { kind: string; tasks: TaskSummary[] }
      if (kind !== 'task-list' || !Array.isArray(tasks))
        throw new Error('Invalid Backlog task list')
      const summaries = tasks.map(taskSummary)
      const configured = order.trim().split(/,\s*/).filter(Boolean)
      if (!configured.length) throw new Error('Backlog CLI returned no statuses')
      const statuses = [...new Set([...configured, ...summaries.map(({ status }) => status)])]
      cached = { revision, statuses, tasks: summaries, milestones: milestonesOf(milestones) }
      return cached
    })
  }),

  [TaskAction.name]: implementAction(TaskAction, (id, ctx: Context) => {
    if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]*-\d+(?:\.\d+)*$/i.test(id)) {
      throw new Error('Expected a Backlog task ID')
    }
    const source = actionSource(ctx)
    return read(source, async ({ root }): Promise<TaskDetail> => {
      await ledgerConfig(root)
      const stdout = await cli(source, root, 'task', 'view', id, '--json')
      const { kind, task } = JSON.parse(stdout) as { kind: string; task: TaskDetail }
      if (kind !== 'task-view' || task?.id.toLowerCase() !== id.toLowerCase()) {
        throw new Failure('failed', 'The Backlog CLI did not return the selected task.')
      }
      const {
        description,
        acceptanceCriteria,
        definitionOfDone,
        implementationPlan,
        implementationNotes,
        comments,
        finalSummary,
        dependencies,
        subtasks,
      } = task
      return {
        ...taskSummary(task),
        description,
        acceptanceCriteria,
        definitionOfDone,
        implementationPlan,
        implementationNotes,
        comments,
        finalSummary,
        dependencies,
        subtasks,
      }
    })
  }),

  [LocationAction.name]: implementAction(LocationAction, async (_args, ctx: Context) => {
    const { root, checkout, branch } = await locate(actionSource(ctx).run, ctx.host)
    return { ledger: root, checkout, branch } satisfies LedgerLocation
  }),

  // The four writes below run through `write` further down: the CLI stays the only writer of the ledger, and the
  // result carries the commit subject the surface reports.
  [CreateTaskAction.name]: implementAction(CreateTaskAction, (args, ctx: Context) => {
    const input = fields(args)
    const title = value(input.title, 'title')
    const description = maybe(input.description, 'description')
    const status = maybe(input.status, 'status')
    const milestone = maybe(input.milestone, 'milestone')
    return write(actionSource(ctx), {
      command: () => [
        'task',
        'create',
        title,
        ...(description ? ['-d', description] : []),
        ...(status ? ['-s', status] : []),
        ...(milestone ? ['-m', milestone] : []),
      ],
      subject: (stdout) => `Ledger: create ${createdTask(stdout) ?? title}`,
      task: createdTask,
    })
  }),

  [ArchiveTaskAction.name]: implementAction(ArchiveTaskAction, (args, ctx: Context) => {
    const id = taskId(fields(args).id)
    return write(actionSource(ctx), {
      // The task leaves the board into the archive with its ID, its links and its record kept.
      command: () => ['task', 'archive', id],
      subject: () => `Ledger: archive ${id}`,
    })
  }),

  [AddMilestoneAction.name]: implementAction(AddMilestoneAction, (args, ctx: Context) => {
    const title = value(fields(args).title, 'title')
    return write(actionSource(ctx), {
      command: () => ['milestone', 'add', title],
      subject: () => `Ledger: add milestone ${title}`,
    })
  }),

  [RemoveMilestoneAction.name]: implementAction(RemoveMilestoneAction, (args, ctx: Context) => {
    const milestone = value(fields(args).milestone, 'milestone')
    return write(actionSource(ctx), {
      // `keep` leaves every task's milestone value as it is, so a task that named this milestone still names it.
      command: () => ['milestone', 'remove', milestone, '--task-handling', 'keep'],
      subject: () => `Ledger: remove milestone ${milestone}`,
    })
  }),
}

const TASK_ID = /^[a-z0-9][a-z0-9_-]*-\d+(?:\.\d+)*$/i
/** An argument that the CLI reads as one: no padding, not empty, and never a value that starts with `-`. */
const value = (text: unknown, field: string) => {
  if (typeof text !== 'string' || !text.trim()) throw new Error(`${field} is a non-empty text value`)
  // Normalize before validating: ` --help` is the option `--help` once the CLI reads it.
  const normalized = text.trim()
  if (normalized.startsWith('-')) throw new Error(`${field} must not start with "-"`)
  return normalized
}
const taskId = (id: unknown) => {
  if (typeof id !== 'string' || !TASK_ID.test(id)) throw new Error('Expected a Backlog task ID')
  return id
}
/** An optional argument: absent when it is missing, otherwise a value the CLI reads as one. */
const maybe = (text: unknown, field: string) =>
  text === undefined || text === null ? undefined : value(text, field)
/** The arguments of an action that takes an object: untrusted JSON, read one field at a time. */
const fields = (args: unknown): Record<string, unknown> =>
  args && typeof args === 'object' && !Array.isArray(args) ? (args as Record<string, unknown>) : {}
/** The task a create reported, in the CLI's own words, so the surface can open it. */
const createdTask = (stdout: string) => /Created task (\S+)/.exec(stdout)?.[1]
const items = (values: unknown) =>
  values === undefined || values === null ? [] : Array.isArray(values) ? values : [values]
/** A list of text values, each one the CLI reads as one value. */
const list = (values: unknown, field: string) => items(values).map((item) => value(item, field))
/** A list of 1-based indexes, as the CLI checks acceptance criteria and definition of done items. */
const indexes = (values: unknown, field: string) =>
  items(values).map((item) => {
    if (typeof item !== 'number' || !Number.isInteger(item) || item < 1)
      throw new Error(`${field} must be whole numbers from 1`)
    return String(item)
  })

type WriteRequest = {
  /** The Backlog CLI arguments after `backlog`, built once the ledger is located. */
  command: (ledger: Ledger) => string[] | Promise<string[]>
  /** The commit subject: what changed, such as `Ledger: close ULT-10`. */
  subject: (stdout: string) => string
  /** The task a create made, read from the CLI's own words so the surface can open it. */
  task?: (stdout: string) => string | undefined
}

/**
 * The ledger paths git reports as changed in the checkout, relative to it: one per entry of `git status --porcelain`.
 * A write stages only the paths that appear here because of it, so a change that was already pending, another
 * conversation's untracked task, is never committed with it.
 */
async function changedPaths(source: Source, checkout: string, paths: string): Promise<Set<string>> {
  const out = await source.run('git', ['status', '--porcelain', '-z', '--', paths], checkout)
  return new Set(
    out
      .split('\0')
      .filter((entry) => /^[ MADRCU?!]{2} /.test(entry))
      .map((entry) => entry.slice(3)),
  )
}

/**
 * Runs the ledger writes to one checkout one at a time, in the order they arrive. Every caller shares the queue: the
 * board's actions and the agent tool write the same ledger, in this host.
 */
async function serial<T>(host: Host, checkout: string, operation: () => Promise<T>): Promise<T> {
  const queues = host.resource('backlog.writes', () => new Map<string, Promise<unknown>>())
  const queued = (queues.get(checkout) ?? Promise.resolve())
    .catch(
      // The caller before this one receives its failure; a write queued behind it must still run.
      () => undefined,
    )
    .then(operation)
  queues.set(checkout, queued)
  try {
    return await queued
  } finally {
    if (queues.get(checkout) === queued) queues.delete(checkout)
  }
}

/**
 * Write the ledger through the Backlog CLI, then commit in the checkout that holds it, on that checkout's branch.
 * The ledger is the CLI's to write: this function never touches a ledger file, and commits only the paths the write
 * changed, staged by name.
 */
async function write(source: Source, request: WriteRequest): Promise<WriteResult> {
  const { root, checkout, branch } = await locate(source.run, source.host)
  if (!checkout) {
    throw new Error(
      `A ledger write is committed in the checkout that holds the ledger, and git found none for ${root}. Run \`git worktree list\` there, or set backlog.root to a ledger inside a git checkout.`,
    )
  }
  if (!branch) {
    throw new Error(
      `${checkout} holds the ledger on a detached HEAD, so the write cannot be committed on a branch. Check out a branch there (\`git -C ${checkout} switch <branch>\`) and run the write again.`,
    )
  }
  await ledgerConfig(root)
  // One ledger write at a time per checkout, from the snapshot below to the commit. Two writers, an agent tool and a
  // board action or two browser tabs, would otherwise stage each other's paths and report one commit for both.
  return serial(source.host, await canonical(checkout), async () => {
    const paths = relative(checkout, root) || '.'
    const before = await changedPaths(source, checkout, paths)
    const stdout = await cli(source, root, ...(await request.command({ root, checkout, branch })))
    const subject = request.subject(stdout)
    const task = request.task?.(stdout)
    const touched = [...(await changedPaths(source, checkout, paths))].filter(
      (path) => !before.has(path),
    )
    const result: WriteResult = {
      subject,
      ledger: root,
      checkout,
      branch,
      commit: null,
      ...(task ? { task } : {}),
    }
    if (!touched.length) return result
    for (const path of touched) await source.run('git', ['add', '--', path], checkout)
    try {
      await source.run('git', ['commit', '-m', subject, '--', ...touched], checkout)
    } catch (error) {
      throw new Error(
        `The ledger is written in ${root}, but git could not commit it in ${checkout}: ${reasonOf(error)}`,
        { cause: error },
      )
    }
    result.commit = (await source.run('git', ['rev-parse', '--short', 'HEAD'], checkout)).trim()
    return result
  })
}

const describe = ({ subject, ledger, checkout, branch, commit }: WriteResult) =>
  commit
    ? `${subject} in ${ledger}; committed ${commit} in ${checkout} on ${branch}.`
    : `${subject} in ${ledger}; nothing new to commit in ${checkout} on ${branch}.`

/** The tool's answer to the model: one line that says what was written, and where. */
const answer = (result: WriteResult) => ({
  output: [{ type: 'text' as const, text: describe(result) }],
})

/** What each write action needs, in the words the tool tells the model. */
const WRITE_ACTIONS = ['create', 'edit', 'close'] as const

/** A source for work that runs outside an action: the tool runs its commands itself, with the run's own signal. */
const toolSource = (host: Host, signal?: AbortSignal): Source => ({
  host,
  signal,
  run: async (command, args, cwd) =>
    (
      await exec(command, args, {
        cwd,
        timeout: TIMEOUT,
        maxBuffer: MAX_BUFFER,
        signal,
      })
    ).stdout,
})

export function backlogTool(host: Host) {
  return defineTool({
    name: 'backlog',
    description: `Create, edit or close a task in the project's Backlog.md ledger. This is how an agent writes the ledger: a write runs the Backlog CLI in the checkout that holds the ledger, then commits there on that checkout's branch, so a conversation in a worktree writes the main checkout. Read the ledger with the backlog actions board and task (codemode: ultimate.action('backlog', 'task', 'ULT-1')) and the location action for where it lives. create {title, description?, labels?, priority?, milestone?, parent?, deps?}. edit {id, status?, assignee?, notes?, plan?, acceptanceCriteria?}: notes are appended, plan replaces, acceptanceCriteria are added. close {id, summary, checkAcceptance?, checkDefinitionOfDone?} writes the final summary and moves the task to the last configured status; the acceptance criteria and the definition of done are checked by their 1-based index. The commit message says what changed, such as "Ledger: close ULT-10".`,
    parameters: obj({
      action: strEnum(WRITE_ACTIONS),
      id: opt(str({ description: 'Task ID, such as ULT-10. Required by edit and close.' })),
      title: opt(str({ description: 'Task title. Required by create.' })),
      description: opt(str({ description: 'Why the task exists, in the requester’s words.' })),
      labels: opt(arr(str(), { description: 'Task labels.' })),
      priority: opt(str({ description: 'A configured priority, such as High.' })),
      milestone: opt(str({ description: 'Milestone ID or title.' })),
      parent: opt(str({ description: 'Parent task ID, for a subtask.' })),
      deps: opt(arr(str(), { description: 'Task IDs this task needs first.' })),
      status: opt(str({ description: 'A configured status, such as In Progress.' })),
      assignee: opt(str({ description: 'Owner, such as @ultimate.' })),
      notes: opt(str({ description: 'Appended to the implementation notes.' })),
      plan: opt(str({ description: 'Replaces the implementation plan.' })),
      acceptanceCriteria: opt(
        arr(str(), { description: 'Added as acceptance criteria, one line each.' }),
      ),
      summary: opt(str({ description: 'Final summary. Required by close.' })),
      checkAcceptance: opt(
        arr(int({ minimum: 1 }), { description: '1-based indexes of criteria to check.' }),
      ),
      checkDefinitionOfDone: opt(
        arr(int({ minimum: 1 }), { description: '1-based indexes of items to check.' }),
      ),
    }),
    // Not replay safe (the default): a rerun would write the ledger again.
    async execute(args, _api, context) {
      const source = toolSource(host, context.abortSignal)
      const { action } = args
      if (action === 'create') {
        const title = value(args.title, 'title')
        const deps = list(args.deps, 'deps')
        const result = await write(source, {
          command: () => [
            'task',
            'create',
            title,
            ...(args.description ? ['-d', value(args.description, 'description')] : []),
            ...list(args.labels, 'labels').flatMap((label) => ['-l', label]),
            ...(args.priority ? ['--priority', value(args.priority, 'priority')] : []),
            ...(args.milestone ? ['-m', value(args.milestone, 'milestone')] : []),
            ...(args.parent ? ['-p', taskId(args.parent)] : []),
            ...(deps.length ? ['--dep', deps.join(',')] : []),
          ],
          subject: (stdout) => `Ledger: create ${createdTask(stdout) ?? title}`,
          task: createdTask,
        })
        return answer(result)
      }
      const id = taskId(args.id)
      if (action === 'close') {
        const summary = value(args.summary, 'summary')
        const checkAcceptance = indexes(args.checkAcceptance, 'checkAcceptance')
        const checkDone = indexes(args.checkDefinitionOfDone, 'checkDefinitionOfDone')
        const result = await write(source, {
          command: async (ledger) => {
            // The task closes into the last configured status, which is the ledger's final one.
            const statuses = (await cli(source, ledger.root, 'config', 'get', 'statuses'))
              .trim()
              .split(/,\s*/)
              .filter(Boolean)
            const final = statuses.at(-1)
            if (!final) throw new Error('The Backlog configuration lists no statuses.')
            return [
              'task',
              'edit',
              id,
              '-s',
              final,
              '--final-summary',
              summary,
              ...checkAcceptance.flatMap((index) => ['--check-ac', index]),
              ...checkDone.flatMap((index) => ['--check-dod', index]),
            ]
          },
          subject: () => `Ledger: close ${id}`,
        })
        return answer(result)
      }
      const notes = args.notes === undefined ? undefined : value(args.notes, 'notes')
      const plan = args.plan === undefined ? undefined : value(args.plan, 'plan')
      const status = args.status === undefined ? undefined : value(args.status, 'status')
      const assignee = args.assignee === undefined ? undefined : value(args.assignee, 'assignee')
      const criteria = list(args.acceptanceCriteria, 'acceptanceCriteria')
      if (!notes && !plan && !status && !assignee && !criteria.length) {
        throw new Error('An edit needs one of status, assignee, notes, plan or acceptanceCriteria')
      }
      const changed = [
        status ? `status ${status}` : '',
        assignee ? `assignee ${assignee}` : '',
        notes ? 'notes' : '',
        plan ? 'plan' : '',
        criteria.length ? 'acceptance criteria' : '',
      ].filter(Boolean)
      const result = await write(source, {
        command: () => [
          'task',
          'edit',
          id,
          ...(status ? ['-s', status] : []),
          ...(assignee ? ['-a', assignee] : []),
          ...(notes ? ['--append-notes', notes] : []),
          ...(plan ? ['--plan', plan] : []),
          ...criteria.flatMap((criterion) => ['--ac', criterion]),
        ],
        subject: () => `Ledger: edit ${id} - ${changed.join(', ')}`,
      })
      return answer(result)
    },
  })
}

export default function backlogExtension(host: Host) {
  return defineExtension({ name: 'backlog', tools: [backlogTool(host)] })
}
