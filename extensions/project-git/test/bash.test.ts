import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ConversationId, JsonObject } from '@earendil-works/pi-durable'
import type { BashExecution } from '@earendil-works/pi-durable/tools'
import { removeTemps, temp } from '@ultimate/test/helpers.ts'
import { trackBashCommits } from '../bash.ts'

beforeEach(() => vi.stubEnv('GIT_CONFIG_COUNT', '0'))
afterEach(async () => {
  vi.unstubAllEnvs()
  await removeTemps()
})

/** A host whose project settings are the mutable object `settings`. */
function fakeHost(userHome: string, settings: JsonObject) {
  const resources = new Map<string, unknown>()
  return {
    emit: async () => undefined,
    userHome,
    projectSettings: async () => settings,
    notice: () => {},
    resource: <T>(key: string, create: () => T) => {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
  }
}

/** The config hook events and their commands in a prepared environment. */
function hookCommands(env: Record<string, string>) {
  const count = Number(env.GIT_CONFIG_COUNT ?? 0)
  const entries = new Map<string, string>()
  for (let index = 0; index < count; index++)
    entries.set(env[`GIT_CONFIG_KEY_${index}`], env[`GIT_CONFIG_VALUE_${index}`])
  const commands = new Map<string, string>()
  for (const [key, value] of entries) {
    if (!key.startsWith('hook.ultimate-') || !key.endsWith('.event')) continue
    commands.set(value, entries.get(key.replace(/\.event$/, '.command')) ?? '')
  }
  return commands
}

it('installs the trailer hook only while commitTrailers is on, and keeps the commit-log hooks', async () => {
  const home = await temp('ultimate-bash-hooks-')
  const settings: JsonObject = {}
  const provider = trackBashCommits(fakeHost(home, settings) as never)
  const prepare = async () => {
    const execution: BashExecution = { command: 'git commit', cwd: home, env: {}, inheritEnv: true }
    await provider.start({ conversationId: 7 as ConversationId } as never).prepare(execution)
    return hookCommands(execution.env)
  }

  // The setting absent: the trailer hook and the commit-log hooks are installed.
  const on = await prepare()
  expect(on.get('prepare-commit-msg')).toBe(
    'git interpret-trailers --in-place --if-exists doNothing --trailer "Ultimate-Conversation: 7" "$1" #',
  )
  expect([...on.keys()].toSorted()).toEqual([
    'post-applypatch',
    'post-commit',
    'post-merge',
    'post-rewrite',
    'prepare-commit-msg',
  ])
  expect(on.get('post-commit')).toContain('ULTIMATE_COMMIT_LOG')

  // The setting false: no hook adds the trailer, and the commit-log hooks stay installed.
  settings.commitTrailers = false
  const off = await prepare()
  expect([...off.values()].some((command) => command.includes('Ultimate-Conversation'))).toBe(false)
  expect(off.has('prepare-commit-msg')).toBe(false)
  expect([...off.keys()].toSorted()).toEqual([
    'post-applypatch',
    'post-commit',
    'post-merge',
    'post-rewrite',
  ])
  expect(off.get('post-commit')).toContain('ULTIMATE_COMMIT_LOG')
})
