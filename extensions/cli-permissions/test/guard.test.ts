import { expect, it } from 'vitest'
import { resolveCommand } from '../matching.ts'
import { reloadOnSettings } from '../server.ts'
import { fixture } from './fixture.ts'

const softText = (command: string, pattern: string, source: string, message?: string) =>
  `\`${command}\` needs the user's request (rule \`${pattern}\`, soft, ${source}). If the user asked for this command, run it again as \`USER_APPROVED=1 ${command}\`. If not, ask the user first.` +
  (message ? ` ${message}` : '')

const hardText = (command: string, pattern: string, source: string, message?: string) =>
  `\`${command}\` needs the user's permission (rule \`${pattern}\`, hard, ${source}). Call \`request_permission\` with the command, a pattern that covers it, and the reason. In a subagent, report to your parent instead.` +
  (message ? ` ${message}` : '')

it('refuses a command under a soft rule with guidance and lets the marker through', async () => {
  const f = await fixture({
    user: { cliPermissions: { soft: ['sudo ln -sf * /usr/local/bin/*'] } },
  })
  expect(f.extension.name).toBe('cli-permissions')
  await f.open()
  expect(f.refuse('sudo ln -sf a /usr/local/bin/a')).toBe(
    softText('sudo ln -sf a /usr/local/bin/a', 'sudo ln -sf * /usr/local/bin/*', 'user settings'),
  )
  expect(f.refuse('USER_APPROVED=1 sudo ln -sf a /usr/local/bin/a')).toBeUndefined()
})

it('refuses a hard command with and without the marker and adds the rule message', async () => {
  const f = await fixture({
    user: {
      cliPermissions: { hard: [{ pattern: 'pip install *', message: 'Use uv instead of pip.' }] },
    },
  })
  await f.open()
  expect(f.refuse('pip install requests')).toBe(
    hardText('pip install requests', 'pip install *', 'user settings', 'Use uv instead of pip.'),
  )
  expect(f.refuse('USER_APPROVED=1 pip install requests')).toBe(
    hardText(
      'USER_APPROVED=1 pip install requests',
      'pip install *',
      'user settings',
      'Use uv instead of pip.',
    ),
  )
})

it('lets a specific allow rule override a broader soft rule, and refuses nothing without the key', async () => {
  const f = await fixture({
    user: { cliPermissions: { soft: ['sudo *'], allow: ['sudo systemctl status *'] } },
  })
  await f.open()
  expect(f.refuse('sudo systemctl status x')).toBeUndefined()
  expect(f.refuse('sudo ls')).toBe(softText('sudo ls', 'sudo *', 'user settings'))
  const none = await fixture()
  await none.open()
  expect(none.refuse('npm install lodash')).toBeUndefined()
})

it('applies the strictest level of a call and covers only the command after the marker', async () => {
  const f = await fixture({
    user: { cliPermissions: { soft: ['sudo a', 'sudo y'], hard: ['sudo b'] } },
  })
  await f.open()
  expect(f.refuse('sudo a && sudo b')).toBe(hardText('sudo b', 'sudo b', 'user settings'))
  expect(f.refuse('USER_APPROVED=1 true && sudo y')).toBe(
    softText('sudo y', 'sudo y', 'user settings'),
  )
})

it('matches wildcards, basenames, keywords, assignments and wrappers, and rejects partial words', async () => {
  const matches: [pattern: string, command: string][] = [
    ['sudo * install *', 'sudo apt-get install jq'],
    ['sudo apt-get *', 'sudo apt-get'],
    ['sudo *', '/usr/bin/sudo ls'],
    ['sudo x', 'for f in a; do sudo x; done'],
    ['sudo *', 'FOO=1 sudo ls'],
    ['sudo *', 'env FOO=1 sudo x'],
    ['sudo *', 'env -i sudo x'],
    ['sudo apt-get *', 'timeout 300 sudo -n apt-get install jq'],
    ['sudo *', 'nohup sudo x'],
    ['sudo *', 'nice -n 10 sudo x'],
    ['sudo *', 'time -p sudo x'],
    ['sudo *', 'xargs -n 1 sudo rm'],
    ['sudo *', 'sudo sh -c "a\nb"'],
  ]
  for (const [pattern, command] of matches) {
    const f = await fixture({ user: { cliPermissions: { soft: [pattern] } } })
    await f.open()
    expect(f.refuse(command), `${pattern} on ${command}`).toContain(
      `needs the user's request (rule \`${pattern}\`, soft, user settings)`,
    )
  }
  const misses: [pattern: string, command: string][] = [
    ['sudo *', 'sudoers'],
    ['apt-get *', 'apt-getx'],
  ]
  for (const [pattern, command] of misses) {
    const f = await fixture({ user: { cliPermissions: { soft: [pattern] } } })
    await f.open()
    expect(f.refuse(command), `${pattern} on ${command}`).toBeUndefined()
  }
})

