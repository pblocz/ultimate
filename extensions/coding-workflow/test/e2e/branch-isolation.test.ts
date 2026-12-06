/**
 * Where the `branch` tool runs a branch: its `isolated` argument, then the coordinator definition's setting, then the
 * provider's default. An explicit worktree requirement fails before anything is written; the provider falls back to the
 * shared folder, with the reason, only when the call left it to decide.
 */
import { execFileSync } from 'node:child_process'
import { mkdir, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { Roots } from '@ultimate/ext/lineage/api.ts'
import { Workspaces } from '@ultimate/ext/workspaces/workspaces.ts'
import { Seen } from '@ultimate/ext/lineage/catchup.ts'
import { fauxServer, post, seedTally, sourceCopy, temp, until } from '@ultimate/test/helpers.ts'

let ultimateRoot: string
beforeAll(async () => {
  ultimateRoot = await sourceCopy(await temp())
})
const servers: Awaited<ReturnType<typeof fauxServer>>[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', args, { cwd, env: { ...process.env, GIT_CONFIG_COUNT: '0' } }).toString()

const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')

/** Every answer: a tool call the caller scripts for its prompt, else `ok`. */
function route(server: Awaited<ReturnType<typeof fauxServer>>): FauxResponseFactory {
  const answer: FauxResponseFactory = (transcript) => {
    server.host.faux!.appendResponses([answer])
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    const text = textOf(last.content)
    if (last.role === 'user' && text.startsWith('BRANCH '))
      return fauxAssistantMessage([fauxToolCall('branch', JSON.parse(text.slice(7)))], {
        stopReason: 'toolUse',
      })
    // The branch delegates, reads the answer, and concludes: nothing needs a worktree for that.
    if (last.role === 'user' && text === 'Audit the code')
      return fauxAssistantMessage(
        [
          fauxToolCall('subagent', {
            action: 'start',
            agent: 'scout',
            isolate: 'none',
            task: 'Read the folder',
          }),
        ],
        { stopReason: 'toolUse' },
      )
    // The branch reads its subagent's answer and concludes; every other tool call just ends.
    if (last.role === 'toolResult' && text.includes('subagent'))
      return fauxAssistantMessage([fauxToolCall('conclude', { text: 'Audited', wake: true })], {
        stopReason: 'toolUse',
      })
    return fauxAssistantMessage('ok')
  }
  return answer
}

type Fixture = { git: boolean; disable?: string[]; settings?: object }

/**
 * A server on `projectRoot`: a Git project unless `git` is false, the user's extensions unless disabled, and the
 * project's `settings`. The project holds `docs/`, and `lib/`, a repository of its own on `main`.
 */
async function fixture({ git: repository, disable = [], settings }: Fixture) {
  const home = await temp('ultimate-branch-isolation-')
  await mkdir(join(home, '.ultimate'), { recursive: true })
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable } }),
  )
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot)
  if (repository) {
    git(projectRoot, 'init', '-q', '-b', 'main')
    git(projectRoot, 'config', 'user.email', 'test@example.com')
    git(projectRoot, 'config', 'user.name', 'Test')
    await writeFile(join(projectRoot, 'README.md'), 'base\n')
    await mkdir(join(projectRoot, 'docs'))
    await writeFile(join(projectRoot, 'docs/guide.md'), 'guide\n')
    git(projectRoot, 'add', '.')
    git(projectRoot, 'commit', '-qm', 'base')
    const lib = join(projectRoot, 'lib')
    await mkdir(lib)
    git(lib, 'init', '-q', '-b', 'main')
    git(lib, 'config', 'user.email', 'test@example.com')
    git(lib, 'config', 'user.name', 'Test')
    await writeFile(join(lib, 'lib.txt'), 'lib\n')
    git(lib, 'add', '.')
    git(lib, 'commit', '-qm', 'lib')
  }
  if (settings) {
    await mkdir(join(projectRoot, '.ultimate'))
    await writeFile(join(projectRoot, '.ultimate/settings.json'), JSON.stringify(settings))
  }
  const server = await fauxServer({
    ultimateRoot,
    home: join(home, 'state'),
    userHome: home,
    projectRoot,
  })
  servers.push(server)
  server.host.faux!.setResponses([route(server)])
  // The project's one tree, which branches fork from.
  await seedTally(server.harness)
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Roots, ROOT_CONVERSATION_ID)).roots = [ROOT_CONVERSATION_ID]
  }, context)
  const standing = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  expect(standing.status).toBe(200)
  const ultimate = standing.data.result as number
  const conversations = () =>
    server.harness.commit(async (tx) => (await tx.scanConversations({}, 100)).items.length, context)
  return { server, ultimate, projectRoot, home, conversations }
}

