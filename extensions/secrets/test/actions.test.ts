/**
 * The secrets actions, called directly on a host with a temporary user home: the `redact` field, `set` keeping it,
 * `list` reporting it, and the matcher picking up the change on its next call.
 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { secretMatcher } from '@ultimate/lib/secrets.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { temp } from '@ultimate/test/helpers.ts'
import secrets, { actions, userActions } from '../server.ts'
import type { SecretsService } from '../api.ts'
import { disableSecret, redactSecret, writeSecret } from '../store.ts'

function hostFor(userHome: string) {
  const resources = new Map<string, unknown>()
  const notices: string[] = []
  const host = {
    userHome,
    implement: () => undefined,
    extensions: () => [],
    notice: (message: string) => void notices.push(message),
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  } as unknown as ExtensionHost
  return { host, ctx: { host } as ActionContext, notices }
}

async function stored(userHome: string) {
  return JSON.parse(await readFile(join(userHome, '.ultimate/secrets.json'), 'utf8'))
}

it('writes redacted false when off and removes the field when on, keeping the value and updatedAt', async () => {
  const userHome = await temp()
  await writeSecret(userHome, 'TOKEN', 'secret-value')
  const before = await stored(userHome)
  const { ctx } = hostFor(userHome)

  expect(await actions.redact({ name: 'TOKEN', redacted: false }, ctx)).toEqual({
    name: 'TOKEN',
    set: true,
    updatedAt: before.secrets.TOKEN.updatedAt,
  })
  expect((await stored(userHome)).secrets.TOKEN).toEqual({
    value: 'secret-value',
    updatedAt: before.secrets.TOKEN.updatedAt,
    redacted: false,
  })

  expect(await actions.redact({ name: 'TOKEN', redacted: true }, ctx)).toEqual({
    name: 'TOKEN',
    set: true,
    updatedAt: before.secrets.TOKEN.updatedAt,
  })
  const on = (await stored(userHome)).secrets.TOKEN
  expect(on).toEqual({ value: 'secret-value', updatedAt: before.secrets.TOKEN.updatedAt })
  expect('redacted' in on).toBe(false)

  await expect(actions.redact({ name: 'MISSING', redacted: false }, ctx)).rejects.toThrow('MISSING')
})

it('keeps redact and disable for the user only', () => {
  expect(userActions).toEqual(['set', 'delete', 'redact', 'disable'])
})

it('writes disabled true when off and removes the field when on, keeping the value and updatedAt', async () => {
  const userHome = await temp()
  await writeSecret(userHome, 'TOKEN', 'secret-value')
  const before = (await stored(userHome)).secrets.TOKEN
  const { ctx } = hostFor(userHome)
  const written = { name: 'TOKEN', set: true, updatedAt: before.updatedAt }

  expect(await actions.disable({ name: 'TOKEN', disabled: true }, ctx)).toEqual(written)
  expect((await stored(userHome)).secrets.TOKEN).toEqual({
    value: 'secret-value',
    updatedAt: before.updatedAt,
    disabled: true,
  })

  expect(await actions.disable({ name: 'TOKEN', disabled: false }, ctx)).toEqual(written)
  const on = (await stored(userHome)).secrets.TOKEN
  expect(on).toEqual({ value: 'secret-value', updatedAt: before.updatedAt })
  expect('disabled' in on).toBe(false)

  await expect(actions.disable({ name: 'MISSING', disabled: true }, ctx)).rejects.toThrow('MISSING')
  await expect(actions.disable(null, ctx)).rejects.toThrow('Secret name must match')
  await expect(actions.disable({ name: 'TOKEN', disabled: 'yes' }, ctx)).rejects.toThrow(
    'Disabled must be true or false',
  )
  await expect(disableSecret(userHome, 'bad', true)).rejects.toThrow('Secret name must match')
  expect((await stored(userHome)).secrets.TOKEN).toEqual({
    value: 'secret-value',
    updatedAt: before.updatedAt,
  })
})

it('keeps disabled true when set replaces the value', async () => {
  const userHome = await temp()
  const { ctx } = hostFor(userHome)
  await actions.set({ name: 'TOKEN', value: 'first-value' }, ctx)
  await actions.disable({ name: 'TOKEN', disabled: true }, ctx)
  await actions.set({ name: 'TOKEN', value: 'second-value' }, ctx)
  expect((await stored(userHome)).secrets.TOKEN).toMatchObject({
    value: 'second-value',
    disabled: true,
  })
})

it('refuses a write of another extension to a disabled secret and keeps the stored value', async () => {
  const userHome = await temp()
  let service: SecretsService | undefined
  const host = {
    ...hostFor(userHome).host,
    implement: (_api: unknown, implementation: SecretsService) => {
      service = implementation
    },
    need: () => ({ register: () => () => {} }),
    onOpen: () => {},
    onClose: () => {},
  } as unknown as ExtensionHost
  secrets(host)
  await writeSecret(userHome, 'TOKEN', 'first-value')
  await service!.set('TOKEN', 'second-value')
  expect((await stored(userHome)).secrets.TOKEN.value).toBe('second-value')
  await redactSecret(userHome, 'TOKEN', true)
  const { ctx } = hostFor(userHome)
  await actions.disable({ name: 'TOKEN', disabled: true }, ctx)
  await expect(service!.set('TOKEN', 'third-value')).rejects.toThrow('TOKEN')
  expect((await stored(userHome)).secrets.TOKEN.value).toBe('second-value')
})

it('lists a disabled secret as set with disabled true, and disabled false when the field is missing', async () => {
  const userHome = await temp()
  const { ctx } = hostFor(userHome)
  await actions.set({ name: 'ON', value: 'on-value' }, ctx)
  await actions.set({ name: 'OFF', value: 'off-value' }, ctx)
  await actions.disable({ name: 'OFF', disabled: true }, ctx)
  expect(await actions.list(null, ctx)).toEqual([
    expect.objectContaining({ name: 'OFF', set: true, disabled: true }),
    expect.objectContaining({ name: 'ON', set: true, disabled: false }),
  ])
})

it('keeps redacted false when set replaces the value', async () => {
  const userHome = await temp()
  const { ctx } = hostFor(userHome)
  expect(await actions.set({ name: 'TOKEN', value: 'first-value' }, ctx)).toEqual({
    name: 'TOKEN',
    set: true,
    updatedAt: expect.any(String),
  })
  await actions.redact({ name: 'TOKEN', redacted: false }, ctx)
  await actions.set({ name: 'TOKEN', value: 'second-value' }, ctx)
  expect((await stored(userHome)).secrets.TOKEN).toMatchObject({
    value: 'second-value',
    redacted: false,
  })
})

it('removes a stored secret and its redaction field on delete, so a re-added secret is redacted again', async () => {
  const userHome = await temp()
  const { ctx } = hostFor(userHome)
  await actions.set({ name: 'TOKEN', value: 'first-value' }, ctx)
  await actions.redact({ name: 'TOKEN', redacted: false }, ctx)
  expect(await actions.delete({ name: 'TOKEN' }, ctx)).toEqual({ name: 'TOKEN', set: false })
  expect((await stored(userHome)).secrets).toEqual({})
  await actions.set({ name: 'TOKEN', value: 'second-value' }, ctx)
  expect((await stored(userHome)).secrets.TOKEN).toEqual({
    value: 'second-value',
    updatedAt: expect.any(String),
  })
})

it('rejects invalid names, values and redacted flags in the actions and the store helpers', async () => {
  const userHome = await temp()
  const { ctx } = hostFor(userHome)
  await writeSecret(userHome, 'TOKEN', 'secret-value')
  await expect(actions.redact(null, ctx)).rejects.toThrow('Secret name must match')
  await expect(actions.redact({ name: 'bad', redacted: false }, ctx)).rejects.toThrow(
    'Secret name must match',
  )
  await expect(actions.redact({ name: 'TOKEN', redacted: 'no' }, ctx)).rejects.toThrow(
    'Redacted must be true or false',
  )
  await expect(actions.redact({ name: 'TOKEN' }, ctx)).rejects.toThrow(
    'Redacted must be true or false',
  )
  await expect(actions.set({ name: 'bad', value: 'x' }, ctx)).rejects.toThrow(
    'Secret name must match',
  )
  await expect(actions.set({ name: 'TOKEN', value: '' }, ctx)).rejects.toThrow(
    'Secret value must be',
  )
  await expect(writeSecret(userHome, 'bad', 'value')).rejects.toThrow('Secret name must match')
  await expect(writeSecret(userHome, 'TOKEN', '')).rejects.toThrow('Secret value must be')
  await expect(redactSecret(userHome, 'bad', false)).rejects.toThrow('Secret name must match')
  expect((await stored(userHome)).secrets.TOKEN.value).toBe('secret-value')
})

it('lists redacted false for a secret turned off and true when the field is missing', async () => {
  const userHome = await temp()
  const { ctx } = hostFor(userHome)
  await actions.set({ name: 'ON', value: 'on-value' }, ctx)
  await actions.set({ name: 'OFF', value: 'off-value' }, ctx)
  await actions.redact({ name: 'OFF', redacted: false }, ctx)
  expect(await actions.list(null, ctx)).toEqual([
    expect.objectContaining({ name: 'OFF', set: true, redacted: false }),
    expect.objectContaining({ name: 'ON', set: true, redacted: true }),
  ])
})

it('stops replacing a secret after the redact action turns it off, on the next matcher call', async () => {
  const userHome = await temp()
  await writeSecret(userHome, 'TOKEN', 'secret-value')
  const { host, ctx } = hostFor(userHome)
  const before = (await secretMatcher(host))!
  expect(before.text('has secret-value')).toBe('has [secret TOKEN]')
  await actions.redact({ name: 'TOKEN', redacted: false }, ctx)
  const after = (await secretMatcher(host))!
  expect(after).not.toBe(before)
  expect(after.text('has secret-value')).toBe('has secret-value')
})
