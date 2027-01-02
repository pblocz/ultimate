import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import { createBashTool } from '@earendil-works/pi-durable/tools'
import { NodeExecutionEnv } from '@earendil-works/pi-durable/env/node'
import type { ToolExecutionApi } from '@earendil-works/pi-durable'
import { afterEach, expect, it, vi } from 'vitest'
import codingTools from '../server.ts'
import { context } from '@ultimate/server/harness.ts'

function codingHost() {
  const resources = new Map<string, unknown>()
  return {
    want: () => undefined,
    implement: () => {},
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onRelease: () => {},
  }
}

afterEach(() => vi.unstubAllEnvs())

it('uses a 600-second default tripwire and leaves explicit timeouts unchanged', async () => {
  vi.stubEnv('ULTIMATE_BASH_TIMEOUT', undefined)
  const execute = vi
    .fn<ReturnType<typeof createBashTool>['execute']>()
    .mockRejectedValue(new Error('Command timed out after 600 seconds'))
  const wrapper = codingTools(codingHost()).wraps!.find(
    (wrap) => 'tool' in wrap && wrap.tool === 'bash',
  )!
  if (!('tool' in wrapper)) throw new Error('Missing bash wrapper')
  const bash = wrapper.wrap({ ...createBashTool(), execute })
  const api = {} as ToolExecutionApi
  await expect(bash.execute({ command: 'sleep' }, api, context)).rejects.toThrow(
    'Tripwire: bash ran past the 600 s default limit',
  )
  expect(execute.mock.calls[0][0]).toEqual({ command: 'sleep', timeout: 600 })
  await expect(bash.execute({ command: 'sleep', timeout: 1200 }, api, context)).rejects.toThrow(
    'Command timed out after 600 seconds',
  )
  expect(execute.mock.calls[1][0]).toEqual({ command: 'sleep', timeout: 1200 })
  vi.stubEnv('ULTIMATE_BASH_TIMEOUT', '42')
  await expect(bash.execute({ command: 'sleep' }, api, context)).rejects.toThrow(
    'the 42 s default limit',
  )
  expect(execute.mock.calls[2][0]).toEqual({ command: 'sleep', timeout: 42 })
})

it('turns an extended timeout error into the default tripwire message', async () => {
  vi.stubEnv('ULTIMATE_BASH_TIMEOUT', undefined)
  const execute = vi
    .fn<ReturnType<typeof createBashTool>['execute']>()
    .mockRejectedValue(
      new Error(
        'Command timed out after 600 seconds. The shell exited with code 3 after 0.2 seconds, but background processes it started kept writing output until the timeout.',
      ),
    )
  const wrapper = codingTools(codingHost()).wraps!.find(
    (wrap) => 'tool' in wrap && wrap.tool === 'bash',
  )!
  if (!('tool' in wrapper)) throw new Error('Missing bash wrapper')
  const bash = wrapper.wrap({ ...createBashTool(), execute })
  const api = {} as ToolExecutionApi
  await expect(bash.execute({ command: 'sleep' }, api, context)).rejects.toThrow(
    'Tripwire: bash ran past the 600 s default limit',
  )
  execute.mockRejectedValueOnce(
    new Error(
      'Command timed out after 600 seconds. The shell exited with code 137 after 1.4 seconds, but background processes it started kept writing output until the timeout.',
    ),
  )
  await expect(bash.execute({ command: 'sleep' }, api, context)).rejects.toThrow(
    'Tripwire: bash ran past the 600 s default limit',
  )
  for (const message of [
    'other Command timed out after 600 seconds',
    'Command timed out after 600 seconds. extra',
  ]) {
    execute.mockRejectedValueOnce(new Error(message))
    await expect(bash.execute({ command: 'sleep' }, api, context)).rejects.toThrow(message)
  }
})