type F = Awaited<ReturnType<typeof fixture>>

/** @ultimate calls `branch` with `args`: the branch it started, what the tool result says, and whether it failed. */
async function branch(f: F, args: Record<string, unknown>) {
  const conversation = (await f.server.harness.conversation(f.ultimate as ConversationId, context))!
  await (
    await conversation.submit({ type: 'input', content: 'BRANCH ' + JSON.stringify(args) }, context)
  ).wait(context)
  const results = await f.server.harness.commit(async (tx) => {
    const page = await tx.scanEntries({ conversationId: f.ultimate as ConversationId }, 1000)
    return page.items.filter((entry) => entry.kind === 'pi.tool-result')
  }, context)
  const result = results.at(-1)!
  const call = result.model![0] as { content: { type: string; text?: string }[]; isError?: boolean }
  const text = textOf(call.content)
  const started = /^Branch #(\d+) /.exec(text)
  return { text, isError: call.isError === true, id: started ? Number(started[1]) : undefined }
}

const workspaceOf = (f: F, id: number) =>
  f.server.harness
    .snapshot(Workspaces, ROOT_CONVERSATION_ID, context)
    .then((index) => index?.items[String(id)])

const cwdOf = async (f: F, id: number) =>
  (await f.server.harness.conversation(id as ConversationId, context))!
    .agent(context)
    .then((agent) => agent.cwd)

