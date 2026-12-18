import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { ProjectTrustStore } from '@earendil-works/pi-coding-agent'
import { afterEach, expect, it } from 'vitest'
import { discoverExtensions } from '../server/discovery.ts'
import { expandSkillCommand, projectSkills } from '../server/skills.ts'
import { skillRows } from '@ultimate/ext/prompt/server.ts'
import { removeTemp, temp } from './helpers.ts'

let home: string
afterEach(() => removeTemp(home))

async function skill(path: string, frontmatter: string, body = 'Do the thing.') {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, `---\n${frontmatter}\n---\n${body}\n`)
}

async function text(path: string, content: string) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, content)
}

async function setup() {
  home = await temp()
  const host = {
    ultimateRoot: join(home, 'clone'),
    projectRoot: join(home, 'project'),
    userHome: join(home, 'user'),
    home: join(home, 'runtime'),
  }
  await mkdir(host.projectRoot, { recursive: true })
  // The installed application's own skills/ folder is not a skill source: skills come from extensions.
  await skill(
    join(host.ultimateRoot, 'skills/installed/SKILL.md'),
    'name: installed\ndescription: Installed folder skill',
  )
  await skill(
    join(host.ultimateRoot, 'extensions/shipping/skills/ship/SKILL.md'),
    'name: ship\ndescription: Extension ship',
  )
  await skill(
    join(host.userHome, '.ultimate/skills/ship/SKILL.md'),
    'name: ship\ndescription: User ship',
  )
  // The personal Agent Skills folder belongs to other agents and is never read.
  await skill(
    join(host.userHome, '.agents/skills/shared/SKILL.md'),
    'name: shared\ndescription: Personal Agent Skills folder',
  )
  await skill(
    join(host.projectRoot, '.agents/skills/team/SKILL.md'),
    'name: team\ndescription: Team skill\ndisable-model-invocation: true',
  )
  await skill(join(host.projectRoot, '.ultimate/skills/broken/SKILL.md'), 'name: broken')
  return host
}

const extensions = (host: { ultimateRoot: string }, enabled = true) => [
  {
    name: 'shipping',
    path: join(host.ultimateRoot, 'extensions/shipping'),
    enabled,
    source: 'builtin' as const,
  },
]

it('loads every scope, lets later scopes override and keeps Pi diagnostics', async () => {
  const host = await setup()
  const untrusted = skillRows(projectSkills(host, host.projectRoot, extensions(host)))
  // The project's .agents and .ultimate skills wait for the project to be trusted.
  expect(untrusted.skills.map((s) => [s.name, s.scope, s.description])).toEqual([
    ['ship', 'user', 'User ship'],
  ])
  expect(untrusted.skills[0]?.overrides).toEqual([
    join(host.ultimateRoot, 'extensions/shipping/skills/ship/SKILL.md'),
  ])
  expect(untrusted.skillDiagnostics).toEqual([])

  new ProjectTrustStore(join(host.userHome, '.ultimate')).set(host.projectRoot, true)
  const trusted = skillRows(projectSkills(host, host.projectRoot, extensions(host)))
  expect(trusted.skills.find((s) => s.name === 'team')).toMatchObject({
    scope: 'project',
    manual: true,
  })
  expect(trusted.skills.some((s) => s.name === 'broken' || s.name === 'shared')).toBe(false)
  expect(trusted.skillDiagnostics).toEqual([
    {
      type: 'warning',
      message: 'description is required',
      path: join(host.projectRoot, '.ultimate/skills/broken/SKILL.md'),
    },
  ])
})

