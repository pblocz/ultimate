import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { writeJson } from '@ultimate/lib/json-file.ts'
import { removeTemps, temp } from '@ultimate/test/helpers.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import projectsExtension, { actions, list, pollActions } from '@ultimate/ext/projects/server.ts'

type Listed = { name: string; current: boolean; running?: { pid: number; url: string } }

type FakeHost = ExtensionHost & { notices: string[] }

const fakeHost = (
  projects: Listed[],
  {
    userHome = '/nowhere',
    status = async (): Promise<unknown> => ({ busy: 1, questions: { count: 0 }, extensions: [] }),
    projectSettings = async (): Promise<Record<string, unknown>> => ({}),
  } = {},
): FakeHost => {
  const resources = new Map<string, unknown>()
  const notices: string[] = []
  return {
    userHome,
    projects: async () => projects,
    system: () => ({ process: { url: 'http://127.0.0.1:4747' } }),
    projectSettings,
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    notice: (message: string) => notices.push(message),
    notices,
    invoke: async (name: string, action: string) =>
      name === 'status' && action === 'status' ? status() : undefined,
  } as unknown as FakeHost
}

/** Write the user settings file, with any `remoteProjects` the test passes. */
const writeUserSettings = (userHome: string, value: unknown) =>
  writeJson(join(userHome, '.ultimate', 'settings.json'), value)

type Asked = {
  url: string
  method?: string
  type: string | null
  origin: string | null
  body: unknown
}

/** A fetch that answers `status` for each origin in `answers` and never answers the others until aborted. */
function fakeFetch(answers: Record<string, unknown>) {
  const asked: Asked[] = []
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input)
    const headers = new Headers(init?.headers)
    const origin = headers.get('origin')
    asked.push({
      url: url.href,
      method: init?.method,
      type: headers.get('content-type'),
      origin,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body,
    })
    if (!(url.origin in answers))
      return new Promise<Response>((_, reject) => {
        const signal = init?.signal
        if (signal?.aborted) reject(signal.reason)
        signal?.addEventListener('abort', () => reject(signal.reason))
      })
    // Another instance refuses an action call without its own origin, as `extensions/web/routes.ts` does.
    if (origin !== url.origin)
      return Response.json(
        { error: 'Extension actions require a browser request' },
        { status: 403 },
      )
    return Response.json({ result: answers[url.origin] })
  }
  return { asked, fetch }
}

const signal = new AbortController().signal
const here: Listed = { name: 'here', current: true, running: { pid: 1, url: 'http://127.0.0.1:1' } }

afterEach(removeTemps)

it('lists each running project with its URL, marks this one, and leaves out a stopped one', async () => {
  const { fetch } = fakeFetch({ 'http://127.0.0.1:4748': { busy: 0, questions: { count: 0 } } })
  const host = fakeHost([
    here,
    { name: 'other', current: false, running: { pid: 2, url: 'http://127.0.0.1:4748' } },
    { name: 'stopped', current: false },
  ])
  expect(await list(host, signal, { fetch })).toEqual([
    { name: 'here', url: 'http://127.0.0.1:4747', current: true, busy: 1, waiting: 0 },
    { name: 'other', url: 'http://127.0.0.1:4748', current: false, busy: 0, waiting: 0 },
  ])
})

