// fast-test-reason: a ledger write is committed in a real git checkout, so these tests make real temporary repositories and real linked worktrees. The Backlog CLI itself is scripted.
import { execFile } from 'node:child_process'
import type { ExecFileOptions } from 'node:child_process'
import { chmod, mkdir, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import type { Context } from '@earendil-works/chord/context'
import type { ToolExecutionApi, Tx } from '@earendil-works/pi-durable'
import { BranchSettings, BranchSettingsDoc, BranchStarted } from '@ultimate/ext/lineage/api.ts'
import type { BranchSetting } from '@ultimate/ext/lineage/api.ts'
import { exec } from '@ultimate/lib/exec.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { eventHost, temp } from '@ultimate/test/helpers.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { auditGate, blockMessage, decide, FIX, noteText, parseAudit } from '../audit.ts'
import backlogExtension, {
  actions,
  backlogTool,
  DEFAULT_WORKFLOW,
  workflowOf,
} from '../server.ts'
import type { WriteResult } from '../refs.ts'

const servers: Awaited<ReturnType<typeof extensionHarness>>[] = []
afterAll(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

vi.mock('@ultimate/lib/exec.ts', async (original) => ({
  ...(await original<typeof import('@ultimate/lib/exec.ts')>()),
  exec: vi.fn<typeof exec>(),
}))

const git = async (cwd: string, ...args: string[]) => {
  const { stdout } = await promisify(execFile)('git', args, { cwd, encoding: 'utf8' })
  return stdout
}

const summary = {
  id: 'WORK-1.2',
  title: 'Open the board',
  status: 'Building',
  type: 'feature',
  priority: 'high',
  labels: ['ui'],
  milestone: 'm-2',
  acceptanceCriteriaCompleted: 1,
  acceptanceCriteriaCount: 2,
}
const detail = {
  ...summary,
  description: 'Show the board.',
  acceptanceCriteria: [{ index: 1, text: 'Show the columns', checked: true }],
  definitionOfDone: [{ index: 1, text: 'Checks pass', checked: false }],
  implementationPlan: null,
  implementationNotes: 'Read only.',
  // One object per comment, with its body, author and time: this is the shape the Backlog CLI returns.
  comments: [
    {
      index: 1,
      body: 'Check at phone width.',
      author: 'a person',
      createdAt: '2026-01-01T00:00:00Z',
    },
  ],
  finalSummary: null,
  dependencies: ['WORK-1.1'],
  subtasks: [],
}
const reads: Record<string, string> = {
  'task list --json': JSON.stringify({ kind: 'task-list', tasks: [summary] }),
  'config get statuses': 'Ready, Building, Done\n',
  // `migration` is not one of the eight types the CLI lists by default.
  'config get types': 'bug, feature, migration\n',
  'milestone list --show-completed --plain':
    'Active milestones (1):\n  m-2: First: read only (1/3 done)\n\nCompleted milestones (1):\n  m-1: Setup (2/2 done)\n',
  'task view WORK-1.2 --json': JSON.stringify({
    kind: 'task-view',
    task: { ...detail, path: 'ledger/private-path.md' },
  }),
}

const LEDGER = 'backlog'
const TASK = 'work-1.2 - Open-the-board.md'

/** What the Backlog CLI says and does beyond the reads above: a write changes the ledger folder it runs in. */
type Script = (args: readonly string[], cwd: string) => string | Promise<string>

/** Runs what the extension runs: git for real in the checkout it was given, and the scripted Backlog CLI. */
function runner(script?: Script) {
  return async (
    command: string,
    args: readonly string[] = [],
    options?: ExecFileOptions,
  ): Promise<{ stdout: string; stderr: string }> => {
    const cwd = options?.cwd
    if (typeof cwd !== 'string') throw new Error(`Expected a working directory for ${command}`)
    if (command === 'git') return { stdout: await git(cwd, ...args), stderr: '' }
    expect(command).toBe('backlog')
    const key = args.join(' ')
    const stdout = reads[key] ?? (await script?.(args, cwd))
    if (stdout === undefined) throw new Error(`Unexpected CLI command: ${key}`)
    return { stdout, stderr: '' }
  }
}

/** A runner whose git command that holds `part` fails after `allowed` successful calls of it. */
function failingGit(script: Script, part: string, allowed = 0, first?: string) {
  const run = runner(script)
  let seen = 0
  return async (
    command: string,
    args: readonly string[] = [],
    options?: ExecFileOptions,
  ): Promise<{ stdout: string; stderr: string }> => {
    if (command === 'git' && args.includes(part) && (first === undefined || args[0] === first)) {
      seen += 1
      if (seen > allowed) throw new Error(`${part} failed`)
    }
    return run(command, args, options)
  }
}

const cliCalls = (fake: { mock: { calls: unknown[][] } }) =>
  fake.mock.calls.filter(([command]) => command === 'backlog')

type ActionContext = Parameters<(typeof actions)['board']>[1]

/** An action context whose commands run as a host runs them. */
function actionContext(host: ActionContext['host'], run = runner()): ActionContext {
  return { exec: vi.fn<ActionContext['exec']>(run), signal: new AbortController().signal, host }
}

async function fixture(
  settings: 'default' | 'relative' | 'absolute' = 'default',
  hasLedger = true,
) {
  const projectRoot = await temp()
  const folder = settings === 'default' ? 'backlog' : 'planning/backlog'
  const cwd = join(projectRoot, folder)
  const file = join(cwd, 'tasks', 'work-1.2.md')
  if (hasLedger) {
    await mkdir(join(cwd, 'tasks'), { recursive: true })
    await writeFile(join(cwd, 'config.yml'), 'statuses: [Ready, Building, Done]\n')
    await writeFile(file, 'task')
  }
  const commands = vi.fn<ActionContext['exec']>(runner())
  const ctx: ActionContext = {
    exec: commands,
    signal: new AbortController().signal,
    host: {
      projectRoot,
      projectSettings: async (): ReturnType<ActionContext['host']['projectSettings']> =>
        settings === 'default'
          ? {}
          : { backlog: { root: settings === 'absolute' ? cwd : folder } },
      resource: resources(),
    },
  }
  return { ctx, exec: commands, file }
}

/** A repository with a ledger that holds one committed task. */
async function repository() {
  const root = await temp()
  await git(root, 'init', '--quiet', '--initial-branch=main')
  await git(root, 'config', 'user.name', 'Test')
  await git(root, 'config', 'user.email', 'test@example.com')
  return root
}

async function ledgerIn(root: string) {
  const dir = join(root, LEDGER)
  await mkdir(join(dir, 'tasks'), { recursive: true })
  await writeFile(
    join(dir, 'config.yml'),
    'statuses: ["To Do", "In Progress", Done"]\nauto_commit: false\n',
  )
  await writeFile(join(dir, 'tasks', TASK), 'The task.\n')
  await git(root, 'add', '-A')
  await git(root, 'commit', '--quiet', '-m', 'Initial')
  return dir
}

/** A source file outside the checkout, such as a screenshot in /tmp. */
async function fileWith(content: string, name = 'c203710-board.png') {
  const path = join(await temp(), name)
  await writeFile(path, content)
  return path
}

/** A repository whose ledger holds the asset folder work-1.2, with a commit when it holds files. */
async function assetLedger(files: Record<string, string> = { 'old.png': 'Old.\n' }) {
  const root = await repository()
  const dir = await ledgerIn(root)
  const folder = join(dir, 'assets', 'work-1.2')
  await mkdir(folder, { recursive: true })
  const entries = Object.entries(files)
  for (const [name, content] of entries) await writeFile(join(folder, name), content)
  if (entries.length) {
    await git(root, 'add', '-A')
    await git(root, 'commit', '--quiet', '-m', 'Assets')
  }
  return { root, dir, folder }
}

/** A pre-commit hook that refuses every commit and names its reason on stderr. */
async function refuseCommit(root: string) {
  const hook = join(root, '.git/hooks/pre-commit')
  await writeFile(hook, '#!/bin/sh\necho "Hook refused the commit" >&2\nexit 1\n')
  await chmod(hook, 0o755)
}

/** The task views the attachment actions read: WORK-1.2 is in `reads`, WORK-1.3 is archived, and others are unknown. */
const attachmentService: Script = (args) => {
  if (args[0] === 'task' && args[1] === 'view') {
    if (args[2] === 'WORK-1.3')
      return JSON.stringify({
        kind: 'task-view',
        task: { ...detail, id: 'WORK-1.3', archived: true },
      })
    throw new Error(`Task ${args[2]} not found.`)
  }
  throw new Error(`Unexpected CLI command: ${args.join(' ')}`)
}

/** A host resource as the host hands it out: the same value for the same key, made once. */
const resources = () => {
  const held = new Map<string, unknown>()
  return <T>(key: string, create: () => T): T => {
    if (!held.has(key)) held.set(key, create())
    return held.get(key) as T
  }
}

/** The tool as the running host installs it, for a project root and the scripted CLI. */
function tool(projectRoot: string, signal?: AbortSignal) {
  const host = {
    projectRoot,
    projectSettings: async (): Promise<{ backlog: { root: string } }> => ({
      backlog: { root: LEDGER },
    }),
    resource: resources(),
  }
  const registration = backlogTool(host)
  return async (args: Parameters<typeof registration.execute>[0]) => {
    const result = await registration.execute(args, {} as ToolExecutionApi, {
      abortSignal: signal,
    } as unknown as Context)
    const output = result.output?.[0]
    return { text: output && 'text' in output ? output.text : '' }
  }
}

const subject = async (root: string) => (await git(root, 'log', '-1', '--pretty=%s')).trim()
const shortHead = async (root: string) => (await git(root, 'rev-parse', '--short', 'HEAD')).trim()
const status = async (root: string) => (await git(root, 'status', '--porcelain')).trim()

/** The writes the task needs: the CLI writes the ledger files, so the script does too. */
const writeTask: Script = async (args, cwd) => {
  if (args[0] === 'task' && args[1] === 'create') {
    await writeFile(join(cwd, 'tasks', 'work-2 - A-new-task.md'), 'A new task.\n')
    return 'Created task WORK-2\nFile: tasks/work-2 - A-new-task.md\n'
  }
  if (args[0] === 'task' && args[1] === 'edit') {
    const file = join(cwd, 'tasks', TASK)
    await writeFile(file, `${await readFile(file, 'utf8')}\n${args.slice(3).join(' ')}\n`)
    return `Updated task ${args[2]}\n`
  }
  throw new Error(`Unexpected CLI command: ${args.join(' ')}`)
}

/** A CLI that reports an edit and leaves every file as it was. */
const noChange: Script = () => 'Updated task WORK-1.2\n'

/** The writes the board's actions run: each one changes the ledger as the CLI does, and says so. */
const boardWrites: Script = async (args, cwd) => {
  const line = args.join(' ')
  // A create that leaves Type at None sends no `--type`.
  if (
    line === 'task create A new task -d Why it exists --type epic -s In Progress -m m-0' ||
    line === 'task create A new task -d Why it exists -s In Progress -m m-0'
  ) {
    await writeFile(join(cwd, 'tasks', 'work-2 - A-new-task.md'), 'A new task.\n')
    return 'Created task WORK-2\nFile: tasks/work-2 - A-new-task.md\n'
  }
  if (line === 'task archive WORK-1.2') {
    // The CLI moves the task's file into the archive, and its ID stays reserved.
    await mkdir(join(cwd, 'archive', 'tasks'), { recursive: true })
    await writeFile(join(cwd, 'archive', 'tasks', TASK), await readFile(join(cwd, 'tasks', TASK)))
    await rm(join(cwd, 'tasks', TASK))
    return 'Archived task WORK-1.2\n'
  }
  if (line === 'milestone add Release 2') {
    await mkdir(join(cwd, 'milestones'), { recursive: true })
    await writeFile(join(cwd, 'milestones', 'm-3 - Release-2.md'), '# Release 2\n')
    return 'Created milestone "Release 2" (m-3).\n'
  }
  if (line === 'milestone remove Release 2 --task-handling keep') {
    await rm(join(cwd, 'milestones', 'm-3 - Release-2.md'))
    return 'Removed milestone "Release 2" (m-3).\nKept task milestone values unchanged (taskHandling=keep).\n'
  }
  if (
    line === 'task edit WORK-1.2 -s Done' ||
    line === 'task edit WORK-1.2 -m m-0' ||
    line === 'task edit WORK-1.2 --clear-milestone'
  ) {
    await writeFile(join(cwd, 'tasks', TASK), `The task.\n${line}\n`)
    return 'Updated task WORK-1.2\n'
  }
  throw new Error(`Unexpected CLI command: ${line}`)
}

/** The host the board's actions run with: a project whose ledger is `backlog/`, as the fixture writes it. */
const hostFor = (root: string) =>
  ({
    projectRoot: root,
    projectSettings: async () => ({ backlog: { root: LEDGER } }),
    resource: resources(),
  }) as unknown as ActionContext['host']

/**
 * What a write action resolves with. The actions object infers one union for every key, so a write's own result is
 * narrowed here, where a test reads it.
 */
const wrote = async (call: Promise<unknown>): Promise<WriteResult> => {
  const result = await call
  if (!result || typeof result !== 'object' || !('subject' in result))
    throw new Error('Expected a write result')
  return result as WriteResult
}

// Two names that differ only by case cannot exist on a file system that ignores case (the macOS default). The tests that
// need both run only where the file system keeps case.
const keepsCase = await (async () => {
  const dir = await temp()
  await writeFile(join(dir, 'a'), '')
  return (await readdir(dir)).length === 1 && (await stat(join(dir, 'A')).then(() => false, () => true))
})()

describe('Backlog reads', () => {
  it('keeps the configured order and includes active and completed milestone progress', async () => {
    const { ctx } = await fixture('relative')
    await expect(actions.board(null, ctx)).resolves.toMatchObject({
      state: 'ready',
      data: {
        statuses: ['Ready', 'Building', 'Done'],
        tasks: [summary],
        milestones: [
          { id: 'm-2', title: 'First: read only', done: 1, total: 3 },
          { id: 'm-1', title: 'Setup', done: 2, total: 2 },
        ],
      },
    })
  })

  it('returns the configured types in the ledger order, a type outside the defaults included', async () => {
    const { ctx } = await fixture('relative')
    await expect(actions.board(null, ctx)).resolves.toMatchObject({
      state: 'ready',
      data: { types: ['bug', 'feature', 'migration'] },
    })
  })

  it('returns each task type, and null for a task without one', async () => {
    const { ctx } = await fixture()
    const original = reads['task list --json']
    reads['task list --json'] = JSON.stringify({
      kind: 'task-list',
      tasks: [
        { ...summary, type: 'bug' },
        { ...summary, id: 'WORK-1.3', type: null },
      ],
    })
    try {
      await expect(actions.board(null, ctx)).resolves.toMatchObject({
        state: 'ready',
        data: { tasks: [{ type: 'bug' }, { type: null }] },
      })
    } finally {
      reads['task list --json'] = original
    }
  })

  it('returns the creation date and the last change date of each task, null for a task that never changed', async () => {
    const { ctx } = await fixture()
    const original = reads['task list --json']
    reads['task list --json'] = JSON.stringify({
      kind: 'task-list',
      tasks: [
        { ...summary, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z' },
        { ...summary, id: 'WORK-1.3', createdAt: '2026-01-03T00:00:00Z', updatedAt: null },
      ],
    })
    try {
      await expect(actions.board(null, ctx)).resolves.toMatchObject({
        state: 'ready',
        data: {
          tasks: [
            {
              id: 'WORK-1.2',
              createdAt: '2026-01-01T00:00:00Z',
              updatedAt: '2026-01-02T00:00:00Z',
            },
            { id: 'WORK-1.3', createdAt: '2026-01-03T00:00:00Z', updatedAt: null },
          ],
        },
      })
    } finally {
      reads['task list --json'] = original
    }
  })

  it('marks the subtasks and the Done dependencies of every task from the one list call', async () => {
    const { ctx } = await fixture()
    const original = reads['task list --json']
    const tasks = [
      {
        ...summary,
        id: 'WORK-1',
        status: 'Building',
        dependencies: ['WORK-2', 'WORK-4', 'WORK-3'],
      },
      { ...summary, id: 'WORK-2', status: 'Done' },
      // The ledger does not configure Shipped, so it counts as not Done, though it is the board's last status.
      { ...summary, id: 'WORK-3', status: 'Shipped' },
      { ...summary, id: 'WORK-4', status: 'Done' },
      { ...summary, id: 'WORK-1.1', parentTaskId: 'WORK-1' },
      { ...summary, id: 'WORK-1.2', parentTaskId: 'WORK-1' },
    ]
    reads['task list --json'] = JSON.stringify({ kind: 'task-list', tasks })
    try {
      await expect(actions.board(null, ctx)).resolves.toMatchObject({
        state: 'ready',
        data: {
          statuses: ['Ready', 'Building', 'Done', 'Shipped'],
          tasks: [
            { id: 'WORK-1', relations: { subtasks: 2, dependencies: 3, dependenciesDone: 2 } },
            { id: 'WORK-2', relations: { subtasks: 0, dependencies: 0, dependenciesDone: 0 } },
            { id: 'WORK-3', relations: { subtasks: 0, dependencies: 0, dependenciesDone: 0 } },
            { id: 'WORK-4', relations: { subtasks: 0, dependencies: 0, dependenciesDone: 0 } },
            { id: 'WORK-1.1', relations: { subtasks: 0, dependencies: 0, dependenciesDone: 0 } },
            { id: 'WORK-1.2', relations: { subtasks: 0, dependencies: 0, dependenciesDone: 0 } },
          ],
        },
      })
    } finally {
      reads['task list --json'] = original
    }
  })

  it('skips the CLI for an unchanged ledger and detects an in-place task edit', async () => {
    const { ctx, exec: fake, file } = await fixture()
    const before = await actions.board(null, ctx)
    expect(await actions.board(null, ctx)).toEqual(before)
    expect(cliCalls(fake)).toHaveLength(4)
    await writeFile(file, 'task after edit')
    const after = await actions.board(null, ctx)
    expect(after).not.toEqual(before)
    expect(cliCalls(fake)).toHaveLength(8)
  })

  it('returns the selected subtask and no local source path', async () => {
    const { ctx, exec: fake } = await fixture('absolute')
    expect(await actions.task('WORK-1.2', ctx)).toEqual({ state: 'ready', data: detail })
    expect(() => actions.task('--help', ctx)).toThrow('Expected a Backlog task ID')
    expect(cliCalls(fake)).toHaveLength(1)
  })

  it('returns each subtask with its ID and title, as the CLI gives it', async () => {
    const { ctx } = await fixture()
    const original = reads['task view WORK-1.2 --json']
    reads['task view WORK-1.2 --json'] = JSON.stringify({
      kind: 'task-view',
      task: {
        ...detail,
        path: 'ledger/private-path.md',
        subtasks: [
          { id: 'WORK-1.2.1', title: 'Draw the columns' },
          { id: 'WORK-1.2.2', title: 'Open a card' },
        ],
      },
    })
    try {
      await expect(actions.task('WORK-1.2', ctx)).resolves.toMatchObject({
        state: 'ready',
        data: {
          subtasks: [
            { id: 'WORK-1.2.1', title: 'Draw the columns' },
            { id: 'WORK-1.2.2', title: 'Open a card' },
          ],
        },
      })
    } finally {
      reads['task view WORK-1.2 --json'] = original
    }
  })

  it('reports where the ledger is from the project setting, absolute or project-relative', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    const source = {
      projectRoot: root,
      projectSettings: async () => ({ backlog: { root: dir } }),
    } as unknown as ActionContext['host']
    expect(await actions.location(null, actionContext(source))).toEqual({
      ledger: dir,
      checkout: root,
      branch: 'main',
    })

    const projectRelative = await fixture('relative')
    expect(await actions.location(null, projectRelative.ctx)).toEqual({
      ledger: join(projectRelative.ctx.host.projectRoot, 'planning/backlog'),
      checkout: null,
      branch: null,
    })
  })

  it('distinguishes an empty ledger from a missing ledger, missing CLI, and CLI failure', async () => {
    const absent = await fixture('default', false)
    await expect(actions.board(null, absent.ctx)).resolves.toMatchObject({
      state: 'missing-ledger',
    })
    expect(cliCalls(absent.exec)).toHaveLength(0)

    const { ctx, exec: fake } = await fixture()
    fake.mockRejectedValue(Object.assign(new Error('spawn backlog ENOENT'), { code: 'ENOENT' }))
    await expect(actions.board(null, ctx)).resolves.toMatchObject({ state: 'missing-cli' })
    fake.mockRejectedValue(new Error('exit 1'))
    await expect(actions.board(null, ctx)).resolves.toMatchObject({ state: 'failed' })

    fake.mockImplementation(async (_command, [group]) => ({
      stdout:
        group === 'task'
          ? '{"kind":"task-list","tasks":[]}'
          : group === 'config'
            ? 'Ready, Done\n'
            : 'Active milestones (0):\n  (none)\n',
      stderr: '',
    }))
    await expect(actions.board(null, ctx)).resolves.toMatchObject({
      state: 'ready',
      data: { tasks: [], milestones: [] },
    })
  })
})

describe('Backlog writes', () => {
  it('writes a task created in a linked worktree into the main checkout, committed on its branch', async () => {
    const main = await repository()
    const dir = await ledgerIn(main)
    const linked = join(await temp(), 'linked')
    await git(main, 'worktree', 'add', '--quiet', '-b', 'work', linked)

    vi.mocked(exec).mockImplementation(runner(writeTask))
    const { text } = await tool(linked)({
      action: 'create',
      title: 'A new task',
      labels: ['ledger'],
    })

    // The ledger is the main checkout's, and the write committed there on its branch.
    expect(await readFile(join(dir, 'tasks', 'work-2 - A-new-task.md'), 'utf8')).toBe(
      'A new task.\n',
    )
    await expect(
      readFile(join(linked, LEDGER, 'tasks', 'work-2 - A-new-task.md'), 'utf8'),
    ).rejects.toThrow(/ENOENT/)
    expect(await subject(main)).toBe('Ledger: create WORK-2')
    expect(await git(main, 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('main\n')
    // The main checkout and the worktree it was written from are both clean, and the result says where it went.
    expect(await status(main)).toBe('')
    expect(await status(linked)).toBe('')
    expect(text).toBe(
      `Ledger: create WORK-2 in ${dir}; committed ${await shortHead(main)} in ${main} on main.`,
    )
  })

  it('leaves a ledger change that was already pending out of the write commit', async () => {
    const main = await repository()
    const dir = await ledgerIn(main)
    // Another conversation's task, written and never committed.
    await writeFile(join(dir, 'tasks', 'work-9 - Not-mine.md'), 'Not mine.\n')

    vi.mocked(exec).mockImplementation(runner(writeTask))
    const { text } = await tool(main)({ action: 'create', title: 'A new task' })

    // The commit holds the write's own file, and the pending one stays untracked.
    expect(await subject(main)).toBe('Ledger: create WORK-2')
    const committed = await git(main, 'show', '--name-only', '--pretty=format:', 'HEAD')
    expect(committed.trim().split('\n')).toEqual([`${LEDGER}/tasks/work-2 - A-new-task.md`])
    expect(await status(main)).toContain('work-9 - Not-mine.md')
    expect(text).toContain('committed')
  })

  it('writes to a main worktree that git names by its git directory, as a submodule does', async () => {
    const grader = await temp()
    const main = join(await temp(), 'main')
    await mkdir(main)
    await git(main, 'init', '--quiet', '--separate-git-dir', join(grader, 'git'), '--initial-branch', 'main')
    // A repository whose git directory holds the working tree elsewhere is a submodule, and git names its main
    // worktree by the git directory. Its own config is then the only place that says where the working tree is.
    await git(grader, '--git-dir', join(grader, 'git'), 'config', 'core.worktree', relative(join(grader, 'git'), main))
    await git(main, 'config', 'user.name', 'Test')
    await git(main, 'config', 'user.email', 'test@example.com')
    const dir = await ledgerIn(main)
    const linked = join(await temp(), 'linked')
    await git(main, 'worktree', 'add', '--quiet', '-b', 'work', linked)

    vi.mocked(exec).mockImplementation(runner(writeTask))
    const { text } = await tool(linked)({ action: 'create', title: 'A new task' })

    expect(await readFile(join(dir, 'tasks', 'work-2 - A-new-task.md'), 'utf8')).toBe('A new task.\n')
    expect(await subject(main)).toBe('Ledger: create WORK-2')
    expect(await git(main, 'rev-parse', '--abbrev-ref', 'HEAD')).toBe('main\n')
    expect(await status(main)).toBe('')
    expect(await status(linked)).toBe('')
    expect(text).toBe(
      `Ledger: create WORK-2 in ${dir}; committed ${await shortHead(main)} in ${main} on main.`,
    )
  })

  it('commits an edit and a close with a message that says what changed', async () => {
    const root = await repository()
    await ledgerIn(root)
    vi.mocked(exec).mockImplementation(runner(writeTask))
    const call = tool(root)

    const edited = await call({
      action: 'edit',
      id: 'WORK-1.2',
      status: 'In Progress',
      notes: 'Started.',
    })
    expect(edited.text).toContain('Ledger: edit WORK-1.2 - status In Progress, notes')
    expect(await subject(root)).toBe('Ledger: edit WORK-1.2 - status In Progress, notes')

    const closed = await call({
      action: 'close',
      id: 'WORK-1.2',
      summary: 'Shipped.',
      checkAcceptance: [1],
      checkDefinitionOfDone: [1, 3],
    })
    expect(closed.text).toContain('Ledger: close WORK-1.2')
    expect(await subject(root)).toBe('Ledger: close WORK-1.2')
    // The close moves the task to the last configured status and checks the given items by index.
    const file = await readFile(join(root, LEDGER, 'tasks', TASK), 'utf8')
    expect(file).toContain(
      '-s Done --final-summary Shipped. --check-ac 1 --check-dod 1 --check-dod 3',
    )
    expect(await status(root)).toBe('')
  })

  it('refuses a write when the checkout that holds the ledger is on a detached HEAD', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    await git(root, 'checkout', '--quiet', '--detach')
    const script = vi.fn<Script>(writeTask)
    vi.mocked(exec).mockImplementation(runner(script))

    await expect(tool(root)({ action: 'edit', id: 'WORK-1.2', status: 'Done' })).rejects.toThrow(
      `${root} holds the ledger on a detached HEAD, so the write cannot be committed on a branch. Check out a branch there (\`git -C ${root} switch <branch>\`) and run the write again.`,
    )
    // Nothing ran, so the ledger and the checkout are as they were.
    expect(script).not.toHaveBeenCalled()
    expect(await readFile(join(dir, 'tasks', TASK), 'utf8')).toBe('The task.\n')
    expect(await status(root)).toBe('')
  })

  it('reports a write that leaves the ledger as it was, without a commit', async () => {
    const root = await repository()
    await ledgerIn(root)
    vi.mocked(exec).mockImplementation(runner(noChange))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    const { text } = await tool(root)({ action: 'edit', id: 'WORK-1.2', status: 'In Progress' })
    expect(text).toBe(
      `Ledger: edit WORK-1.2 - status In Progress in ${join(root, LEDGER)}; nothing new to commit in ${root} on main.`,
    )
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
  })

  it('reports a git commit failure with its reason', async () => {
    const root = await repository()
    await ledgerIn(root)
    await refuseCommit(root)
    vi.mocked(exec).mockImplementation(runner(writeTask))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    const failure = await tool(root)({
      action: 'edit',
      id: 'WORK-1.2',
      status: 'In Progress',
    }).then(
      () => undefined,
      (error: unknown) => error,
    )

    expect(failure).toMatchObject({
      message: expect.stringMatching(/git could not commit it in .*Hook refused the commit/),
    })
    expect((failure as Error).cause).toMatchObject({
      message: expect.stringContaining('Hook refused the commit'),
    })
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toContain('backlog/tasks/work-1.2 - Open-the-board.md')
  })

  it('reports the commit failure when git cannot read HEAD after it', async () => {
    const root = await repository()
    await ledgerIn(root)
    await refuseCommit(root)
    const run = runner(writeTask)
    let heads = 0
    vi.mocked(exec).mockImplementation(async (command, args = [], options) => {
      if (command === 'git' && args[0] === 'rev-parse' && args[1] === 'HEAD') {
        heads += 1
        if (heads === 2) throw new Error('rev-parse failed')
      }
      return run(command, args, options)
    })

    await expect(
      tool(root)({ action: 'edit', id: 'WORK-1.2', status: 'In Progress' }),
    ).rejects.toThrow(/git could not commit it in .*Hook refused the commit/)
  })

  it('writes the first commit in a repository with no commit yet', async () => {
    const root = await repository()
    const dir = join(root, LEDGER)
    await mkdir(join(dir, 'tasks'), { recursive: true })
    await writeFile(join(dir, 'config.yml'), 'statuses: ["To Do", Done]\n')
    await writeFile(join(dir, 'tasks', TASK), 'The task.\n')
    vi.mocked(exec).mockImplementation(runner(writeTask))

    const { text } = await tool(root)({ action: 'create', title: 'A new task' })

    expect(text).toContain('Ledger: create WORK-2')
    expect(await subject(root)).toBe('Ledger: create WORK-2')
    expect(await status(root)).toContain('backlog/config.yml')
  })

  it('reports a commit failure in a repository with no commit yet', async () => {
    const root = await repository()
    const dir = join(root, LEDGER)
    await mkdir(join(dir, 'tasks'), { recursive: true })
    await writeFile(join(dir, 'config.yml'), 'statuses: ["To Do", Done]\n')
    await writeFile(join(dir, 'tasks', TASK), 'The task.\n')
    await refuseCommit(root)
    vi.mocked(exec).mockImplementation(runner(writeTask))

    await expect(tool(root)({ action: 'create', title: 'A new task' })).rejects.toThrow(
      /git could not commit it in .*Hook refused the commit/,
    )
  })

  it('reports a git status failure after the write with its own reason', async () => {
    const root = await repository()
    await ledgerIn(root)
    vi.mocked(exec).mockImplementation(failingGit(writeTask, 'status', 1))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'edit', id: 'WORK-1.2', status: 'In Progress' }),
    ).rejects.toThrow('status failed')

    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
  })

  it('reports a git add failure with its own reason', async () => {
    const root = await repository()
    await ledgerIn(root)
    vi.mocked(exec).mockImplementation(failingGit(writeTask, 'add'))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'edit', id: 'WORK-1.2', status: 'In Progress' }),
    ).rejects.toThrow('add failed')

    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
  })

  it.each<[Partial<Parameters<ReturnType<typeof tool>>[0]>, string[]]>([
    [{ title: 'New title' }, ['-t', 'New title']],
    [{ description: 'First line\nSecond line' }, ['-d', 'First line\nSecond line']],
    [{ type: 'epic' }, ['--type', 'epic']],
    [{ priority: 'High' }, ['--priority', 'High']],
    [{ milestone: 'm-0' }, ['-m', 'm-0']],
    [{ labels: ['one', 'two'] }, ['-l', 'one', '-l', 'two']],
    [{ labels: [] }, ['--clear-labels']],
    [{ deps: ['WORK-2', 'WORK-3'] }, ['--dep', 'WORK-2,WORK-3']],
    [{ deps: [] }, ['--clear-deps']],
  ])('passes %j to the CLI on edit', async (fields, flags) => {
    const root = await repository()
    const dir = await ledgerIn(root)
    const script = vi.fn<Script>(noChange)
    vi.mocked(exec).mockImplementation(runner(script))

    await tool(root)({ action: 'edit', id: 'WORK-1.2', ...fields })

    expect(script).toHaveBeenCalledExactlyOnceWith(['task', 'edit', 'WORK-1.2', ...flags], dir)
  })

  it('passes a configured type to the CLI on create', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    const script = vi.fn<Script>(writeTask)
    vi.mocked(exec).mockImplementation(runner(script))

    await tool(root)({ action: 'create', title: 'A new task', type: 'epic' })

    expect(script).toHaveBeenCalledExactlyOnceWith(
      ['task', 'create', 'A new task', '--type', 'epic'],
      dir,
    )
  })

  it('replaces only the parent value and preserves the original YAML and body', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    // YAML serialization can normalize spaces and line endings even for fields that did not change.
    const text = [
      '---',
      'id: WORK-1.2',
      "title:  'Open the board'",
      'parent_task_id: WORK-1 # keep this comment',
      'labels: [ui,    board]',
      '---',
      'The task body.',
      '',
    ].join('\r\n')
    const path = join(dir, 'tasks', TASK)
    await writeFile(path, text)
    await git(root, 'commit', '-m', 'Add styled frontmatter', '--', path)
    vi.mocked(exec).mockImplementation(
      runner((args) => {
        if (args.join(' ') === 'task view work-1.2 --json') {
          return JSON.stringify({
            kind: 'task-view',
            task: { id: 'WORK-1.2', path: relative(root, path) },
          })
        }
        expect(args).toEqual(['task', 'view', 'WORK-2', '--json'])
        return JSON.stringify({ kind: 'task-view', task: { id: 'WORK-2' } })
      }),
    )

    await tool(root)({ action: 'edit', id: 'work-1.2', parent: 'WORK-2' })

    expect(await readFile(path, 'utf8')).toBe(text.replace('WORK-1 #', 'WORK-2 #'))
    expect(await status(root)).toBe('')
  })

  it('rejects a write that names no change, and a task without a usable argument', async () => {
    const root = await repository()
    await ledgerIn(root)
    const call = tool(root)
    await expect(call({ action: 'edit', id: 'WORK-1.2' })).rejects.toThrow(
      'An edit needs one of title, description, type, priority, milestone, status, assignee, notes, plan, labels, deps, acceptanceCriteria or parent',
    )
    await expect(call({ action: 'edit', id: 'WORK-1.2', description: ' ' })).rejects.toThrow(
      'description is a non-empty text value',
    )
    await expect(call({ action: 'create' })).rejects.toThrow('title is a non-empty text value')
    await expect(call({ action: 'close', id: 'WORK-1.2' })).rejects.toThrow(
      'summary is a non-empty text value',
    )
    await expect(call({ action: 'edit', id: '../etc', status: 'Done' })).rejects.toThrow(
      'Expected a Backlog task ID',
    )
    await expect(call({ action: 'create', title: '--help' })).rejects.toThrow(
      'title must not start with "-"',
    )
  })
})