it('marks a skill always in its own file, and the winning skill decides', async () => {
  const host = await setup()
  const userSkills = join(host.userHome, '.ultimate/skills')
  await skill(
    join(userSkills, 'style/SKILL.md'),
    'name: style\ndescription: House style\nalways: true',
    'Write plainly.',
  )
  await skill(
    join(userSkills, 'quiet/SKILL.md'),
    'name: quiet\ndescription: Explicitly on demand\nalways: false',
  )
  await skill(
    join(userSkills, 'quoted/SKILL.md'),
    'name: quoted\ndescription: Not a boolean\nalways: "true"',
  )
  await skill(
    join(userSkills, 'manual/SKILL.md'),
    'name: manual\ndescription: Manual only\nalways: true\ndisable-model-invocation: true',
  )
  await skill(
    join(userSkills, 'pinned/SKILL.md'),
    'name: pinned\ndescription: User pinned\nalways: true',
  )
  new ProjectTrustStore(join(host.userHome, '.ultimate')).set(host.projectRoot, true)
  // A later skill of the same name replaces the mark with its own: this one stays on demand.
  await skill(
    join(host.projectRoot, '.ultimate/skills/pinned/SKILL.md'),
    'name: pinned\ndescription: Project pinned\nalways: false',
  )
  const loaded = projectSkills(host, host.projectRoot, extensions(host))
  const info = skillRows(loaded)
  const byName = Object.fromEntries(info.skills.map((entry) => [entry.name, entry]))
  const bodies = Object.fromEntries(loaded.skills.map((entry) => [entry.name, entry.alwaysBody]))
  expect(bodies.style).toBe('Write plainly.')
  expect(byName.style).not.toHaveProperty('always')
  expect(bodies.quiet).toBeUndefined()
  expect(bodies.quoted).toBeUndefined()
  // An unmarked skill, and a marked one that a later skill replaces with `always: false`, stay on demand.
  expect(bodies.ship).toBeUndefined()
  expect(byName.pinned).toMatchObject({
    scope: 'project',
    description: 'Project pinned',
    overrides: [join(userSkills, 'pinned/SKILL.md')],
  })
  expect(bodies.pinned).toBeUndefined()
  // Manual-only wins and the existing diagnostics name the conflict.
  expect(byName.manual).toMatchObject({ manual: true })
  expect(bodies.manual).toBeUndefined()
  expect(info.skillDiagnostics).toEqual(
    expect.arrayContaining([
      {
        type: 'warning',
        message: 'always is ignored with disable-model-invocation',
        path: join(userSkills, 'manual/SKILL.md'),
      },
    ]),
  )
  // The user still runs any skill by hand, an always one or a manual-only one.
  expect(expandSkillCommand('/skill:style', loaded.skills)).toContain('<skill name="style"')
  expect(expandSkillCommand('/skill:manual go', loaded.skills)).toContain('<skill name="manual"')
})

it('waits for the project trust before a working directory skill sends its body', async () => {
  const host = await setup()
  const cwd = join(host.projectRoot, 'checkout')
  await skill(
    join(cwd, '.pi/skills/pinned/SKILL.md'),
    'name: pinned\ndescription: Checkout pinned\nalways: true',
    'Injected by the checkout.',
  )
  const untrusted = projectSkills(host, cwd, extensions(host))
  const pinned = untrusted.skills.find((entry) => entry.name === 'pinned')
  // Listed and runnable by hand as before, but the checkout's text does not enter the prompt yet.
  expect(pinned).toMatchObject({ scope: 'project', description: 'Checkout pinned' })
  expect(pinned?.alwaysBody).toBeUndefined()
  expect(expandSkillCommand('/skill:pinned', untrusted.skills)).toContain(
    'Injected by the checkout.',
  )
  new ProjectTrustStore(join(host.userHome, '.ultimate')).set(host.projectRoot, true)
  expect(
    projectSkills(host, cwd, extensions(host)).skills.find((entry) => entry.name === 'pinned')
      ?.alwaysBody,
  ).toBe('Injected by the checkout.')
})