it("reads each other instance's status with its own origin, and lists one that does not answer in time without it", async () => {
  const { asked, fetch } = fakeFetch({
    'http://127.0.0.1:4748': { busy: 2, questions: { count: 1 } },
  })
  const host = fakeHost([
    here,
    { name: 'answers', current: false, running: { pid: 2, url: 'http://127.0.0.1:4748' } },
    { name: 'hangs', current: false, running: { pid: 3, url: 'http://127.0.0.1:4749' } },
  ])
  // The time limit has already passed: the instance that never answers is given up at once.
  const projects = await list(host, signal, { fetch, timeout: () => AbortSignal.abort() })
  expect(projects).toEqual([
    { name: 'here', url: 'http://127.0.0.1:4747', current: true, busy: 1, waiting: 0 },
    { name: 'answers', url: 'http://127.0.0.1:4748', current: false, busy: 2, waiting: 1 },
    { name: 'hangs', url: 'http://127.0.0.1:4749', current: false },
  ])
  const call = (origin: string) => ({
    url: `${origin}/api/extensions/status/actions/status`,
    method: 'POST',
    type: 'application/json',
    origin,
    body: { args: {} },
  })
  expect(asked).toEqual([call('http://127.0.0.1:4748'), call('http://127.0.0.1:4749')])
})

it('lists this instance without live state while its status fails', async () => {
  const host = fakeHost([here], {
    status: async () => {
      throw new Error('Unknown extension action')
    },
  })
  expect(await list(host, signal)).toEqual([
    { name: 'here', url: 'http://127.0.0.1:4747', current: true },
  ])
})

it('takes only counts from a status answer', async () => {
  const state = async (status: unknown) => {
    const [project] = await list(fakeHost([here], { status: async () => status }), signal)
    const { busy, waiting } = project
    return { busy, waiting }
  }
  expect(await state({ busy: 2 })).toEqual({ busy: 2, waiting: undefined })
  expect(await state({ busy: -1, questions: { count: 1 } })).toEqual({})
  expect(await state({ busy: 1.5, questions: { count: 1 } })).toEqual({})
  expect(await state({ busy: 1, questions: { count: -2 } })).toEqual({
    busy: 1,
    waiting: undefined,
  })
  expect(await state(null)).toEqual({})
})

it('lists remote projects from user settings after the running local ones, and reads the settings again on each call', async () => {
  const userHome = await temp('ultimate-projects-')
  await writeUserSettings(userHome, {
    remoteProjects: {
      assist: 'https://laptop.tailnet:8443/some/path',
      metrics: 'https://metrics.example.com',
    },
  })
  const { fetch } = fakeFetch({
    'http://127.0.0.1:4748': { busy: 0, questions: { count: 0 } },
    'https://laptop.tailnet:8443': { busy: 1, questions: { count: 0 } },
    'https://metrics.example.com': { busy: 0, questions: { count: 0 } },
  })
  const host = fakeHost(
    [here, { name: 'other', current: false, running: { pid: 2, url: 'http://127.0.0.1:4748' } }],
    { userHome },
  )
  const localRows = [
    { name: 'here', url: 'http://127.0.0.1:4747', current: true, busy: 1, waiting: 0 },
    { name: 'other', url: 'http://127.0.0.1:4748', current: false, busy: 0, waiting: 0 },
  ]
  expect(await list(host, signal, { fetch })).toEqual([
    ...localRows,
    {
      name: 'assist',
      url: 'https://laptop.tailnet:8443',
      current: false,
      remote: true,
      busy: 1,
      waiting: 0,
    },
    {
      name: 'metrics',
      url: 'https://metrics.example.com',
      current: false,
      remote: true,
      busy: 0,
      waiting: 0,
    },
  ])
  await writeUserSettings(userHome, { remoteProjects: { notes: 'https://notes.tailnet:8443' } })
  const changed = fakeFetch({
    'http://127.0.0.1:4748': { busy: 0, questions: { count: 0 } },
    'https://notes.tailnet:8443': { busy: 0, questions: { count: 0 } },
  })
  expect(await list(host, signal, { fetch: changed.fetch })).toEqual([
    ...localRows,
    {
      name: 'notes',
      url: 'https://notes.tailnet:8443',
      current: false,
      remote: true,
      busy: 0,
      waiting: 0,
    },
  ])
})