/** A grey 8-bit grayscale PNG of `width`x`height`. */
function png(width: number, height: number) {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const length = Buffer.alloc(4)
    length.writeUInt32BE(data.length)
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([length, body, crc])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // bit depth; colour type 0 (grayscale), default compression, filter and interlace
  const rows = Buffer.alloc((width + 1) * height, 128)
  for (let row = 0; row < height; row++) rows[row * (width + 1)] = 0 // filter: none
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

it('reads an image past the 2000 px limit shrunk to fit, keeping its aspect ratio', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ultimate-read-'))
  try {
    await writeFile(join(dir, 'wide.png'), png(3000, 30))
    const read = codingTools(codingHost()).tools!.find((tool) => tool.name === 'read')!
    const api = {
      env: new NodeExecutionEnv({ cwd: dir }),
      agent: async () => ({}),
    } as unknown as ToolExecutionApi
    const result = await read.execute({ path: 'wide.png' }, api, context)
    expect(result.isError).toBeFalsy()
    expect(result.output).toEqual([
      expect.objectContaining({ type: 'image', mimeType: 'image/png' }),
    ])
    expect(result.diagnostics?.[0].message).toContain(
      'Resized from 3000x30 to 2000x20. Multiply coordinates by 1.50',
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

/** The registered bash tool over a fake shell: `exec` records the commands that reach the shell. */
function bashOverFakeShell(agentTools: string[]) {
  const exec = vi.fn<(command: string) => Promise<unknown>>(async () => ({
    ok: true,
    value: { exitCode: 0 },
  }))
  const bash = codingTools(codingHost()).tools!.find((tool) => tool.name === 'bash')!
  const api = {
    env: { cwd: '/tmp', exec },
    conversationId: 1,
    callId: 'call',
    agent: async () => ({ tools: agentTools.map((name) => ({ name })) }),
    snapshot: async () => ({}),
    watchDoc: async () => ({ value: { calls: {} }, start() {}, stop: async () => {} }),
    output() {},
    retainedOutput: () => ({ text: '', truncated: false }),
    diagnostic() {},
  } as unknown as ToolExecutionApi
  const run = (args: Record<string, unknown>) => bash.execute(args, api, context)
  return { exec, run }
}

it('refuses a command that waits with a long sleep, before it reaches the shell', async () => {
  const { exec, run } = bashOverFakeShell(['bash', 'process'])
  for (const command of [
    'sleep 240; tail -2 log',
    'npm run dev & sleep 60; curl localhost',
    'sleep 4m',
    'sleep infinity',
    'sleep 25',
    'until false; do sleep 1m; done',
    'echo $(sleep 30)',
  ])
    await expect(run({ command })).rejects.toThrow(
      /^Refused: this command waits with sleep .*process wait.*until <check>; do sleep 2; done/s,
    )
  await expect(run({ command: 'sleep 300', interruptible: true, timeout: 900 })).rejects.toThrow(
    'Refused: this command waits with sleep 300',
  )
  expect(exec).not.toHaveBeenCalled()
})

it('names the process tool in the refusal only to an agent that has it', async () => {
  const wait =
    'Refused: this command waits with sleep 240, and bash refuses a sleep of 25 s or more. '
  const poll =
    'To wait for a condition, poll it in one interruptible bash call with a short sleep and a timeout, such as: until <check>; do sleep 2; done'
  await expect(bashOverFakeShell(['bash']).run({ command: 'sleep 240' })).rejects.toThrow(
    new Error(wait + poll),
  )
  await expect(
    bashOverFakeShell(['bash', 'process']).run({ command: 'sleep 240' }),
  ).rejects.toThrow(
    new Error(
      wait +
        'To wait for a command you start, run it with the process tool, then use process wait. ' +
        poll,
    ),
  )
})

it('runs a command with a short sleep, a poll loop or a quoted sleep as before', async () => {
  const { exec, run } = bashOverFakeShell(['bash', 'process'])
  const commands = [
    'sleep 5; curl localhost',
    'until test -f done; do sleep 2; done',
    'sleep 24',
    'cat sleep.log',
    'tool --sleep 300',
    'rg -n "sleep 30" src',
    'git commit -m "wait with sleep 60"',
    "echo 'sleep 100'",
    'cat <<EOF\nsleep 100\nEOF',
    'echo hi # sleep 100',
  ]
  for (const command of commands) await run({ command })
  expect(exec.mock.calls.map((call) => call[0].split('\n').slice(1).join('\n'))).toEqual(commands)
})