it.each(['outside', 'nested'])(
  'uses the working directory checkout trust (%s)',
  async (location) => {
    const host = await setup()
    const checkout = join(location === 'outside' ? home : host.projectRoot, 'other')
    const cwd = join(checkout, 'app')
    await mkdir(join(checkout, '.git'), { recursive: true })
    await skill(
      join(cwd, '.pi/skills/other/SKILL.md'),
      'name: other\ndescription: Other project skill\nalways: true',
      'Other project instructions.',
    )
    const trust = new ProjectTrustStore(join(host.userHome, '.ultimate'))
    trust.set(host.projectRoot, true)
    const loaded = () => projectSkills(host, cwd, extensions(host)).skills
    expect(loaded().find((entry) => entry.name === 'other')).toMatchObject({ scope: 'project' })
    expect(loaded().find((entry) => entry.name === 'other')?.alwaysBody).toBeUndefined()
    expect(expandSkillCommand('/skill:other', loaded())).toContain('Other project instructions.')
    trust.set(checkout, true)
    expect(loaded().find((entry) => entry.name === 'other')?.alwaysBody).toBe(
      'Other project instructions.',
    )
  },
)

it('expands /skill:name args as Pi does and leaves anything else alone', async () => {
  const host = await setup()
  const { skills } = projectSkills(host, host.projectRoot, extensions(host))
  const path = join(host.userHome, '.ultimate/skills/ship/SKILL.md')
  expect(expandSkillCommand('/skill:ship  to staging ', skills)).toBe(
    `<skill name="ship" location="${path}">\nReferences are relative to ${dirname(path)}.\n\nDo the thing.\n</skill>\n\nto staging`,
  )
  expect(expandSkillCommand('/skill:ship', skills)).toMatch(/<\/skill>$/)
  expect(expandSkillCommand('/skill:unknown go', skills)).toBe('/skill:unknown go')
  expect(expandSkillCommand('please /skill:ship', skills)).toBe('please /skill:ship')
})

const baseShip = (host: { ultimateRoot: string }) =>
  join(host.ultimateRoot, 'extensions/shipping/skills/ship/SKILL.md')
const userSkills = (host: { userHome: string }) => join(host.userHome, '.ultimate/skills')
/** The fixture's user `ship` copy would replace the extension base; drop it to overlay the base. */
const dropUserShip = (host: { userHome: string }) =>
  rm(join(userSkills(host), 'ship'), { recursive: true, force: true })

it('merges a user SKILL.append.md into a copy of the base skill under the runtime home', async () => {
  const host = await setup()
  await dropUserShip(host)
  const base = baseShip(host)
  await text(join(userSkills(host), 'ship/SKILL.append.md'), '\n  Append the staging note.  \n')
  const ship = projectSkills(host, host.projectRoot, extensions(host)).skills.find(
    (entry) => entry.name === 'ship',
  )
  expect(ship?.filePath).not.toBe(base)
  expect(ship).not.toHaveProperty('alwaysBody')
  expect(ship?.filePath.startsWith(join(host.home, 'skills'))).toBe(true)
  expect(basename(dirname(ship!.filePath))).toBe('ship')
  expect(basename(dirname(dirname(ship!.filePath)))).toMatch(/^[0-9a-f]{12}$/)
  expect(readFileSync(ship!.filePath, 'utf8')).toBe(
    '---\nname: ship\ndescription: Extension ship\n---\n\nDo the thing.\n\nAppend the staging note.\n',
  )
  expect(readFileSync(base, 'utf8')).not.toContain('Append the staging note.')
})

it('puts SKILL.prepend.md after the base frontmatter and before the base body', async () => {
  const host = await setup()
  await dropUserShip(host)
  await text(join(userSkills(host), 'ship/SKILL.prepend.md'), 'Prepend the staging note.')
  const ship = projectSkills(host, host.projectRoot, extensions(host)).skills.find(
    (entry) => entry.name === 'ship',
  )
  expect(readFileSync(ship!.filePath, 'utf8')).toBe(
    '---\nname: ship\ndescription: Extension ship\n---\n\nPrepend the staging note.\n\nDo the thing.\n',
  )
})