it('isolates a branch in a Git project when the call leaves isolation to the provider', async () => {
  const f = await fixture({ git: true })
  const { text, isError, id } = await branch(f, { prompt: 'Audit the code' })
  expect(isError).toBe(false)
  expect(text).toMatch(/^Branch #\d+ started in a worktree; message \d+ sent\.$/)
  await until(async () => (await workspaceOf(f, id!))?.state === 'ready')
  const workspace = (await workspaceOf(f, id!))!
  expect(await cwdOf(f, id!)).toBe(workspace.path)
  expect(git(f.projectRoot, 'worktree', 'list')).toContain(workspace.path)
})

it('requires a worktree with isolated: true, as an omitted argument does', async () => {
  const f = await fixture({ git: true })
  const { text, id } = await branch(f, { prompt: 'Audit the code', isolated: true })
  expect(text).toContain('started in a worktree')
  await until(async () => (await workspaceOf(f, id!)) !== undefined)
  expect((await workspaceOf(f, id!))!.path).not.toBe(f.projectRoot)
})

it('keeps a branch in the shared folder with isolated: false, even in a Git project', async () => {
  const f = await fixture({ git: true })
  const { text, isError, id } = await branch(f, { prompt: 'Audit the code', isolated: false })
  expect(isError).toBe(false)
  expect(text).toMatch(/^Branch #\d+ started in the shared folder; message \d+ sent\.$/)
  expect(await workspaceOf(f, id!)).toBeUndefined()
  expect(await cwdOf(f, id!)).toBe(f.projectRoot)
})

it('starts a shared branch in a folder without Git and names the reason', async () => {
  const f = await fixture({ git: false })
  const { text, isError, id } = await branch(f, { prompt: 'Audit the code' })
  expect(isError).toBe(false)
  expect(text).toContain('started in the shared folder: Isolation needs a Git repository')
  expect(await cwdOf(f, id!)).toBe(f.projectRoot)
})

it('fails a required worktree in a folder without Git, writing no conversation', async () => {
  const f = await fixture({ git: false })
  const before = await f.conversations()
  const { text, isError, id } = await branch(f, { prompt: 'Audit the code', isolated: true })
  expect(isError).toBe(true)
  expect(id).toBeUndefined()
  expect(text).toContain('Isolation needs a Git repository')
  expect(await f.conversations()).toBe(before)
})

it('fails a required worktree without workspaces, writing no conversation', async () => {
  const f = await fixture({ git: true, disable: ['workspaces'] })
  const before = await f.conversations()
  const { text, isError, id } = await branch(f, { prompt: 'Audit the code', isolated: true })
  expect(isError).toBe(true)
  expect(id).toBeUndefined()
  expect(text).toContain('Worktree isolation is not available')
  expect(await f.conversations()).toBe(before)
})

it('runs and concludes a shared branch without workspaces, its coordinator without the workspace tool', async () => {
  const f = await fixture({ git: true, disable: ['workspaces'] })
  const { text, isError, id } = await branch(f, { prompt: 'Audit the code' })
  expect(isError).toBe(false)
  expect(text).toContain('started in the shared folder: Worktree isolation is not available')
  expect(await cwdOf(f, id!)).toBe(f.projectRoot)
  expect(await workspaceOf(f, id!)).toBeUndefined()
  await (await f.server.harness.conversation(id as ConversationId, context))!.waitForIdle(context)
  const entries = await f.server.harness.commit(async (tx) => {
    const page = await tx.scanEntries({ conversationId: id as ConversationId }, 1000)
    return page.items
  }, context)
  // The coordinator delegates and concludes: a branch is an agent strategy, not a checkout.
  expect(JSON.stringify(entries)).toContain('"name":"subagent"')
  expect(JSON.stringify(entries)).toContain('"name":"conclude"')
  expect(JSON.stringify(entries)).not.toContain('"isError":true')
  const agent = await (await f.server.harness.conversation(id as ConversationId, context))!.agent(
    context,
  )
  expect(agent.tools.map((tool) => tool.name)).not.toContain('workspace')
})

it('isolates a branch on a subfolder in the project repository, working in that folder of its checkout', async () => {
  const f = await fixture({ git: true })
  const { text, isError, id } = await branch(f, { prompt: 'Audit the code', path: 'docs' })
  expect(isError).toBe(false)
  expect(text).toMatch(/^Branch #\d+ started in a worktree of docs; message \d+ sent\.$/)
  await until(async () => (await workspaceOf(f, id!))?.state === 'ready')
  const workspace = (await workspaceOf(f, id!))!
  expect(workspace.source).toBe(await realpath(f.projectRoot))
  expect(await cwdOf(f, id!)).toBe(join(workspace.path, 'docs'))
})

it('keeps a branch on another repository the project does not list in its shared folder', async () => {
  const f = await fixture({ git: true })
  const lib = await realpath(join(f.projectRoot, 'lib'))
  const { text, isError, id } = await branch(f, { prompt: 'Audit the code', path: 'lib' })
  expect(isError).toBe(false)
  expect(text).toContain(
    "started in the shared folder lib: lib is another repository; list it in the project's folders setting to isolate it",
  )
  expect(await workspaceOf(f, id!)).toBeUndefined()
  expect(await cwdOf(f, id!)).toBe(lib)
  // Its catch-up baseline is its own repository's tip, not the project's.
  const seen = await f.server.harness.snapshot(Seen, id as ConversationId, context)
  expect(seen?.main).toBe(git(lib, 'rev-parse', 'HEAD').trim())
})

it('isolates a branch on another repository that folders lists, in that repository', async () => {
  const f = await fixture({ git: true, settings: { folders: { lib: {} } } })
  const lib = await realpath(join(f.projectRoot, 'lib'))
  const { text, id } = await branch(f, { prompt: 'Audit the code', path: 'lib', isolated: true })
  expect(text).toMatch(/^Branch #\d+ started in a worktree of lib; message \d+ sent\.$/)
  await until(async () => (await workspaceOf(f, id!))?.state === 'ready')
  const workspace = (await workspaceOf(f, id!))!
  expect(workspace).toMatchObject({ source: lib, target: 'main', folder: 'lib' })
  expect(await cwdOf(f, id!)).toBe(workspace.path)
  expect(git(lib, 'worktree', 'list')).toContain(workspace.path)
})

it('fails a required worktree of an unlisted repository, and a missing folder, writing no conversation', async () => {
  const f = await fixture({ git: true })
  const before = await f.conversations()
  const refused = await branch(f, { prompt: 'Audit the code', path: 'lib', isolated: true })
  expect(refused.isError).toBe(true)
  expect(refused.text).toContain('lib is another repository')
  expect(await f.conversations()).toBe(before)
  const other = await fixture({ git: true })
  const none = await other.conversations()
  const missing = await branch(other, { prompt: 'Audit the code', path: 'nowhere' })
  expect(missing.isError).toBe(true)
  expect(missing.text).toContain('No folder at nowhere')
  expect(await other.conversations()).toBe(none)
})

it('starts a branch outside the project only in a folder the project lists', async () => {
  const outside = await realpath(await temp('ultimate-outside-'))
  const listed = await fixture({ git: true, settings: { folders: { [outside]: {} } } })
  const { text, isError, id } = await branch(listed, { prompt: 'Audit the code', path: outside })
  expect(isError).toBe(false)
  expect(text).toContain(
    `started in the shared folder ${outside}: Isolation needs a Git repository`,
  )
  expect(await cwdOf(listed, id!)).toBe(outside)
  const unlisted = await fixture({ git: true })
  const before = await unlisted.conversations()
  const refused = await branch(unlisted, { prompt: 'Audit the code', path: outside })
  expect(refused.isError).toBe(true)
  expect(refused.text).toContain(
    `${outside} is outside the project; list it in the project's folders setting`,
  )
  expect(await unlisted.conversations()).toBe(before)
})
