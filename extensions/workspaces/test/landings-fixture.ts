import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { afterAll } from 'vitest'
import { git } from 'ultimate-project-git-support/run'
import { SubmissionLanded } from '@ultimate/ext/workspaces/api.ts'
import type { LandedData } from '@ultimate/ext/workspaces/api.ts'
import { emit, EventLog } from '@ultimate/server/events.ts'
import { context } from '@ultimate/server/harness.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { seedHead, temp, until } from '@ultimate/test/helpers.ts'

export type Server = Awaited<ReturnType<typeof extensionHarness>>

const servers: Server[] = []
afterAll(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

/**
 * The extensions over one durable home, as the server opens them, with a project that is a Git repository on GitHub: a
 * landing of it has a compare link, and a landing of another repository can refuse one. `lineage` is off only where a
 * test says so; the landing note goes through `messages` and needs no `lineage`.
 */
export async function fixture(
  options: { lineage?: boolean; memory?: boolean; memorize?: string } = {},
) {
  const home = await temp('ultimate-landings-')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot)
  await git(projectRoot, 'init', '-q', '-b', 'main')
  await git(projectRoot, 'config', 'user.email', 'test@example.com')
  await git(projectRoot, 'config', 'user.name', 'Test')
  await git(projectRoot, 'remote', 'add', 'origin', 'git@github.com:acme/widgets.git')
  await writeFile(join(projectRoot, 'README.md'), 'The project\n')
  await git(projectRoot, 'add', '.')
  await git(projectRoot, 'commit', '-q', '-m', 'base')
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  // `web` needs the bundle and `update` the network: neither is a subject of these files.
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({
      extensions: {
        disable: [
          'web',
          'update',
          ...(options.lineage === false ? ['lineage'] : []),
          ...(options.memory === false ? ['memory'] : []),
        ],
      },
    }),
  )
  const respond: FauxResponseFactory = async (transcript) => {
    const [system, first] = transcript.messages
    const text = (content: unknown) =>
      typeof content === 'string'
        ? content
        : ((content ?? []) as { type: string; text?: string }[])
            .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
            .join('')
    // The project memory's distiller writes nothing unless a test scripted an answer, so an update settles at once.
    if (text(system?.content).startsWith('You keep a software project'))
      return fauxAssistantMessage(options.memorize ?? '{"ops":[]}')
    return fauxAssistantMessage(`echo ${text(first?.content)}`)
  }
  const server = await extensionHarness(
    { ultimateRoot: resolve('.'), projectRoot, userHome: home, home },
    (prepared) => prepared.faux!.setResponses([respond]),
  )
  await seedHead(server.harness)
  servers.push(server)
  return { server, projectRoot }
}

/** One landing of the lander's queue, as `workspaces.landed` carries it. */
export const landing = (submission: string, conversationId: number): LandedData => ({
  submission,
  conversationId,
  at: 3,
  sha: `${submission}abcdef0123`,
  base: '0000000',
  target: 'main',
  lander: 2,
  divergence: 'None',
  title: 'Land me',
  feature: 'Landing',
  commits: [{ sha: 'abc1234', subject: `feat: ${submission}` }],
  commitCount: 12,
  paths: ['landed.txt'],
  landedAt: Date.parse('2026-12-11T18:07:00Z'),
})

/** Emit `data` as the lander does, and return the event's id. */
export const land = async (server: Server, data: LandedData) =>
  (await server.harness.commit((tx) => emit(tx, SubmissionLanded, data), context)).id

/** How far the reactor of the landing notes has read: its cursor in the event log. */
export const cursor = async (server: Server) =>
  (await server.harness.snapshot(EventLog, ROOT_CONVERSATION_ID, context))?.cursors[
    'workspaces/landings'
  ] ?? 0
/**
 * Wait until the reactor of the landing notes handled the event `id`. The reactor is `lineage/landing-notes` before
 * ULT-116.2 moved it and `workspaces/landings` after, and these checks hold either way.
 */
export const handled = (server: Server, id: number) =>
  until(async () => {
    const cursors =
      (await server.harness.snapshot(EventLog, ROOT_CONVERSATION_ID, context))?.cursors ?? {}
    return (
      Math.max(cursors['workspaces/landings'] ?? 0, cursors['lineage/landing-notes'] ?? 0) >= id
    )
  })

/** The landing notes conversation 1 holds, oldest first. */
export const notes = async (server: Server): Promise<EntryRecord[]> =>
  (await server.root.context(context)).entries.filter((entry) => entry.kind === 'lineage.note')

/** A top-level conversation of the project's own model: a branch, or an ordinary chat that submits work. */
export async function submitter(server: Server) {
  const { model } = await server.root.agent(context)
  return server.harness.createConversation(
    { ownership: { kind: 'ownerless' }, agent: { model } },
    context,
  )
}

/** Wait until conversation 1 holds at least `count` landing notes, and return them all. */
export const noted = async (server: Server, count: number) => {
  await until(async () => (await notes(server)).length >= count)
  return notes(server)
}

/** The landing-note tasks of the project, as the reactor scheduled them. */
export const noteTasks = (server: Server) =>
  server.harness.commit(async (tx) => {
    const kinds = ['workspaces.landing-note', 'lineage.landing-note']
    const pages = await Promise.all(
      kinds.map((kind) => tx.scanTasks({ conversationId: ROOT_CONVERSATION_ID, kind }, 100)),
    )
    return pages.flatMap((page) => page.items)
  }, context)

/** Wait until every landing-note task of the project ended, on either owner of the note. */
export const notesSettled = (server: Server) =>
  until(async () => {
    const tasks = await server.harness.commit(async (tx) => {
      const kinds = ['workspaces.landing-note', 'lineage.landing-note']
      const pages = await Promise.all(
        kinds.map((kind) => tx.scanTasks({ conversationId: ROOT_CONVERSATION_ID, kind }, 100)),
      )
      return pages.flatMap((page) => page.items)
    }, context)
    return tasks.length > 0 && tasks.every((task) => task.state.status === 'terminal')
  })

/** The project memory stored on conversation 1, by slug. */
export const storedMemories = async (server: Server) => {
  const doc = server.extensions.doc('lineage.memory')
  if (!doc) return {}
  const stored = await server.harness.snapshot(doc, ROOT_CONVERSATION_ID, context)
  return (stored?.memories ?? {}) as Record<
    string,
    { kind: string; line: string; body: string; source?: string; updated: number }
  >
}

/** The memory updates the landings asked for, oldest first. */
export const updates = (server: Server) =>
  server.harness.commit(
    async (tx) =>
      (await tx.scanTasks({ conversationId: ROOT_CONVERSATION_ID, kind: 'lineage.memorize' }, 100))
        .items,
    context,
  )