it('merges user and trusted project overlays in layer order around the base body', async () => {
  const host = await setup()
  await dropUserShip(host)
  await text(join(userSkills(host), 'ship/SKILL.prepend.md'), 'user-prepend')
  await text(join(userSkills(host), 'ship/SKILL.append.md'), 'user-append')
  new ProjectTrustStore(join(host.userHome, '.ultimate')).set(host.projectRoot, true)
  await text(join(host.projectRoot, '.ultimate/skills/ship/SKILL.prepend.md'), 'project-prepend')
  await text(join(host.projectRoot, '.ultimate/skills/ship/SKILL.append.md'), 'project-append')
  const ship = projectSkills(host, host.projectRoot, extensions(host)).skills.find(
    (entry) => entry.name === 'ship',
  )
  const merged = readFileSync(ship!.filePath, 'utf8')
  const order = [
    'user-prepend',
    'project-prepend',
    'Do the thing.',
    'user-append',
    'project-append',
  ].map((marker) => merged.indexOf(marker))
  expect(order).not.toContain(-1)
  expect(order).toEqual(order.toSorted((left, right) => left - right))
})

it('copies the base supporting files into the merged folder and none from the overlay folder', async () => {
  const host = await setup()
  await dropUserShip(host)
  await text(join(dirname(baseShip(host)), 'references/guide.md'), 'Base guide.')
  await text(join(userSkills(host), 'ship/SKILL.append.md'), 'Append.')
  await text(join(userSkills(host), 'ship/references/extra.md'), 'Overlay extra.')
  const ship = projectSkills(host, host.projectRoot, extensions(host)).skills.find(
    (entry) => entry.name === 'ship',
  )
  const dir = dirname(ship!.filePath)
  expect(readFileSync(join(dir, 'references/guide.md'), 'utf8')).toBe('Base guide.')
  expect(existsSync(join(dir, 'references/extra.md'))).toBe(false)
})

it('updates the merged copy on each load and returns to the base skill when the overlay is removed', async () => {
  const host = await setup()
  await dropUserShip(host)
  const base = baseShip(host)
  await text(join(dirname(base), 'references/old.md'), 'Old reference.')
  await text(join(userSkills(host), 'ship/SKILL.append.md'), 'First append.')
  const load = () =>
    projectSkills(host, host.projectRoot, extensions(host)).skills.find(
      (entry) => entry.name === 'ship',
    )!
  const first = load()
  expect(readFileSync(first.filePath, 'utf8')).toContain('First append.')
  await skill(base, 'name: ship\ndescription: Extension ship', 'Changed base.')
  await rm(join(dirname(base), 'references/old.md'))
  await writeFile(join(userSkills(host), 'ship/SKILL.append.md'), 'Second append.')
  const second = load()
  expect(second.filePath).toBe(first.filePath)
  const merged = readFileSync(second.filePath, 'utf8')
  expect(merged).toContain('Changed base.')
  expect(merged).toContain('Second append.')
  expect(merged).not.toContain('First append.')
  expect(existsSync(join(dirname(second.filePath), 'references/old.md'))).toBe(false)
  await rm(join(userSkills(host), 'ship'), { recursive: true, force: true })
  await rm(dirname(dirname(second.filePath)), { recursive: true, force: true })
  const third = load()
  expect(third.filePath).toBe(base)
  expect(readdirSync(join(host.home, 'skills'))).toEqual([])
})

it('keeps merged folders of two working directories apart and prunes only the one whose overlay is gone', async () => {
  const host = await setup()
  await dropUserShip(host)
  const a = join(host.projectRoot, 'a')
  const b = join(host.projectRoot, 'b')
  await text(join(a, '.pi/skills/ship/SKILL.append.md'), 'A append.')
  await text(join(b, '.pi/skills/ship/SKILL.append.md'), 'B append.')
  const load = (cwd: string) =>
    projectSkills(host, cwd, extensions(host)).skills.find((entry) => entry.name === 'ship')!
  const first = load(a)
  const second = load(b)
  expect(second.filePath).not.toBe(first.filePath)
  expect(readFileSync(first.filePath, 'utf8')).toContain('A append.')
  expect(readFileSync(second.filePath, 'utf8')).toContain('B append.')
  expect(existsSync(dirname(first.filePath))).toBe(true)
  expect(existsSync(dirname(second.filePath))).toBe(true)
  await rm(join(a, '.pi/skills/ship'), { recursive: true, force: true })
  expect(load(a).filePath).toBe(baseShip(host))
  expect(existsSync(dirname(first.filePath))).toBe(false)
  expect(existsSync(dirname(second.filePath))).toBe(true)
})

