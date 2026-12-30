import type { ConversationId } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import type { ActionContext } from '@ultimate/server/actions.ts'
import type { Allowance, CliPermissionsList } from '../refs.ts'
import { actions, userActions } from '../server.ts'
import { fixture } from './fixture.ts'

const ctxOf = (host: unknown) => ({ host }) as ActionContext

it('lists the rules of each source, the banned patterns with their source, the paths and trust, and adds no notice', async () => {
  const f = await fixture({
    trusted: true,
    user: {
      cliPermissions: {
        allow: ['sudo systemctl status *'],
        hard: [{ pattern: 'pip install *', message: 'Use uv instead of pip.' }],
        soft: ['user soft *', 42],
        banned: ['sudo rm *'],
      },
    },
    project: { cliPermissions: { soft: ['sudo apt-get install *'] } },
  })
  await f.open()
  // Opening reports the invalid entry once; the list action reports no notice of its own.
  expect(f.notices).toHaveLength(1)
  f.rules.register('example extension', [{ pattern: 'example-cli deploy *', level: 'soft' }])
  const ctx = ctxOf(f.host)
  const result = (await actions.list(null, ctx)) as CliPermissionsList
  expect(result).toStrictEqual({
    projectPath: f.projectFile,
    userPath: f.userFile,
    trusted: true,
    project: [{ pattern: 'sudo apt-get install *', level: 'soft' }],
    user: [
      { pattern: 'sudo systemctl status *', level: 'allow' },
      { pattern: 'user soft *', level: 'soft' },
      { pattern: 'pip install *', level: 'hard', message: 'Use uv instead of pip.' },
    ],
    extensions: [
      { pattern: 'example-cli deploy *', level: 'soft', extension: 'example extension' },
    ],
    builtIn: [{ pattern: 'sudo *', level: 'hard' }],
    banned: { patterns: ['sudo rm *'], source: 'user' },
  })
  expect(f.notices).toHaveLength(1)

  // Reading the settings files again reports a changed project banned list as its source.
  await f.writeProject({ cliPermissions: { soft: ['sudo apt-get install *'], banned: ['sudo *'] } })
  const projectBanned = (await actions.list(null, ctx)) as CliPermissionsList
  expect(projectBanned.banned).toStrictEqual({ patterns: ['sudo *'], source: 'project' })
  expect(f.notices).toHaveLength(1)

  // Without a configured list the defaults apply.
  await f.writeProject({ cliPermissions: { soft: ['sudo apt-get install *'] } })
  await f.writeUser({
    cliPermissions: {
      allow: ['sudo systemctl status *'],
      hard: [{ pattern: 'pip install *', message: 'Use uv instead of pip.' }],
      soft: ['user soft *', 42],
    },
  })
  const defaults = (await actions.list(null, ctx)) as CliPermissionsList
  expect(defaults.banned).toStrictEqual({
    patterns: [
      'sudo *',
      'sudo bash *',
      'sudo bash -c *',
      'sudo sh *',
      'sudo sh -c *',
      'sudo rm *',
      'sudo rm -rf *',
      'sudo su *',
    ],
    source: 'defaults',
  })
  expect(f.notices).toHaveLength(1)

  // An untrusted project contributes no project rules and returns the trust flag.
  f.setTrusted(false)
  const untrusted = (await actions.list(null, ctx)) as CliPermissionsList
  expect(untrusted.trusted).toBe(false)
  expect(untrusted.project).toEqual([])
  expect(untrusted.user).toHaveLength(3)
  expect(f.notices).toHaveLength(1)

  // Without a project access decision the project is untrusted and its rules do not apply.
  const noAccess = (await actions.list(
    null,
    ctxOf({ ...f.host, projectAccess: undefined }),
  )) as CliPermissionsList
  expect(noAccess.trusted).toBe(false)
  expect(noAccess.project).toEqual([])
})

it('ends a 1-hour allowance in memory and the document, leaving other conversations and once allowances, and a second end is false', async () => {
  const now = 5_000_000
  const pattern = 'sudo apt-get install *'
  const allowances: Allowance[] = [
    { conversation: 42, kind: 'pattern', value: pattern, endsAt: now + 3_600_000 },
    {
      conversation: 42,
      kind: 'pattern',
      value: 'sudo systemctl restart *',
      endsAt: now + 3_600_000,
    },
    { conversation: 42, kind: 'once', value: 'sudo apt-get install jq', endsAt: now + 3_600_000 },
    { conversation: 42, kind: 'once', value: pattern, endsAt: now + 3_600_000 },
    { conversation: 77, kind: 'pattern', value: pattern, endsAt: now + 3_600_000 },
  ]
  const f = await fixture({
    user: { cliPermissions: { hard: ['sudo *'] } },
    now: () => now,
    docs: new Map([['cli-permissions.allowances:1', { allowances }]]),
  })
  await f.open()
  const ctx = ctxOf(f.host)
  const call = (conversation: number, callId: string) => ({
    conversationId: conversation as ConversationId,
    callId,
  })
  const command = 'sudo apt-get install vim'
  expect(f.refuse(command, call(42, 'a'))).toBeUndefined()

  await expect(actions.end({ conversation: 42, value: '  ' }, ctx)).rejects.toThrow('Value')
  await expect(actions.end({ conversation: 42, value: 42 }, ctx)).rejects.toThrow('Value')
  await expect(actions.end({ conversation: 0, value: pattern }, ctx)).rejects.toThrow(
    'Conversation',
  )
  await expect(actions.end({ conversation: 1.5, value: pattern }, ctx)).rejects.toThrow(
    'Conversation',
  )
  await expect(actions.end({ conversation: '42', value: pattern }, ctx)).rejects.toThrow(
    'Conversation',
  )
  await expect(actions.end({ conversation: 1, value: 'no match *' }, ctx)).resolves.toEqual({
    ended: false,
  })

  expect(await actions.end({ conversation: 42, value: pattern }, ctx)).toEqual({ ended: true })
  const kept = allowances.slice(1)
  expect(f.allowanceList()).toEqual(kept)
  expect(f.docStore.get('cli-permissions.allowances:1')).toEqual({ allowances: kept })
  // The check refuses the command that the ended allowance covered, here and after the extension opens again.
  expect(f.refuse(command, call(42, 'b'))).toContain("needs the user's permission")
  expect(f.refuse(command, call(77, 'c'))).toBeUndefined()

  expect(await actions.end({ conversation: 42, value: pattern }, ctx)).toEqual({ ended: false })
  expect(f.allowanceList()).toEqual(kept)
  expect(f.docStore.get('cli-permissions.allowances:1')).toEqual({ allowances: kept })

  const next = await fixture({
    user: { cliPermissions: { hard: ['sudo *'] } },
    now: () => now,
    docs: f.docStore,
  })
  await next.open()
  expect(next.refuse(command, call(42, 'd'))).toContain("needs the user's permission")
  expect(next.refuse(command, call(77, 'e'))).toBeUndefined()
  // The once allowance stayed and covers its exact command.
  expect(next.refuse('sudo apt-get install jq', call(42, 'f'))).toBeUndefined()
})

it('keeps end for the user only', () => {
  expect(userActions).toEqual(['end'])
  expect(userActions).not.toContain('list')
})