it('prefers the most specific rule, then project, user, extension and built-in, and the stricter level in one source', async () => {
  const specific = await fixture({
    user: { cliPermissions: { allow: ['sudo *'], soft: ['sudo rm *'] } },
  })
  await specific.open()
  expect(specific.refuse('sudo rm x')).toBe(softText('sudo rm x', 'sudo rm *', 'user settings'))

  const projectOverUser = await fixture({
    user: { cliPermissions: { soft: ['sudo pair *'] } },
    project: { cliPermissions: { allow: ['sudo pair *'] } },
  })
  await projectOverUser.open()
  expect(projectOverUser.refuse('sudo pair x')).toBeUndefined()

  const userOverExtension = await fixture({
    user: { cliPermissions: { allow: ['sudo ext *'] } },
  })
  await userOverExtension.open()
  userOverExtension.rules.register('example', [{ pattern: 'sudo ext *', level: 'soft' }])
  expect(userOverExtension.refuse('sudo ext x')).toBeUndefined()

  // The built-in rules hold only the broad `sudo *`, so an equal-specificity case calls the resolver directly.
  const extension = {
    pattern: 'sudo up *',
    level: 'soft' as const,
    source: { kind: 'extension' as const, name: 'example' },
  }
  const builtIn = {
    pattern: 'sudo up *',
    level: 'hard' as const,
    source: { kind: 'built-in' as const },
  }
  expect(resolveCommand('sudo up x', [builtIn, extension])).toEqual(extension)

  const stricter = await fixture({
    user: { cliPermissions: { allow: ['sudo dup *'], soft: ['sudo dup *'] } },
  })
  await stricter.open()
  expect(stricter.refuse('sudo dup x')).toBe(softText('sudo dup x', 'sudo dup *', 'user settings'))
})

it('combines both settings files and skips an invalid entry with one notice naming the file and entry', async () => {
  const f = await fixture({
    user: { cliPermissions: { soft: ['sudo user-rule *', 42] } },
    project: { cliPermissions: { hard: ['sudo project-rule *'] } },
  })
  await f.open()
  expect(f.refuse('sudo user-rule x')).toBe(
    softText('sudo user-rule x', 'sudo user-rule *', 'user settings'),
  )
  expect(f.refuse('sudo project-rule x')).toBe(
    hardText('sudo project-rule x', 'sudo project-rule *', 'project settings'),
  )
  expect(f.notices).toHaveLength(1)
  expect(f.notices[0]).toContain(f.userFile)
  expect(f.notices[0]).toContain('42')
  await f.close()
  await f.open()
  expect(f.notices).toHaveLength(1)
})

it('exports reloadOnSettings and applies changed rules when opened again', async () => {
  expect(reloadOnSettings).toBe(true)
  const f = await fixture({
    user: { cliPermissions: { soft: ['npm old-user *'] } },
    project: { cliPermissions: { soft: ['npm old-project *'] } },
  })
  await f.open()
  expect(f.refuse('npm old-user x')).toBe(
    softText('npm old-user x', 'npm old-user *', 'user settings'),
  )
  expect(f.refuse('npm old-project x')).toBe(
    softText('npm old-project x', 'npm old-project *', 'project settings'),
  )
  await f.writeUser({ cliPermissions: { hard: ['npm new-user *'] } })
  await f.writeProject({ cliPermissions: { hard: ['npm new-project *'] } })
  await f.close()
  await f.open()
  expect(f.refuse('npm old-user x')).toBeUndefined()
  expect(f.refuse('npm old-project x')).toBeUndefined()
  expect(f.refuse('npm new-user x')).toBe(
    hardText('npm new-user x', 'npm new-user *', 'user settings'),
  )
  expect(f.refuse('npm new-project x')).toBe(
    hardText('npm new-project x', 'npm new-project *', 'project settings'),
  )
})

