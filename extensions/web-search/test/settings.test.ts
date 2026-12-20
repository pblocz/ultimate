import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { JsonObject } from '@earendil-works/pi-durable'
import { afterEach, expect, it, vi } from 'vitest'
import { providerOrder, searxngBaseUrl } from '../settings.ts'
import type { WebSearchSettingsHost } from '../settings.ts'
import { temp } from '@ultimate/test/helpers.ts'
import { fixture } from './fixture.ts'

afterEach(() => vi.unstubAllEnvs())

async function fakeHost(project: JsonObject, user?: JsonObject) {
  const userHome = await temp('ultimate-web-search-settings-')
  if (user) {
    await mkdir(join(userHome, '.ultimate'), { recursive: true })
    await writeFile(join(userHome, '.ultimate/settings.json'), JSON.stringify(user))
  }
  let current = project
  const notices: string[] = []
  const resources = new Map<string, unknown>()
  const host: WebSearchSettingsHost = {
    userHome,
    projectSettings: async () => current,
    notice: (message: string) => void notices.push(message),
    resource: <T>(key: string, create: () => T): T => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  }
  return {
    host,
    notices,
    setProject(value: JsonObject) {
      current = value
    },
  }
}

it('defaults webSearch.providers to searxng and readability', async () => {
  const { host, notices } = await fakeHost({})
  expect(await providerOrder(host)).toEqual(['searxng', 'readability'])
  expect(notices).toEqual([])
})

it('takes a valid project provider list over the user list', async () => {
  const { host, notices } = await fakeHost(
    { webSearch: { providers: ['project'] } },
    { webSearch: { providers: ['user'] } },
  )
  expect(await providerOrder(host)).toEqual(['project'])
  expect(notices).toEqual([])
})

it('ignores an invalid project provider list with one notice and applies the user list', async () => {
  const { host, notices } = await fakeHost(
    { webSearch: { providers: 'not-an-array' } },
    { webSearch: { providers: ['user'] } },
  )
  expect(await providerOrder(host)).toEqual(['user'])
  expect(await providerOrder(host)).toEqual(['user'])
  expect(notices).toEqual([
    'Invalid webSearch.providers "not-an-array" in project settings: expected an array of non-empty provider IDs; ignoring it',
  ])
})

it('ignores an invalid user provider list with one notice and uses the default list', async () => {
  const { host, notices } = await fakeHost({}, { webSearch: { providers: ['ok', '   '] } })
  expect(await providerOrder(host)).toEqual(['searxng', 'readability'])
  expect(await providerOrder(host)).toEqual(['searxng', 'readability'])
  expect(notices).toEqual([
    'Invalid webSearch.providers ["ok","   "] in user settings: expected an array of non-empty provider IDs; ignoring it',
  ])
})

it('reports each invalid layer once and falls back to the default provider list', async () => {
  const { host, notices } = await fakeHost(
    { webSearch: { providers: ['bad', 3] } },
    { webSearch: { providers: 'user-bad' } },
  )
  expect(await providerOrder(host)).toEqual(['searxng', 'readability'])
  expect(await providerOrder(host)).toEqual(['searxng', 'readability'])
  expect(notices).toEqual([
    'Invalid webSearch.providers ["bad",3] in project settings: expected an array of non-empty provider IDs; ignoring it',
    'Invalid webSearch.providers "user-bad" in user settings: expected an array of non-empty provider IDs; ignoring it',
  ])
})

it('takes a valid project SearXNG URL over the user URL', async () => {
  const { host, notices } = await fakeHost(
    { webSearch: { searxng: { url: 'http://project.local:8080' } } },
    { webSearch: { searxng: { url: 'http://user.local:8080' } } },
  )
  expect(await searxngBaseUrl(host)).toBe('http://project.local:8080')
  expect(notices).toEqual([])
})

it('ignores an invalid project SearXNG URL with one notice and applies the user URL', async () => {
  const { host, notices } = await fakeHost(
    { webSearch: { searxng: { url: 'ftp://project.local' } } },
    { webSearch: { searxng: { url: 'http://user.local:8080' } } },
  )
  expect(await searxngBaseUrl(host)).toBe('http://user.local:8080')
  expect(await searxngBaseUrl(host)).toBe('http://user.local:8080')
  expect(notices).toEqual([
    'Invalid webSearch.searxng.url "ftp://project.local" in project settings: expected an http or https URL; ignoring it',
  ])
})

it('accepts an https SearXNG URL', async () => {
  const { host } = await fakeHost({ webSearch: { searxng: { url: 'https://project.local:8443' } } })
  expect(await searxngBaseUrl(host)).toBe('https://project.local:8443')
})

it('rejects a non-string SearXNG URL setting with one notice and applies the user URL', async () => {
  const { host, notices } = await fakeHost(
    { webSearch: { searxng: { url: ['http://project.local:8080'] } } },
    { webSearch: { searxng: { url: 'http://user.local:8080' } } },
  )
  expect(await searxngBaseUrl(host)).toBe('http://user.local:8080')
  expect(notices).toEqual([
    'Invalid webSearch.searxng.url ["http://project.local:8080"] in project settings: expected an http or https URL; ignoring it',
  ])
})

it('uses SEARXNG_BASE_URL when webSearch.searxng.url is unset', async () => {
  vi.stubEnv('SEARXNG_BASE_URL', 'http://env.local:8080')
  const { host } = await fakeHost({})
  expect(await searxngBaseUrl(host)).toBe('http://env.local:8080')
})

it('ignores an invalid SEARXNG_BASE_URL and uses a valid one', async () => {
  vi.stubEnv('SEARXNG_BASE_URL', 'not a url')
  const { host } = await fakeHost({})
  expect(await searxngBaseUrl(host)).toBeUndefined()
  vi.stubEnv('SEARXNG_BASE_URL', 'http://env.local:8080')
  expect(await searxngBaseUrl(host)).toBe('http://env.local:8080')
})

it('uses a changed provider list on the next tool call', async () => {
  const f = await fixture({ project: { webSearch: { providers: ['first'] } } })
  f.register('first', {
    search: async () => [{ title: 'first', url: 'https://first.example/', snippet: 'first' }],
  })
  f.register('second', {
    search: async () => [{ title: 'second', url: 'https://second.example/', snippet: 'second' }],
  })
  expect((await f.search({ query: 'x' })).results.map((item) => item.title)).toEqual(['first'])
  f.setProject({ webSearch: { providers: ['second'] } })
  expect((await f.search({ query: 'x' })).results.map((item) => item.title)).toEqual(['second'])
})
