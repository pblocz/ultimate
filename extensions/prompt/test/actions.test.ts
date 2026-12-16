/**
 * The actions that describe what a conversation loads: the instruction files it reads and the skills of its folder.
 * Both answer for the folder the conversation works in, so the Info panel shows what the branch reads, not the project.
 */
import { mkdir, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Harness } from '@earendil-works/pi-durable'
import { beforeAll, expect, it } from 'vitest'
import type { ActionContext } from '@ultimate/server/actions.ts'
import { projectSkills } from '@ultimate/server/skills.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { temp } from '@ultimate/test/helpers.ts'
import { actions } from '../server.ts'

let root: string
let projectRoot: string
let userHome: string
let checkout: string
/** The folder each conversation works in. A conversation without one has no agent document yet. */
const folders = new Map<number, string>()
/** The conversations this fixture's harness knows; any other id is an error there, as it is in the real harness. */
const conversations = new Set<number>()

const host = {
  get projectRoot() {
    return projectRoot
  },
  get userHome() {
    return userHome
  },
  get home() {
    return join(root, 'runtime')
  },
  // The one harness call the actions make: the conversation's agent document names its folder.
  harness: () =>
    ({
      snapshot: async (_doc: unknown, id: number) => {
        if (!conversations.has(id)) throw new Error(`Unknown conversation: ${id}`)
        const cwd = folders.get(id)
        return cwd === undefined ? undefined : { cwd }
      },
    }) as unknown as Harness,
  // The real loader over this fixture, with no extensions, so the skill layers are the ones that load files.
  skills: (cwd: string) => projectSkills(host, cwd, []),
} as unknown as ExtensionHost

const asked = (id?: number): ActionContext => ({
  host,
  ...(id === undefined ? {} : { conversationId: id }),
  signal: new AbortController().signal,
  exec: () => {
    throw new Error('the actions run no command')
  },
})

beforeAll(async () => {
  root = await realpath(await temp('ultimate-prompt-actions-'))
  projectRoot = join(root, 'project')
  userHome = join(root, 'user')
  checkout = join(root, 'checkout')
  await mkdir(join(userHome, '.ultimate'), { recursive: true })
  await writeFile(join(userHome, '.ultimate/AGENTS.md'), 'user')
  // The project root is not a repository, so the checkout below is not one of the project's own checkouts: its files
  // come after the project's instead of replacing them.
  await mkdir(projectRoot, { recursive: true })
  await writeFile(join(projectRoot, 'AGENTS.md'), 'project')
  await mkdir(join(checkout, '.git'), { recursive: true })
  await writeFile(join(checkout, 'AGENTS.md'), 'checkout')
  await mkdir(join(checkout, '.pi/skills/inspect'), { recursive: true })
  await writeFile(
    join(checkout, '.pi/skills/inspect/SKILL.md'),
    '---\nname: inspect\ndescription: Inspect the checkout\n---\nInspect.\n',
  )
  await mkdir(join(checkout, '.pi/skills/broken'), { recursive: true })
  await writeFile(
    join(checkout, '.pi/skills/broken/SKILL.md'),
    '---\nname: broken\n---\nNo description.\n',
  )
  // 2 works in the project root, 3 in the checkout, and 4 has not run yet: it names no folder at all.
  for (const id of [2, 3, 4]) conversations.add(id)
  folders.set(2, projectRoot)
  folders.set(3, checkout)
})

/**
 * The answer's files inside this fixture, relative to it. Pi also reads every `AGENTS.md` from above the folder, and a
 * temporary folder can sit below one (the lander's do), so the test keeps to the files it created.
 */
const fixtureFiles = (paths: string[]) =>
  paths.filter((path) => path.startsWith(root + '/')).map((path) => path.slice(root.length + 1))

/** The user's file, then the project's: what every conversation reads first. */
const projectFiles = ['user/.ultimate/AGENTS.md', 'project/AGENTS.md']

it("answers the files of the conversation's own folder after the user's and the project's", async () => {
  expect(fixtureFiles(await actions.contextFiles(null, asked(3)))).toEqual([
    ...projectFiles,
    'checkout/AGENTS.md',
  ])
})

it('answers only the user and project files for a conversation in the project root', async () => {
  expect(fixtureFiles(await actions.contextFiles(null, asked(2)))).toEqual(projectFiles)
})

it('answers the project files for a conversation that names no folder, and for a call with none', async () => {
  expect(fixtureFiles(await actions.contextFiles(null, asked(4)))).toEqual(projectFiles)
  expect(fixtureFiles(await actions.contextFiles(null, asked()))).toEqual(projectFiles)
})

it("answers the skills of the conversation's own folder, and none of them for the project", async () => {
  const found = await actions.skills(null, asked(3))
  expect(found.skills.map((skill) => [skill.name, skill.scope])).toEqual([['inspect', 'project']])
  expect((await actions.skills(null, asked(2))).skills).toEqual([])
})

it('names a skill file Pi rejects in the warnings of the conversation whose folder holds it', async () => {
  const broken = join(checkout, '.pi/skills/broken/SKILL.md')
  expect((await actions.skills(null, asked(3))).skillDiagnostics).toEqual([
    { type: 'warning', message: 'description is required', path: broken },
  ])
  expect((await actions.skills(null, asked(2))).skillDiagnostics).toEqual([])
})
