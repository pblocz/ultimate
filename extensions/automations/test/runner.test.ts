/** The runner's exit code bookkeeping, over a fake process group: a real shell would spawn a process. */
import { EventEmitter } from 'node:events'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterEach, expect, it, vi } from 'vitest'
import type { Group } from '@ultimate/lib/process-group.ts'
import { groupAlive, spawnGroup, stopGroup } from '@ultimate/lib/process-group.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { temp } from '@ultimate/test/helpers.ts'
import { runFolder, startCommand } from '../runner.ts'
import type { RunPatch } from '../types.ts'

vi.mock('@ultimate/lib/process-group.ts', () => ({
  spawnGroup: vi.fn<typeof spawnGroup>(),
  stopGroup: vi.fn<typeof stopGroup>(),
  groupAlive: vi.fn<typeof groupAlive>(() => false),
}))

afterEach(() => {
  vi.resetAllMocks()
})

/** A run's `exit` file, or undefined while it is not there. */
async function exitOf(path: string) {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}

/**
 * Start one command over a fake process group that stands in for the wrapper shell: it writes `writes` to the run's
 * `exit` file before the shell ends with `code`, or ends the spawn with an error when `code` is null.
 */
async function started(options: { writes?: string; code: number | null }) {
  const root = await temp('ultimate-automations-runner-')
  const host = {
    userHome: join(root, 'user'),
    home: join(root, 'home'),
    resource: (_key: string, create: () => unknown) => create(),
  } as unknown as ExtensionHost
  const automation = { id: 'A1' }
  const run = { id: 'r1' }
  const exitPath = join(runFolder(host, automation.id, run.id), 'exit')
  const child = Object.assign(new EventEmitter(), {
    pid: undefined as number | undefined,
    stdout: new PassThrough(),
    stderr: new PassThrough(),
  })
  const group: Group = {
    child: child as unknown as Group['child'],
    ended: Promise.resolve(true),
    closed: Promise.resolve(),
  }
  const settled = Promise.withResolvers<RunPatch>()
  vi.mocked(spawnGroup).mockImplementation(() => {
    queueMicrotask(() => {
      void (async () => {
        if (options.writes !== undefined) await writeFile(exitPath, options.writes)
        if (options.code === null) child.emit('error', new Error('spawn failed'))
        else child.emit('exit', options.code, null)
      })().catch(settled.reject)
    })
    return group
  })
  await startCommand(host, { automation, run, command: 'the command' }, async (patch) => {
    settled.resolve(patch)
  })
  return { patch: await settled.promise, exit: () => exitOf(exitPath) }
}

it('keeps the code the wrapper wrote when the shell itself ends with 0', async () => {
  const { patch, exit } = await started({ writes: '124', code: 0 })
  expect(patch).toMatchObject({ outcome: 'done', exitCode: 124 })
  expect(await exit()).toBe('124')
})

it('keeps the shell code when the shell ends before the wrapper writes the exit file', async () => {
  const { patch, exit } = await started({ code: 3 })
  expect(patch).toMatchObject({ outcome: 'done', exitCode: 3 })
  expect(await exit()).toBe('3')
})

it('records a command whose process did not start as failed, with no exit file', async () => {
  const { patch, exit } = await started({ code: null })
  expect(patch).toMatchObject({
    outcome: 'failed',
    reason: 'the command ended without an exit code',
  })
  expect(await exit()).toBeUndefined()
})