it('adds only valid user remoteProjects entries, reports each invalid entry once, and ignores project settings', async () => {
  const userHome = await temp('ultimate-projects-')
  const settingsPath = join(userHome, '.ultimate', 'settings.json')
  const { fetch } = fakeFetch({
    'http://assist.tailnet:8443': { busy: 0, questions: { count: 0 } },
  })
  let projectSettingsRead = 0
  const host = fakeHost([here], {
    userHome,
    projectSettings: async () => {
      projectSettingsRead += 1
      return { remoteProjects: { fromProject: 'https://project.tailnet:8443' } }
    },
  })
  const rows = () => list(host, signal, { fetch })
  const localRow = {
    name: 'here',
    url: 'http://127.0.0.1:4747',
    current: true,
    busy: 1,
    waiting: 0,
  }
  // Missing settings file, unparseable file, and a remoteProjects value that is not an object add no row.
  expect(await rows()).toEqual([localRow])
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(settingsPath, '{ not json', 'utf8')
  expect(await rows()).toEqual([localRow])
  await writeUserSettings(userHome, { remoteProjects: ['https://assist.tailnet:8443'] })
  expect(await rows()).toEqual([localRow])
  await writeUserSettings(userHome, { remoteProjects: 'https://assist.tailnet:8443' })
  expect(await rows()).toEqual([localRow])
  // A blank name and values that are not http: or https: URLs are skipped with one notice each; the valid entry
  // remains, and project settings are never read.
  await writeUserSettings(userHome, {
    remoteProjects: {
      '   ': 'https://blank-name.tailnet:8443',
      number: 42,
      array: ['https://array.tailnet:8443'],
      ftp: 'ftp://assist.tailnet:8443',
      'not-a-url': 'not a url',
      assist: 'http://assist.tailnet:8443',
    },
  })
  expect(await rows()).toEqual([
    localRow,
    {
      name: 'assist',
      url: 'http://assist.tailnet:8443',
      current: false,
      remote: true,
      busy: 0,
      waiting: 0,
    },
  ])
  expect(host.notices).toHaveLength(5)
  for (const value of [
    'https://blank-name.tailnet:8443',
    '42',
    'https://array.tailnet:8443',
    'ftp://assist.tailnet:8443',
    'not a url',
  ])
    expect(host.notices.filter((message) => message.includes(value))).toHaveLength(1)
  expect(await rows()).toHaveLength(2)
  expect(host.notices).toHaveLength(5)
  expect(projectSettingsRead).toBe(0)
})

it('skips a remote entry whose origin repeats a running local project or an earlier remote entry', async () => {
  const userHome = await temp('ultimate-projects-')
  await writeUserSettings(userHome, {
    remoteProjects: {
      localCopy: 'http://127.0.0.1:4748',
      assist: 'https://laptop.tailnet:8443',
      assistAgain: 'https://laptop.tailnet:8443/other',
    },
  })
  const { fetch } = fakeFetch({
    'http://127.0.0.1:4748': { busy: 0, questions: { count: 0 } },
    'https://laptop.tailnet:8443': { busy: 0, questions: { count: 0 } },
  })
  const host = fakeHost(
    [here, { name: 'other', current: false, running: { pid: 2, url: 'http://127.0.0.1:4748' } }],
    { userHome },
  )
  expect(await list(host, signal, { fetch })).toEqual([
    { name: 'here', url: 'http://127.0.0.1:4747', current: true, busy: 1, waiting: 0 },
    { name: 'other', url: 'http://127.0.0.1:4748', current: false, busy: 0, waiting: 0 },
    {
      name: 'assist',
      url: 'https://laptop.tailnet:8443',
      current: false,
      remote: true,
      busy: 0,
      waiting: 0,
    },
  ])
})

