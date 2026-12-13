/**
 * The first run's actions, checked where they run: over real files. The project decision and the extension list moved
 * to `extensions` (`extensions/extensions/test/`), and `onboarding-flow.test.ts` keeps the suite's full start.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { removeTemp, temp } from '@ultimate/test/helpers.ts'
import onboarding, { actions, userActions } from '../server.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'

/** The first run reads the user's settings and the marker file; it asks the host for nothing else. */
function firstRunHost(userHome: string, projectRoot: string) {
  return { userHome, projectRoot } as unknown as ExtensionHost
}

function context(host: ExtensionHost): ActionContext {
  const controller = new AbortController()
  return {
    host,
    signal: controller.signal,
    exec: async () => {
      throw new Error('These actions run no command')
    },
  }
}

it.concurrent('takes the first run from the settings and the marker', async () => {
  const home = await temp('ultimate-onboarding-')
  const userHome = home
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot, { recursive: true })
  const host = firstRunHost(userHome, projectRoot)
  const ctx = context(host)
  try {
    // A fresh machine: the first run shows.
    expect(await actions.status(null, ctx)).toEqual({ firstRun: true, off: false })
    expect(await actions.firstRunDone(null, ctx)).toEqual({ firstRun: false })
    expect(await actions.status(null, ctx)).toMatchObject({ firstRun: false })
  } finally {
    await removeTemp(home)
  }
})

it.concurrent('`"onboarding": false` in the user settings skips the first run with no marker', async () => {
  const home = await temp('ultimate-onboarding-off-')
  const projectRoot = join(home, 'project')
  await mkdir(join(home, '.ultimate'), { recursive: true })
  await mkdir(projectRoot, { recursive: true })
  await writeFile(join(home, '.ultimate/settings.json'), JSON.stringify({ onboarding: false }))
  const host = firstRunHost(home, projectRoot)
  const ctx = context(host)
  try {
    expect(await actions.status(null, ctx)).toEqual({ firstRun: false, off: true })
    // The setting is the only thing that skips it: without it the first run shows again.
    await writeFile(join(home, '.ultimate/settings.json'), '{}')
    expect(await actions.status(null, ctx)).toEqual({ firstRun: true, off: false })
  } finally {
    await removeTemp(home)
  }
})

it.concurrent('writes the marker where a fresh reader finds it', async () => {
  const home = await temp('ultimate-onboarding-marker-')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot, { recursive: true })
  const host = firstRunHost(home, projectRoot)
  try {
    await actions.firstRunDone(null, context(host))
    expect(JSON.parse(await readFile(join(home, '.ultimate/onboarding.json'), 'utf8'))).toEqual({
      firstRunDone: true,
    })
  } finally {
    await removeTemp(home)
  }
})

it.concurrent('keeps the choice only the user makes away from the agent', () => {
  // The server refuses this to an agent's call (server/extensions.ts); this list is onboarding's side of it.
  expect(userActions).toEqual(['firstRunDone'])
})

it.concurrent('registers no coding onboarding: no setup flow action and no setup tool', () => {
  const tools = onboarding({} as never).tools ?? []
  // A deferred `setup` tool drew the setup cards; without it no agent can show one.
  expect(tools.map(({ name }) => name)).toEqual([])
  // The first-run actions only: the extension list and the project decision moved to `extensions`.
  expect(Object.keys(actions).toSorted()).toEqual(['firstRunDone', 'status'])
})
