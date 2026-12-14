import { once } from 'node:events'
import { readFile, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { expect, it } from 'vitest'
import { post, temp, until } from '../helpers.ts'
import { homes, launch } from './supervisor-helpers.ts'

/** Whether process `pid` exists. */
const alive = (pid: number) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** The URL a launched Ultimate prints once it serves. */
const urlOf = (output: string) => /Ultimate: (http:\/\/[^\s]+)/.exec(output)![1]

it('adopts a running script command in the next server process after the first one exits', async () => {
  const home = await temp('ultimate-automations-restart-')
  homes.push(home)
  const automations = join(home, '.ultimate/automations', basename(home))

  const first = await launch(home)
  await until(() => /Ultimate: http:\/\//.test(first.output()), 60_000)
  const url = urlOf(first.output())
  const created = await post(url, '/api/extensions/automations/actions/create', {
    args: {
      name: 'Adopted',
      trigger: { kind: 'schedule', every: '1d' },
      action: {
        kind: 'script',
        command:
          'echo started; while [ ! -e "$AUTOMATION_STATE/go" ]; do sleep 0.2; done; echo done; exit 5',
      },
    },
  })
  expect(created.status).toBe(200)
  const id = created.data.result.id as string
  const ran = await post(url, '/api/extensions/automations/actions/run', { args: { id } })
  expect(ran.status).toBe(200)
  const runId = ran.data.result.id as string
  const folder = join(automations, id, 'runs', runId)
  const output = () => readFile(join(folder, 'output.log'), 'utf8').catch(() => '')
  await until(async () => (await output()).includes('started'), 20_000)
  const pid = Number((await readFile(join(folder, 'pid'), 'utf8')).trim())
  expect(pid).toBeGreaterThan(1)

  // The first server process exits while the command waits at its checkpoint; the command keeps running.
  const exited = once(first.child, 'exit')
  first.child.kill('SIGTERM')
  await exited
  expect(alive(pid)).toBe(true)
  expect(await output()).not.toContain('done')

  // A second server process opens the same state and adopts the run while the command still runs.
  const second = await launch(home)
  await until(() => /Ultimate: http:\/\//.test(second.output()), 60_000)
  const next = urlOf(second.output())
  const runs = async () => {
    const response = await post(next, '/api/extensions/automations/actions/runs', {
      args: { id },
    })
    return response.data.result as {
      id: string
      outcome: string
      exitCode?: number
      output?: string
    }[]
  }
  await until(async () => (await runs()).at(-1)?.id === runId, 20_000)
  expect((await runs()).at(-1)).toMatchObject({ id: runId, outcome: 'running' })

  // The command ends at the checkpoint: the adopted run records its code and its output.
  await writeFile(join(automations, id, 'state', 'go'), '')
  await until(async () => (await runs()).at(-1)?.outcome !== 'running', 30_000)
  const last = (await runs()).at(-1)!
  expect(last).toMatchObject({ id: runId, outcome: 'done', exitCode: 5 })
  expect(last.output).toContain('started')
  expect(last.output).toContain('done')
}, 120_000)