it('reads each remote project status with its origin, and takes busy and waiting from its answer', async () => {
  const userHome = await temp('ultimate-projects-')
  await writeUserSettings(userHome, {
    remoteProjects: { assist: 'https://laptop.tailnet:8443/ignored' },
  })
  const { asked, fetch } = fakeFetch({
    'https://laptop.tailnet:8443': { busy: 2, questions: { count: 1 } },
  })
  const host = fakeHost([], { userHome })
  expect(await list(host, signal, { fetch })).toEqual([
    {
      name: 'assist',
      url: 'https://laptop.tailnet:8443',
      current: false,
      remote: true,
      busy: 2,
      waiting: 1,
    },
  ])
  expect(asked).toEqual([
    {
      url: 'https://laptop.tailnet:8443/api/extensions/status/actions/status',
      method: 'POST',
      type: 'application/json',
      origin: 'https://laptop.tailnet:8443',
      body: { args: {} },
    },
  ])
})

it('lists a remote whose status read fails as offline, keeps the local rows, and asks again on the next call', async () => {
  const userHome = await temp('ultimate-projects-')
  await writeUserSettings(userHome, {
    remoteProjects: {
      hangs: 'https://hangs.tailnet:8443',
      refused: 'https://refused.tailnet:8443',
      junk: 'https://junk.tailnet:8443',
    },
  })
  const asked: string[] = []
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input)
    asked.push(url.href)
    if (url.origin === 'https://hangs.tailnet:8443')
      return new Promise<Response>((_, reject) => {
        const requestSignal = init?.signal
        if (requestSignal?.aborted) reject(requestSignal.reason)
        requestSignal?.addEventListener('abort', () => reject(requestSignal.reason))
      })
    if (url.origin === 'https://refused.tailnet:8443')
      return Response.json(
        { result: { busy: 3, questions: { count: 1 } } },
        { status: 403, statusText: 'Forbidden' },
      )
    return Response.json({ result: { busiest: 2 } })
  }
  const host = fakeHost([here], { userHome })
  const expected = [
    { name: 'here', url: 'http://127.0.0.1:4747', current: true, busy: 1, waiting: 0 },
    {
      name: 'hangs',
      url: 'https://hangs.tailnet:8443',
      current: false,
      remote: true,
      offline: true,
    },
    {
      name: 'refused',
      url: 'https://refused.tailnet:8443',
      current: false,
      remote: true,
      offline: true,
    },
    { name: 'junk', url: 'https://junk.tailnet:8443', current: false, remote: true, offline: true },
  ]
  const timeout = () => AbortSignal.abort()
  expect(await list(host, signal, { fetch, timeout })).toEqual(expected)
  expect(await list(host, signal, { fetch, timeout })).toEqual(expected)
  for (const origin of [
    'https://hangs.tailnet:8443',
    'https://refused.tailnet:8443',
    'https://junk.tailnet:8443',
  ])
    expect(
      asked.filter((url) => url === `${origin}/api/extensions/status/actions/status`),
    ).toHaveLength(2)
})

it('shares the pin between the instances on one machine, and refuses a pin that is not a boolean', async () => {
  const userHome = await temp('ultimate-projects-')
  const first = fakeHost([], { userHome })
  const second = fakeHost([], { userHome })
  expect(await actions.pin(null, { host: first } as never)).toEqual({ pinned: false })
  expect(await actions.pin({ pinned: true }, { host: first } as never)).toEqual({ pinned: true })
  expect(await actions.pin({}, { host: second } as never)).toEqual({ pinned: true })
  expect(
    JSON.parse(await readFile(join(userHome, '.ultimate', 'projects-rail.json'), 'utf8')),
  ).toEqual({ pinned: true })
  await expect(actions.pin({ pinned: 'yes' }, { host: second } as never)).rejects.toThrow(
    'pinned must be a boolean',
  )
})

it('installs under its folder name', () => {
  expect(projectsExtension()).toMatchObject({ name: 'projects' })
})

it('marks both actions as polls, so the trace counts the rail’s reads instead of writing each', () => {
  expect(pollActions.toSorted()).toEqual(Object.keys(actions).toSorted())
})
