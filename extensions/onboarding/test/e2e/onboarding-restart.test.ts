/**
 * What the fast suite cannot prove: that the project choice, the finished first run and an unreadable trust store behave
 * across real process starts. Each test starts the server itself, from one shared source copy.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { beforeAll, expect, it } from 'vitest'
import { fauxServer, post, removeTemp, sourceCopy, temp } from '@ultimate/test/helpers.ts'

let source: string
beforeAll(async () => {
  source = await sourceCopy(await temp('ultimate-onboarding-source-'))
})

type Server = Awaited<ReturnType<typeof fauxServer>>

/** A project in a temporary home, and a server over it: `boot` starts one, as a restart does. */
async function fixture(files: Record<string, string> = {}) {
  const home = await temp('ultimate-onboarding-restart-')
  const project = join(home, 'project')
  await mkdir(project, { recursive: true })
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(project, path)), { recursive: true })
    await writeFile(join(project, path), content)
  }
  const boot = () =>
    fauxServer({
      ultimateRoot: source,
      projectRoot: project,
      userHome: home,
      home: join(home, 'state'),
      localSetup: false,
      firstRun: true,
    })
  return {
    home,
    project,
    boot,
    /** A new process over the same home, after closing `current`: what the last one wrote must still be there. */
    async reboot(current: Server) {
      await current.close()
      return boot()
    },
    async close(current: Server) {
      await current.close()
      await removeTemp(home)
    },
  }
}

const files = {
  '.ultimate/settings.json': JSON.stringify({
    defaultSurface: 'workbench',
    custom: { keep: 1 },
    extensions: { disable: ['automations'], extra: 'keep' },
  }),
  '.ultimate/extensions/x/README.md': '# X\n\nA local extension. Another sentence.',
  '.ultimate/extensions/x/server.ts':
    "import { defineExtension } from '@earendil-works/pi-durable'; export default defineExtension({ name: 'x' })",
  '.ultimate/agents/y.md': '---\nname: y\ndescription: Project agent\n---\nInspect the project.',
  '.ultimate/skills/local-skill/SKILL.md':
    '---\nname: local-skill\ndescription: Project skill\n---\nInspect.',
}

it('keeps the project choice and the finished first run across restarts', async () => {
  const one = await fixture(files)
  let server = await one.boot()
  const enabled = (name: string) =>
    server.extensions.info().find((entry) => entry.name === name)?.enabled
  const status = async () =>
    (await post(server, '/api/extensions/onboarding/actions/status', { args: {} })).data.result
  try {
    // Undecided: the project's extension and settings are not applied.
    expect(server.system.current().project).toMatchObject({ config: true, decision: null })
    expect(enabled('x')).toBe(false)
    expect(enabled('automations')).toBe(true)
    expect(await status()).toMatchObject({ firstRun: true })
    expect(
      (await post(server, '/api/extensions/onboarding/actions/decide', { args: { local: true } }))
        .status,
    ).toBe(200)
    expect((await post(server, '/api/extensions/onboarding/actions/firstRunDone', {})).status).toBe(
      200,
    )
    expect(enabled('x')).toBe(true)
    expect(enabled('automations')).toBe(false)

    server = await one.reboot(server)
    // Both live on disk: a second start applies the project and skips the first run.
    expect(server.system.current().project).toMatchObject({
      decision: true,
      settings: { defaultSurface: 'workbench', custom: { keep: 1 } },
    })
    expect(enabled('x')).toBe(true)
    expect(await status()).toMatchObject({ firstRun: false })
    await post(server, '/api/extensions/onboarding/actions/decide', { args: { local: false } })
    expect(enabled('x')).toBe(false)

    server = await one.reboot(server)
    // Letting the project go sticks too, and does not bring the first run back.
    expect(server.system.current().project.decision).toBe(false)
    expect(enabled('x')).toBe(false)
    expect(await status()).toMatchObject({ firstRun: false })
  } finally {
    await one.close(server)
  }
})

it('starts with an unreadable trust store, shows what the project replaces, and recovers when repaired', async () => {
  // A project extension that replaces the installed one of the same name, and a trust file nobody can read.
  const one = await fixture({ '.ultimate/README.md': 'x'.repeat(16383) + '😀' })
  await mkdir(join(one.project, '.ultimate/extensions/codemode'), { recursive: true })
  await mkdir(join(one.home, '.ultimate'), { recursive: true })
  await writeFile(join(one.home, '.ultimate/trust.json'), '{bad')
  let server = await one.boot()
  try {
    // The unreadable store is a diagnostic, not a failed start.
    expect(server.system.current().project.decision).toBe(null)
    expect(server.system.current().extensionDiagnostics.join(' ')).toContain(
      'Failed to read trust store',
    )
    // The README shows, capped so a huge one cannot flood the page.
    expect(server.system.current().project.readme).toBe('x'.repeat(16383) + '😀')
    const status = await post(server, '/api/extensions/onboarding/actions/status', { args: {} })
    expect(status.data.result.adds.replaces).toEqual(['codemode'])
    const rows = await post(server, '/api/extensions/onboarding/actions/extensions', { args: {} })
    expect(rows.data.result.find((row: { name: string }) => row.name === 'codemode')).toMatchObject(
      {
        source: 'project',
        replaces: 'builtin',
        enabled: false,
      },
    )
    // Repairing the store lets the project be chosen, and adoption writes nothing when it has no lists.
    await writeFile(join(one.home, '.ultimate/trust.json'), '{}')
    const choice = await post(server, '/api/extensions/onboarding/actions/decide', {
      args: { local: true },
    })
    expect(choice.status).toBe(200)
    const userFile = join(one.home, '.ultimate/settings.json')
    await writeFile(userFile, '{"custom":1}')
    const adopted = await post(server, '/api/extensions/onboarding/actions/adoptProjectSetup', {
      args: {},
    })
    expect(adopted.status).toBe(200)
    expect(await readFile(userFile, 'utf8')).toBe('{"custom":1}')
    expect(server.system.current().extensionDiagnostics.join(' ')).not.toContain(
      'Failed to read trust store',
    )
    server = await one.reboot(server)
    expect(server.system.current().project.decision).toBe(true)
  } finally {
    await one.close(server)
  }
})
