import { spawn } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { cleanEnv, sourceCopy, temp, until } from '../helpers.ts'
import { children, homes } from './supervisor-helpers.ts'

it.each([
  { flag: undefined, variable: undefined, expected: '127.0.0.1' },
  { flag: undefined, variable: '0.0.0.0', expected: '0.0.0.0' },
  { flag: '0.0.0.0', variable: undefined, expected: '0.0.0.0' },
  { flag: '127.0.0.1', variable: '0.0.0.0', expected: '127.0.0.1' },
])(
  'passes host $expected to the core with flag=$flag and ULTIMATE_HOST=$variable',
  async (test) => {
    const home = await temp('ultimate-host-option-')
    homes.push(home)
    const root = await sourceCopy(home)
    // Only test the supervisor's argument and environment path. The web channel tests exercise the listener.
    await writeFile(
      join(root, 'server/main.ts'),
      `process.send?.({ type: 'prepared' })
process.on('message', (message: { type: string }) => {
  if (message.type === 'go') {
    console.log('Bound host: ' + process.env.ULTIMATE_HOST)
    process.send?.({ type: 'web', state: 'ready', url: 'http://127.0.0.1:4747' })
    process.send?.({ type: 'ready' })
  } else if (message.type === 'release') process.send?.({ type: 'released' })
  else if (message.type === 'exit') process.exit(0)
})
`,
    )
    const args = [join(root, 'bin/ultimate.ts'), root, '--no-open']
    if (test.flag !== undefined) args.push('--host', test.flag)
    const child = spawn(process.execPath, args, {
      cwd: root,
      env: cleanEnv({
        HOME: home,
        ULTIMATE_HOME: home,
        ULTIMATE_HOST: test.variable,
      }),
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    children.push(child)
    let output = ''
    child.stdout.on('data', (chunk) => {
      output += chunk
    })
    child.stderr.on('data', (chunk) => {
      output += chunk
    })
    await until(() => output.includes('Ultimate: http://'))
    expect(output).toContain(`Bound host: ${test.expected}\n`)
  },
)
