import { join } from 'node:path'
import type { ConversationId } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { temp } from '@ultimate/test/helpers.ts'
import { ToolGuards } from '@ultimate/ext/coding-tools/api.ts'
import type { GuardsService } from '@ultimate/ext/coding-tools/api.ts'
import { guardService, guardsOf } from '@ultimate/ext/coding-tools/guards.ts'
import { simpleCommands } from '@ultimate/ext/coding-tools/long-sleep.ts'
import { storeCheck } from '../guard.ts'
import secrets from '../server.ts'

const refused = 'Refused: this call reads the secret store'

it('refuses bash commands that name the secret store, except chmod, ls and stat', async () => {
  const home = await temp()
  const check = storeCheck(home)
  const bash = (command: string) =>
    check({
      tool: 'bash',
      command,
      commands: simpleCommands(command),
      conversationId: 9 as ConversationId,
      callId: 'call-9',
    })
  for (const command of [
    'cat ~/.ultimate/secrets.json',
    'jq . "$HOME/.ultimate/secrets.json"',
    `python3 -c "open('/home/node/.ultimate/secrets.json')"`,
    'ls x && cat ~/.ultimate/secrets.json',
    'FOO=1 cat ~/.ultimate/secrets.json',
    './FOO=1 ls ~/.ultimate/secrets.json',
    '-FOO=1 ls ~/.ultimate/secrets.json',
    'sudo chmod 600 ~/.ultimate/secrets.json',
  ])
    expect(bash(command)).toContain(refused)
  for (const command of [
    'chmod 600 ~/.ultimate/secrets.json',
    'FOO=1 ls -la ~/.ultimate/secrets.json',
    'stat ~/.ultimate/secrets.json',
    'cat ~/.ultimate/env',
    'echo ok # ~/.ultimate/secrets.json',
  ])
    expect(bash(command)).toBeUndefined()
})

it('refuses a read of the store by absolute, tilde or relative path, and allows the env file', async () => {
  const home = await temp()
  const check = storeCheck(home)
  for (const path of [
    join(home, '.ultimate/secrets.json'),
    `@${join(home, '.ultimate/secrets.json')}`,
    '~/.ultimate/secrets.json',
    '@~/.ultimate/secrets.json',
    '.ultimate/secrets.json',
  ])
    expect(check({ tool: 'read', path, cwd: home })).toContain(refused)
  expect(check({ tool: 'read', path: '~/.ultimate/env', cwd: home })).toBeUndefined()
  expect(
    check({ tool: 'read', path: '.ultimate/secrets.json', cwd: '/some/project' }),
  ).toBeUndefined()
  const spaced = storeCheck('/home/test user')
  expect(
    spaced({ tool: 'read', path: '/home/test\u00A0user/.ultimate/secrets.json', cwd: '/' }),
  ).toContain(refused)
})

it('names the Secrets section and the ${NAME} reference in its refusal', async () => {
  const home = await temp()
  const message = storeCheck(home)({
    tool: 'read',
    path: '~/.ultimate/secrets.json',
    cwd: home,
  })
  expect(message).toContain('Secrets section of the Settings page')
  expect(message).toContain('${NAME}')
})

it('registers the secrets.store check when secrets opens and removes it when it closes', async () => {
  const home = await temp()
  const resources = new Map<string, unknown>()
  const opens: (() => Promise<void>)[] = []
  const closes: (() => Promise<void>)[] = []
  let guards: GuardsService
  const host = {
    userHome: home,
    implement: () => undefined,
    resource<T>(key: string, create: () => T): T {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    onRelease: () => {},
    onOpen: (callback: () => Promise<void>) => void opens.push(callback),
    onClose: (callback: () => Promise<void>) => void closes.push(callback),
    need: (api: { name: string }) => {
      if (api.name === ToolGuards.name) return guards
      throw new Error(`Missing provider: ${api.name}`)
    },
  }
  guards = guardService(host)
  secrets(host as unknown as ExtensionHost)
  const open = async () => {
    for (const callback of opens) await callback()
  }
  const close = async () => {
    for (const callback of closes) await callback()
  }
  await close()
  await open()
  expect([...guardsOf(host as unknown as Pick<ExtensionHost, 'resource'>).keys()]).toEqual([
    'secrets.store',
  ])
  await close()
  expect(guardsOf(host as unknown as Pick<ExtensionHost, 'resource'>).size).toBe(0)
  await open()
  expect([...guardsOf(host as unknown as Pick<ExtensionHost, 'resource'>).keys()]).toEqual([
    'secrets.store',
  ])
  expect(guards.refuseRead('~/.ultimate/secrets.json', home)).toContain(refused)
})
