/**
 * A disabled secret (ULT-216): `readSecret` and `secretMetadata` leave it out, env files do not resolve it, and the
 * matcher still redacts its value.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { createEnvController, loadEnvFiles } from '@ultimate/lib/env.ts'
import type { Notice } from '@ultimate/shared/protocol.ts'
import { readSecret, secretMatcher, secretMetadata } from '@ultimate/lib/secrets.ts'
import type { SecretHost } from '@ultimate/lib/secrets.ts'
import { temp } from './helpers.ts'

const at = '2026-01-01T00:00:00.000Z'
const touched = ['ULT216_ON', 'ULT216_OFF', 'ULT216_REF']

afterEach(() => {
  for (const key of touched) delete process.env[key]
})

async function writeStore(userHome: string, secrets: Record<string, Record<string, unknown>>) {
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(join(userHome, '.ultimate/secrets.json'), JSON.stringify({ secrets }), {
    mode: 0o600,
  })
}

function hostFor(userHome: string): SecretHost {
  const resources = new Map<string, unknown>()
  return {
    userHome,
    notice: () => {},
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  }
}

it('reads no value for a disabled secret, also for an invalid field, and the value otherwise', async () => {
  const userHome = await temp()
  await writeStore(userHome, {
    OFF: { value: 'off-value', updatedAt: at, disabled: true },
    INVALID: { value: 'invalid-value', updatedAt: at, disabled: 'yes' },
    MISSING: { value: 'missing-value', updatedAt: at },
    ON: { value: 'on-value', updatedAt: at, disabled: false },
  })
  expect(await readSecret(userHome, 'OFF')).toBeUndefined()
  expect(await readSecret(userHome, 'INVALID')).toBeUndefined()
  expect(await readSecret(userHome, 'MISSING')).toBe('missing-value')
  expect(await readSecret(userHome, 'ON')).toBe('on-value')
})

it('leaves a disabled secret out of the metadata', async () => {
  const userHome = await temp()
  await writeStore(userHome, {
    OFF: { value: 'off-value', updatedAt: at, disabled: true },
    ON: { value: 'on-value', updatedAt: at },
  })
  expect((await secretMetadata(userHome)).map((item) => item.name)).toEqual(['ON'])
})

it('does not resolve a disabled secret in an env file', async () => {
  const userHome = await temp()
  const projectRoot = await temp()
  await writeStore(userHome, {
    ULT216_OFF: { value: 'off-value', updatedAt: at, disabled: true },
    ULT216_ON: { value: 'on-value', updatedAt: at },
  })
  await writeFile(
    join(userHome, '.ultimate/env'),
    'ULT216_REF=${ULT216_OFF}\nULT216_ON=${ULT216_ON}\n',
  )
  const notices: Notice[] = []
  await loadEnvFiles({ userHome, projectRoot, trusted: false, report: (n) => notices.push(n) })
  expect(process.env.ULT216_REF).toBeUndefined()
  expect(process.env.ULT216_ON).toBe('on-value')
  expect(notices).toEqual([
    {
      level: 'error',
      message: `Cannot resolve \${ULT216_OFF} for ULT216_REF in ${join(userHome, '.ultimate/env')}; skipping the entry`,
    },
  ])
})

it('drops the key from process.env when a reload finds the secret disabled', async () => {
  const userHome = await temp()
  const projectRoot = await temp()
  await writeStore(userHome, { ULT216_OFF: { value: 'off-value', updatedAt: at } })
  await writeFile(join(userHome, '.ultimate/env'), 'ULT216_REF=${ULT216_OFF}\n')
  const controller = await createEnvController({ userHome, projectRoot, trusted: () => false })
  try {
    expect(process.env.ULT216_REF).toBe('off-value')
    await writeStore(userHome, {
      ULT216_OFF: { value: 'off-value', updatedAt: at, disabled: true },
    })
    await controller.reload()
    expect(process.env.ULT216_REF).toBeUndefined()
  } finally {
    await controller.close()
  }
})

it('still redacts the value of a disabled secret', async () => {
  const userHome = await temp()
  await writeStore(userHome, { OFF: { value: 'off-value', updatedAt: at, disabled: true } })
  const matcher = (await secretMatcher(hostFor(userHome)))!
  expect(matcher.text('has off-value')).toBe('has [secret OFF]')
})