it('uses only a later full SKILL.md and warns that the marker beside it is ignored', async () => {
  const host = await setup()
  const marker = join(userSkills(host), 'ship/SKILL.append.md')
  await writeFile(marker, 'Ignored text.')
  const { skills, diagnostics } = projectSkills(host, host.projectRoot, extensions(host))
  const ship = skills.find((entry) => entry.name === 'ship')!
  expect(ship.description).toBe('User ship')
  expect(ship.filePath).toBe(join(userSkills(host), 'ship/SKILL.md'))
  expect(readFileSync(ship.filePath, 'utf8')).not.toContain('Ignored text.')
  expect(ship.overlays).toEqual([])
  expect(diagnostics).toContainEqual({
    type: 'warning',
    message: 'SKILL.append.md is ignored: the folder has SKILL.md',
    path: marker,
  })
})

it('adds nothing for an overlay file with no text', async () => {
  const host = await setup()
  await dropUserShip(host)
  await text(join(userSkills(host), 'ship/SKILL.append.md'), '  \n')
  const ship = projectSkills(host, host.projectRoot, extensions(host)).skills.find(
    (entry) => entry.name === 'ship',
  )
  expect(readFileSync(ship!.filePath, 'utf8')).toBe(
    '---\nname: ship\ndescription: Extension ship\n---\n\nDo the thing.\n',
  )
})

it('copies a linked base skill folder without changing the linked SKILL.md', async () => {
  const host = await setup()
  const real = join(home, 'linked-skill')
  await skill(join(real, 'SKILL.md'), 'name: linked\ndescription: Linked base', 'Linked body.')
  await symlink(real, join(host.ultimateRoot, 'extensions/shipping/skills/linked'))
  await text(join(userSkills(host), 'linked/SKILL.append.md'), 'Linked append.')
  const load = () =>
    projectSkills(host, host.projectRoot, extensions(host)).skills.find(
      (entry) => entry.name === 'linked',
    )!
  const first = load()
  expect(readFileSync(first.filePath, 'utf8')).toContain('Linked append.')
  load()
  expect(readFileSync(join(real, 'SKILL.md'), 'utf8')).toBe(
    '---\nname: linked\ndescription: Linked base\n---\nLinked body.\n',
  )
})

it('copies a linked SKILL.md file without changing the linked file', async () => {
  const host = await setup()
  await dropUserShip(host)
  const original = join(home, 'original-ship.md')
  await text(original, '---\nname: ship\ndescription: Extension ship\n---\nDo the thing.\n')
  const base = baseShip(host)
  await rm(base)
  await symlink(original, base)
  await text(join(userSkills(host), 'ship/SKILL.append.md'), 'Append marker.')
  const load = () =>
    projectSkills(host, host.projectRoot, extensions(host)).skills.find(
      (entry) => entry.name === 'ship',
    )!
  expect(readFileSync(load().filePath, 'utf8')).toContain('Append marker.')
  load()
  expect(readFileSync(original, 'utf8')).toBe(
    '---\nname: ship\ndescription: Extension ship\n---\nDo the thing.\n',
  )
})