it('keeps extension rules across a reinstall, removes them on close, and refuses allow rules', async () => {
  const f = await fixture()
  await f.open()
  const remove = f.rules.register('example', [
    { pattern: 'npm soft-ext *', level: 'soft' },
    { pattern: 'npm hard-ext *', level: 'hard', message: 'Use the other tool.' },
  ])
  expect(f.refuse('npm soft-ext x')).toBe(softText('npm soft-ext x', 'npm soft-ext *', 'example'))
  expect(f.refuse('npm hard-ext x')).toBe(
    hardText('npm hard-ext x', 'npm hard-ext *', 'example', 'Use the other tool.'),
  )
  await f.close()
  await expect(f.close()).resolves.toBeUndefined()
  await expect(f.open()).resolves.toBeUndefined()
  expect(f.refuse('npm soft-ext x')).toBe(softText('npm soft-ext x', 'npm soft-ext *', 'example'))
  remove()
  expect(f.refuse('npm soft-ext x')).toBeUndefined()
  expect(f.refuse('npm hard-ext x')).toBeUndefined()
  expect(() => f.rules.register('bad', [{ pattern: 'sudo *', level: 'allow' as never }])).toThrow(
    'An extension cannot register an allow rule',
  )
  expect(f.refuse('npm x')).toBeUndefined()
})

it('refuses sudo commands with the built-in hard rule and ignores the user marker', async () => {
  const f = await fixture()
  await f.open()
  const commands = [
    'sudo ls',
    'sudo apt-get install -y jq',
    'sudo apt-get remove x',
    'sudo apt-get update',
  ]
  for (const command of commands) {
    expect(f.refuse(command)).toBe(hardText(command, 'sudo *', 'built-in rules'))
    expect(f.refuse(`USER_APPROVED=1 ${command}`)).toBe(
      hardText(`USER_APPROVED=1 ${command}`, 'sudo *', 'built-in rules'),
    )
  }
})

it('refuses sudo apt-get install and update by the project soft rules and keeps other sudo commands hard', async () => {
  const f = await fixture({
    project: {
      cliPermissions: { soft: ['sudo apt-get install *', 'sudo apt-get update *'] },
    },
  })
  await f.open()
  const soft: [string, string][] = [
    ['sudo apt-get install', 'sudo apt-get install *'],
    ['sudo apt-get install -y jq', 'sudo apt-get install *'],
    ['sudo apt-get update', 'sudo apt-get update *'],
    ['sudo apt-get update -qq', 'sudo apt-get update *'],
  ]
  for (const [command, pattern] of soft) {
    expect(f.refuse(command)).toBe(softText(command, pattern, 'project settings'))
    expect(f.refuse(`USER_APPROVED=1 ${command}`)).toBeUndefined()
  }
  for (const command of ['sudo apt-get remove x', 'sudo apt-get -y install x']) {
    expect(f.refuse(command)).toBe(hardText(command, 'sudo *', 'built-in rules'))
  }
})

it('lets a settings rule at the same pattern win over the built-in sudo rule', async () => {
  const f = await fixture()
  await f.open()
  expect(f.refuse('sudo ls')).toBe(hardText('sudo ls', 'sudo *', 'built-in rules'))
  await f.writeUser({ cliPermissions: { soft: ['sudo *'] } })
  await f.close()
  await f.open()
  expect(f.refuse('sudo ls')).toBe(softText('sudo ls', 'sudo *', 'user settings'))
  await f.writeUser({ cliPermissions: { allow: ['sudo *'] } })
  await f.close()
  await f.open()
  expect(f.refuse('sudo ls')).toBeUndefined()
})
