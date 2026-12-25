import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { expect, it, vi } from 'vitest'
import { CheckAction } from '../refs.ts'
import { actions, userActions } from '../server.ts'

const handle = 'a'.repeat(32)

function run(args: unknown, open: (handle: string) => Promise<unknown>) {
  const host = { need: () => ({ open }) } as unknown as ExtensionHost
  return actions.check(args as never, { host } as ActionContext)
}

it('checks a handle through the user-only action: an opened file answers true and closes once, none answers false', async () => {
  expect(userActions).toEqual(['check'])
  expect(Object.keys(actions)).toEqual(['check'])
  expect(CheckAction).toEqual({ extension: 'files', name: 'check' })

  const close = vi.fn<() => Promise<void>>(async () => {})
  const opened: string[] = []
  expect(
    await run({ handle }, async (value) => {
      opened.push(value)
      return { file: { close } }
    }),
  ).toEqual({ available: true })
  expect(opened).toEqual([handle])
  expect(close).toHaveBeenCalledTimes(1)

  expect(await run({ handle }, async () => undefined)).toEqual({ available: false })

  for (const args of [null, {}, { handle: '' }, { handle: 5 }, [handle], 'handle'])
    await expect(run(args, async () => undefined)).rejects.toThrow('Expected { handle }')
})
