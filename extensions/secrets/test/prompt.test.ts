/**
 * The secrets prompt guidance names the Secrets section of the Settings page, where the user adds them.
 */
import { expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import secrets from '../server.ts'

it('names the Secrets section of the Settings page in the secrets prompt section', async () => {
  const host = {
    implement: () => undefined,
    need: () => ({ register: () => () => {} }),
    onOpen: () => {},
    onClose: () => {},
    userHome: '/home/test-user',
  } as unknown as ExtensionHost
  const section = secrets(host).sections!.find((item) => item.key === 'secrets')!
  const text = await section.render({} as never, {} as never)
  expect(text).toContain('Secrets section of the Settings page (⌘K → Secrets…)')
})
