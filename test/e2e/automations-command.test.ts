import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { expect, it } from 'vitest'
import { post, temp, until } from '../helpers.ts'
import { homes, launch } from './supervisor-helpers.ts'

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
      action: { kind: 'script', command: 'echo started; sleep 10; echo done; exit 5' },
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

  // The first server process exits while the command runs; the command keeps running.
  const exited = once(first.child, 'exit')
  first.child.kill('SIGTERM')
  await exited
  expect(() => process.kill(pid, 0)).not.toThrow('the command ended with the first server')
  expect(await output()).not.toContain('done')

  // A second server process opens the same state, adopts the run and records its real end.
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
  await until(async () => (await runs()).at(-1)?.outcome !== 'running', 30_000)
  const last = (await runs()).at(-1)!
  expect(last).toMatchObject({ id: runId, outcome: 'done', exitCode: 5 })
  expect(last.output).toContain('started')
  expect(last.output).toContain('done')
}, 120_000)
