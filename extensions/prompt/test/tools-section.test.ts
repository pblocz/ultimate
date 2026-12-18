/**
 * The tools section as an agent with `process` and `bash` reads it: the process line recommends waiting on a process
 * instead of sleeping, and the bash line keeps its own rule for a command bash runs itself.
 */
import type { Context } from '@earendil-works/chord/context'
import { expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import prompt from '../server.ts'

const tools = async (names: string[]) => {
  const section = prompt({} as ExtensionHost).sections!.find((item) => item.key === 'tools')!
  const text = await section.render(
    {
      agent: { tools: names.map((name) => ({ name })) },
    } as unknown as Parameters<typeof section.render>[0],
    {} as Context,
  )
  return text ?? ''
}

it('recommends waiting on a process, and keeps the bash rule for its own commands', async () => {
  const text = await tools(['bash', 'process'])
  expect(text).toContain('process: a command that runs on after the call')
  expect(text).toContain('then wait on it in one call')
  expect(text).toContain('where a bash sleep and a status poll cost a round each')
  // The bash line polls a condition with a short sleep and gives no sleep length.
  expect(text).toContain('until <check>; do sleep 2; done, with interruptible: true and a timeout')
  expect(text).not.toContain('keep each sleep at 30 s')
})

it('names no process line to an agent without the tool', async () => {
  expect(await tools(['bash'])).not.toContain('process: a command that runs on after the call')
})
