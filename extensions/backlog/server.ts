import { createHash } from 'node:crypto'
import { chmod, mkdir, readdir, readFile, realpath, rm, rmdir, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, relative, resolve } from 'node:path'
import type { Context as PiContext } from '@earendil-works/chord/context'
import type { JsonValue } from '@earendil-works/chord/json'
import {
  defineExtension,
  defineTask,
  defineTool,
  ROOT_CONVERSATION_ID,
  section,
} from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { arr, int, obj, opt, str } from '@earendil-works/pi-schema'
import {
  BranchSettings,
  BranchSettingsDoc,
  BranchStarted,
} from '@ultimate/ext/lineage/api.ts'
import { MessagesApi } from '@ultimate/ext/messages/api.ts'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import { SubmissionLanded, WorkspacesApi } from '@ultimate/ext/workspaces/api.ts'
import type { LandedData } from '@ultimate/ext/workspaces/refs.ts'
import { implementAction } from '@ultimate/lib/actions.ts'
import { exec } from '@ultimate/lib/exec.ts'
import { strEnum } from '@ultimate/lib/schema.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { isMap, isScalar, parseDocument } from 'yaml'
import { AUDIT_GATE, AuditAnchor, AuditReports, auditGate, auditRun, ClosingAudits, keepFindings, keepVerdict, AuditRecords } from './audit.ts'
import type { AuditCovered, AuditRecord } from './audit.ts'
import {
  AddMilestoneAction,
  ArchiveTaskAction,
  BoardAction,
  CreateTaskAction,
  EditTaskAction,
  LocationAction,
  RemoveMilestoneAction,
  TaskAction,
} from './refs.ts'
import type {
  Board,
  BoardTask,
  ClosingAudit,
  LedgerLocation,
  Milestone,
  ReadError,
  ReadResult,
  TaskDetail,
  TaskSummary,
  Workflow,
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

/** The `backlog` settings object; empty when unset or not an object. */
async function backlogSettings(host: Pick<Host, 'projectSettings'>) {
  const settings = (await host.projectSettings()).backlog
  return settings && typeof settings === 'object' && !Array.isArray(settings) ? settings : {}
}

/** The ledger folder from `backlog.root`, resolved against the project root: `backlog/` when unset. */
async function configuredRoot(host: Host) {
  const { root } = await backlogSettings(host)
  return resolve(host.projectRoot, typeof root === 'string' && root.trim() ? root : 'backlog')
}

export const DEFAULT_WORKFLOW: Workflow = {
  refine: 'To refine',
  implement: 'To implement',
  inProgress: 'In progress',
}

/** The workflow statuses from `backlog.workflow`: each one that is unset or not a nonblank text is the default. */
export async function workflowOf(host: Pick<Host, 'projectSettings'>): Promise<Workflow> {
  const { workflow } = await backlogSettings(host)
  const given = workflow && typeof workflow === 'object' && !Array.isArray(workflow) ? workflow : {}
  const status = (key: keyof Workflow) => {
    const value = given[key]
    return typeof value === 'string' && value.trim() ? value.trim() : DEFAULT_WORKFLOW[key]
  }
  return { refine: status('refine'), implement: status('implement'), inProgress: status('inProgress') }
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

type TaskRecord = TaskDetail & {
  path: string
  archived: boolean
  parentTaskId?: string | null
}

async function viewTask(source: Source, root: string, id: string): Promise<TaskRecord> {
  const stdout = await cli(source, root, 'task', 'view', id, '--json')
  const { kind, task } = JSON.parse(stdout) as { kind: string; task?: TaskRecord }
  if (kind !== 'task-view' || task?.id?.toLowerCase() !== id.toLowerCase()) {
    throw new Failure('failed', `The Backlog CLI did not return task ${id}.`)
  }
  return task
}

async function checkedParent(source: Source, root: string, id: string, parent: string) {
  const seen = new Set([id.toLowerCase()])
  let next: string | null | undefined = parent
  let parentId = parent
  while (next) {
    const key = next.toLowerCase()
    if (seen.has(key)) {
      throw new Error(`Parent ${parent} would give task ${id} a circular parent chain.`)
    }
    seen.add(key)
    const task = await viewTask(source, root, taskId(next))
    if (next === parent) parentId = task.id
    next = task.parentTaskId
  }
  return parentId
}

async function writeParent(source: Source, root: string, id: string, parent: string) {
  const task = await viewTask(source, root, id)
  const path = resolve(dirname(root), task.path)
  if (dirname(path) !== join(root, 'tasks') || (await realpath(path)) !== path) {
    throw new Error(`The Backlog CLI returned a path outside the task files for ${id}.`)
  }
  const text = await readFile(path, 'utf8')
  const header = /^---(\r?\n)([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(text)
  if (!header || header.index !== 0) throw new Error(`Task ${id} has no YAML frontmatter.`)
  const [, newline, yaml] = header
  const doc = parseDocument(yaml)
  if (doc.errors.length || !isMap(doc.contents) || doc.contents.flow) {
    throw new Error(
      `Task ${id} has invalid YAML frontmatter. ${doc.errors[0]?.message ?? ''}`.trim(),
    )
  }
  const key = 'parent_task_id'
  const previous = doc.get(key, true)
  if (isScalar(previous) && previous.value === parent) return
  doc.set(key, parent)
  const serialized = doc.toString()
  const updated = parseDocument(serialized).get(key, true)
  if (!isScalar(updated) || !updated.range)
    throw new Error(`Could not serialize the parent for ${id}.`)
  const scalar = serialized.slice(updated.range[0], updated.range[1])
  // Backlog.md 1.57.4 cannot edit a parent (#35626). Use YAML node ranges so only this field changes, not the
  // formatting of other fields or the task body.
  const range = isScalar(previous) ? previous.range : undefined
  if (previous !== undefined && !range) throw new Error(`Task ${id} has an invalid parent field.`)
  const changed = range
    ? `${yaml.slice(0, range[0])}${range[0] === range[1] ? ` ${scalar} ` : scalar}${yaml.slice(range[1])}`
    : `${yaml}${key}: ${scalar}${newline}`
  const start = 3 + newline.length
  await writeFile(path, `${text.slice(0, start)}${changed}${text.slice(start + yaml.length)}`)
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

/** A task as `backlog task list --json` prints it: its summary, its dates, its parent and the tasks it waits on. */
type ListedTask = TaskSummary & {
  parentTaskId?: string | null
  dependencies?: string[]
  createdAt: string
  updatedAt: string | null
}

function taskSummary(task: TaskSummary): TaskSummary {
  const {
    id,
    title,
    status,
    type,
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
    // The CLI prints a task without a type as null, and an older ledger may print nothing at all.
    type: typeof type === 'string' ? type : null,
    priority,
    labels,
    milestone,
    acceptanceCriteriaCompleted,
    acceptanceCriteriaCount,
  }
}

/**
 * The board tasks, each with its relations. The one list call gives every task's parent and dependencies, so both
 * marks come from it: a subtask is a board task that names this task as its parent, and a dependency is Done when its
 * task holds the ledger's last configured status, the status a close moves a task to. A task the list does not hold,
 * such as an archived one, counts as neither a subtask nor a Done dependency.
 */
function boardTasks(listed: ListedTask[], done: string): BoardTask[] {
  const statusOf = new Map(listed.map(({ id, status }) => [id.toLowerCase(), status]))
  const children = new Map<string, number>()
  for (const { parentTaskId } of listed) {
    if (!parentTaskId) continue
    const parent = parentTaskId.toLowerCase()
    children.set(parent, (children.get(parent) ?? 0) + 1)
  }
  return listed.map((task) => {
    const summary = taskSummary(task)
    const dependencies = Array.isArray(task.dependencies) ? task.dependencies : []
    return {
      ...summary,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      relations: {
        subtasks: children.get(summary.id.toLowerCase()) ?? 0,
        dependencies: dependencies.length,
        dependenciesDone: dependencies.filter((id) => statusOf.get(id.toLowerCase()) === done).length,
      },
    }
  })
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
      // The workflow is a project setting, not a part of the ledger: read it on each call.
      const workflow = await workflowOf(ctx.host)
      if (cached?.revision === revision) return { ...cached, workflow }
      const [list, order, types, milestones] = await Promise.all([
        cli(source, root, 'task', 'list', '--json'),
        cli(source, root, 'config', 'get', 'statuses'),
        cli(source, root, 'config', 'get', 'types'),
        cli(source, root, 'milestone', 'list', '--show-completed', '--plain'),
      ])
      const { kind, tasks } = JSON.parse(list) as { kind: string; tasks: ListedTask[] }
      if (kind !== 'task-list' || !Array.isArray(tasks))
        throw new Error('Invalid Backlog task list')
      const configured = order.trim().split(/,\s*/).filter(Boolean)
      if (!configured.length) throw new Error('Backlog CLI returned no statuses')
      // The board read appends a status the ledger does not configure, so its last entry is not always the done one.
      const summaries = boardTasks(tasks, configured[configured.length - 1])
      // The CLI prints its default types when the ledger configures none, so the list is never empty.
      const configuredTypes = types.trim().split(/,\s*/).filter(Boolean)
      const statuses = [...new Set([...configured, ...summaries.map(({ status }) => status)])]
      cached = {
        revision,
        statuses,
        types: configuredTypes,
        tasks: summaries,
        milestones: milestonesOf(milestones),
        workflow,
      }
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
      const task = await viewTask(source, root, id)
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

  // The board actions use the CLI. The result carries the commit subject the surface reports.
  [CreateTaskAction.name]: implementAction(CreateTaskAction, (args, ctx: Context) => {
    const input = fields(args)
    const title = value(input.title, 'title')
    const description = maybe(input.description, 'description')
    const type = maybe(input.type, 'type')
    const status = maybe(input.status, 'status')
    const milestone = maybe(input.milestone, 'milestone')
    return write(actionSource(ctx), {
      run: (backlog) =>
        backlog(
          'task',
          'create',
          title,
          ...(description ? ['-d', description] : []),
          ...(type ? ['--type', type] : []),
          ...(status ? ['-s', status] : []),
          ...(milestone ? ['-m', milestone] : []),
        ),
      subject: (stdout) => `Ledger: create ${createdTask(stdout) ?? title}`,
      task: createdTask,
    })
  }),

  [ArchiveTaskAction.name]: implementAction(ArchiveTaskAction, (args, ctx: Context) => {
    const id = taskId(fields(args).id)
    return write(actionSource(ctx), {
      // The task leaves the board into the archive with its ID, its links and its record kept.
      run: (backlog) => backlog('task', 'archive', id),
      subject: () => `Ledger: archive ${id}`,
    })
  }),

  [EditTaskAction.name]: implementAction(EditTaskAction, (args, ctx: Context) => {
    const input = fields(args)
    const id = taskId(input.id)
    const status = input.status === undefined ? undefined : value(input.status, 'status')
    const milestone =
      input.milestone === undefined
        ? undefined
        : input.milestone === null
          ? null
          : value(input.milestone, 'milestone')
    if (status !== undefined) {
      if (milestone !== undefined)
        throw new Error('An edit takes a status or a milestone, not both')
      return write(actionSource(ctx), {
        run: (backlog) => backlog('task', 'edit', id, '-s', status),
        subject: () => `Ledger: edit ${id} - status ${status}`,
      })
    }
    if (milestone === undefined) throw new Error('An edit needs a status or a milestone')
    return write(actionSource(ctx), {
      run: (backlog) =>
        backlog(
          'task',
          'edit',
          id,
          ...(milestone === null ? ['--clear-milestone'] : ['-m', milestone]),
        ),
      subject: () => `Ledger: edit ${id} - milestone`,
    })
  }),

  [AddMilestoneAction.name]: implementAction(AddMilestoneAction, (args, ctx: Context) => {
    const title = value(fields(args).title, 'title')
    return write(actionSource(ctx), {
      run: (backlog) => backlog('milestone', 'add', title),
      subject: () => `Ledger: add milestone ${title}`,
    })
  }),

  [RemoveMilestoneAction.name]: implementAction(RemoveMilestoneAction, (args, ctx: Context) => {
    const milestone = value(fields(args).milestone, 'milestone')
    return write(actionSource(ctx), {
      // `keep` leaves every task's milestone value as it is, so a task that named this milestone still names it.
      run: (backlog) => backlog('milestone', 'remove', milestone, '--task-handling', 'keep'),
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
  /** The operation inside the write queue. Return a file to commit only that file, or undefined to skip the commit. */
  run: (
    backlog: (...args: string[]) => Promise<string>,
    root: string,
    checkout: string,
  ) => Promise<string | { stdout: string; file: string } | undefined>
  /** The commit subject: what changed, such as `Ledger: close ULT-10`. */
  subject: (stdout: string) => string
  /** The task a create made, read from the CLI's own words so the surface can open it. */
  task?: (stdout: string) => string | undefined
  /** Put back what `run` changed, inside the write queue, when the write cannot commit. */
  restore?: () => Promise<void>
  /** The error text when a named file produced no change: the default names a task edit. */
  empty?: string
}

/**
 * The ledger paths git reports as changed in the checkout, relative to it: one per entry of `git status --porcelain`.
 * Every path is a literal path, so a name with a wildcard character matches only itself. A write stages only the
 * paths that appear here because of it, so a change that was already pending, another conversation's untracked task,
 * is never committed with it.
 */
async function changedPaths(source: Source, checkout: string, paths: string): Promise<Set<string>> {
  const out = await source.run(
    'git',
    ['--literal-pathspecs', 'status', '--porcelain', '-z', '-uall', '--', paths],
    checkout,
  )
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

/** Runs one command without the caller's abort signal, so a commit check and a cleanup finish. */
const rawRun: Run = async (command, args, cwd) =>
  (await exec(command, args, { cwd, timeout: TIMEOUT, maxBuffer: MAX_BUFFER })).stdout

/**
 * Run the ledger write, then commit in the checkout that holds it, on that checkout's branch.
 * Stage only the paths the write changed, by name.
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
    const headSha = await source.run('git', ['rev-parse', 'HEAD'], checkout).then(
      (sha) => sha.trim(),
      // Stryker disable next-line StringLiteral: any text that is not a commit ID marks a repository with no commit yet.
      () => '',
    )
    let committed = false
    try {
      const output = await request.run((...args) => cli(source, root, ...args), root, checkout)
      const text = typeof output === 'string' ? output : output?.stdout
      // Stryker disable next-line StringLiteral: an output-less run's subject ignores this text, so it is unobservable.
      const stdout = text ?? ''
      const file = typeof output === 'object' ? output.file : undefined
      const subject = request.subject(stdout)
      const task = request.task?.(stdout)
      const reported =
        output === undefined
          ? []
          : [...(await changedPaths(source, checkout, file ?? paths))].filter(
              (path) => !before.has(path) && (!file || resolve(checkout, path) === file),
            )
      const touched: string[] = []
      for (const path of reported) {
        // A path that has become a folder is not the named file: adding it would stage the files under it.
        let isFolder = false
        try {
          isFolder = (await stat(join(checkout, path))).isDirectory()
        } catch {
          // A path that git reports as deleted has no entry on disk, so it is not a folder.
        }
        if (!isFolder) touched.push(path)
      }
      if (file && !touched.length)
        throw new Error(request.empty ?? 'The task edit produced no change to commit.')
      const result: WriteResult = {
        subject,
        ledger: root,
        checkout,
        branch,
        commit: null,
        ...(task ? { task } : {}),
      }
      if (!touched.length) return result
      for (const path of touched) {
        await source.run('git', ['--literal-pathspecs', 'add', '--', path], checkout)
      }
      try {
        await source.run(
          'git',
          ['--literal-pathspecs', 'commit', '-m', subject, '--', ...touched],
          checkout,
        )
      } catch (error) {
        // A commit that moved HEAD is made even when git then fails, as on a post-commit hook or an aborted
        // process: never put the file back under it. The check runs without the caller's signal.
        const after = await rawRun('git', ['rev-parse', 'HEAD'], checkout).catch(() => headSha)
        if (after.trim() !== headSha) {
          committed = true
          result.commit = (
            await rawRun('git', ['rev-parse', '--short', 'HEAD'], checkout)
          ).trim()
          return result
        }
        throw new Error(
          `The ledger is written in ${root}, but git could not commit it in ${checkout}: ${reasonOf(error)}`,
          { cause: error },
        )
      }
      committed = true
      result.commit = (await source.run('git', ['rev-parse', '--short', 'HEAD'], checkout)).trim()
      return result
    } catch (error) {
      if (!committed) await request.restore?.()
      throw error
    }
  })
}

/** One attachment file name: no path separator, no `..`, and not a folder name. */
function attachmentName(text: unknown) {
  if (typeof text !== 'string' || text === '') throw new Error('name is a non-empty text value')
  if (
    text === '.' ||
    text.includes('..') ||
    text.includes('/') ||
    text.includes('\\') ||
    text.includes('\0')
  )
    throw new Error('name must be one file name, without a path separator or ".."')
  return text
}

/** The attachment source: an existing file at an absolute path, or at a path relative to the project root. */
async function attachmentSource(host: Host, text: unknown) {
  if (typeof text !== 'string' || text === '') throw new Error('file is a non-empty text value')
  const path = resolve(host.projectRoot, text)
  const entry = await maybeStat(path)
  if (!entry?.isFile()) throw new Error(`The attachment source ${text} is not a file.`)
  return path
}

/** The active task an attachment belongs to: an unknown task and an archived task both fail. */
async function attachmentTask(source: Source, root: string, id: string): Promise<TaskRecord> {
  let task: TaskRecord
  try {
    task = await viewTask(source, root, id)
  } catch (error) {
    // Backlog.md 1.57.4 has no exit code or JSON for a missing task: only its message, "Task X not found.", says so.
    if (
      error instanceof Failure &&
      error.state === 'failed' &&
      /\bnot found\b/i.test(error.message)
    )
      throw new Error(`Task ${id} is not in the ledger.`, { cause: error })
    throw error
  }
  if (task.archived) throw new Error(`Task ${task.id} is archived.`)
  return task
}

type AttachmentFolder = {
  /** The task's folder name: an existing folder that matches the ID ignoring case keeps its case. */
  folder: string
  /** Whether that folder exists, so a failed write removes only the folders it made. */
  exists: boolean
  /** Whether the ledger already has an assets folder, so a failed write removes only the folders it made. */
  assets: boolean
}

/** The task's folder in the ledger's assets folder. A symbolic link is not a folder. */
async function attachmentFolder(root: string, id: string): Promise<AttachmentFolder> {
  const assets = join(root, 'assets')
  const entry = (await readdir(root, { withFileTypes: true })).find(
    (item) => item.name === 'assets',
  )
  if (!entry) return { folder: id, exists: false, assets: false }
  if (!entry.isDirectory()) throw new Error(`The ledger's ${assets} is not a folder.`)
  const entries = await readdir(assets, { withFileTypes: true })
  const match = entries.find(
    (item) => item.isDirectory() && item.name.toLowerCase() === id.toLowerCase(),
  )
  if (!match) {
    const named = entries.find(
      (item) => !item.isDirectory() && item.name.toLowerCase() === id.toLowerCase(),
    )
    if (named?.isSymbolicLink())
      throw new Error(`The ledger's ${join(assets, named.name)} is not a folder.`)
  }
  return { folder: match?.name ?? id, exists: match !== undefined, assets: true }
}

/** One link segment: percent-encoded for Markdown, parentheses included. */
const linkSegment = (text: string) =>
  encodeURIComponent(text).replaceAll('(', '%28').replaceAll(')', '%29')

/** The link a task note uses for a stored attachment: its path relative to the ledger's tasks folder. */
const attachmentLink = (folder: string, name: string) =>
  `../assets/${linkSegment(folder)}/${linkSegment(name)}`

type AttachmentWrite =
  | { operation: 'detach'; id: string; name: string }
  | { operation: 'attach' | 'replace'; id: string; name: string; file: string }

/**
 * Run one attachment write through the ledger write queue: check the task, the assets folder and the target inside
 * the queue, write or delete one file, and commit only that file. A write that cannot commit puts the file, the
 * folders it made and the index entry back as they were.
 */
async function attachmentWrite(source: Source, request: AttachmentWrite) {
  let undo: (() => Promise<void>) | undefined
  let link: string | undefined
  // Cleanup must finish when the caller's signal is already aborted, so its git commands ignore that signal.
  const clean: Source = { host: source.host, run: rawRun }
  const result = await write(source, {
    run: async (_backlog, root, checkout) => {
      const task = await attachmentTask(source, root, request.id)
      const { folder, exists, assets: assetsExisted } = await attachmentFolder(root, task.id)
      const assets = join(root, 'assets')
      const folderPath = join(assets, folder)
      const name = request.name
      const stored = join(folderPath, name)
      const shown = relative(root, stored)
      const reset = async (path: string) => {
        try {
          await clean.run('git', ['--literal-pathspecs', 'reset', '--quiet', '--', path], checkout)
        } catch {
          // The write fails already, and resetting the index of a path git never staged adds nothing to report.
        }
      }
      const changed = async (path: string) =>
        (await changedPaths(source, checkout, path)).size > 0
      const entries = exists ? await readdir(folderPath, { withFileTypes: true }) : undefined
      const entry = entries?.find((item) => item.name === name)

      if (request.operation === 'detach') {
        if (!entry) throw new Error(`Task ${task.id} has no file ${shown}.`)
        if (!entry.isFile()) throw new Error(`The file ${shown} is not a regular file.`)
        if (await changed(stored)) throw new Error(`The file ${shown} has uncommitted changes.`)
        const before = await readFile(stored)
        const { mode } = await stat(stored)
        undo = async () => {
          await writeFile(stored, before)
          await chmod(stored, mode)
          await reset(stored)
        }
        await rm(stored)
        return { stdout: `Ledger: detach ${task.id} - ${name}`, file: stored }
      }

      const bytes = await readFile(request.file)

      if (request.operation === 'replace') {
        if (!entry) throw new Error(`Task ${task.id} has no file ${shown}.`)
        if (!entry.isFile()) throw new Error(`The file ${shown} is not a regular file.`)
        if (await changed(stored)) throw new Error(`The file ${shown} has uncommitted changes.`)
        const before = await readFile(stored)
        if (before.equals(bytes))
          throw new Error(`The file ${shown} already holds the same bytes.`)
        undo = async () => {
          await writeFile(stored, before)
          await reset(stored)
        }
        await writeFile(stored, bytes)
        link = attachmentLink(folder, name)
        return { stdout: `Ledger: replace ${task.id} - ${name}`, file: stored }
      }

      if (await changed(stored)) throw new Error(`The file ${shown} has uncommitted changes.`)
      undo = async () => {
        await rm(stored, { force: true })
        if (!exists) {
          try {
            await rmdir(folderPath)
          } catch {
            // A folder that is not empty stays as it is.
          }
        }
        if (!assetsExisted) {
          try {
            await rmdir(assets)
          } catch {
            // The assets folder holds other files, so it stays as it is.
          }
        }
        await reset(stored)
      }
      await mkdir(folderPath, { recursive: true })
      try {
        // An exclusive create writes through no link and overwrites no file: a target that appeared since the
        // folder was read is reported as a file that the task already holds.
        await writeFile(stored, bytes, { flag: 'wx' })
      } catch (error) {
        if (codeOf(error) === 'EEXIST') {
          // The file belongs to the task already, so putting the folder back must keep it.
          undo = undefined
          throw new Error(
            `Task ${task.id} already has the file ${shown}. Use replace to change it.`,
            { cause: error },
          )
        }
        throw error
      }
      link = attachmentLink(folder, name)
      return { stdout: `Ledger: attach ${task.id} - ${name}`, file: stored }
    },
    subject: (stdout) => stdout,
    restore: async () => {
      await undo?.()
    },
    empty: 'The attachment produced no change to commit.',
  })
  return { ...result, link }
}

type CloseDetails = {
  summary: string
  checkAcceptance: string[]
  uncheckAcceptance?: string[]
  checkDone?: string[]
  file?: string
}

/** The tool and the landing close use the same CLI edit and commit. Prepare inside the ledger write queue. */
async function closeTask(
  source: Source,
  id: string,
  prepare: (root: string, final: string) => CloseDetails | undefined | Promise<CloseDetails | undefined>,
) {
  let status = ''
  const result = await write(source, {
    run: async (backlog, root) => {
      const statuses = (await backlog('config', 'get', 'statuses')).trim().split(/,\s*/).filter(Boolean)
      const final = statuses.at(-1)
      if (!final) throw new Error('The Backlog configuration lists no statuses.')
      status = final
      const details = await prepare(root, final)
      if (!details) return undefined
      const stdout = await backlog(
        'task',
        'edit',
        id,
        '-s',
        final,
        '--final-summary',
        details.summary,
        ...details.checkAcceptance.flatMap((index) => ['--check-ac', index]),
        ...(details.uncheckAcceptance ?? []).flatMap((index) => ['--uncheck-ac', index]),
        ...(details.checkDone ?? []).flatMap((index) => ['--check-dod', index]),
      )
      return details.file ? { stdout, file: details.file } : stdout
    },
    subject: () => `Ledger: close ${id}`,
  })
  return { ...result, status }
}

/** Who writes the record of a landing audit: the author that the comment of a task names. */
const AUDIT_AUTHOR = 'landing-audit'

/**
 * The record writer: append `input.text` to the comments of task `input.task` as `landing-audit`, and commit only its
 * file. A write that the ledger cannot commit puts the task file and its index entry back, so the ledger stays as it was.
 */
async function recordAudit(source: Source, input: AuditRecord) {
  const { root } = await locate(source.run, source.host)
  await ledgerConfig(root)
  const task = await viewTask(source, root, input.task)
  const file = resolve(dirname(root), task.path)
  // The write path leaves pre-existing changes out of its commit. Do not edit a file it cannot commit.
  if ((await changedPaths(source, root, file)).size)
    throw new Error('The task file has uncommitted changes.')
  const before = await readFile(file, 'utf8')
  try {
    await write(source, {
      run: async (backlog) => ({
        stdout: await backlog(
          'task',
          'edit',
          input.task,
          '--comment',
          input.text,
          '--comment-author',
          AUDIT_AUTHOR,
        ),
        file,
      }),
      subject: () => `Ledger: record audit #${input.audit} of ${input.task}`,
    })
  } catch (error) {
    await restore(source, file, before)
    throw error
  }
}

/**
 * Put `file` back as it was and take it out of the index. The record fails already, and its own message says why: a
 * restore that fails as well changes nothing that the caller could report.
 */
async function restore(source: Source, file: string, before: string) {
  try {
    await writeFile(file, before)
    await source.run('git', ['reset', '--quiet', '--', file], dirname(file))
  } catch {
    // A ledger that cannot take the record cannot take the restore either.
  }
}

/** The record writer of the landing audit, as the gate takes it: bound to `host` and to the gate's signal. */
export function auditRecorder(host: Host, signal?: AbortSignal) {
  return (input: AuditRecord) => recordAudit(toolSource(host, signal), input)
}

/**
 * The commit writer of the landing audit: keep on the record of the branch's audit conversation the commit that its
 * last verdict covered, so the later submits of the branch compare from it.
 */
export function auditCovered(host: ExtensionHost) {
  return async ({ conversationId, audit, commit }: AuditCovered, ctx: PiContext) => {
    await host.harness().commit(async (tx) => {
      const records = await tx.doc(AuditRecords, ROOT_CONVERSATION_ID)
      records[String(conversationId)] = { conversation: audit, commit }
    }, ctx)
  }
}

const describe = ({ subject, ledger, checkout, branch, commit }: WriteResult) =>
  commit
    ? `${subject} in ${ledger}; committed ${commit} in ${checkout} on ${branch}.`
    : `${subject} in ${ledger}; nothing new to commit in ${checkout} on ${branch}.`

/** The tool's answer to the model: one line that says what was written, and where, and the note link for an attachment. */
const answer = (result: WriteResult & { link?: string }) => ({
  output: [
    {
      type: 'text' as const,
      text: result.link ? `${describe(result)}\nLink: ${result.link}` : describe(result),
    },
  ],
})

/** What each write action needs, in the words the tool tells the model. */
const WRITE_ACTIONS = [
  'create',
  'edit',
  'close',
  'attach',
  'detach',
  'replace',
  'implement',
] as const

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
    description: `Create, edit or close a task in the project's Backlog.md ledger, and attach, detach or replace a task note file. A write commits in the checkout that holds the ledger, so a conversation in a worktree writes the main checkout. Read the ledger with the backlog actions board and task (codemode: ultimate.action('backlog', 'task', 'ULT-1')) and the location action for where it lives. create {title, description?, type?, labels?, priority?, milestone?, parent?, deps?}. edit {id, title?, description?, type?, labels?, priority?, milestone?, parent?, deps?, status?, assignee?, notes?, plan?, acceptanceCriteria?}: labels and deps replace their lists; [] clears a list. A parent edit keeps the task ID. Notes are appended, plan replaces, and acceptanceCriteria are added. close {id, summary, checkAcceptance?, checkDefinitionOfDone?} writes the final summary and moves the task to the last configured status; the acceptance criteria and the definition of done are checked by their 1-based index. attach {id, file, name?} copies a file into the ledger's assets/<task id>/ folder and answers with the link for the task note; replace {id, file, name?} writes over an existing file; detach {id, name} deletes a file. name is one file name and defaults to the source file's name. implement {id} moves the task to In progress and makes the calling branch the implementation branch of the task, so the landing audit runs and the task closes after landing. The commit message says what changed, such as "Ledger: close ULT-10".`,
    parameters: obj({
      action: strEnum(WRITE_ACTIONS),
      id: opt(str({ description: 'Task ID, such as ULT-10. Required by edit, close, attach, detach, replace and implement.' })),
      title: opt(str({ description: 'Task title. Required by create.' })),
      description: opt(str({ description: 'Why the task exists, in the requester’s words.' })),
      type: opt(str({ description: 'A configured task type, such as epic.' })),
      labels: opt(
        arr(str(), { description: 'Task labels. On edit, replaces the list; [] clears it.' }),
      ),
      priority: opt(str({ description: 'A configured priority, such as High.' })),
      milestone: opt(str({ description: 'Milestone ID or title.' })),
      parent: opt(str({ description: 'Parent task ID, for a subtask.' })),
      deps: opt(
        arr(str(), {
          description: 'Task IDs this task needs first. On edit, replaces the list; [] clears it.',
        }),
      ),
      status: opt(str({ description: 'A configured status, such as In Progress.' })),
      assignee: opt(str({ description: 'Owner, such as @ultimate.' })),
      notes: opt(str({ description: 'Appended to the implementation notes.' })),
      plan: opt(str({ description: 'Replaces the implementation plan.' })),
      acceptanceCriteria: opt(
        arr(str(), { description: 'Added as acceptance criteria, one line each.' }),
      ),
      summary: opt(str({ description: 'Final summary. Required by close.' })),
      file: opt(
        str({
          description:
            'The source file for attach and replace: an absolute path, or a path relative to the project root.',
        }),
      ),
      name: opt(
        str({
          description:
            'The file name in the ledger assets folder. Defaults to the source file name; required by detach.',
        }),
      ),
      checkAcceptance: opt(
        arr(int({ minimum: 1 }), { description: '1-based indexes of criteria to check.' }),
      ),
      checkDefinitionOfDone: opt(
        arr(int({ minimum: 1 }), { description: '1-based indexes of items to check.' }),
      ),
    }),
    // Not replay safe (the default): a rerun would write the ledger again.
    async execute(args, api, context) {
      const source = toolSource(host, context.abortSignal)
      const { action } = args
      if (action === 'create') {
        const title = value(args.title, 'title')
        const deps = list(args.deps, 'deps')
        const type = args.type === undefined ? undefined : value(args.type, 'type')
        const result = await write(source, {
          run: (backlog) =>
            backlog(
              'task',
              'create',
              title,
              ...(args.description ? ['-d', value(args.description, 'description')] : []),
              ...(type ? ['--type', type] : []),
              ...list(args.labels, 'labels').flatMap((label) => ['-l', label]),
              ...(args.priority ? ['--priority', value(args.priority, 'priority')] : []),
              ...(args.milestone ? ['-m', value(args.milestone, 'milestone')] : []),
              ...(args.parent ? ['-p', taskId(args.parent)] : []),
              ...(deps.length ? ['--dep', deps.join(',')] : []),
            ),
          subject: (stdout) => `Ledger: create ${createdTask(stdout) ?? title}`,
          task: createdTask,
        })
        return answer(result)
      }
      const id = taskId(args.id)
      if (action === 'implement') {
        const workflow = await workflowOf(host)
        const { result, id: task } = await moveToInProgress(source, id, workflow, [
          workflow.refine,
          workflow.implement,
        ])
        await api.commit(async (tx) => {
          const settings = await tx.doc(BranchSettingsDoc, api.conversationId)
          settings.task = { id: task, kind: 'implementation' }
        }, context)
        return answer(result)
      }
      if (action === 'attach' || action === 'detach' || action === 'replace') {
        if (action === 'detach') {
          const name = attachmentName(args.name)
          return answer(await attachmentWrite(source, { operation: action, id, name }))
        }
        const file = await attachmentSource(host, args.file)
        const name = attachmentName(args.name === undefined ? basename(file) : args.name)
        return answer(await attachmentWrite(source, { operation: action, id, file, name }))
      }
      if (action === 'close') {
        const summary = value(args.summary, 'summary')
        const checkAcceptance = indexes(args.checkAcceptance, 'checkAcceptance')
        const checkDone = indexes(args.checkDefinitionOfDone, 'checkDefinitionOfDone')
        const result = await closeTask(source, id, () => ({ summary, checkAcceptance, checkDone }))
        return answer(result)
      }
      const flags: string[] = []
      const changed: string[] = []
      const textFields = [
        ['title', '-t'],
        ['description', '-d'],
        ['type', '--type'],
        ['priority', '--priority'],
        ['milestone', '-m'],
        ['status', '-s', true],
        ['assignee', '-a', true],
        ['notes', '--append-notes'],
        ['plan', '--plan'],
      ] as const
      for (const [field, flag, showValue] of textFields) {
        if (args[field] === undefined) continue
        const text = value(args[field], field)
        flags.push(flag, text)
        changed.push(showValue ? `${field} ${text}` : field)
      }
      if (args.labels !== undefined) {
        const labels = list(args.labels, 'labels')
        flags.push(
          ...(labels.length ? labels.flatMap((label) => ['-l', label]) : ['--clear-labels']),
        )
        changed.push('labels')
      }
      if (args.deps !== undefined) {
        const deps = list(args.deps, 'deps')
        flags.push(...(deps.length ? ['--dep', deps.join(',')] : ['--clear-deps']))
        changed.push('deps')
      }
      const criteria = list(args.acceptanceCriteria, 'acceptanceCriteria')
      if (criteria.length) {
        flags.push(...criteria.flatMap((criterion) => ['--ac', criterion]))
        changed.push('acceptance criteria')
      }
      const parent = args.parent === undefined ? undefined : taskId(value(args.parent, 'parent'))
      if (parent) changed.push(`parent ${parent}`)
      if (!changed.length) {
        throw new Error(
          'An edit needs one of title, description, type, priority, milestone, status, assignee, notes, plan, labels, deps, acceptanceCriteria or parent',
        )
      }
      const result = await write(source, {
        run: async (backlog, root) => {
          const parentId = parent && (await checkedParent(source, root, id, parent))
          const stdout = flags.length ? await backlog('task', 'edit', id, ...flags) : ''
          // The CLI may have moved the file, so look up its path only after the CLI edit.
          if (parentId) await writeParent(source, root, id, parentId)
          return stdout
        },
        subject: () => `Ledger: edit ${id} - ${changed.join(', ')}`,
      })
      return answer(result)
    },
  })
}

async function activeTask(source: Source, root: string, id: string) {
  const task = await viewTask(source, root, id)
  if (task.archived) throw new Error(`Task ${task.id} is archived.`)
  return task
}

/**
 * Move the task to `inProgress` and commit only its file. A task already in progress makes no commit. The task must be
 * active and its status must be one of `allowed`.
 */
async function moveToInProgress(
  source: Source,
  id: string,
  workflow: Workflow,
  allowed: readonly string[],
): Promise<{ result: WriteResult; id: string }> {
  let canonicalId = id
  const result = await write(source, {
    run: async (backlog, root) => {
      const task = await activeTask(source, root, id)
      canonicalId = task.id
      if (task.status === workflow.inProgress) return undefined
      if (!allowed.includes(task.status))
        throw new Error(`Expected ${allowed.join(' or ')}, but the task has status ${task.status}.`)
      const path = resolve(dirname(root), task.path)
      // The write path leaves pre-existing changes out of its commit. Do not edit a file it cannot commit.
      if ((await changedPaths(source, root, path)).size)
        throw new Error('The task file has uncommitted changes.')
      const stdout = await backlog('task', 'edit', canonicalId, '-s', workflow.inProgress)
      return { stdout, file: path }
    },
    subject: () => `Ledger: edit ${canonicalId} - status ${workflow.inProgress}`,
  })
  return { result, id: canonicalId }
}

async function parseBranchTask(source: Source, setting: JsonValue) {
  const id = taskId(setting)
  const { root } = await locate(source.run, source.host)
  await ledgerConfig(root)
  const task = await activeTask(source, root, id)
  const { refine, implement } = await workflowOf(source.host)
  if (task.status === refine) return { id: task.id, kind: 'refinement' }
  if (task.status === implement) return { id: task.id, kind: 'implementation' }
  throw new Error(`Task ${task.id} has status ${task.status}. Use ${refine} or ${implement}.`)
}

/**
 * The task with ID `id` and the ledger folder that holds it, for the landing audit; undefined when the ledger has no such
 * task. Any other failure (no ledger, no CLI) throws.
 */
async function ledgerTask(source: Source, id: string) {
  const { root } = await locate(source.run, source.host)
  await ledgerConfig(root)
  try {
    return { root, task: await viewTask(source, root, id) }
  } catch (error) {
    // Backlog.md 1.57.4 has no exit code or JSON for a missing task: only its message, "Task X not found.", says so.
    if (error instanceof Failure && /\bnot found\b/i.test(error.message)) return undefined
    throw error
  }
}

function branchTask(setting: JsonValue | undefined) {
  if (!setting || typeof setting !== 'object' || Array.isArray(setting)) return undefined
  const { id, kind } = setting
  if (
    typeof id === 'string' &&
    TASK_ID.test(id) &&
    (kind === 'refinement' || kind === 'implementation')
  ) {
    return { id, kind }
  }
  return undefined
}

function landingSummary(landing: LandedData, audit: ClosingAudit) {
  const { sha, target, lander, commitCount, pushed, override } = landing
  const line = `Landed as ${sha} on ${target} (#${lander}), ${commitCount} commits${pushed ? `, pushed to ${pushed}` : ''}.`
  const reasons = [
    ...Object.entries(override ?? {}).map(([gate, reason]) => `- Override for ${gate}: ${reason}`),
    ...audit.criteria.flatMap(({ index, accepted }) =>
      accepted ? [`- Criterion ${index} remains unchecked. Accepted: ${accepted}`] : [],
    ),
  ]
  return [line, reasons.join('\n'), audit.summary].filter(Boolean).join('\n\n')
}

/** Close only the audited task, with its current status and criteria checked inside the write queue. */
async function closeLandedTask(host: ExtensionHost, landing: LandedData, audit: ClosingAudit) {
  const { task: id } = audit
  const source = toolSource(host)
  let note: string | undefined
  try {
    const { inProgress } = await workflowOf(host)
    const { status, commit } = await closeTask(source, id, async (root, final) => {
      if (root !== audit.ledger) throw new Error('The ledger changed after the audit.')
      const task = await viewTask(source, root, id)
      if (task.status === final && !task.archived) return undefined
      if (task.archived || task.status !== inProgress) {
        note = `Task ${id} did not close after landing. Its status is ${task.status}${task.archived ? ' (archived)' : ''}.`
        return undefined
      }
      if (
        task.acceptanceCriteria.length !== audit.criteria.length ||
        task.acceptanceCriteria.some(({ index, text }) =>
          !audit.criteria.some((criterion) => criterion.index === index && criterion.text === text),
        )
      ) {
        note = `Task ${id} did not close after landing. Its acceptance criteria changed after the audit.`
        return undefined
      }
      const file = resolve(dirname(root), task.path)
      // The write path leaves pre-existing changes out of its commit. Do not edit a file it cannot commit.
      if ((await changedPaths(source, root, file)).size)
        throw new Error('The task file has uncommitted changes.')
      const met = new Set(audit.criteria.filter((criterion) => criterion.met).map(({ index }) => index))
      return {
        summary: landingSummary(landing, audit),
        checkAcceptance: [...met].map(String),
        uncheckAcceptance: task.acceptanceCriteria
          .filter(({ index, checked }) => checked && !met.has(index))
          .map(({ index }) => String(index)),
        file,
      }
    })
    if (commit) note = `Task ${id} closed to ${status} after landing. Ledger commit: ${commit}.`
  } catch (error) {
    // The work landed already. Report the failed ledger write and do not retry it.
    note = `Task ${id} did not close after landing: ${reasonOf(error) || String(error)}`
    host.notice(`Backlog: branch #${landing.conversationId}: ${note}`)
  }
  return note
}

/** Deliver the note outside the reactor transaction. `messages` starts its own transaction to write it. */
export function closeNoteTask(host: ExtensionHost) {
  return defineTask<
    { branch: number; task: string; submission: string; note: string },
    { phase: 'deliver' },
    null
  >({
    name: 'backlog.close-note',
    version: 1,
    initial: () => ({ phase: 'deliver' }),
    phases: {
      deliver: async ({ input }, runtime, ctx) => {
        const { branch, task, submission, note } = input
        try {
          await host.need(MessagesApi).leaveNote(branch, note, {
            from: runtime.conversationId,
            requestId: `backlog.close-note:${submission}`,
          })
        } catch (error) {
          host.notice(`Backlog: could not note the close of ${task} in branch #${branch}: ${reasonOf(error) || String(error)}`)
        }
        await runtime.commit(
          () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
          ctx,
        )
      },
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
}

/** A settings change reloads the extension, so the `task` help text names the statuses that `backlog.workflow` sets. */
export const reloadOnSettings = true

export const docs = [AuditReports, ClosingAudits]

export default function backlogExtension(host: ExtensionHost) {
  host.want(BranchSettings)
  host.want(WorkspacesApi)
  host.want(SubagentsApi)
  let unregister: (() => void)[] = []
  host.onOpen(async () => {
    for (const remove of unregister.splice(0)) remove()
    const { refine, implement } = await workflowOf(host)
    const setting = host.want(BranchSettings)?.register({
      key: 'task',
      text: `Backlog task ID in ${refine} or ${implement}, such as ULT-1.`,
      parse: (given, ctx) => parseBranchTask(toolSource(host, ctx.abortSignal), given),
    })
    const gate = host.want(WorkspacesApi)?.registerGate(
      AUDIT_GATE,
      auditGate(host, {
        link: async (id, ctx) =>
          branchTask((await host.harness().snapshot(BranchSettingsDoc, id, ctx))?.task),
        task: (id, signal) => ledgerTask(toolSource(host, signal), id),
        workflow: () => workflowOf(host),
        workspace: async (id, ctx) =>
          (await host.need(WorkspacesApi).get(id, ctx))?.path,
        audit: auditRun(host),
        covered: auditCovered(host),
        record: (input, signal) => auditRecorder(host, signal)(input),
        findings: (report, landing, ctx) => keepFindings(host, report, landing, ctx),
        keep: (verdict, landing, ctx) => keepVerdict(host, verdict, landing, ctx),
      }),
    )
    unregister = [setting, gate].filter((remove) => remove !== undefined)
  })
  host.onClose(async () => {
    for (const remove of unregister.splice(0)) remove()
  })
  host.react('start-task', [BranchStarted], async (_tx, { data: { branch, settings } }) => {
    const link = branchTask(settings.task)
    if (link?.kind !== 'implementation') return
    const { id } = link
    const source = toolSource(host)
    const workflow = await workflowOf(host)
    try {
      await moveToInProgress(source, id, workflow, [workflow.implement])
    } catch (error) {
      // Advance the event cursor after the notice. Do not retry a failed write.
      host.notice(
        `Backlog: branch #${branch} could not move task ${id} to ${workflow.inProgress}: ${reasonOf(error) || String(error)}`,
      )
    }
  })
  const CloseNote = closeNoteTask(host)
  host.react('close-task', [SubmissionLanded], async (tx, { data: landing }) => {
    const branch = landing.conversationId as ConversationId
    const link = branchTask((await tx.doc(BranchSettingsDoc, branch)).task)
    if (link?.kind !== 'implementation') return
    const audits = await tx.doc(ClosingAudits, branch)
    const audit = audits[landing.submission]
    if (audit?.task !== link.id) return
    const note = await closeLandedTask(host, landing, audit)
    if (note)
      await tx.createTask(
        CloseNote,
        { branch, task: link.id, submission: landing.submission, note },
        // The lander owns the work so conclusion of the submitting branch cannot cancel delivery.
        { conversationId: landing.lander as ConversationId, ownership: { kind: 'conversation' }, background: true },
      )
    // The cursor and verdict removal commit together. A duplicate event cannot close a reopened task.
    delete audits[landing.submission]
  })
  return defineExtension({
    name: 'backlog',
    tasks: [AuditAnchor, CloseNote],
    tools: [backlogTool(host)],
    sections: [
      section('ledger_task', async (input, ctx) => {
        const settings = await host.harness().snapshot(BranchSettingsDoc, input.conversationId, ctx)
        const link = branchTask(settings?.task)
        if (!link) return undefined
        const guidance =
          link.kind === 'refinement'
            ? 'Use the `refine-task` skill. Do not write code.'
            : `Read the approved task with \`ultimate.action('backlog', 'task', '${link.id}')\` before work starts.`
        return `Ledger task: ${link.id} (${link.kind}). ${guidance}`
      }),
    ],
  })
}
