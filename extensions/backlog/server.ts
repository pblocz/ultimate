import { createHash } from 'node:crypto'
import { readdir, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { defineExtension } from '@earendil-works/pi-durable'
import { implementAction } from '@ultimate/lib/actions.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import { BoardAction, TaskAction } from './refs.ts'
import type { Board, Milestone, ReadError, ReadResult, TaskDetail, TaskSummary } from './refs.ts'

export default defineExtension({ name: 'backlog' })

type Context = Pick<ActionContext, 'exec' | 'signal'> & {
  host: Pick<ActionContext['host'], 'projectRoot' | 'projectSettings'>
}

const codeOf = (error: unknown) =>
  error instanceof Error ? (error as NodeJS.ErrnoException).code : undefined
const missing = (error: unknown) => ['ENOENT', 'ENOTDIR'].includes(codeOf(error) ?? '')

async function ledgerRoot(ctx: Context) {
  const settings = (await ctx.host.projectSettings()).backlog
  const root = settings && typeof settings === 'object' && !Array.isArray(settings) && settings.root
  return resolve(ctx.host.projectRoot, typeof root === 'string' && root.trim() ? root : 'backlog')
}

class ReadFailure extends Error {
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
    throw new ReadFailure(
      'missing-ledger',
      'No Backlog ledger found. Set backlog.root to the folder that contains config.yml.',
    )
  }
  return config
}

async function cli(ctx: Context, cwd: string, ...args: string[]) {
  try {
    return (await ctx.exec('backlog', args, { cwd, timeout: 5000 })).stdout
  } catch (error) {
    ctx.signal.throwIfAborted()
    if (codeOf(error) === 'ENOENT') {
      throw new ReadFailure(
        'missing-cli',
        'Backlog CLI not found. Install Backlog.md on the Ultimate host.',
      )
    }
    throw new ReadFailure('failed', `The Backlog CLI could not run “backlog ${args.join(' ')}”.`)
  }
}

async function read<T>(ctx: Context, load: (root: string) => Promise<T>): Promise<ReadResult<T>> {
  try {
    const data = await load(await ledgerRoot(ctx))
    return { state: 'ready', data }
  } catch (error) {
    ctx.signal.throwIfAborted()
    if (error instanceof ReadFailure) return { state: error.state, message: error.message }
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

export const actions = {
  [BoardAction.name]: implementAction(BoardAction, (_args, ctx: Context) =>
    read(ctx, async (root) => {
      const revision = await revisionOf(root)
      if (cached?.revision === revision) return cached
      const [list, order, milestones] = await Promise.all([
        cli(ctx, root, 'task', 'list', '--json'),
        cli(ctx, root, 'config', 'get', 'statuses'),
        cli(ctx, root, 'milestone', 'list', '--show-completed', '--plain'),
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
    }),
  ),

  [TaskAction.name]: implementAction(TaskAction, (id, ctx: Context) => {
    if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]*-\d+(?:\.\d+)*$/i.test(id)) {
      throw new Error('Expected a Backlog task ID')
    }
    return read(ctx, async (root): Promise<TaskDetail> => {
      await ledgerConfig(root)
      const stdout = await cli(ctx, root, 'task', 'view', id, '--json')
      const { kind, task } = JSON.parse(stdout) as { kind: string; task: TaskDetail }
      if (kind !== 'task-view' || task?.id.toLowerCase() !== id.toLowerCase()) {
        throw new ReadFailure('failed', 'The Backlog CLI did not return the selected task.')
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
}