it('warns for an overlay with no earlier skill of its name', async () => {
  const host = await setup()
  const folder = join(userSkills(host), 'ghost')
  await text(join(folder, 'SKILL.append.md'), 'Ghost text.')
  // Folders and files that hold no overlay add no skill and no warning.
  await text(join(userSkills(host), '.hidden/SKILL.append.md'), 'Hidden text.')
  await text(join(userSkills(host), 'plain/notes.txt'), 'Not an overlay.')
  // A marker path that is a directory cannot be read and adds nothing.
  await mkdir(join(userSkills(host), 'plain/SKILL.append.md'), { recursive: true })
  await symlink(join(home, 'missing'), join(userSkills(host), 'dead'))
  await skill(
    join(userSkills(host), 'loose.md'),
    'name: loose\ndescription: Loose skill',
    'Loose body.',
  )
  await text(join(userSkills(host), 'SKILL.append.md'), 'Loose marker.')
  await text(join(userSkills(host), 'loose/SKILL.append.md'), 'Loose overlay.')
  const { skills, diagnostics } = projectSkills(host, host.projectRoot, extensions(host))
  expect(skills.some((entry) => entry.name === 'ghost')).toBe(false)
  expect(skills.find((entry) => entry.name === 'loose')?.filePath).toBe(
    join(userSkills(host), 'loose.md'),
  )
  expect(diagnostics).toHaveLength(2)
  expect(diagnostics).toContainEqual({
    type: 'warning',
    message: 'An overlay needs an earlier skill named ghost',
    path: folder,
  })
  expect(diagnostics).toContainEqual({
    type: 'warning',
    message: 'An overlay needs an earlier skill named loose',
    path: join(userSkills(host), 'loose'),
  })
})

it('replaces an earlier overlay with a later full SKILL.md', async () => {
  const host = await setup()
  await dropUserShip(host)
  await text(join(userSkills(host), 'ship/SKILL.append.md'), 'User append.')
  new ProjectTrustStore(join(host.userHome, '.ultimate')).set(host.projectRoot, true)
  const projectFile = join(host.projectRoot, '.ultimate/skills/ship/SKILL.md')
  await skill(projectFile, 'name: ship\ndescription: Project ship', 'Project text.')
  const { skills, diagnostics } = projectSkills(host, host.projectRoot, extensions(host))
  const ship = skills.find((entry) => entry.name === 'ship')!
  expect(ship.filePath).toBe(projectFile)
  expect(ship.overrides).toEqual([baseShip(host)])
  expect(ship.overlays).toEqual([])
  expect(diagnostics.filter((entry) => entry.path?.includes('ship'))).toEqual([])
})

it('expands /skill:name with the prepended text, base body and appended text in that order', async () => {
  const host = await setup()
  await dropUserShip(host)
  await text(join(userSkills(host), 'ship/SKILL.prepend.md'), 'Prepend marker.')
  await text(join(userSkills(host), 'ship/SKILL.append.md'), 'Append marker.')
  const { skills } = projectSkills(host, host.projectRoot, extensions(host))
  const block = expandSkillCommand('/skill:ship', skills)
  const order = ['Prepend marker.', 'Do the thing.', 'Append marker.'].map((marker) =>
    block.indexOf(marker),
  )
  expect(order).not.toContain(-1)
  expect(order).toEqual(order.toSorted((left, right) => left - right))
})

it('keeps an untrusted working directory overlay out of the always body until trust', async () => {
  const host = await setup()
  await skill(
    join(host.ultimateRoot, 'extensions/shipping/skills/deploy/SKILL.md'),
    'name: deploy\ndescription: Extension deploy\nalways: true',
    'Base always text.',
  )
  const cwd = join(host.projectRoot, 'checkout')
  await text(join(cwd, '.pi/skills/deploy/SKILL.append.md'), 'Checkout append text.')
  const load = () =>
    projectSkills(host, cwd, extensions(host)).skills.find((entry) => entry.name === 'deploy')!
  const untrusted = load()
  expect(untrusted.alwaysBody).toBe('Base always text.')
  expect(expandSkillCommand('/skill:deploy', [untrusted])).toContain('Checkout append text.')
  new ProjectTrustStore(join(host.userHome, '.ultimate')).set(host.projectRoot, true)
  expect(load().alwaysBody).toBe('Base always text.\n\nCheckout append text.')
})

