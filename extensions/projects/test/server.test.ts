import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { removeTemps, temp } from '@ultimate/test/helpers.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import projectsExtension, { actions, list, pollActions } from '@ultimate/ext/projects/server.ts'

type Listed = { name: string; current: boolean; running?: { pid: number; url: string } }

const fakeHost = (
  projects: Listed[],
  {
    userHome = '/nowhere',
    status = async (): Promise<unknown> => ({ busy: 1, questions: { count: 0 }, extensions: [] }),
  } = {},
) =>
  ({
    userHome,
    projects: async () => projects,
    system: () => ({ process: { url: 'http://127.0.0.1:4747' } }),
    invoke: async (name: string, action: string) =>
      name === 'status' && action === 'status' ? status() : undefined,
  }) as unknown as ExtensionHost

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
