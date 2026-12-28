import { chmod, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { secretMatcher } from '@ultimate/lib/secrets.ts'
import type { SecretHost } from '@ultimate/lib/secrets.ts'
import { temp } from './helpers.ts'

async function writeStore(userHome: string, entries: [string, string][]) {
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  const secrets = Object.fromEntries(
    entries.map(([name, value]) => [name, { value, updatedAt: '2026-01-01T00:00:00.000Z' }]),
  )
  await writeFile(join(userHome, '.ultimate/secrets.json'), JSON.stringify({ secrets }), {
    mode: 0o600,
  })
}

function hostFor(userHome: string) {
  const resources = new Map<string, unknown>()
  const notices: string[] = []
  const host: SecretHost = {
    userHome,
    notice: (message) => void notices.push(message),
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  }
  return { host, resources, notices }
}

it('replaces a stored value in raw, base64, base64url and URL-encoded form', async () => {
  const userHome = await temp()
  await writeStore(userHome, [['TOKEN', '~~~?a']])
  const { host, resources } = hostFor(userHome)
  const matcher = (await secretMatcher(host))!
  const value = '~~~?a'
  const forms = [
    value,
    Buffer.from(value).toString('base64'),
    Buffer.from(value).toString('base64url'),
    encodeURIComponent(value),
  ]
  expect(new Set(forms).size).toBe(4)
  for (const form of forms)
    expect(matcher.text(`prefix ${form} suffix`)).toBe('prefix [secret TOKEN] suffix')
  expect([...resources.keys()].toSorted()).toEqual(['secrets.matcher', 'secrets.reported'])
})

it('redacts strings and keys in JSON, keeps unchanged JSON by reference, and handles null and primitives', async () => {
  const userHome = await temp()
  await writeStore(userHome, [['TOKEN', '~~~?a']])
  const { host } = hostFor(userHome)
  const matcher = (await secretMatcher(host))!
  const unchanged = { list: ['plain', 7], nested: { a: null }, number: 7, flag: true }
  expect(matcher.json(unchanged)).toBe(unchanged)
  expect(matcher.json(null)).toBeNull()
  expect(matcher.json(7)).toBe(7)
  expect(matcher.json({ '~~~?a': 'plain' })).toEqual({ '[secret TOKEN]': 'plain' })
  expect(matcher.json({ list: ['~~~?a', 7] })).toEqual({ list: ['[secret TOKEN]', 7] })
  expect(matcher.json({ list: ['~~~?a'] })).toEqual({ list: ['[secret TOKEN]'] })
  expect(matcher.text('nothing here')).toBe('nothing here')
})

it('matches the longest stored form and picks the first name for a shared value', async () => {
  const userHome = await temp()
  await writeStore(userHome, [
    ['AAA', 'abc'],
    ['ZZZ', 'abcdef'],
  ])
  const matcher = (await secretMatcher(hostFor(userHome).host))!
  expect(matcher.text('abcdef')).toBe('[secret ZZZ]')
  expect(matcher.text('abc')).toBe('[secret AAA]')

  const duplicateHome = await temp()
  await writeStore(duplicateHome, [
    ['ZZZ', 'same-value'],
    ['AAA', 'same-value'],
  ])
  const duplicate = (await secretMatcher(hostFor(duplicateHome).host))!
  expect(duplicate.text('same-value')).toBe('[secret AAA]')
})

it('returns values unchanged with an empty store and reuses the cached matcher until the store changes', async () => {
  const userHome = await temp()
  await writeStore(userHome, [])
  const { host, resources, notices } = hostFor(userHome)
  const empty = (await secretMatcher(host))!
  expect(empty.text('plain')).toBe('plain')
  const value = { nested: [1, 'plain'] }
  expect(empty.json(value)).toBe(value)
  expect(await secretMatcher(host)).toBe(empty)

  await writeStore(userHome, [['TOKEN', 'first-secret-value']])
  const first = (await secretMatcher(host))!
  expect(first).not.toBe(empty)
  expect(first.text('first-secret-value')).toBe('[secret TOKEN]')
  expect(await secretMatcher(host)).toBe(first)

  await writeStore(userHome, [['TOKEN', 'second-secret-value']])
  const second = (await secretMatcher(host))!
  expect(second.text('second-secret-value')).toBe('[secret TOKEN]')
  expect(second.text('first-secret-value')).toBe('first-secret-value')
  expect([...resources.keys()].toSorted()).toEqual(['secrets.matcher', 'secrets.reported'])
  expect(notices).toEqual([])
})

it('skips a secret with redacted false and replaces one with a missing, true or invalid field', async () => {
  const userHome = await temp()
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(
    join(userHome, '.ultimate/secrets.json'),
    JSON.stringify({
      secrets: {
        OFF: { value: 'value-off-111', updatedAt: '2026-01-01T00:00:00.000Z', redacted: false },
        MISSING: { value: 'value-missing-222', updatedAt: '2026-01-01T00:00:00.000Z' },
        ON: { value: 'value-true-333', updatedAt: '2026-01-01T00:00:00.000Z', redacted: true },
        INVALID: {
          value: 'value-invalid-444',
          updatedAt: '2026-01-01T00:00:00.000Z',
          redacted: 'no',
        },
      },
    }),
    { mode: 0o600 },
  )
  const { host, notices } = hostFor(userHome)
  const matcher = await secretMatcher(host)
  expect(matcher).toBeDefined()
  expect(matcher!.text('value-off-111 value-missing-222 value-true-333 value-invalid-444')).toBe(
    'value-off-111 [secret MISSING] [secret ON] [secret INVALID]',
  )
  expect(notices).toEqual([])
})

it('returns no matcher and reports one notice while the store cannot be read', async () => {
  const userHome = await temp()
  await writeStore(userHome, [['TOKEN', 'secret-value']])
  await chmod(join(userHome, '.ultimate/secrets.json'), 0o644)
  const { host, notices } = hostFor(userHome)
  expect(await secretMatcher(host)).toBeUndefined()
  expect(await secretMatcher(host)).toBeUndefined()
  expect(notices).toHaveLength(1)
  expect(notices[0]).toContain('Secret redaction is off')
  expect(notices[0]).toContain('chmod 600')
})