it('keeps the base path in the skill row, lists overlay markers, and names the base file in a warning', async () => {
  const host = await setup()
  await dropUserShip(host)
  const base = baseShip(host)
  const marker = join(userSkills(host), 'ship/SKILL.append.md')
  await text(marker, 'Append.')
  const guard = join(host.ultimateRoot, 'extensions/shipping/skills/guard/SKILL.md')
  await skill(
    guard,
    'name: guard\ndescription: Guarded\nalways: true\ndisable-model-invocation: true',
    'Guarded body.',
  )
  const guardMarker = join(userSkills(host), 'guard/SKILL.prepend.md')
  await text(guardMarker, 'Guard prepend.')
  const rows = skillRows(projectSkills(host, host.projectRoot, extensions(host)))
  expect(rows.skills.find((entry) => entry.name === 'ship')).toMatchObject({
    path: base,
    overlays: [marker],
  })
  expect(rows.skills.find((entry) => entry.name === 'guard')).toMatchObject({
    path: guard,
    overlays: [guardMarker],
  })
  expect(rows.skillDiagnostics).toContainEqual({
    type: 'warning',
    message: 'always is ignored with disable-model-invocation',
    path: guard,
  })
  expect(rows.skillDiagnostics.some((entry) => entry.path?.startsWith(host.home))).toBe(false)
})

it('loads enabled extensions in order below user and workspace skills, and nothing from a disabled one', async () => {
  const host = await setup()
  const folder = (name: string) => join(host.ultimateRoot, 'extensions', name)
  for (const [owner, name] of [
    ['alpha', 'shared'],
    ['alpha', 'alpha-only'],
    ['beta', 'shared'],
    ['off', 'off-only'],
    ['alpha', 'team'],
  ])
    await skill(
      join(folder(owner), 'skills', name, 'SKILL.md'),
      `name: ${name}\ndescription: ${owner} ${name}`,
    )
  // A facet's load priority can reverse host order; skill precedence follows discovery, like agent definitions.
  const owners = [
    { name: 'beta', path: folder('beta'), enabled: true, source: 'builtin' as const },
    { name: 'alpha', path: folder('alpha'), enabled: true, source: 'builtin' as const },
    { name: 'off', path: folder('off'), enabled: false, source: 'builtin' as const },
  ]
  new ProjectTrustStore(join(host.userHome, '.ultimate')).set(host.projectRoot, true)
  const { skills } = skillRows(projectSkills(host, host.projectRoot, owners))
  const byName = Object.fromEntries(skills.map((s) => [s.name, s]))
  expect(Object.keys(byName).toSorted()).toEqual(['alpha-only', 'shared', 'ship', 'team'])
  // The later extension wins a name, and Info names the hidden file.
  expect(byName.shared).toMatchObject({
    scope: 'extension',
    extension: 'beta',
    description: 'beta shared',
    overrides: [join(folder('alpha'), 'skills/shared/SKILL.md')],
  })
  expect(byName['alpha-only']).toMatchObject({ scope: 'extension', extension: 'alpha' })
  // A trusted workspace skill replaces an extension skill of the same name.
  expect(byName.team).toMatchObject({
    scope: 'project',
    overrides: [join(folder('alpha'), 'skills/team/SKILL.md')],
  })
  expect(byName.team).not.toHaveProperty('extension')
  // Without enabled extensions, the same host lists only its user and workspace skills.
  const none = skillRows(projectSkills(host, host.projectRoot, [])).skills.map((s) => s.name)
  expect(none.toSorted()).toEqual(['ship', 'team'])
  expect(
    skillRows(projectSkills(host, host.projectRoot, extensions(host, false))).skills.find(
      (s) => s.name === 'ship',
    ),
  ).toMatchObject({ scope: 'user', overrides: [] })
})

it('loads the drive-browser skill from the enabled built-in browser extension', async () => {
  home = await temp()
  const ultimateRoot = resolve('.')
  const projectRoot = join(home, 'project')
  const userHome = join(home, 'user')
  await mkdir(projectRoot, { recursive: true })
  const discovered = await discoverExtensions(ultimateRoot, projectRoot, userHome)
  const found = projectSkills(
    { projectRoot, userHome, home: join(home, 'runtime') },
    projectRoot,
    discovered,
  ).skills.find((entry) => entry.name === 'drive-browser')
  expect(found).toMatchObject({
    scope: 'extension',
    extension: 'browser',
    filePath: resolve('extensions/browser/skills/drive-browser/SKILL.md'),
  })
})
