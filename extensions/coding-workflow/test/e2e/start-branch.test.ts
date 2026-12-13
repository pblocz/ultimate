import { execFileSync } from 'node:child_process'
import { mkdir, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import {
  AgentDoc,
  defineExtension,
  defineTask,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { Branch } from '@ultimate/ext/lineage/api.ts'
import { Started } from '@ultimate/ext/messages/api.ts'
import { Standing, Subagents } from '@ultimate/ext/subagents/api.ts'
import { Workspaces } from '@ultimate/ext/workspaces/workspaces.ts'
import { fauxServer, post, seedHead, sourceCopy, temp, until } from '@ultimate/test/helpers.ts'

let ultimateRoot: string
beforeAll(async () => {
  ultimateRoot = await sourceCopy(await temp())
})
const servers: Awaited<ReturnType<typeof fauxServer>>[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', args, { cwd, env: { ...process.env, GIT_CONFIG_COUNT: '0' } })

const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')

/**
 * A server on a fresh project, a Git repository unless `git` is false. `setup` makes folders and files in the paths
 * before the server starts, and returns the project's settings to write for it.
 */
async function fixture({
  git: repository = true,
  standing = true,
  setup,
}: {
  git?: boolean
  /** Open @ultimate's conversation; without it the standing coordinator has none bound. */
  standing?: boolean
  setup?: (paths: { home: string; projectRoot: string }) => Promise<object | undefined>
} = {}) {
  const home = await temp('ultimate-start-branch-')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot)
  if (repository) {
    git(projectRoot, 'init', '-q', '-b', 'main')
    git(projectRoot, 'config', 'user.email', 'test@example.com')
    git(projectRoot, 'config', 'user.name', 'Test')
    await writeFile(join(projectRoot, 'README.md'), 'base\n')
    git(projectRoot, 'add', '.')
    git(projectRoot, 'commit', '-qm', 'base')
  }
  const settings = await setup?.({ home, projectRoot })
  if (settings) {
    await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
    await writeFile(join(projectRoot, '.ultimate/settings.json'), JSON.stringify(settings))
  }
  const server = await fauxServer({ ultimateRoot, home, userHome: home, projectRoot })
  servers.push(server)
  // Every run answers at once.
  const route: FauxResponseFactory = () => {
    server.host.faux!.appendResponses([route])
    return fauxAssistantMessage('ok')
  }
  server.host.faux!.setResponses([route])
  // The project's one tree, which branches fork from.
  await seedHead(server.harness)
  const opened = standing
    ? await post(server, '/api/extensions/subagents/actions/standing', {
        args: { name: 'ultimate' },
      })
    : undefined
  expect(opened?.status ?? 200).toBe(200)
  // Without @ultimate, calls come from the root, as from a page with no conversation shown.
  const main = (opened?.data.result as number | undefined) ?? ROOT_CONVERSATION_ID
  const action = (name: string, args: unknown, conversationId = main) =>
    post(server, `/api/extensions/coding-workflow/actions/${name}`, { args, conversationId })
  const users = (id: number) =>
    server.harness.commit(
      async (tx) =>
        (
          await tx.scanEntries({ conversationId: id as ConversationId, order: 'ascending' }, 1000)
        ).items
          .filter((entry) => entry.kind === 'pi.user')
          .map((entry) => textOf(entry.model?.[0]?.content)),
      context,
    )
  return { server, main, action, users, projectRoot, home }
}

/** The starter recorded on branch `id`, or undefined for none. */
const startedBy = (f: Awaited<ReturnType<typeof fixture>>, id: number) =>
  f.server.harness.snapshot(Started, id as ConversationId, context).then((started) => started?.by)

/** The display-only marker of branch `id`, in conversation `where`. */
const markerIn = (f: Awaited<ReturnType<typeof fixture>>, where: number, id: number) =>
  f.server.harness.commit(async (tx) => {
    const entries = (
      await tx.scanEntries({ conversationId: where as ConversationId, order: 'ascending' }, 1000)
    ).items
    return entries.find(
      (item) =>
        item.kind === 'lineage.branched' && (item.data as { branch?: number }).branch === id,
    )
  }, context)

/** The conversation branch `id` forked. */
const branchSource = (f: Awaited<ReturnType<typeof fixture>>, id: number) =>
  f.server.harness
    .snapshot(Branch, id as ConversationId, context)
    .then((state) => state?.branch?.from)

/** The number of stored conversations. */
const conversationCount = async (f: Awaited<ReturnType<typeof fixture>>) =>
  (await f.server.harness.commit((tx) => tx.scanConversations({}, 1000), context)).items.length

/** The isolation record of branch `id`: its checkout, or undefined while none is made. */
const workspaceOf = (f: Awaited<ReturnType<typeof fixture>>, id: number) =>
  f.server.harness
    .snapshot(Workspaces, ROOT_CONVERSATION_ID, context)
    .then((index) => index?.items[String(id)])

/** The project's diagnostics that speak about the `folders` setting. */
const folderDiagnostics = (f: Awaited<ReturnType<typeof fixture>>) =>
  f.server.extensions.info
    .diagnostics()
    .then((all) => all.filter((message) => message.includes('folders')))

it('starts an isolated coordinator branch with the user’s request as its first input', async () => {
  const f = await fixture()
  const before = await f.users(f.main)

  const defaults = await f.action('branchDefaults', {})
  expect(defaults.status).toBe(200)
  expect(defaults.data.result.error).toBeUndefined()
  expect(defaults.data.result.model).toBeDefined()

  const started = await f.action('startBranch', {
    text: '  Build the export button  ',
    starter: f.main,
  })
  expect(started.status).toBe(200)
  const id = started.data.result.id as number
  // The request is admitted when the action answers, not only scheduled: an input sent right after it follows it.
  const admitted = await f.server.harness.commit(
    async (tx) => (await tx.submissionByRequest(id as ConversationId, 'lineage:prompt'))?.type,
    context,
  )
  expect(admitted).toBe('input')
  const after = await (await f.server.harness.conversation(id as ConversationId, context))!.submit(
    { type: 'input', content: 'And a test' },
    context,
  )
  await after.wait(context)
  await until(async () => (await f.users(id)).length === 2)
  expect(await f.users(id)).toEqual(['Build the export button', 'And a test'])

  const state = await f.server.harness.commit(
    async (tx) => ({
      by: (await tx.doc(Started, id as ConversationId)).by,
      intent: (await tx.doc(Branch, id as ConversationId)).branch?.intent,
      label: (await tx.doc(Metadata, id as ConversationId)).label,
      instructions: (await tx.doc(AgentDoc, id as ConversationId)).instructions,
    }),
    context,
  )
  // A coordinator started on behalf of @ultimate, which hears its decisions and landing, in its own checkout.
  expect(state.by).toBe(f.main)
  expect(state.intent).toBe('Build the export button')
  expect(state.label).toBe('coordinator')
  expect(state.instructions).toContain('You coordinate one branch: a delegated task for the user')
  const branch = (await f.server.harness.conversation(id as ConversationId, context))!
  await branch.waitForIdle(context)
  const cwd = (await branch.agent(context)).cwd!
  expect(cwd).not.toBe(f.projectRoot)
  expect(git(f.projectRoot, 'worktree', 'list').toString()).toContain(cwd)
  // @ultimate took no turn for it.
  expect(await f.users(f.main)).toEqual(before)
})

it('starts a shared branch of a folder that cannot be isolated, as the `branch` tool does', async () => {
  const f = await fixture({ git: false })
  const started = await f.action('startBranch', { text: 'Sort the notes' })
  expect(started.status).toBe(200)
  expect(started.data.error).toBeUndefined()
  const id = started.data.result.id as number
  await (await f.server.harness.conversation(id as ConversationId, context))!.waitForIdle(context)
  const branch = (await f.server.harness.conversation(id as ConversationId, context))!
  // Nothing was isolated, and the branch still owns the request as its first input.
  expect((await branch.agent(context)).cwd).toBe(f.projectRoot)
  expect(await f.users(id)).toEqual(['Sort the notes'])
})

it('refuses an empty request and an unknown family, starting nothing', async () => {
  const f = await fixture()
  const count = async () =>
    (await f.server.harness.commit((tx) => tx.scanConversations({}, 1000), context)).items.length
  const before = await count()
  expect((await f.action('startBranch', { text: '   ' })).data.error).toMatch(/what the branch/)
  expect((await f.action('startBranch', { text: 'Work', family: 'nope' })).data.error).toMatch(
    /Unknown family: nope/,
  )
  expect((await f.action('branchDefaults', { family: 'nope' })).data.result.error).toMatch(
    /Unknown family: nope/,
  )
  // A thinking level the branch's model does not support is refused, never clamped behind the user's back.
  expect(
    (await f.action('startBranch', { text: 'Work', thinkingLevel: 'max' })).data.error,
  ).toMatch(/does not support thinking level max/)
  expect(await count()).toBe(before)
})

it('starts a branch for the conversation `starter` names, and for a thread as its own starter', async () => {
  const f = await fixture({ git: false })
  const other = (
    await f.server.harness.createConversation({ ownership: { kind: 'ownerless' } }, context)
  ).id as number
  // A thread of `other`: a conversation forked from it at an entry, labelled `thread`. The entry is committed first,
  // because a fork in the same transaction cannot see it.
  const at = await f.server.harness.commit(
    (tx) =>
      tx.appendEntry(other as ConversationId, {
        kind: 'pi.user',
        model: [{ role: 'user', content: 'A message to fork at', timestamp: Date.now() }],
      }),
    context,
  )
  const thread = await f.server.harness.commit(async (tx) => {
    const fork = await tx.forkConversation(other as ConversationId, at.id, {
      ownership: { kind: 'ownerless' },
    })
    ;(await tx.doc(Metadata, fork.id)).label = 'thread'
    return fork.id
  }, context)

  const started = await f.action('startBranch', { text: 'For another chat', starter: other })
  expect(started.data.error).toBeUndefined()
  const id = started.data.result.id as number
  expect(await startedBy(f, id)).toBe(other)
  expect(await branchSource(f, id)).toBe(other)
  expect(await markerIn(f, other, id)).toBeDefined()

  // A thread owns the branches it starts: its starter is the thread, so the reports reach it, not its source.
  const fromThread = await f.action('startBranch', { text: 'For a thread', starter: thread })
  expect(fromThread.data.error).toBeUndefined()
  const branch = fromThread.data.result.id as number
  expect(await startedBy(f, branch)).toBe(thread)
  expect(await branchSource(f, branch)).toBe(thread)
  expect(await markerIn(f, thread, branch)).toBeDefined()
})

it('refuses a root, a subagent and a missing conversation as the starter, starting nothing', async () => {
  const f = await fixture({ git: false })
  const Owner = defineTask<null, { phase: 'done' }, null>({
    name: 'start-branch-test.owner',
    version: 1,
    initial: () => ({ phase: 'done' }),
    phases: {
      done: (_task, runtime, ctx) =>
        runtime.commit(
          () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
          ctx,
        ),
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
  f.server.host.registry.install(defineExtension({ name: 'start-branch-owner', tasks: [Owner] }))
  const child = await f.server.harness.commit(async (tx) => {
    const taskId = await tx.createTask(Owner, null, {
      conversationId: f.main as ConversationId,
      ownership: { kind: 'conversation' },
      background: true,
    })
    const { id } = await tx.createConversation({ ownership: { kind: 'task', taskId } })
    ;(await tx.doc(Subagents, f.main as ConversationId)).agents[String(id)] = {
      conversationId: id,
      agent: 'worker',
      background: true,
      reported: [],
    }
    return id
  }, context)
  const before = await conversationCount(f)
  const start = async (starter: number) =>
    (await f.action('startBranch', { text: 'Work', starter })).data.error as string
  expect(await start(ROOT_CONVERSATION_ID)).toMatch(/#1 is a root/)
  expect(await start(child)).toMatch(new RegExp(`#${child} is a subagent`))
  expect(await start(9999)).toMatch(/No conversation #9999/)
  expect(await conversationCount(f)).toBe(before)
})

it('links a branch started without `starter` to @ultimate, whichever conversation calls it', async () => {
  const f = await fixture({ git: false })
  const first = await f.action('startBranch', { text: 'First', starter: f.main })
  const caller = first.data.result.id as number
  // The call's conversation is another branch: it is not read.
  const started = await f.action('startBranch', { text: 'From the Board' }, caller)
  expect(started.data.error).toBeUndefined()
  const id = started.data.result.id as number
  // Written in the forking commit: the action answers with it already there.
  expect(await startedBy(f, id)).toBe(f.main)
  await until(() => f.server.conversations().some((conversation) => conversation.id === id))
  expect(f.server.conversations().find((conversation) => conversation.id === id)?.branchOf).toEqual(
    expect.objectContaining({ conversationId: ROOT_CONVERSATION_ID }),
  )
  // Each branch leaves its marker in the conversation it forked.
  expect(await branchSource(f, id)).toBe(ROOT_CONVERSATION_ID)
  expect(await markerIn(f, ROOT_CONVERSATION_ID, id)).toBeDefined()
  expect(await markerIn(f, f.main, caller)).toBeDefined()

  // The defaults do not read the call's conversation either.
  const own = await f.action('branchDefaults', {})
  const other = await f.action('branchDefaults', {}, caller)
  expect(other.data.result.error).toBeUndefined()
  expect(other.data.result.family).toBe(own.data.result.family)
  expect(other.data.result.model).toEqual(own.data.result.model)
})

it.each([
  ['@ultimate has no conversation', undefined],
  ['supercoordinator is disabled', { extensions: { disable: ['supercoordinator'] } }],
])(
  'starts a branch with no starter when %s, opening no other conversation',
  async (_, settings) => {
    const f = await fixture({ git: false, standing: false, setup: async () => settings })
    if (settings) {
      // A binding in the standing index: without the extension, nothing links a branch to it.
      const bound = await f.server.harness.createConversation(
        { ownership: { kind: 'ownerless' } },
        context,
      )
      await f.server.harness.commit(async (tx) => {
        ;(await tx.doc(Standing, ROOT_CONVERSATION_ID)).ultimate = bound.id
      }, context)
    }
    const before = await conversationCount(f)
    const started = await f.action('startBranch', { text: 'On its own' })
    expect(started.data.error).toBeUndefined()
    const id = started.data.result.id as number
    expect(await startedBy(f, id)).toBeUndefined()
    expect(await markerIn(f, ROOT_CONVERSATION_ID, id)).toBeDefined()
    await (await f.server.harness.conversation(id as ConversationId, context))!.waitForIdle(context)
    expect(await f.users(id)).toEqual(['On its own'])
    expect(await conversationCount(f)).toBe(before + 1)
  },
)

it('lists the project root and the folders setting, leaving out a folder that is not there', async () => {
  const f = await fixture({
    git: false,
    setup: async ({ home, projectRoot }) => {
      await mkdir(join(projectRoot, 'docs'))
      await mkdir(join(home, 'outside'))
      await writeFile(join(projectRoot, 'file.txt'), 'Not a folder')
      return { folders: { docs: {}, gone: {}, 'file.txt': {}, [join(home, 'outside')]: {} } }
    },
  })
  const listed = await f.action('branchFolders', null)
  expect(listed.status).toBe(200)
  expect(listed.data.error).toBeUndefined()
  // The root first, then the setting's own order: a folder inside the project by its relative path, one outside it by
  // its absolute path. Omit missing folders and files.
  const outside = await realpath(join(f.home, 'outside'))
  expect(listed.data.result).toEqual([
    { path: await realpath(f.projectRoot), name: 'Project root' },
    { path: await realpath(join(f.projectRoot, 'docs')), name: 'docs' },
    { path: outside, name: outside },
  ])
})

it('starts a branch in the folder it is given, as the `branch` tool does', async () => {
  const f = await fixture({
    setup: async ({ projectRoot }) => {
      await mkdir(join(projectRoot, 'docs'))
      await writeFile(join(projectRoot, 'docs/guide.md'), 'guide\n')
      git(projectRoot, 'add', '.')
      git(projectRoot, 'commit', '-qm', 'docs')
      return { folders: { docs: {} } }
    },
  })
  const started = await f.action('startBranch', { text: 'Write the guide', path: 'docs' })
  expect(started.status).toBe(200)
  expect(started.data.error).toBeUndefined()
  const id = started.data.result.id as number
  const branch = (await f.server.harness.conversation(id as ConversationId, context))!
  await branch.waitForIdle(context)
  await until(async () => (await workspaceOf(f, id))?.state === 'ready')
  const workspace = (await workspaceOf(f, id))!
  // The checkout of the project's repository, its working folder that subfolder of the checkout.
  expect(workspace.source).toBe(await realpath(f.projectRoot))
  expect((await branch.agent(context)).cwd).toBe(join(workspace.path, 'docs'))
})

it('refuses a folder the `branch` tool refuses, and starts no branch', async () => {
  const f = await fixture({
    setup: async ({ home }) => {
      await mkdir(join(home, 'outside'))
    },
  })
  const count = async () =>
    (await f.server.harness.commit((tx) => tx.scanConversations({}, 1000), context)).items.length
  const before = await count()
  expect((await f.action('startBranch', { text: 'Work', path: 'nope' })).data.error).toMatch(
    /No folder at nope/,
  )
  expect((await f.action('startBranch', { text: 'Work', path: '../outside' })).data.error).toMatch(
    /\.\.\/outside is outside the project; list it in the project's folders setting/,
  )
  expect(await count()).toBe(before)
})

it('reports a bad folders setting from its install, and drops it once the setting is fixed', async () => {
  const f = await fixture({
    git: false,
    setup: async ({ projectRoot }) => {
      await mkdir(join(projectRoot, 'docs'))
      return { folders: { docs: {} } }
    },
  })
  const settings = join(f.projectRoot, '.ultimate/settings.json')
  expect(await folderDiagnostics(f)).toEqual([])
  await writeFile(settings, JSON.stringify({ folders: [] }))
  f.server.vite.watcher.emit('change', settings)
  // The facet's install reads the setting, before any call to `branchFolders`.
  await until(async () => (await folderDiagnostics(f)).length > 0)
  expect((await folderDiagnostics(f))[0]).toMatch(/folders must map folders to their settings/)
  // The facet still installs: its actions answer.
  const defaults = await f.action('branchDefaults', {})
  expect(defaults.status).toBe(200)
  expect(defaults.data.result.error).toBeUndefined()
  // The call fails with the setting's text.
  const failed = await f.action('branchFolders', null)
  expect(failed.data.error).toMatch(/folders must map folders to their settings/)
  // A settings save reinstalls the facet, which drops the diagnostic and lists the folders again.
  await writeFile(settings, JSON.stringify({ folders: { docs: {} } }))
  f.server.vite.watcher.emit('change', settings)
  await until(async () => (await folderDiagnostics(f)).length === 0)
  const listed = await f.action('branchFolders', null)
  expect(listed.data.result.map((folder: { name: string }) => folder.name)).toEqual([
    'Project root',
    'docs',
  ])
})

it('raises no notice for a failed branchFolders call', async () => {
  const f = await fixture({ git: false, setup: async () => ({ folders: [] }) })
  await until(async () => (await folderDiagnostics(f)).length > 0)
  const notices: string[] = []
  f.server.events.listeners.add((name, data) => {
    if (name === 'notice') notices.push(JSON.stringify(data))
  })
  const before = notices.length
  const failed = await f.action('branchFolders', null)
  expect(failed.data.error).toMatch(/folders must map folders to their settings/)
  expect(notices.length).toBe(before)
})
