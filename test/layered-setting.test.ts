import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import { afterEach, expect, it } from 'vitest'
import { readLayeredSetting } from '../lib/settings.ts'
import type { SettingParse } from '../lib/settings.ts'
import { removeTemps, temp } from './helpers.ts'

afterEach(removeTemps)

const parseCount: SettingParse<number> = (raw) =>
  typeof raw === 'number' && Number.isInteger(raw) && raw >= 0
    ? { ok: true, value: raw }
    : { ok: false, reason: 'expected a non-negative integer' }

const readLimit = (settings: JsonObject) =>
  Object.hasOwn(settings, 'limit') ? settings.limit : undefined

async function makeHost(project: JsonObject, user?: JsonObject) {
  const userHome = await temp('ultimate-layered-setting-')
  if (user !== undefined) {
    await mkdir(join(userHome, '.ultimate'), { recursive: true })
    await writeFile(join(userHome, '.ultimate/settings.json'), JSON.stringify(user))
  }
  const notices: string[] = []
  const resources = new Map<string, unknown>()
  const host = {
    userHome,
    projectSettings: async () => project,
    notice: (message: string) => void notices.push(message),
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  }
  return { host, notices }
}

it('takes a valid project value over a valid user value with no notice', async () => {
  const { host, notices } = await makeHost({ limit: 2 }, { limit: 3 })
  expect(await readLayeredSetting(host, 'limit', { read: readLimit, parse: parseCount })).toEqual({
    value: 2,
    source: 'project',
  })
  expect(notices).toEqual([])
})

it('ignores a rejected project value in its layer, applies the user value and reports one notice', async () => {
  const { host, notices } = await makeHost({ limit: 'bad' }, { limit: 3 })
  expect(await readLayeredSetting(host, 'limit', { read: readLimit, parse: parseCount })).toEqual({
    value: 3,
    source: 'user',
    rejected: { source: 'project', raw: 'bad', reason: 'expected a non-negative integer' },
  })
  expect(notices).toEqual([
    'Invalid limit "bad" in project settings: expected a non-negative integer; ignoring it',
  ])
})

it('stops at a rejected project value when the key opts out of the user fallback', async () => {
  const { host, notices } = await makeHost({ limit: 'bad' }, { limit: 3 })
  const read = await readLayeredSetting(host, 'limit', {
    read: readLimit,
    parse: parseCount,
    stopAtRejected: true,
  })
  expect(read.value).toBeUndefined()
  expect(read).toEqual({
    source: 'project',
    rejected: { source: 'project', raw: 'bad', reason: 'expected a non-negative integer' },
  })
  expect(notices).toEqual([
    'Invalid limit "bad" in project settings: expected a non-negative integer; ignoring it',
  ])
})

it('reports the same rejected value once and a different rejected value separately', async () => {
  let project: JsonObject = { limit: 'bad' }
  const { host, notices } = await makeHost({})
  host.projectSettings = async () => project
  const read = () => readLayeredSetting(host, 'limit', { read: readLimit, parse: parseCount })
  await read()
  await read()
  expect(notices).toEqual([
    'Invalid limit "bad" in project settings: expected a non-negative integer; ignoring it',
  ])
  project = { limit: 'worse' }
  await read()
  expect(notices).toEqual([
    'Invalid limit "bad" in project settings: expected a non-negative integer; ignoring it',
    'Invalid limit "worse" in project settings: expected a non-negative integer; ignoring it',
  ])
})

it('reports a rejected user value with no valid project value and holds no value', async () => {
  const { host, notices } = await makeHost({}, { limit: -1 })
  const read = await readLayeredSetting(host, 'limit', { read: readLimit, parse: parseCount })
  expect(read.value).toBeUndefined()
  expect(read).toEqual({
    source: 'user',
    rejected: { source: 'user', raw: -1, reason: 'expected a non-negative integer' },
  })
  expect(notices).toEqual([
    'Invalid limit -1 in user settings: expected a non-negative integer; ignoring it',
  ])
})

it('names the project layer when a rejected project value has no user value', async () => {
  const { host, notices } = await makeHost({ limit: 'bad' })
  const read = await readLayeredSetting(host, 'limit', { read: readLimit, parse: parseCount })
  expect(read.value).toBeUndefined()
  expect(read).toEqual({
    source: 'project',
    rejected: { source: 'project', raw: 'bad', reason: 'expected a non-negative integer' },
  })
  expect(notices).toEqual([
    'Invalid limit "bad" in project settings: expected a non-negative integer; ignoring it',
  ])
})

it('reports no notice when the key is quiet', async () => {
  const { host, notices } = await makeHost({ limit: 'bad' }, { limit: 3 })
  expect(
    await readLayeredSetting(host, 'limit', { read: readLimit, parse: parseCount, quiet: true }),
  ).toEqual({
    value: 3,
    source: 'user',
    rejected: { source: 'project', raw: 'bad', reason: 'expected a non-negative integer' },
  })
  expect(notices).toEqual([])
})

it('keeps a valid empty value apart from a rejected value', async () => {
  const { host, notices } = await makeHost({ limit: null }, { limit: 3 })
  const parse: SettingParse<number | null> = (raw) =>
    raw === null || parseCount(raw).ok
      ? { ok: true, value: raw as number | null }
      : { ok: false, reason: 'expected a non-negative integer or null' }
  expect(await readLayeredSetting(host, 'limit', { read: readLimit, parse })).toEqual({
    value: null,
    source: 'project',
  })
  expect(notices).toEqual([])
})
