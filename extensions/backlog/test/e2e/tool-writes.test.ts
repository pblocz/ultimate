import { appendFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { Context } from '@earendil-works/chord/context'
import type { ToolExecutionApi } from '@earendil-works/pi-durable'
import { exec } from '@ultimate/lib/exec.ts'
import { temp } from '@ultimate/test/helpers.ts'
import { expect, it } from 'vitest'
import { backlogTool } from '../../server.ts'

async function ledger() {
  const cwd = await temp('ultimate-backlog-tool-')
  const git = async (...args: string[]) => (await exec('git', args, { cwd })).stdout.trim()
  const cli = async (...args: string[]) => (await exec('backlog', args, { cwd })).stdout
  await git('init', '-q')
  await git('config', 'user.name', 'Test')
  await git('config', 'user.email', 'test@example.com')
  await cli(
    'init',
    'Test',
    '--defaults',
    '--integration-mode',
    'none',
    '--auto-open-browser',
    'false',
    '--check-branches',
    'false',
  )
  await appendFile(join(cwd, 'backlog', 'config.yml'), '\ntypes: [task, epic]\n')
  await cli('milestone', 'add', 'Release')
  await cli('task', 'create', 'Collect the data', '-d', 'First description', '-l', 'original')
  await cli('task', 'create', 'First prerequisite')
  await cli('task', 'create', 'Second prerequisite')
  await cli('task', 'create', 'Child of first prerequisite', '-p', 'TASK-2')
  await git('add', '--', 'backlog')
  await git('commit', '-qm', 'Initial ledger')

  const resources = new Map<string, unknown>()
  const tool = backlogTool({
    projectRoot: cwd,
    projectSettings: async () => ({}),
    resource<T>(key: string, create: () => T) {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  })
  const call = (args: Parameters<typeof tool.execute>[0]) =>
    tool.execute(args, {} as ToolExecutionApi, {} as Context)
  const view = async (id: string) => JSON.parse(await cli('task', 'view', id, '--json')).task
  const status = () => git('status', '--porcelain')
  return { call, view, git, status, cwd }
}

it('creates an epic and edits metadata using the real CLI', async () => {
  const { call, view, status, cwd } = await ledger()
  await call({ action: 'create', title: 'Group the work', type: 'epic' })
  expect(await view('TASK-4')).toMatchObject({ type: 'epic' })

  const before = await view('TASK-1')
  const description = 'First line\nSecond line'
  await call({
    action: 'edit',
    id: 'TASK-1',
    title: 'Review the data',
    description,
    type: 'epic',
    priority: 'High',
    milestone: 'm-0',
  })
  const after = await view('TASK-1')
  expect(after).toMatchObject({
    title: 'Review the data',
    description,
    type: 'epic',
    priority: 'high',
    milestone: 'm-0',
  })
  expect(after.path).not.toBe(before.path)
  expect(
    (await readdir(join(cwd, 'backlog', 'tasks'))).filter((file) => /^task-1\b/i.test(file)),
  ).toEqual(['task-1 - Review-the-data.md'])
  expect(await status()).toBe('')
})

it('replaces labels and dependencies, and clears them when the lists are empty', async () => {
  const { call, view, status } = await ledger()
  for (const [labels, deps] of [
    [
      ['one', 'two'],
      ['TASK-2', 'TASK-3'],
    ],
    [['two'], ['TASK-3']],
    [[], []],
  ]) {
    await call({ action: 'edit', id: 'TASK-1', labels, deps })
    expect(await view('TASK-1')).toMatchObject({ labels, dependencies: deps })
  }
  expect(await status()).toBe('')
})

it('edits the parent without altering the ID, path, or other task data', async () => {
  const { call, view, git, status } = await ledger()
  const { parentTaskId: oldParent, ...before } = await view('TASK-1')
  expect(oldParent).toBeFalsy()
  await call({ action: 'edit', id: 'TASK-1', parent: 'task-2' })
  const { parentTaskId, ...after } = await view('TASK-1')
  expect(parentTaskId).toBe('TASK-2')
  expect(after.id).toBe('TASK-1')
  expect(after).toEqual(before)

  const head = await git('rev-parse', 'HEAD')
  await call({ action: 'edit', id: 'TASK-1', title: 'Renamed child', parent: 'TASK-3' })
  const renamed = await view('TASK-1')
  expect(renamed).toMatchObject({ title: 'Renamed child', parentTaskId: 'TASK-3' })
  expect(renamed.path).not.toBe(after.path)
  expect(await git('rev-parse', 'HEAD^')).toBe(head)
  expect(await git('log', '-1', '--pretty=%s')).toBe('Ledger: edit TASK-1 - title, parent TASK-3')
  expect(await status()).toBe('')
})

it('rejects missing parents, self-parent edits, and indirect cycles before it edits any field', async () => {
  const { call, git, status } = await ledger()
  const head = await git('rev-parse', 'HEAD')
  for (const [parent, message] of [
    ['TASK-99', /TASK-99/],
    ['task-2', /circular parent chain/],
    ['TASK-2.1', /circular parent chain/],
  ] as const) {
    await expect(
      call({ action: 'edit', id: 'TASK-2', title: 'Must not change', parent }),
    ).rejects.toThrow(message)
    expect(await status()).toBe('')
    expect(await git('rev-parse', 'HEAD')).toBe(head)
  }
})
