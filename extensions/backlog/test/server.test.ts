import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { temp } from '@ultimate/test/helpers.ts'
import { describe, expect, it, vi } from 'vitest'
import { actions } from '../server.ts'

const summary = {
  id: 'WORK-1.2',
  title: 'Open the board',
  status: 'Building',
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
  comments: ['Check at phone width.'],
  finalSummary: null,
  dependencies: ['WORK-1.1'],
  subtasks: [],
}

type Context = Parameters<(typeof actions)['board']>[1]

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
  const exec = vi.fn<Context['exec']>(async (command, args, options) => {
    expect(command).toBe('backlog')
    expect(options?.cwd).toBe(cwd)
    const output: Record<string, string> = {
      'task list --json': JSON.stringify({ kind: 'task-list', tasks: [summary] }),
      'config get statuses': 'Ready, Building, Done\n',
      'milestone list --show-completed --plain':
        'Active milestones (1):\n  m-2: First: read only (1/3 done)\n\nCompleted milestones (1):\n  m-1: Setup (2/2 done)\n',
      'task view WORK-1.2 --json': JSON.stringify({
        kind: 'task-view',
        task: { ...detail, path: 'ledger/private-path.md' },
      }),
    }
    const stdout = output[args.join(' ')]
    if (stdout === undefined) throw new Error(`Unexpected CLI command: ${args.join(' ')}`)
    return { stdout, stderr: '' }
  })
  const ctx: Context = {
    exec,
    signal: new AbortController().signal,
    host: {
      projectRoot,
      projectSettings: async (): ReturnType<Context['host']['projectSettings']> =>
        settings === 'default' ? {} : { backlog: { root: settings === 'absolute' ? cwd : folder } },
    },
  }
  return { ctx, exec, file }
}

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

  it('skips the CLI for an unchanged ledger and detects an in-place task edit', async () => {
    const { ctx, exec, file } = await fixture()
    const before = await actions.board(null, ctx)
    expect(await actions.board(null, ctx)).toEqual(before)
    expect(exec).toHaveBeenCalledTimes(3)
    await writeFile(file, 'task after edit')
    const after = await actions.board(null, ctx)
    expect(after).not.toEqual(before)
    expect(exec).toHaveBeenCalledTimes(6)
  })

  it('returns the selected subtask and no local source path', async () => {
    const { ctx, exec } = await fixture('absolute')
    expect(await actions.task('WORK-1.2', ctx)).toEqual({ state: 'ready', data: detail })
    expect(() => actions.task('--help', ctx)).toThrow('Expected a Backlog task ID')
    expect(exec).toHaveBeenCalledTimes(1)
  })

  it('distinguishes an empty ledger from a missing ledger, missing CLI, and CLI failure', async () => {
    const absent = await fixture('default', false)
    await expect(actions.board(null, absent.ctx)).resolves.toMatchObject({
      state: 'missing-ledger',
    })
    expect(absent.exec).not.toHaveBeenCalled()

    const { ctx, exec } = await fixture()
    exec.mockRejectedValue(Object.assign(new Error('spawn backlog ENOENT'), { code: 'ENOENT' }))
    await expect(actions.board(null, ctx)).resolves.toMatchObject({ state: 'missing-cli' })
    exec.mockRejectedValue(new Error('exit 1'))
    await expect(actions.board(null, ctx)).resolves.toMatchObject({ state: 'failed' })

    exec.mockImplementation(async (_command, [group]) => ({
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