describe('Backlog attachments', () => {
  it('attaches a file from a linked worktree into the main checkout and leaves a pending change alone', async () => {
    const main = await repository()
    const dir = await ledgerIn(main)
    // Another conversation's task, written and never committed.
    await writeFile(join(dir, 'tasks', 'work-9 - Not-mine.md'), 'Not mine.\n')
    const linked = join(await temp(), 'linked')
    await git(main, 'worktree', 'add', '--quiet', '-b', 'work', linked)
    const source = await fileWith('PNG bytes.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const head = (await git(main, 'rev-parse', 'HEAD')).trim()

    const { text } = await tool(linked)({ action: 'attach', id: 'WORK-1.2', file: source })

    const stored = join(dir, 'assets', 'WORK-1.2', 'c203710-board.png')
    expect(await readFile(stored, 'utf8')).toBe('PNG bytes.\n')
    expect((await git(main, 'rev-parse', 'HEAD')).trim()).not.toBe(head)
    expect(await subject(main)).toBe('Ledger: attach WORK-1.2 - c203710-board.png')
    expect(await git(main, 'show', '--name-only', '--pretty=format:', 'HEAD')).toBe(
      `${LEDGER}/assets/WORK-1.2/c203710-board.png\n`,
    )
    expect(await status(main)).toContain('work-9 - Not-mine.md')
    expect(await status(linked)).toBe('')
    expect(text).toBe(
      `Ledger: attach WORK-1.2 - c203710-board.png in ${dir}; committed ${await shortHead(main)} in ${main} on main.\n` +
        'Link: ../assets/WORK-1.2/c203710-board.png',
    )
  })

  it('takes a source file at a path relative to the project root', async () => {
    const { root, dir } = await assetLedger()
    await writeFile(join(root, 'shot.png'), 'Shot.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    const { text } = await tool(root)({ action: 'attach', id: 'WORK-1.2', file: 'shot.png' })

    expect(await readFile(join(dir, 'assets', 'work-1.2', 'shot.png'), 'utf8')).toBe('Shot.\n')
    expect(text).toContain('Link: ../assets/work-1.2/shot.png')
  })

  it('takes a source path and a name that start with a hyphen, and a name of only spaces', async () => {
    const { root, dir } = await assetLedger()
    await writeFile(join(root, '-shot.png'), 'Shot.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const call = tool(root)

    const { text } = await call({ action: 'attach', id: 'WORK-1.2', file: '-shot.png' })

    expect(await readFile(join(dir, 'assets', 'work-1.2', '-shot.png'), 'utf8')).toBe('Shot.\n')
    expect(text).toContain('Link: ../assets/work-1.2/-shot.png')

    // A name is a file name, not a CLI argument: a name of spaces is a valid file name.
    const spaces = await fileWith('Spaces.\n')
    const second = await call({ action: 'attach', id: 'WORK-1.2', file: spaces, name: ' ' })
    expect(second.text).toContain('Link: ../assets/work-1.2/%20')
    expect(await readFile(join(dir, 'assets', 'work-1.2', ' '), 'utf8')).toBe('Spaces.\n')
  })

  it('encodes a name with a space, a hash or a parenthesis in the link it returns', async () => {
    const { root, dir } = await assetLedger()
    const source = await fileWith('Note.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const call = tool(root)

    const first = await call({ action: 'attach', id: 'WORK-1.2', file: source, name: 'note #1.png' })
    expect(first.text).toContain('Link: ../assets/work-1.2/note%20%231.png')
    const link = join(dir, 'tasks', decodeURIComponent('../assets/work-1.2/note%20%231.png'))
    expect(await readFile(link, 'utf8')).toBe('Note.\n')

    // Markdown ends a link at a parenthesis, so both parentheses are encoded.
    const second = await call({
      action: 'attach',
      id: 'WORK-1.2',
      file: source,
      name: 'board(1).png',
    })
    expect(second.text).toContain('Link: ../assets/work-1.2/board%281%29.png')
    expect(await readFile(join(dir, 'assets', 'work-1.2', 'board(1).png'), 'utf8')).toBe('Note.\n')
  })

  it('keeps the case of an existing assets folder and takes the given name', async () => {
    const { root, dir } = await assetLedger()
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    const { text } = await tool(root)({
      action: 'attach',
      id: 'WORK-1.2',
      file: source,
      name: 'board.png',
    })

    expect(await readFile(join(dir, 'assets', 'work-1.2', 'board.png'), 'utf8')).toBe('Board.\n')
    expect(await readdir(join(dir, 'assets'))).toEqual(['work-1.2'])
    expect(text).toContain('Link: ../assets/work-1.2/board.png')
  })

  it.skipIf(!keepsCase)('takes the folder whose name matches the task ID ignoring case, not another folder or a file', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    await mkdir(join(dir, 'assets', 'other-9'), { recursive: true })
    await writeFile(join(dir, 'assets', 'other-9', 'keep.png'), 'Keep.\n')
    // A file whose name matches the task ID is not the task's folder.
    await writeFile(join(dir, 'assets', 'work-1.2'), 'Not a folder.\n')
    await git(root, 'add', '-A')
    await git(root, 'commit', '--quiet', '-m', 'Other assets')
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    const { text } = await tool(root)({
      action: 'attach',
      id: 'WORK-1.2',
      file: source,
      name: 'board.png',
    })

    expect((await readdir(join(dir, 'assets'))).toSorted()).toEqual([
      'WORK-1.2',
      'other-9',
      'work-1.2',
    ])
    expect(await readFile(join(dir, 'assets', 'WORK-1.2', 'board.png'), 'utf8')).toBe('Board.\n')
    expect(await readFile(join(dir, 'assets', 'other-9', 'keep.png'), 'utf8')).toBe('Keep.\n')
    expect(text).toContain('Link: ../assets/WORK-1.2/board.png')
  })

  it('answers attach and replace with the link relative to the ledger tasks folder', async () => {
    const { root, dir } = await assetLedger()
    const first = await fileWith('First.\n')
    const second = await fileWith('Second.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const call = tool(root)
    const fromTasks = join(dir, 'tasks', '../assets/work-1.2/board.png')

    const attached = await call({ action: 'attach', id: 'WORK-1.2', file: first, name: 'board.png' })
    expect(attached.text).toContain('Link: ../assets/work-1.2/board.png')
    expect(await readFile(fromTasks, 'utf8')).toBe('First.\n')

    const replaced = await call({
      action: 'replace',
      id: 'WORK-1.2',
      file: second,
      name: 'board.png',
    })
    expect(replaced.text).toContain('Link: ../assets/work-1.2/board.png')
    expect(await readFile(fromTasks, 'utf8')).toBe('Second.\n')
  })

  it('refuses attach of an existing name, and detach or replace of a missing one', async () => {
    const { root, folder } = await assetLedger({ 'board.png': 'Old.\n' })
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const call = tool(root)
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    const failure = await call({
      action: 'attach',
      id: 'WORK-1.2',
      file: source,
      name: 'board.png',
    }).then(
      () => undefined,
      (error: unknown) => error,
    )
    expect(failure).toMatchObject({
      message:
        'Task WORK-1.2 already has the file assets/work-1.2/board.png. Use replace to change it.',
    })
    expect((failure as Error).cause).toMatchObject({ code: 'EEXIST' })
    await expect(call({ action: 'detach', id: 'WORK-1.2', name: 'missing.png' })).rejects.toThrow(
      'Task WORK-1.2 has no file assets/work-1.2/missing.png.',
    )
    await expect(
      call({ action: 'replace', id: 'WORK-1.2', file: source, name: 'missing.png' }),
    ).rejects.toThrow('Task WORK-1.2 has no file assets/work-1.2/missing.png.')

    expect(await readFile(join(folder, 'board.png'), 'utf8')).toBe('Old.\n')
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('detaches a file and commits only the deletion', async () => {
    const { root, dir, folder } = await assetLedger({ 'board.png': 'Old.\n', 'other.png': 'Other.\n' })
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    const { text } = await tool(root)({ action: 'detach', id: 'WORK-1.2', name: 'board.png' })

    expect(text).toBe(
      `Ledger: detach WORK-1.2 - board.png in ${dir}; committed ${await shortHead(root)} in ${root} on main.`,
    )
    expect(text).not.toContain('Link:')
    await expect(readFile(join(folder, 'board.png'), 'utf8')).rejects.toThrow(/ENOENT/)
    expect(await readFile(join(folder, 'other.png'), 'utf8')).toBe('Other.\n')
    expect(await git(root, 'ls-files', '--', `${LEDGER}/assets/work-1.2/board.png`)).toBe('')
    expect(await git(root, 'show', '--name-status', '--pretty=format:', 'HEAD')).toBe(
      `D\t${LEDGER}/assets/work-1.2/board.png\n`,
    )
    expect(await subject(root)).toBe('Ledger: detach WORK-1.2 - board.png')
    expect(await status(root)).toBe('')
  })

  it('replaces an existing file by its default name and commits the new bytes', async () => {
    const { root, folder } = await assetLedger({ 'board.png': 'Old.\n' })
    const source = await fileWith('New.\n', 'board.png')
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    const { text } = await tool(root)({ action: 'replace', id: 'WORK-1.2', file: source })

    expect(await readdir(folder)).toEqual(['board.png'])
    expect(await readFile(join(folder, 'board.png'), 'utf8')).toBe('New.\n')
    expect(await subject(root)).toBe('Ledger: replace WORK-1.2 - board.png')
    expect(await git(root, 'show', '--name-only', '--pretty=format:', 'HEAD')).toBe(
      `${LEDGER}/assets/work-1.2/board.png\n`,
    )
    expect(text).toContain('Link: ../assets/work-1.2/board.png')
    expect(await status(root)).toBe('')
  })

  it('refuses a linked assets folder and a linked target file', async () => {
    const outside = await temp()
    await writeFile(join(outside, 'keep.png'), 'Keep.\n')
    const root = await repository()
    const dir = await ledgerIn(root)
    await symlink(outside, join(dir, 'assets'))
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const call = tool(root)

    await expect(
      call({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow(`The ledger's ${join(dir, 'assets')} is not a folder.`)
    expect(await readdir(outside)).toEqual(['keep.png'])

    // A dangling link at the target is a file that the task holds, not a missing name.
    await rm(join(dir, 'assets'))
    const folder = join(dir, 'assets', 'work-1.2')
    await mkdir(folder, { recursive: true })
    await symlink(join(outside, 'secret.png'), join(folder, 'board.png'))
    await git(root, 'add', '--', `${LEDGER}/assets/work-1.2/board.png`)
    await git(root, 'commit', '--quiet', '-m', 'Dangling link')
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()
    await expect(
      call({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow(
      'Task WORK-1.2 already has the file assets/work-1.2/board.png. Use replace to change it.',
    )
    expect(await readdir(outside)).toEqual(['keep.png'])

    // A link to a file outside the ledger is not a regular file to replace or detach.
    await writeFile(join(outside, 'secret.png'), 'Secret.\n')
    await expect(
      call({ action: 'replace', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow('The file assets/work-1.2/board.png is not a regular file.')
    await expect(call({ action: 'detach', id: 'WORK-1.2', name: 'board.png' })).rejects.toThrow(
      'The file assets/work-1.2/board.png is not a regular file.',
    )
    expect(await readFile(join(outside, 'secret.png'), 'utf8')).toBe('Secret.\n')
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
  })

  it('refuses a linked task folder', async () => {
    const outside = await temp()
    await writeFile(join(outside, 'keep.png'), 'Keep.\n')
    const root = await repository()
    const dir = await ledgerIn(root)
    await mkdir(join(dir, 'assets'))
    await symlink(outside, join(dir, 'assets', 'work-1.2'))
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow(`The ledger's ${join(dir, 'assets', 'work-1.2')} is not a folder.`)

    expect(await readdir(outside)).toEqual(['keep.png'])
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
  })

  it('ignores a linked entry that is not the task folder', async () => {
    const outside = await temp()
    await writeFile(join(outside, 'keep.png'), 'Keep.\n')
    const root = await repository()
    const dir = await ledgerIn(root)
    await mkdir(join(dir, 'assets'))
    await symlink(outside, join(dir, 'assets', 'other'))
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    const { text } = await tool(root)({
      action: 'attach',
      id: 'WORK-1.2',
      file: source,
      name: 'board.png',
    })

    expect(await readFile(join(dir, 'assets', 'WORK-1.2', 'board.png'), 'utf8')).toBe('Board.\n')
    expect(await readdir(outside)).toEqual(['keep.png'])
    expect(text).toContain('Link: ../assets/WORK-1.2/board.png')
  })

  it.skipIf(!keepsCase)('uses the real task folder beside a link with another case', async () => {
    const outside = await temp()
    await writeFile(join(outside, 'keep.png'), 'Keep.\n')
    const root = await repository()
    const dir = await ledgerIn(root)
    await mkdir(join(dir, 'assets', 'Work-1.2'), { recursive: true })
    await symlink(outside, join(dir, 'assets', 'work-1.2'))
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    const { text } = await tool(root)({
      action: 'attach',
      id: 'WORK-1.2',
      file: source,
      name: 'board.png',
    })

    expect(await readFile(join(dir, 'assets', 'Work-1.2', 'board.png'), 'utf8')).toBe('Board.\n')
    expect(await readdir(outside)).toEqual(['keep.png'])
    expect(text).toContain('Link: ../assets/Work-1.2/board.png')
  })

  it('puts the file back when git status fails after the write', async () => {
    const { root, folder } = await assetLedger({ 'old.png': 'Old.\n' })
    const source = await fileWith('Board.\n')
    const run = runner(attachmentService)
    let statuses = 0
    let seen = ''
    vi.mocked(exec).mockImplementation(async (command, args = [], options) => {
      if (command === 'git' && args.includes('status')) {
        statuses += 1
        if (statuses === 3) {
          // The write has happened: the new file is there before the status call fails.
          seen = await readFile(join(folder, 'board.png'), 'utf8').catch(() => '')
          throw new Error('status failed')
        }
      }
      return run(command, args, options)
    })
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow('status failed')

    expect(seen).toBe('Board.\n')
    expect(await readdir(folder)).toEqual(['old.png'])
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('puts the file back when git staging fails', async () => {
    const { root, folder } = await assetLedger({ 'old.png': 'Old.\n' })
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(failingGit(attachmentService, 'add'))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow('add failed')

    expect(await readdir(folder)).toEqual(['old.png'])
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('keeps a committed file when the commit ID lookup fails', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(failingGit(attachmentService, '--short', 0, 'rev-parse'))

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow('--short failed')

    expect(await readFile(join(dir, 'assets', 'WORK-1.2', 'board.png'), 'utf8')).toBe('Board.\n')
    expect(await status(root)).toBe('')
    expect(await subject(root)).toBe('Ledger: attach WORK-1.2 - board.png')
  })

  it('keeps the commit and the file when git reports an error after it made the commit', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    const source = await fileWith('Board.\n')
    const run = runner(attachmentService)
    vi.mocked(exec).mockImplementation(async (command, args = [], options) => {
      const result = await run(command, args, options)
      if (command === 'git' && args.includes('commit')) throw new Error('post-commit interrupted')
      return result
    })

    const { text } = await tool(root)({
      action: 'attach',
      id: 'WORK-1.2',
      file: source,
      name: 'board.png',
    })

    expect(text).toBe(
      `Ledger: attach WORK-1.2 - board.png in ${dir}; committed ${await shortHead(root)} in ${root} on main.\n` +
        'Link: ../assets/WORK-1.2/board.png',
    )
    expect(await readFile(join(dir, 'assets', 'WORK-1.2', 'board.png'), 'utf8')).toBe('Board.\n')
    expect(await subject(root)).toBe('Ledger: attach WORK-1.2 - board.png')
    expect(await status(root)).toBe('')
  })

  it('keeps the commit when it cannot read its ID after the commit moved HEAD', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    const source = await fileWith('Board.\n')
    const run = runner(attachmentService)
    vi.mocked(exec).mockImplementation(async (command, args = [], options) => {
      if (command === 'git' && args[0] === 'rev-parse' && args.includes('--short'))
        throw new Error('short failed')
      const result = await run(command, args, options)
      if (command === 'git' && args.includes('commit')) throw new Error('post-commit interrupted')
      return result
    })

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow('short failed')

    expect(await readFile(join(dir, 'assets', 'WORK-1.2', 'board.png'), 'utf8')).toBe('Board.\n')
    expect(await subject(root)).toBe('Ledger: attach WORK-1.2 - board.png')
    expect(await status(root)).toBe('')
  })

  it('puts the file back when the caller aborts during a failed commit', async () => {
    const { root, folder } = await assetLedger({ 'old.png': 'Old.\n' })
    const source = await fileWith('Board.\n')
    const controller = new AbortController()
    const run = runner(attachmentService)
    vi.mocked(exec).mockImplementation(async (command, args = [], options) => {
      if (command === 'git' && args.includes('commit')) {
        controller.abort()
        throw new Error('commit aborted')
      }
      if (command === 'git' && options?.signal?.aborted) throw new Error('aborted git call')
      return run(command, args, options)
    })
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root, controller.signal)({
        action: 'attach',
        id: 'WORK-1.2',
        file: source,
        name: 'board.png',
      }),
    ).rejects.toThrow(/git could not commit it in .*commit aborted/)

    expect(await readdir(folder)).toEqual(['old.png'])
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('keeps the commit when the caller aborts after it moved HEAD', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    const source = await fileWith('Board.\n')
    const controller = new AbortController()
    const run = runner(attachmentService)
    vi.mocked(exec).mockImplementation(async (command, args = [], options) => {
      if (options?.signal?.aborted) throw new Error('aborted git call')
      const result = await run(command, args, options)
      if (command === 'git' && args.includes('commit')) {
        controller.abort()
        throw new Error('commit aborted after hook')
      }
      return result
    })

    const { text } = await tool(root, controller.signal)({
      action: 'attach',
      id: 'WORK-1.2',
      file: source,
      name: 'board.png',
    })

    expect(text).toBe(
      `Ledger: attach WORK-1.2 - board.png in ${dir}; committed ${await shortHead(root)} in ${root} on main.\n` +
        'Link: ../assets/WORK-1.2/board.png',
    )
    expect(await readFile(join(dir, 'assets', 'WORK-1.2', 'board.png'), 'utf8')).toBe('Board.\n')
    expect(await status(root)).toBe('')
  })

  it('keeps the permissions of a file that a failed detach puts back', async () => {
    const { root, folder } = await assetLedger({ 'board.png': 'Old.\n' })
    await chmod(join(folder, 'board.png'), 0o755)
    await git(root, 'add', '--', `${LEDGER}/assets/work-1.2/board.png`)
    await git(root, 'commit', '--quiet', '-m', 'Executable')
    await refuseCommit(root)
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    await expect(
      tool(root)({ action: 'detach', id: 'WORK-1.2', name: 'board.png' }),
    ).rejects.toThrow(/Hook refused the commit/)

    const restored = await stat(join(folder, 'board.png'))
    expect(restored.mode & 0o777).toBe(0o755)
    expect(await readFile(join(folder, 'board.png'), 'utf8')).toBe('Old.\n')
    expect(await status(root)).toBe('')
  })

  it('keeps the folders that it did not make when an attach cannot commit', async () => {
    // A folder that exists before the attach stays, even when it is empty.
    const first = await assetLedger({})
    await refuseCommit(first.root)
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    await expect(
      tool(first.root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow(/Hook refused the commit/)
    expect(await readdir(first.folder)).toEqual([])

    // An assets folder that exists before the attach stays when the attach fails.
    const root = await repository()
    const dir = await ledgerIn(root)
    await mkdir(join(dir, 'assets'))
    await refuseCommit(root)

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow(/Hook refused the commit/)
    expect(await readdir(join(dir, 'assets'))).toEqual([])
    expect(await status(root)).toBe('')
  })

  it('reports a write that the folder refuses and changes nothing', async () => {
    const { root, folder } = await assetLedger({ 'old.png': 'Old.\n' })
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()
    await chmod(folder, 0o555)
    try {
      await expect(
        tool(root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
      ).rejects.toThrow(/EACCES/)
    } finally {
      await chmod(folder, 0o755)
    }

    expect(await readdir(folder)).toEqual(['old.png'])
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('refuses a literal wildcard name only against its own path', async () => {
    const { root, folder } = await assetLedger()
    const pending = join(folder, 'shot1.png')
    await writeFile(pending, 'Pending.\n')
    const source = await fileWith('Wild.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    const { text } = await tool(root)({
      action: 'attach',
      id: 'WORK-1.2',
      file: source,
      name: 'shot[1].png',
    })

    expect(await readFile(join(folder, 'shot[1].png'), 'utf8')).toBe('Wild.\n')
    expect(await readFile(pending, 'utf8')).toBe('Pending.\n')
    expect(await git(root, 'show', '--name-only', '--pretty=format:', 'HEAD')).toBe(
      `${LEDGER}/assets/work-1.2/shot[1].png\n`,
    )
    expect(await status(root)).toContain('shot1.png')
    expect(text).toContain('Link: ../assets/work-1.2/shot%5B1%5D.png')
  })

  it('reports a missing CLI instead of a missing task', async () => {
    const root = await repository()
    await ledgerIn(root)
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(
      runner(() => {
        throw Object.assign(new Error('spawn backlog ENOENT'), { code: 'ENOENT' })
      }),
    )

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-9', file: source, name: 'board.png' }),
    ).rejects.toThrow('Backlog CLI not found. Install Backlog.md on the Ultimate host.')
  })

  it('refuses a replace with the same bytes and changes nothing', async () => {
    const { root, folder } = await assetLedger({ 'board.png': 'Same.\n' })
    const source = await fileWith('Same.\n', 'other.png')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'replace', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow('The file assets/work-1.2/board.png already holds the same bytes.')

    expect(await readFile(join(folder, 'board.png'), 'utf8')).toBe('Same.\n')
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('refuses to change a file that has an uncommitted change', async () => {
    const { root, folder } = await assetLedger({ 'board.png': 'Old.\n' })
    await writeFile(join(folder, 'board.png'), 'Pending.\n')
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const call = tool(root)
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      call({ action: 'replace', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow('The file assets/work-1.2/board.png has uncommitted changes.')
    await expect(call({ action: 'detach', id: 'WORK-1.2', name: 'board.png' })).rejects.toThrow(
      'The file assets/work-1.2/board.png has uncommitted changes.',
    )

    expect(await readFile(join(folder, 'board.png'), 'utf8')).toBe('Pending.\n')
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toContain('backlog/assets/work-1.2/board.png')
  })

  it('refuses to attach over a file that git reports as deleted but not committed', async () => {
    const { root, folder } = await assetLedger({ 'board.png': 'Old.\n' })
    await rm(join(folder, 'board.png'))
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow('The file assets/work-1.2/board.png has uncommitted changes.')

    await expect(readFile(join(folder, 'board.png'), 'utf8')).rejects.toThrow(/ENOENT/)
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toContain('D backlog/assets/work-1.2/board.png')
  })

  it('puts the file back when git cannot commit a replace', async () => {
    const { root, folder } = await assetLedger({ 'board.png': 'Old.\n' })
    await refuseCommit(root)
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'replace', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow(/git could not commit it in .*Hook refused the commit/)

    expect(await readFile(join(folder, 'board.png'), 'utf8')).toBe('Old.\n')
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('puts the file back when git cannot commit a detach', async () => {
    const { root, folder } = await assetLedger({ 'board.png': 'Old.\n' })
    await refuseCommit(root)
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'detach', id: 'WORK-1.2', name: 'board.png' }),
    ).rejects.toThrow(/git could not commit it in .*Hook refused the commit/)

    expect(await readFile(join(folder, 'board.png'), 'utf8')).toBe('Old.\n')
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('removes a new file and its folder when git cannot commit an attach', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    await refuseCommit(root)
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow(/git could not commit it in .*Hook refused the commit/)

    await expect(readdir(join(dir, 'assets'))).rejects.toThrow(/ENOENT/)
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('keeps an existing assets folder and its files when git cannot commit an attach', async () => {
    const { root, folder } = await assetLedger({ 'old.png': 'Old.\n' })
    await refuseCommit(root)
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow(/git could not commit it in .*Hook refused the commit/)

    expect(await readdir(folder)).toEqual(['old.png'])
    expect(await readFile(join(folder, 'old.png'), 'utf8')).toBe('Old.\n')
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('changes nothing when git does not see the attachment change', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    await writeFile(join(root, '.gitignore'), `${LEDGER}/assets/\n`)
    await git(root, 'add', '.gitignore')
    await git(root, 'commit', '--quiet', '-m', 'Ignore assets')
    const folder = join(dir, 'assets', 'work-1.2')
    await mkdir(folder, { recursive: true })
    await writeFile(join(folder, 'board.png'), 'Old.\n')
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const call = tool(root)
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    await expect(
      call({ action: 'attach', id: 'WORK-1.2', file: source, name: 'new.png' }),
    ).rejects.toThrow('The attachment produced no change to commit.')
    await expect(readFile(join(folder, 'new.png'), 'utf8')).rejects.toThrow(/ENOENT/)
    await expect(
      call({ action: 'replace', id: 'WORK-1.2', file: source, name: 'board.png' }),
    ).rejects.toThrow('The attachment produced no change to commit.')
    expect(await readFile(join(folder, 'board.png'), 'utf8')).toBe('Old.\n')
    await expect(call({ action: 'detach', id: 'WORK-1.2', name: 'board.png' })).rejects.toThrow(
      'The attachment produced no change to commit.',
    )
    expect(await readFile(join(folder, 'board.png'), 'utf8')).toBe('Old.\n')
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('refuses every attachment operation for an unknown task and for an archived task', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const call = tool(root)
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    for (const id of ['WORK-9', 'WORK-1.3']) {
      const message =
        id === 'WORK-9' ? 'Task WORK-9 is not in the ledger.' : 'Task WORK-1.3 is archived.'
      await expect(call({ action: 'attach', id, file: source, name: 'board.png' })).rejects.toThrow(
        message,
      )
      await expect(call({ action: 'detach', id, name: 'board.png' })).rejects.toThrow(message)
      await expect(
        call({ action: 'replace', id, file: source, name: 'board.png' }),
      ).rejects.toThrow(message)
    }

    await expect(readdir(join(dir, 'assets'))).rejects.toThrow(/ENOENT/)
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('reports a CLI failure that is not a missing task', async () => {
    const root = await repository()
    await ledgerIn(root)
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(
      runner((args) => {
        if (args[0] === 'task' && args[1] === 'view') throw new Error('The ledger is locked')
        throw new Error(`Unexpected CLI command: ${args.join(' ')}`)
      }),
    )

    await expect(
      tool(root)({ action: 'attach', id: 'WORK-9', file: source, name: 'board.png' }),
    ).rejects.toThrow(
      'The Backlog CLI could not run “backlog task view WORK-9 --json”. The ledger is locked',
    )
  })

  it('keeps the cause of a missing task on the error', async () => {
    const root = await repository()
    await ledgerIn(root)
    const source = await fileWith('New.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))

    const failure = await tool(root)({
      action: 'attach',
      id: 'WORK-9',
      file: source,
      name: 'board.png',
    }).then(
      () => undefined,
      (error: unknown) => error,
    )

    expect(failure).toMatchObject({ message: 'Task WORK-9 is not in the ledger.' })
    expect((failure as Error).cause).toMatchObject({
      message: expect.stringContaining('Task WORK-9 not found.'),
    })
  })

  it('refuses an attachment name with a path separator or ".." and writes nothing outside the ledger', async () => {
    const root = await repository()
    const dir = await ledgerIn(root)
    const outside = await temp()
    await writeFile(join(outside, 'keep.png'), 'Keep.\n')
    const source = await fileWith('Escape.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const call = tool(root)
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    for (const name of ['../keep.png', 'folder/board.png', 'folder\\board.png', '..', 'a..b', 'bad\0name.png']) {
      await expect(
        call({ action: 'attach', id: 'WORK-1.2', file: source, name }),
      ).rejects.toThrow('name must be one file name, without a path separator or ".."')
    }
    await expect(call({ action: 'detach', id: 'WORK-1.2', name: '../keep.png' })).rejects.toThrow(
      'name must be one file name, without a path separator or ".."',
    )
    await expect(
      call({ action: 'replace', id: 'WORK-1.2', file: source, name: '../keep.png' }),
    ).rejects.toThrow('name must be one file name, without a path separator or ".."')

    expect(await readdir(outside)).toEqual(['keep.png'])
    expect(await readFile(join(outside, 'keep.png'), 'utf8')).toBe('Keep.\n')
    await expect(readdir(join(dir, 'assets'))).rejects.toThrow(/ENOENT/)
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
    expect(await status(root)).toBe('')
  })

  it('names attach, detach and replace with their fields in the tool help', () => {
    const registration = backlogTool({
      projectRoot: '/project',
      projectSettings: async () => ({}),
      resource: resources(),
    })

    expect(registration.description).toContain('attach {id, file, name?}')
    expect(registration.description).toContain('detach {id, name}')
    expect(registration.description).toContain('replace {id, file, name?}')
    const { properties } = registration.parameters as {
      properties: Record<string, { enum?: string[]; description?: string }>
    }
    expect(properties.action.enum).toEqual(
      expect.arrayContaining(['attach', 'detach', 'replace']),
    )
    expect(Object.keys(properties)).toEqual(expect.arrayContaining(['id', 'file', 'name']))
    expect(properties.id.description).toContain('attach')
    expect(properties.file.description).toContain('attach')
    expect(properties.file.description).toContain('replace')
    expect(properties.name.description).toContain('detach')
  })

  it('needs file for attach and replace, and name for detach', async () => {
    const root = await repository()
    await ledgerIn(root)
    const source = await fileWith('Board.\n')
    vi.mocked(exec).mockImplementation(runner(attachmentService))
    const call = tool(root)

    await expect(call({ action: 'attach', id: 'WORK-1.2' })).rejects.toThrow(
      'file is a non-empty text value',
    )
    await expect(call({ action: 'replace', id: 'WORK-1.2' })).rejects.toThrow(
      'file is a non-empty text value',
    )
    await expect(call({ action: 'detach', id: 'WORK-1.2' })).rejects.toThrow(
      'name is a non-empty text value',
    )
    await expect(
      call({ action: 'attach', id: 'WORK-1.2', file: join(root, 'missing.png') }),
    ).rejects.toThrow(`The attachment source ${join(root, 'missing.png')} is not a file.`)
    await expect(
      call({ action: 'attach', id: 'WORK-1.2', file: source, name: '' }),
    ).rejects.toThrow('name is a non-empty text value')
    await expect(
      call({ action: 'attach', id: 'WORK-1.2', file: source, name: '.' }),
    ).rejects.toThrow('name must be one file name, without a path separator or ".."')
    await expect(call({ action: 'attach', id: 'WORK-1.2', file: '' })).rejects.toThrow(
      'file is a non-empty text value',
    )
    // A default name from the source is held to the same rule as a given name.
    const dotted = await fileWith('Dots.\n', 'bad..name.png')
    await expect(call({ action: 'attach', id: 'WORK-1.2', file: dotted })).rejects.toThrow(
      'name must be one file name, without a path separator or ".."',
    )
  })
})

/** A ledger with one committed task whose status is the task file's text. */
async function statusTask(state: string) {
  const root = await repository()
  const dir = await ledgerIn(root)
  const file = join(dir, 'tasks', 'work-2.md')
  await writeFile(file, state)
  await git(root, 'add', '--', file)
  await git(root, 'commit', '-q', '-m', `Task ${state}`)
  return { root, dir, file }
}

/** A scripted CLI over the task whose status is the task file's text; `view` overrides or marks a task missing. */
function statusScript(
  root: string,
  file: string,
  view: (id: string) => Record<string, unknown> | 'missing' | undefined = () => undefined,
): Script {
  return async (args) => {
    if (args[0] === 'task' && args[1] === 'view') {
      const id = args[2].toUpperCase()
      const task = view(id) ?? {
        id,
        status: await readFile(file, 'utf8'),
        path: relative(root, file),
        archived: false,
      }
      if (task === 'missing') throw new Error(`Task ${id} not found.`)
      return JSON.stringify({ kind: 'task-view', task })
    }
    if (args[0] === 'task' && args[1] === 'edit') {
      const at = args.indexOf('-s')
      if (at < 0) throw new Error(`Expected a status edit: ${args.join(' ')}`)
      await writeFile(file, args[at + 1])
      return `Updated task ${args[2]}`
    }
    throw new Error(`Unexpected CLI command: ${args.join(' ')}`)
  }
}

/** The `implement` tool and the `ledger_task` section for calling conversation 7, over in-memory branch settings. */
function implementFixture(root: string, docs: Map<number, Record<string, unknown>>) {
  const host = {
    projectRoot: root,
    projectSettings: async (): Promise<{ backlog: { root: string } }> => ({
      backlog: { root: LEDGER },
    }),
    resource: resources(),
    harness: () => ({ snapshot: async (_document: unknown, id: number) => docs.get(id) }),
    want: () => undefined,
    onOpen: vi.fn<ExtensionHost['onOpen']>(),
    onClose: vi.fn<ExtensionHost['onClose']>(),
    react: vi.fn<ExtensionHost['react']>(),
    notice: vi.fn<ExtensionHost['notice']>(),
  }
  const registration = backlogTool(host)
  const conversationId = 7
  const call = async (args: Parameters<typeof registration.execute>[0]) => {
    const api = {
      conversationId,
      commit: async (change: (tx: unknown) => unknown) =>
        change({ doc: async (_document: unknown, id: number) => docs.get(id) }),
    }
    const result = await registration.execute(
      args,
      api as unknown as ToolExecutionApi,
      { abortSignal: new AbortController().signal } as unknown as Context,
    )
    const output = result.output?.[0]
    return { text: output && 'text' in output ? output.text : '' }
  }
  const section = backlogExtension(host as unknown as ExtensionHost).sections!.find(
    (candidate) => candidate.key === 'ledger_task',
  )!
  const ledgerSection = (id: number) =>
    section.render({ conversationId: id } as never, BACKGROUND_CONTEXT)
  return { call, ledgerSection }
}

describe('Backlog implement action', () => {
  it('moves a task in To refine straight to In progress and commits it', async () => {
    const { root, dir, file } = await statusTask('To refine')
    const script = vi.fn<Script>(statusScript(root, file))
    vi.mocked(exec).mockImplementation(runner(script))
    const docs = new Map([[7, { task: { id: 'WORK-2', kind: 'refinement' } }]])
    const { call } = implementFixture(root, docs)

    await call({ action: 'implement', id: 'WORK-2' })

    expect(await readFile(file, 'utf8')).toBe('In progress')
    expect(await subject(root)).toBe('Ledger: edit WORK-2 - status In progress')
    expect(script).toHaveBeenCalledWith(['task', 'edit', 'WORK-2', '-s', 'In progress'], dir)
  })

  it('changes the branch kind of the calling conversation to implementation', async () => {
    const { root, file } = await statusTask('To refine')
    vi.mocked(exec).mockImplementation(runner(statusScript(root, file)))
    const docs = new Map([[7, { task: { id: 'WORK-2', kind: 'refinement' } }]])
    const { call } = implementFixture(root, docs)

    await call({ action: 'implement', id: 'WORK-2' })

    expect(docs.get(7)).toEqual({ task: { id: 'WORK-2', kind: 'implementation' } })
  })

  it('fails for an archived, unknown or wrong-status task and leaves the branch kind as it was', async () => {
    const { root, file } = await statusTask('Done')
    const script = vi.fn<Script>(
      statusScript(root, file, (id) =>
        id === 'WORK-1.3'
          ? { id, status: 'To refine', path: relative(root, file), archived: true }
          : id === 'WORK-9'
            ? 'missing'
            : undefined,
      ),
    )
    vi.mocked(exec).mockImplementation(runner(script))
    const docs = new Map([[7, { task: { id: 'WORK-2', kind: 'refinement' } }]])
    const { call } = implementFixture(root, docs)
    const before = await shortHead(root)

    await expect(call({ action: 'implement', id: 'WORK-1.3' })).rejects.toThrow(
      'Task WORK-1.3 is archived.',
    )
    await expect(call({ action: 'implement', id: 'WORK-9' })).rejects.toThrow(
      /Task WORK-9 not found/,
    )
    await expect(call({ action: 'implement', id: 'WORK-2' })).rejects.toThrow(
      'Expected To refine or To implement, but the task has status Done.',
    )

    expect(docs.get(7)).toEqual({ task: { id: 'WORK-2', kind: 'refinement' } })
    expect(await shortHead(root)).toBe(before)
    expect(await status(root)).toBe('')
  })

  it('refuses a task file with an uncommitted change without changing the branch kind', async () => {
    const { root, file } = await statusTask('To implement')
    await writeFile(file, 'Pending.\n')
    vi.mocked(exec).mockImplementation(
      runner(
        statusScript(root, file, () => ({
          id: 'WORK-2',
          status: 'To implement',
          path: relative(root, file),
          archived: false,
        })),
      ),
    )
    const docs = new Map([[7, { task: { id: 'WORK-2', kind: 'refinement' } }]])
    const { call } = implementFixture(root, docs)
    const before = await shortHead(root)

    await expect(call({ action: 'implement', id: 'WORK-2' })).rejects.toThrow(
      'The task file has uncommitted changes.',
    )

    expect(docs.get(7)).toEqual({ task: { id: 'WORK-2', kind: 'refinement' } })
    expect(await shortHead(root)).toBe(before)
    expect(await status(root)).toContain('backlog/tasks/work-2.md')
  })

  it('gives the implementation guidance in the ledger_task section after the action', async () => {
    const { root, file } = await statusTask('To refine')
    vi.mocked(exec).mockImplementation(runner(statusScript(root, file)))
    const docs = new Map([[7, { task: { id: 'WORK-2', kind: 'refinement' } }]])
    const { call, ledgerSection } = implementFixture(root, docs)

    expect(await ledgerSection(7)).toBe(
      'Ledger task: WORK-2 (refinement). Use the `refine-task` skill. Do not write code.',
    )
    await call({ action: 'implement', id: 'WORK-2' })
    const text = await ledgerSection(7)
    expect(text).toBe(
      "Ledger task: WORK-2 (implementation). Read the approved task with `ultimate.action('backlog', 'task', 'WORK-2')` before work starts.",
    )
    expect(text).not.toContain('Do not write code')
  })

  it('writes no second commit for a task already In progress and still sets the kind', async () => {
    const { root, file } = await statusTask('In progress')
    const script = vi.fn<Script>(statusScript(root, file))
    vi.mocked(exec).mockImplementation(runner(script))
    const docs = new Map([[7, { task: { id: 'WORK-2', kind: 'refinement' } }]])
    const { call } = implementFixture(root, docs)
    const before = (await git(root, 'rev-list', '--count', 'HEAD')).trim()

    await call({ action: 'implement', id: 'WORK-2' })

    expect((await git(root, 'rev-list', '--count', 'HEAD')).trim()).toBe(before)
    expect(await status(root)).toBe('')
    expect(docs.get(7)).toEqual({ task: { id: 'WORK-2', kind: 'implementation' } })
    expect(script.mock.calls.every(([args]) => args[1] !== 'edit')).toBe(true)
  })
})

async function branchLedger(onView?: (cwd: string) => Promise<void>) {
  const root = await repository()
  const ledger = await ledgerIn(root)
  const id = 'WORK-2'
  const file = join(ledger, 'tasks', 'work-2.md')
  const setStatus = (next: string) => writeFile(file, next)
  const readStatus = () => readFile(file, 'utf8')
  await setStatus('To implement')
  await git(root, 'add', '--', file)
  await git(root, 'commit', '-qm', 'Implementation task')
  const head = () => shortHead(root)
  const edit = vi.fn<Script>(async (args) => {
    expect(args).toEqual(['task', 'edit', id, '-s', 'In progress'])
    await setStatus('In progress')
    return `Updated task ${id}`
  })
  vi.mocked(exec).mockImplementation(
    runner(async (args, cwd) => {
      if (args[1] === 'view' && args[2].toUpperCase() === id) {
        await onView?.(cwd)
        return JSON.stringify({
          kind: 'task-view',
          task: { id, status: await readStatus(), path: relative(root, file), archived: false },
        })
      }
      return edit(args, cwd)
    }),
  )
  const unregister = vi.fn<() => void>()
  const register = vi.fn<(entry: BranchSetting) => () => void>(() => unregister)
  const notice = vi.fn<ExtensionHost['notice']>()
  const react = vi.fn<ExtensionHost['react']>()
  const onOpen = vi.fn<ExtensionHost['onOpen']>()
  const onClose = vi.fn<ExtensionHost['onClose']>()
  backlogExtension({
    ...hostFor(root),
    want: (token: unknown) => token === BranchSettings ? { register } : undefined,
    onOpen,
    onClose,
    react,
    notice,
  } as unknown as ExtensionHost)
  expect(register).not.toHaveBeenCalled()
  await onOpen.mock.calls[0][0]()
  const [setting] = register.mock.calls[0]
  const [, tokens, handler] = react.mock.calls[0]
  expect(tokens).toEqual([BranchStarted])
  return {
    id, root, head, edit, setStatus, readStatus, notice, unregister,
    close: () => onClose.mock.calls[0][0](),
    parse: (value: string) => setting.parse(value, BACKGROUND_CONTEXT),
    started: (branch: number) => handler({} as Tx, {
      id: branch,
      name: BranchStarted.name,
      kind: BranchStarted.kind,
      v: BranchStarted.version,
      at: '2026-01-01T00:00:00Z',
      data: { branch, settings: { task: { id, kind: 'implementation' } } },
    }),
  }
}

describe('Backlog task branch starts', () => {
  it('checks the task without a write and removes the setting on close', async () => {
    const ledger = await branchLedger()
    const before = await ledger.head()
    await expect(ledger.parse('--help')).rejects.toThrow('Expected a Backlog task ID')
    await expect(ledger.parse('work-2')).resolves.toEqual({ id: ledger.id, kind: 'implementation' })
    expect(await ledger.head()).toBe(before)
    expect(await status(ledger.root)).toBe('')
    expect(ledger.edit).not.toHaveBeenCalled()
    await ledger.close()
    expect(ledger.unregister).toHaveBeenCalledOnce()
  })

  it('reports a late status change without replacing it', async () => {
    const ledger = await branchLedger()
    await ledger.parse(ledger.id)
    await ledger.setStatus('Done')
    await git(ledger.root, 'commit', '-qam', 'Close the task')
    const before = await ledger.head()

    await ledger.started(41)

    expect(await ledger.readStatus()).toBe('Done')
    expect(await ledger.head()).toBe(before)
    expect(ledger.edit).not.toHaveBeenCalled()
    expect(ledger.notice).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/branch #41.*WORK-2.*status Done/),
    )
  })

  it('reports a write that changes nothing and makes no commit', async () => {
    const ledger = await branchLedger()
    ledger.edit.mockResolvedValue('Updated task WORK-2')
    const before = await ledger.head()

    await ledger.started(44)

    expect(await ledger.head()).toBe(before)
    expect(ledger.notice).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/branch #44.*WORK-2.*The task edit produced no change to commit/),
    )
  })

  it('writes nothing when the task is already in progress, even when the view leaves a file', async () => {
    const ledger = await branchLedger(async (cwd) => {
      await writeFile(join(cwd, 'tasks', 'side.md'), 'Side.\n')
    })
    await ledger.setStatus('In progress')
    await git(ledger.root, 'commit', '-qam', 'In progress')
    const before = await ledger.head()

    await ledger.started(46)

    expect(await ledger.head()).toBe(before)
    expect(await status(ledger.root)).toContain('side.md')
    expect(ledger.notice).not.toHaveBeenCalled()
  })

  it('commits only the task file when the CLI writes another ledger file', async () => {
    const ledger = await branchLedger()
    ledger.edit.mockImplementation(async (_args, cwd) => {
      await ledger.setStatus('In progress')
      await writeFile(join(cwd, 'tasks', 'work-9.md'), 'Other.\n')
      return 'Updated task WORK-2'
    })

    await ledger.started(45)

    expect(await ledger.readStatus()).toBe('In progress')
    expect(await git(ledger.root, 'show', '--name-only', '--pretty=format:', 'HEAD')).toBe(
      'backlog/tasks/work-2.md\n',
    )
    expect(await status(ledger.root)).toContain('work-9.md')
  })

  it('does not commit files under a folder at the task path', async () => {
    const ledger = await branchLedger()
    ledger.edit.mockImplementation(async (_args, cwd) => {
      const task = join(cwd, 'tasks', 'work-2.md')
      await rm(task)
      await mkdir(join(task, 'inner'), { recursive: true })
      await writeFile(join(task, 'inner', 'sneaky.md'), 'Sneaky.\n')
      return 'Updated task WORK-2'
    })
    const before = await ledger.head()

    await ledger.started(47)

    expect(await ledger.head()).toBe(before)
    expect(ledger.notice).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/branch #47.*WORK-2.*The task edit produced no change to commit/),
    )
    expect(await git(ledger.root, 'ls-files', '--', 'backlog/tasks/work-2.md/inner')).toBe('')
    expect(
      await readFile(join(ledger.root, 'backlog', 'tasks', 'work-2.md', 'inner', 'sneaky.md'), 'utf8'),
    ).toBe('Sneaky.\n')
  })

  it('reports a failed write, processes the next event, and makes no commit on replay', async () => {
    const ledger = await branchLedger()
    ledger.edit.mockRejectedValueOnce(new Error('Cannot write the task'))
    const before = await ledger.head()

    await ledger.started(42)
    expect(ledger.edit).toHaveBeenCalledOnce()
    expect(await ledger.head()).toBe(before)
    expect(ledger.notice).toHaveBeenCalledExactlyOnceWith(
      'Backlog: branch #42 could not move task WORK-2 to In progress: The Backlog CLI could not run “backlog task edit WORK-2 -s In progress”. Cannot write the task',
    )

    await ledger.started(43)
    const committed = await ledger.head()
    expect(committed).not.toBe(before)
    expect(await ledger.readStatus()).toBe('In progress')

    await ledger.started(43)
    expect(await ledger.head()).toBe(committed)
    expect(ledger.edit).toHaveBeenCalledTimes(2)
    expect(ledger.notice).toHaveBeenCalledOnce()
  })
})

describe('Backlog board writes', () => {
  it('starts a task with the type, status and milestone the board asked for, and reports its ID', async () => {
    const root = await repository()
    await ledgerIn(root)
    const ctx = actionContext(hostFor(root), runner(boardWrites))

    const result = await wrote(
      actions.createTask(
        {
          title: 'A new task',
          description: 'Why it exists',
          type: 'epic',
          status: 'In Progress',
          milestone: 'm-0',
        },
        ctx,
      ),
    )

    expect(result).toEqual({
      ledger: join(root, LEDGER),
      subject: 'Ledger: create WORK-2',
      checkout: root,
      branch: 'main',
      commit: await shortHead(root),
      // The surface opens the task it just created from the ID the CLI printed.
      task: 'WORK-2',
    })
    expect(await subject(root)).toBe('Ledger: create WORK-2')
    expect(await git(root, 'show', '--name-only', '--pretty=format:', 'HEAD')).toBe(
      `${LEDGER}/tasks/work-2 - A-new-task.md\n`,
    )
    expect(await status(root)).toBe('')
  })

  it('archives a task in one commit that holds both the removal and the archived copy', async () => {
    const root = await repository()
    await ledgerIn(root)
    const ctx = actionContext(hostFor(root), runner(boardWrites))

    const result = await wrote(actions.archiveTask({ id: 'WORK-1.2' }, ctx))

    expect(result.subject).toBe('Ledger: archive WORK-1.2')
    expect(result.commit).toBe(await shortHead(root))
    expect('task' in result).toBe(false)
    expect(await subject(root)).toBe('Ledger: archive WORK-1.2')
    // git reads the move as a rename unless it is told not to: the commit holds the removal and the copy.
    const committed = await git(root, 'show', '--name-status', '--no-renames', '--pretty=format:', 'HEAD')
    expect(committed.trim().split('\n').toSorted()).toEqual(
      [`A\t${LEDGER}/archive/tasks/${TASK}`, `D\t${LEDGER}/tasks/${TASK}`].toSorted(),
    )
    expect(await status(root)).toBe('')
  })

  it('changes a task status in one commit that holds only the task file', async () => {
    const root = await repository()
    await ledgerIn(root)
    const ctx = actionContext(hostFor(root), runner(boardWrites))

    const result = await wrote(actions.editTask({ id: 'WORK-1.2', status: 'Done' }, ctx))

    expect(result.subject).toBe('Ledger: edit WORK-1.2 - status Done')
    expect(result.commit).toBe(await shortHead(root))
    expect('task' in result).toBe(false)
    expect(await subject(root)).toBe('Ledger: edit WORK-1.2 - status Done')
    expect(await git(root, 'show', '--name-only', '--pretty=format:', 'HEAD')).toBe(
      `${LEDGER}/tasks/${TASK}\n`,
    )
    expect(await readFile(join(root, LEDGER, 'tasks', TASK), 'utf8')).toBe(
      'The task.\ntask edit WORK-1.2 -s Done\n',
    )
    expect(await status(root)).toBe('')
  })

  it('sets a task milestone in one commit that holds only the task file', async () => {
    const root = await repository()
    await ledgerIn(root)
    const ctx = actionContext(hostFor(root), runner(boardWrites))

    const result = await wrote(actions.editTask({ id: 'WORK-1.2', milestone: 'm-0' }, ctx))

    expect(result.subject).toBe('Ledger: edit WORK-1.2 - milestone')
    expect(result.commit).toBe(await shortHead(root))
    expect(await subject(root)).toBe('Ledger: edit WORK-1.2 - milestone')
    expect(await git(root, 'show', '--name-only', '--pretty=format:', 'HEAD')).toBe(
      `${LEDGER}/tasks/${TASK}\n`,
    )
    expect(await readFile(join(root, LEDGER, 'tasks', TASK), 'utf8')).toBe(
      'The task.\ntask edit WORK-1.2 -m m-0\n',
    )
    expect(await status(root)).toBe('')
  })

  it('clears a task milestone with --clear-milestone in one commit that holds only the task file', async () => {
    const root = await repository()
    await ledgerIn(root)
    const ctx = actionContext(hostFor(root), runner(boardWrites))

    const result = await wrote(actions.editTask({ id: 'WORK-1.2', milestone: null }, ctx))

    expect(result.subject).toBe('Ledger: edit WORK-1.2 - milestone')
    expect(result.commit).toBe(await shortHead(root))
    expect(await subject(root)).toBe('Ledger: edit WORK-1.2 - milestone')
    expect(await git(root, 'show', '--name-only', '--pretty=format:', 'HEAD')).toBe(
      `${LEDGER}/tasks/${TASK}\n`,
    )
    expect(await readFile(join(root, LEDGER, 'tasks', TASK), 'utf8')).toBe(
      'The task.\ntask edit WORK-1.2 --clear-milestone\n',
    )
    expect(await status(root)).toBe('')
  })

  it('starts a milestone, then removes it with keep and leaves its tasks naming it', async () => {
    const root = await repository()
    await ledgerIn(root)
    const ctx = actionContext(hostFor(root), runner(boardWrites))

    const added = await wrote(actions.addMilestone({ title: 'Release 2' }, ctx))
    expect(added.subject).toBe('Ledger: add milestone Release 2')
    expect(await subject(root)).toBe('Ledger: add milestone Release 2')
    expect(await readFile(join(root, LEDGER, 'milestones', 'm-3 - Release-2.md'), 'utf8')).toBe(
      '# Release 2\n',
    )

    const removed = await wrote(actions.removeMilestone({ milestone: 'Release 2' }, ctx))
    expect(removed.subject).toBe('Ledger: remove milestone Release 2')
    expect(await subject(root)).toBe('Ledger: remove milestone Release 2')
    await expect(
      readFile(join(root, LEDGER, 'milestones', 'm-3 - Release-2.md'), 'utf8'),
    ).rejects.toThrow(/ENOENT/)
    // `--task-handling keep`: the script matches the whole command line, and the task is untouched.
    expect(await readFile(join(root, LEDGER, 'tasks', TASK), 'utf8')).toBe('The task.\n')
    expect(await status(root)).toBe('')
  })

  it('gives two overlapping writes their own paths, subject and commit', async () => {
    const root = await repository()
    await ledgerIn(root)
    const ctx = actionContext(hostFor(root), runner(boardWrites))

    // Both writes start in the same tick, as a board click and an agent tool call do. Neither may see the other's
    // paths, and each must commit what it wrote under its own subject.
    const [created, archived] = await Promise.all([
      wrote(
        actions.createTask(
          {
            title: 'A new task',
            description: 'Why it exists',
            status: 'In Progress',
            milestone: 'm-0',
          },
          ctx,
        ),
      ),
      wrote(actions.archiveTask({ id: 'WORK-1.2' }, ctx)),
    ])

    expect(created.subject).toBe('Ledger: create WORK-2')
    expect(archived.subject).toBe('Ledger: archive WORK-1.2')
    expect(created.commit).toBeTruthy()
    expect(archived.commit).toBeTruthy()
    expect(created.commit).not.toBe(archived.commit)
    expect((await git(root, 'log', '-2', '--pretty=%s')).trim().split('\n').toSorted()).toEqual([
      'Ledger: archive WORK-1.2',
      'Ledger: create WORK-2',
    ])
    // The two commits hold one write's paths each, and nothing of the other.
    const changed = await Promise.all(
      ['HEAD', 'HEAD~1'].map(async (rev) =>
        (await git(root, 'show', '--name-status', '--no-renames', '--pretty=format:', rev))
          .trim()
          .split('\n')
          .toSorted(),
      ),
    )
    expect(changed).toEqual(
      expect.arrayContaining([
        [`A\t${LEDGER}/archive/tasks/${TASK}`, `D\t${LEDGER}/tasks/${TASK}`],
        [`A\t${LEDGER}/tasks/work-2 - A-new-task.md`],
      ]),
    )
    expect(await status(root)).toBe('')
  })

  it('rejects a board write without a usable argument', async () => {
    const root = await repository()
    await ledgerIn(root)
    const script = vi.fn<Script>(boardWrites)
    const ctx = actionContext(hostFor(root), runner(script))
    const head = (await git(root, 'rev-parse', 'HEAD')).trim()

    expect(() => actions.createTask({}, ctx)).toThrow('title is a non-empty text value')
    expect(() => actions.createTask({ title: '--help' }, ctx)).toThrow(
      'title must not start with "-"',
    )
    // Padding is dropped before the option guard, so a padded option never reaches the CLI.
    expect(() => actions.createTask({ title: ' --help' }, ctx)).toThrow(
      'title must not start with "-"',
    )
    expect(() => actions.addMilestone({ title: '\t--due-date' }, ctx)).toThrow(
      'title must not start with "-"',
    )
    // An action can be called with no arguments at all.
    expect(() => actions.createTask(null, ctx)).toThrow('title is a non-empty text value')
    expect(() => actions.createTask({ title: 'A task', status: ' -s' }, ctx)).toThrow(
      'status must not start with "-"',
    )
    expect(() => actions.createTask({ title: 'A task', type: ' --type' }, ctx)).toThrow(
      'type must not start with "-"',
    )
    expect(() => actions.archiveTask({ id: '../etc' }, ctx)).toThrow('Expected a Backlog task ID')
    expect(() => actions.addMilestone({}, ctx)).toThrow('title is a non-empty text value')
    expect(() => actions.removeMilestone({ milestone: ' ' }, ctx)).toThrow(
      'milestone is a non-empty text value',
    )
    expect(() => actions.editTask({ id: '../etc', status: 'Done' }, ctx)).toThrow(
      'Expected a Backlog task ID',
    )
    expect(() => actions.editTask({ id: 'WORK-1.2' }, ctx)).toThrow(
      'An edit needs a status or a milestone',
    )
    expect(() => actions.editTask({ id: 'WORK-1.2', status: 'Done', milestone: 'm-0' }, ctx)).toThrow(
      'An edit takes a status or a milestone, not both',
    )
    expect(() => actions.editTask({ id: 'WORK-1.2', status: ' -s' }, ctx)).toThrow(
      'status must not start with "-"',
    )
    expect(() => actions.editTask({ id: 'WORK-1.2', milestone: ' -m' }, ctx)).toThrow(
      'milestone must not start with "-"',
    )
    // Every one of those was refused before the CLI ran.
    expect(script).not.toHaveBeenCalled()
    expect((await git(root, 'rev-parse', 'HEAD')).trim()).toBe(head)
  })
})

describe('Backlog workflow statuses', () => {
  const settings = (backlog: unknown) => ({
    projectSettings: async () => ({ backlog }) as Awaited<ReturnType<ExtensionHost['projectSettings']>>,
  })

  it('reads backlog.workflow and keeps the default for each unset or blank status', async () => {
    expect(await workflowOf(settings(undefined))).toEqual(DEFAULT_WORKFLOW)
    expect(DEFAULT_WORKFLOW).toEqual({
      refine: 'To refine',
      implement: 'To implement',
      inProgress: 'In progress',
    })
    expect(
      await workflowOf(settings({ workflow: { refine: 'Idea', implement: ' ', inProgress: 3 } })),
    ).toEqual({ refine: 'Idea', implement: 'To implement', inProgress: 'In progress' })
    expect(
      await workflowOf(
        settings({ workflow: { refine: 'Idea', implement: 'Ready', inProgress: 'Doing' } }),
      ),
    ).toEqual({ refine: 'Idea', implement: 'Ready', inProgress: 'Doing' })
  })
})

describe('Backlog landing audit', () => {
  const block = (data: unknown) => `Summary.\n\n\`\`\`json\n${JSON.stringify(data, null, 2)}\n\`\`\`\n`
  const clean = {
    decision: 'pass',
    evidence: [
      { criterion: 1, met: true, reason: 'Commit a1 ran the test.' },
      { criterion: 2, met: true, reason: 'Commit a2 ran the test.' },
    ],
    scope: { extra: [], unchanged: [] },
    accepted: [],
  }

  it('reads the last JSON block, and makes a missing or invalid block a technical error', () => {
    expect(parseAudit(`An example: \`\`\`json\n{}\n\`\`\`\n${block(clean)}`, [1, 2])).toEqual(clean)
    // No block, no JSON, the wrong shape: each throws, which the lander records as a technical error.
    expect(() => parseAudit('All criteria are met.', [1, 2])).toThrow('no fenced JSON block')
    expect(() => parseAudit('```json\n{ evidence: [] }\n```', [1, 2])).toThrow('not valid JSON')
    expect(() => parseAudit(block([]), [1, 2])).toThrow('must be an object')
    expect(() =>
      parseAudit(block({ ...clean, evidence: clean.evidence.slice(0, 1) }), [1, 2]),
    ).toThrow('no verdict for criteria 2')
    expect(() =>
      parseAudit(block({ ...clean, evidence: [...clean.evidence, clean.evidence[0]] }), [1, 2]),
    ).toThrow('more than once')
    expect(() => parseAudit(block({ ...clean, scope: { extra: [] } }), [1, 2])).toThrow(
      'scope.unchanged must be an array',
    )
    // With an override reason, an accepted finding names an unmet criterion or an extra file: a met criterion is not a
    // finding. Without one, the list is ignored, as the gate ignores it.
    const stray = block({ ...clean, accepted: [{ criterion: 1, reason: 'Fine.' }] })
    expect(() => parseAudit(stray, [1, 2], true)).toThrow(
      'accepted[0] must name an unmet criterion or an extra file',
    )
    expect(parseAudit(stray, [1, 2]).accepted).toEqual([])
  })

  it('keeps a row for a criterion that the task does not list, and still requires each task criterion', () => {
    // The ULT-108 case: the task lists criteria 1 and 2, and the audit adds the review criterion as 3.
    const review = { criterion: 3, met: false, reason: 'No review covers the tip.' }
    const added = { ...clean, decision: 'block', evidence: [...clean.evidence, review] }
    expect(parseAudit(block(added), [1, 2])).toEqual({
      ...added,
      evidence: [...clean.evidence, { ...review, added: true }],
    })
    expect(() =>
      parseAudit(block({ ...added, evidence: [clean.evidence[0], review] }), [1, 2]),
    ).toThrow('no verdict for criteria 2')
    for (const row of [
      { criterion: 0, met: false, reason: 'Zero.' },
      { criterion: 1.5, met: false, reason: 'A fraction.' },
      { criterion: '3', met: false, reason: 'A text.' },
    ])
      expect(() =>
        parseAudit(block({ ...added, evidence: [...clean.evidence, row] }), [1, 2]),
      ).toThrow('must be a positive whole number')
    expect(() =>
      parseAudit(block({ ...added, evidence: [...clean.evidence, { criterion: 3, met: false }] }), [1, 2]),
    ).toThrow('evidence[2].reason must be a nonblank string')
    expect(() =>
      parseAudit(block({ ...added, evidence: [...clean.evidence, { ...review, met: 'no' }] }), [1, 2]),
    ).toThrow('evidence[2].met must be true or false')
  })

  it('ignores fields that the verdict does not use', () => {
    const noisy = {
      ...clean,
      verdict: 'passed',
      notes: ['context'],
      evidence: clean.evidence.map((row) => ({ ...row, source: 'commit a1', confidence: 'high' })),
      scope: { ...clean.scope, checked: 12 },
    }
    expect(parseAudit(block(noisy), [1, 2])).toEqual(clean)
  })

  it('requires the decision, pass or block', () => {
    const { decision: _omitted, ...without } = clean
    expect(() => parseAudit(block(without), [1, 2])).toThrow('decision must be one of pass, block')
    expect(() => parseAudit(block({ ...clean, decision: 'passed' }), [1, 2])).toThrow(
      'decision must be one of pass, block',
    )
    expect(parseAudit(block({ ...clean, decision: 'block' }), [1, 2]).decision).toBe('block')
  })

  it('names an added unmet row as not in the task when decide gets the verdict directly', () => {
    // Without the parser: the base parser rejects the row before decide could see it.
    const verdict = {
      decision: 'block' as const,
      evidence: [
        ...clean.evidence,
        { criterion: 3, met: false, reason: 'No review covers the tip.', added: true as const },
      ],
      scope: { extra: [], unchanged: [] },
      accepted: [],
    }
    expect(decide(verdict).blocking).toEqual([
      { subject: 'Criterion 3 (not in the task)', reason: 'No review covers the tip.', fix: FIX.criterion },
    ])
  })

  it('blocks an unmet row that the task does not list, unless the override accepts it', () => {
    const review = { criterion: 3, met: false, reason: 'No review covers the tip.' }
    const blocked = decide(
      parseAudit(block({ ...clean, decision: 'block', evidence: [...clean.evidence, review] }), [1, 2]),
    )
    expect(blocked.blocking).toEqual([
      { subject: 'Criterion 3 (not in the task)', reason: 'No review covers the tip.', fix: FIX.criterion },
    ])
    expect(blockMessage('TASK-1', 41, blocked.blocking)).toContain(
      `- Criterion 3 (not in the task): No review covers the tip. Fix: ${FIX.criterion}`,
    )
    const accepted = {
      ...clean,
      evidence: [...clean.evidence, review],
      accepted: [{ criterion: 3, reason: 'The user waived the review.' }],
    }
    const passed = decide(parseAudit(block(accepted), [1, 2], true), 'No review: the user waived it.')
    expect(passed.blocking).toEqual([])
    expect(passed.passing).toEqual([
      {
        subject: 'Criterion 3 (not in the task)',
        reason: 'No review covers the tip.',
        accepted: 'The user waived the review.',
      },
    ])
  })

  it('blocks when the decision of the audit and the decision of the code disagree, even with an override', () => {
    const disagreement = (said: string, computed: string) => ({
      subject: 'Decision',
      reason: `The audit decided ${said}, but its findings give ${computed}.`,
      fix: FIX.decision,
    })
    // The agent says block, and no finding blocks: the gate blocks on the disagreement alone.
    expect(decide(parseAudit(block({ ...clean, decision: 'block' }), [1, 2])).blocking).toEqual([
      disagreement('block', 'pass'),
    ])
    // The agent says pass over an unmet criterion: the criterion and the disagreement both block.
    const unmet = {
      ...clean,
      evidence: [clean.evidence[0], { criterion: 2, met: false, reason: 'No source shows the check.' }],
    }
    expect(decide(parseAudit(block(unmet), [1, 2])).blocking).toEqual([
      { subject: 'Criterion 2', reason: 'No source shows the check.', fix: FIX.criterion },
      disagreement('pass', 'block'),
    ])
    // Without an override reason, an `accepted` entry counts for nothing: an agent that passes on it disagrees.
    const stray = { ...unmet, accepted: [{ criterion: 2, reason: 'Fine.' }] }
    expect(decide(parseAudit(block(stray), [1, 2])).blocking).toEqual([
      { subject: 'Criterion 2', reason: 'No source shows the check.', fix: FIX.criterion },
      disagreement('pass', 'block'),
    ])
    expect(blockMessage('TASK-1', 41, decide(parseAudit(block(stray), [1, 2])).blocking)).toContain(
      "- Decision: The audit decided pass, but its findings give block. Fix: none in the branch; the audit's answer disagrees with itself. Submit again.",
    )
    // An override reason accepts findings, not a disagreement.
    expect(
      decide(parseAudit(block({ ...clean, decision: 'block' }), [1, 2], true), 'Land it anyway.')
        .blocking,
    ).toEqual([disagreement('block', 'pass')])
  })

  it('keeps the closing summary when present without requiring it for the verdict', () => {
    const closingSummary = 'The export works. The tests passed.'
    expect(parseAudit(block({ ...clean, summary: ` ${closingSummary} ` }), [1, 2])).toEqual({
      ...clean,
      summary: closingSummary,
    })
    for (const absent of [undefined, '  ', 42]) {
      expect(parseAudit(block({ ...clean, summary: absent }), [1, 2])).toEqual(clean)
    }
  })

  const findings = {
    // The decision with the override reason, which accepts both findings.
    decision: 'pass',
    evidence: [
      { criterion: 1, met: true, reason: 'Commit a1 ran the test.' },
      { criterion: 2, met: false, reason: 'No source shows the check.' },
    ],
    scope: {
      extra: [{ file: 'src/extra.ts', reason: 'The Files list does not name it.' }],
      unchanged: ['docs/export.md'],
    },
    accepted: [
      { criterion: 2, reason: 'The check runs after the landing.' },
      { file: 'src/extra.ts', reason: 'The task notes add it.' },
    ],
  }

  it('blocks unmet criteria and extra files, and names each with the audit conversation', () => {
    const verdict = parseAudit(block({ ...findings, decision: 'block' }), [1, 2])
    // Without an override reason, an accepted finding still blocks; a listed file that did not change never blocks.
    const { blocking, passing } = decide(verdict)
    expect(blocking.map((finding) => finding.subject)).toEqual(['Criterion 2', 'src/extra.ts'])
    expect(passing).toEqual([
      {
        subject: 'docs/export.md',
        reason: 'In the Files list, but the submit does not change it.',
      },
    ])
    const message = blockMessage('TASK-1', 41, blocking)
    expect(message).toContain('Task audit #41 of TASK-1 blocked the submit')
    // Each blocking line ends with the fix for its kind of finding.
    expect(message.split('\n').slice(1)).toEqual([
      '- Criterion 2: No source shows the check. Fix: add the evidence that the criterion asks for, in a commit or the task notes. If it cannot be met before the landing, ask the user and record the decision in the task notes.',
      '- src/extra.ts: Not in the Files list: The Files list does not name it. Fix: if the file belongs to the change, ask the user to approve the scope change and record it in the task notes. If not, remove the change to the file.',
    ])
  })

  it('passes the findings the audit accepts for an override reason, with their reasons', () => {
    const { blocking, passing } = decide(parseAudit(block(findings), [1, 2], true), 'Approved.')
    expect(blocking).toEqual([])
    // A finding that passes needs no fix, so the findings note and the landing cards show none.
    expect(passing.filter((finding) => 'fix' in finding)).toEqual([])
    expect(passing.map((finding) => [finding.subject, finding.accepted])).toEqual([
      ['Criterion 2', 'The check runs after the landing.'],
      ['src/extra.ts', 'The task notes add it.'],
      ['docs/export.md', undefined],
    ])
    const note = noteText({ task: 'TASK-1', audit: 41, findings: passing })
    expect(note).toContain('Task audit #41 of TASK-1 passed with findings')
    expect(note).toContain('Accepted: The check runs after the landing.')
    // A line without a fix ends with its reason, or with the accepted reason.
    expect(note.split('\n').at(-1)).toBe(
      '- docs/export.md: In the Files list, but the submit does not change it.',
    )
  })

  it('blocks by code a task that is missing, archived or not in progress, and passes without a link', async () => {
    const task = (fields: Record<string, unknown>) => ({
      root: '/ledger',
      task: { ...detail, id: 'TASK-1', status: 'In progress', archived: false, ...fields },
    })
    /** An effect that a block by code must never reach: the gate would throw its own error. */
    const noEffect = () => {
      throw new Error('The gate ran an effect that a block by code must not reach')
    }
    const run = (
      link: { id: string; kind: string } | undefined,
      found: ReturnType<typeof task> | undefined,
      overrideReason?: string,
    ) =>
      auditGate({} as ExtensionHost, {
        link: async () => link,
        task: async () => found,
        workflow: async () => DEFAULT_WORKFLOW,
        // A block by code ends before any of these runs.
        workspace: noEffect,
        audit: noEffect,
        covered: noEffect,
        record: noEffect,
        findings: noEffect,
        keep: noEffect,
      })({
        submissionId: 's1',
        conversationId: 5,
        sourceEntry: 9,
        source: '/project',
        target: 'main',
        tip: 'abc',
        divergence: 'None',
        ...(overrideReason ? { overrideReason } : {}),
        signal: new AbortController().signal,
      })
    const implementation = { id: 'TASK-1', kind: 'implementation' }
    expect(await run(undefined, undefined)).toEqual({ result: 'passed' })
    expect(await run({ id: 'TASK-1', kind: 'refinement' }, undefined)).toEqual({
      result: 'passed',
    })
    expect(await run(implementation, undefined)).toEqual({
      result: 'blocked',
      message: 'Task TASK-1 is not in the ledger.',
    })
    expect(await run(implementation, task({ archived: true }))).toEqual({
      result: 'blocked',
      message: 'Task TASK-1 is archived.',
    })
    // The override reason is the agent's to read: the status check ignores it.
    expect(await run(implementation, task({ status: 'Done' }), 'It is done.')).toEqual({
      result: 'blocked',
      message: 'Task TASK-1 has status Done. The audit needs In progress.',
    })
  })
})

describe('Backlog task on a real branch start', () => {
  it('records the task it checked and emits it with the branch, through lineage', async () => {
    const root = await repository()
    const ledger = await ledgerIn(root)
    // The CLI is scripted: the task view is the one this ledger holds, and the edit moves it.
    const setStatus = (next: string) => writeFile(join(ledger, 'tasks', 'work-2.md'), next)
    await setStatus('To implement')
    await git(root, 'add', '--', join(ledger, 'tasks'))
    await git(root, 'commit', '-qm', 'Implementation task')
    vi.mocked(exec).mockImplementation(
      runner(async (args) => {
        if (args[1] === 'view')
          return JSON.stringify({
            kind: 'task-view',
            task: {
              id: 'WORK-2',
              status: await readFile(join(ledger, 'tasks', 'work-2.md'), 'utf8'),
              path: relative(root, join(ledger, 'tasks', 'work-2.md')),
              archived: false,
            },
          })
        if (args[1] === 'edit') {
          await setStatus('In progress')
          return 'Updated task WORK-2'
        }
        throw new Error(`Unexpected CLI command: ${args.join(' ')}`)
      }),
    )
    const home = await temp()
    await mkdir(join(root, '.ultimate'), { recursive: true })
    await writeFile(
      join(root, '.ultimate/settings.json'),
      JSON.stringify({
        // `web` needs a bundle and `update` the network: neither is a subject of this file.
        extensions: { disable: ['web', 'workspaces'] },
        summaryModel: 'unavailable/test',
        backlog: { root: 'backlog' },
      }),
    )
    const server = await extensionHarness(
      { ultimateRoot: resolve('.'), projectRoot: root, userHome: home, home: join(home, 'state') },
      (prepared) => prepared.faux!.setResponses([() => fauxAssistantMessage('ok')]),
    )
    servers.push(server)
    const events = eventHost(() => server.harness, 'backlog-start').eventLog
    const started = await server.extensions.invoke(
      'lineage',
      'startBranch',
      { text: 'Work on WORK-2', isolated: false, settings: { task: 'WORK-2' } },
      new AbortController().signal,
    )
    const id = (started as { id: number }).id
    // The branch holds what the setting's own parser returned for the task.
    expect(await server.harness.snapshot(BranchSettingsDoc, id as never, BACKGROUND_CONTEXT)).toEqual(
      { task: { id: 'WORK-2', kind: 'implementation' } },
    )
    expect(
      (await events.recent({ events: [BranchStarted], limit: 5 })).map((event) => event.data),
    ).toEqual([{ branch: id, settings: { task: { id: 'WORK-2', kind: 'implementation' } } }])
  })
})
