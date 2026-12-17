import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { NodeExecutionEnv } from '@earendil-works/pi-durable/env/node'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { expect, it } from 'vitest'

// The pi-durable patch: NodeExecutionEnv takes a spawn option so the host starts commands from `lib/spawn.ts`.
it('starts commands through the spawn option of NodeExecutionEnv', async () => {
  const calls: { command: string; args: string[] }[] = []
  const spawn = ((command: string, args: readonly string[]) => {
    calls.push({ command, args: [...args] })
    const child = Object.assign(new EventEmitter(), {
      pid: 4242,
      stdout: new PassThrough(),
      stderr: new PassThrough(),
      stdin: undefined,
    })
    queueMicrotask(() => {
      child.stdout.write('hello\n')
      queueMicrotask(() => {
        child.stdout.end()
        child.stderr.end()
        child.emit('close', 0, null)
      })
    })
    return child
  }) as unknown as NonNullable<ConstructorParameters<typeof NodeExecutionEnv>[0]['spawn']>
  const output: string[] = []
  const env = new NodeExecutionEnv({ cwd: process.cwd(), spawn })
  const result = await env.exec(
    'echo hello',
    { onOutput: (text) => output.push(text) },
    BACKGROUND_CONTEXT,
  )
  expect(result).toEqual({ ok: true, value: { exitCode: 0 } })
  expect(output.join('')).toBe('hello\n')
  expect(calls).toHaveLength(1)
  expect(calls[0].args.at(-1)).toBe('echo hello')
})
