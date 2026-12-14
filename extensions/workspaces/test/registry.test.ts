/**
 * What workspaces registers: its user actions and the service other extensions call. `setupGit` went with the coding
 * onboarding's Git card, its only caller.
 */
import { expect, it } from 'vitest'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import workspaces, { actions } from '../server.ts'

it('registers no setupGit action and no setupGit service member', () => {
  expect(Object.keys(actions)).not.toContain('setupGit')

  // The service the extension registers for other extensions, built over a host that records it and runs nothing.
  const implemented = new Map<string, object>()
  const host = {
    home: '/tmp/ultimate-workspaces-registry',
    projectRoot: '/tmp/ultimate-workspaces-registry',
    userHome: '/tmp/ultimate-workspaces-registry',
    harness: () => ({ commit: async () => undefined }),
    need: () => ({ concluded: async () => [] }),
    notice: () => undefined,
    want: () => undefined,
    resource: (_key: string, create: () => unknown) => create(),
    implement: (api: { name: string }, service: object) => implemented.set(api.name, service),
    react: () => undefined,
    onOpen: () => undefined,
    onClose: () => undefined,
    onRelease: () => undefined,
  } as unknown as ExtensionHost
  workspaces(host)
  const service = implemented.get('workspaces')!
  expect(Object.keys(service)).toEqual(expect.not.arrayContaining(['setupGit']))
  expect(Object.keys(service).toSorted()).toEqual(
    expect.arrayContaining([
      'create',
      'discard',
      'doc',
      'get',
      'git',
      'land',
      'registerGate',
      'release',
      'submitting',
    ]),
  )
})
