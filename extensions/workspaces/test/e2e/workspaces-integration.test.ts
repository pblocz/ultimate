import { awaitWithContext } from '@earendil-works/chord/context'
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { cp, mkdir, readdir, readFile, writeFile, access, realpath, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { obj } from '@earendil-works/pi-schema'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import {
  defineExtension,
  defineTask,
  defineTool,
  ROOT_CONVERSATION_ID,
} from '@earendil-works/pi-durable'
import { CodingTools } from '@earendil-works/pi-durable/tools'
import type { ConversationId, JsonObject, Submission, TaskId, Tx } from '@earendil-works/pi-durable'
import { afterAll, expect, it, vi } from 'vitest'
import { context, prepareHarness } from '@ultimate/server/harness.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { eventLog } from '@ultimate/server/events.ts'
import { UiState } from '@ultimate/server/ui-state.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { ActionContext } from '@ultimate/server/actions.ts'
import workspaceExtension, { actions, order as workspacesOrder } from '../../server.ts'
import { Workspaces, workspaces } from '../../workspaces.ts'
import { git } from 'ultimate-project-git-support/run'
import { setup } from '../../setup.ts'
import type { LanderEntry, LanderStep, WorkspaceIndex } from '../../types.ts'
import { createLander, landerCheckout, landerPath } from '../../lander.ts'
import { CheckRan, SubmissionFailed, SubmissionLanded, WorkspacesApi } from '../../api.ts'
import type { LandingGateContext, LandingGateVerdict } from '../../api.ts'
import lineage, { forkBranch } from '@ultimate/ext/lineage/server.ts'
import { leaveNote } from '@ultimate/ext/messages/notes.ts'
import { Branch, LineageApi } from '@ultimate/ext/lineage/api.ts'
import {
  default as conversationsExtension,
  actions as conversationActions,
  concludeIn,
  order as conversationsOrder,
  subject,
} from '@ultimate/ext/conversations/server.ts'
import { ConversationsApi, OnConclude, Previews } from '@ultimate/ext/conversations/api.ts'
import { PersonaApplication } from '@ultimate/shared/persona-application.ts'
import { createConversationHost } from '@ultimate/server/conversation-host.ts'
import type { ConversationsService } from '@ultimate/ext/conversations/api.ts'
import { setAutomaticSummaries, Summaries } from '@ultimate/ext/conversations/summary.ts'
import { setStanding } from '@ultimate/ext/conversations/server.ts'
import self from '@ultimate/ext/self/server.ts'
import messagesExtension from '@ultimate/ext/messages/server.ts'
import supercoordinator from '@ultimate/ext/supercoordinator/server.ts'
import { Messages, MessagesApi } from '@ultimate/ext/messages/api.ts'
import { Started } from '@ultimate/ext/messages/api.ts'
import promptExtension, { order as promptOrder } from '@ultimate/ext/prompt/server.ts'
import subagents from '@ultimate/ext/subagents/server.ts'
import watchdog from '@ultimate/ext/watchdog/server.ts'
import { openQuestion } from '@ultimate/lib/message-state.ts'
import { updateSettings, userSettingsPath } from '@ultimate/lib/settings.ts'
import { Subagents } from '@ultimate/ext/subagents/api.ts'
import { seedHead, temp, until } from '@ultimate/test/helpers.ts'

/** The part of the conversations service a test stands in for; standing a lander turns its summaries off and marks it standing. */
const conversations = (service: Partial<ConversationsService>) =>
  ({ setAutomaticSummaries, setStanding, ...service }) as ConversationsService

// Every test has its own repository and harness, so they all run concurrently; fixtures close when the file ends.
vi.setConfig({ maxConcurrency: 16 })
const cleanup: (() => Promise<void>)[] = []
afterAll(async () => {
  await Promise.all(cleanup.splice(0).map((close) => close()))
})
/** A repository with base.txt and a worktree `worker` definition, made once and copied for each test. */
let template: Promise<string> | undefined
async function repository() {
  template ??= (async () => {
    const path = join(await temp('ultimate-workspaces-template-'), 'project')
    await mkdir(join(path, 'agents'), { recursive: true })
    await git(path, 'init', '-b', 'main')
    await git(path, 'config', 'user.email', 'test@example.com')
    await git(path, 'config', 'user.name', 'Test')
    await writeFile(join(path, 'base.txt'), 'base')
    await writeFile(
      join(path, 'agents/worker.md'),
      '---\nname: worker\ndescription: Writes\nisolate: worktree\n---\nCommit the assigned change.\n',
    )
    await git(path, 'add', '.')
    await git(path, 'commit', '-m', 'base')
    return path
  })()
  const directory = await temp('ultimate-workspaces-')
  const projectRoot = join(directory, 'project')
  await cp(await template, projectRoot, { recursive: true })
  return { directory, projectRoot, home: join(directory, 'state') }
}
async function fixture(
  commands: string[] = [],
  existing?: Awaited<ReturnType<typeof repository>>,
  messagesEnabled = false,
) {
  const paths = existing ?? (await repository())
  const prepared = await prepareHarness({
    ...paths,
    userHome: paths.directory,
    ultimateRoot: paths.projectRoot,
    faux: fauxProvider(),
  })
  let opened: Awaited<ReturnType<typeof prepared.open>>
  const resources = new Map<string, unknown>()
  const services = new Map<string, unknown>()
  const restart = vi.fn<ExtensionHost['restart']>(async () => 'RESTART_CALLED')
  const notice = vi.fn<ExtensionHost['notice']>()
  // As the server: openers run each time the harness opens, readies after them, cleanups each time it closes.
  const openers: (() => Promise<void>)[] = []
  const readies: (() => Promise<void>)[] = []
  const closers: (() => Promise<void>)[] = []
  // As the server: ready callbacks run after the openers and a failure is a notice, not a stop.
  const runReadies = async () => {
    for (const callback of readies) {
      try {
        await callback()
      } catch (error) {
        notice(`Extension onReady failed: ${String(error)}`)
      }
    }
  }
  const lookup = ({ name }: { name: string }) => services.get(name)
  // As the server: the real event log, and reactors that run while the harness is open.
  const events = eventLog(
    () => opened.harness,
    (_call, work) => work(),
  )
  let started = false
  const host = {
    ...prepared,
    // The temporary repository has no extensions folder.
    agentFolders: () => [],
    harness: () => opened.harness,
    metadata: Metadata,
    emit: events.emit,
    eventLog: events.eventLog,
    react: (...[name, tokens, handler]: Parameters<typeof events.reactor>) => {
      const reactor = events.reactor(name, tokens, handler)
      openers.push(reactor.start)
      closers.push(reactor.stop)
      // oxlint-disable-next-line typescript/no-floating-promises -- reactor start waits for its drain chain, which records handler failures rather than rejecting.
      if (started) void reactor.start()
    },
    implement: (api: { name: string }, value: unknown) => {
      services.set(api.name, value)
    },
    want: lookup,
    need: (api: { name: string }) =>
      new Proxy({}, { get: (_, key) => (lookup(api) as Record<string | symbol, unknown>)?.[key] }),
    projectSettings: async () => ({ isolates: { worktree: { setup: commands } } }),
    extensions: () => [{ name: 'workspaces', enabled: true }],
    resource<T>(key: string, create: () => T): T {
      if (!resources.has(key)) resources.set(key, create())
      return resources.get(key) as T
    },
    restart,
    notice,
    onOpen: (callback: () => Promise<void>) => openers.push(callback),
    onReady: (callback: () => Promise<void>) => readies.push(callback),
    onRelease: () => {},
    onClose: (close: () => Promise<void>) => closers.push(close),
    doc: () => undefined,
    conversations: () => [],
    build: () => ({ id: 'test-build' }),
    system: () => ({ process: {} }),
  } as unknown as ExtensionHost
  // The core's conversations, until a test implements its own: nothing concluded, no titles or summaries.
  services.set(
    'conversations',
    conversations({
      concluded: async () => new Set<ConversationId>(),
      subject: async () => ({}),
      summaryModel: async () => undefined,
      concludeIn: async (_tx, _ids, options) => {
        await options?.beforeWrite?.(false)
        return false
      },
      requestSummary: async () => {},
    }),
  )
  const service = workspaces(host)
  if (messagesEnabled) {
    prepared.registry.install(messagesExtension(host))
    prepared.registry.install(supercoordinator(host))
    prepared.registry.install(lineage(host))
  }
  prepared.registry.install(workspaceExtension(host))
  prepared.registry.install(self(host))
  prepared.registry.install(subagents(host))
  prepared.registry.install(CodingTools)
  let writes = 0
  /** Requests a user's `ASK …` question started. */
  const asked: Parameters<FauxResponseFactory>[0][] = []
  prepared.registry.install(
    defineExtension({
      name: 'test-writing',
      tools: [
        defineTool({
          // Stands in for the messages extension's tool: the gate lets `agent_message` through by name.
          name: 'agent_message',
          description: 'Tell another conversation something; never touches the checkout',
          parameters: obj({}),
          async execute() {
            return { output: [{ type: 'text', text: 'Message 1 sent.' }] }
          },
        }),
        defineTool({
          name: 'write_commit',
          description: 'Write and commit a change',
          parameters: obj({}),
          async execute(_args, api) {
            writes++
            const cwd = api.env!.cwd
            await writeFile(join(cwd, 'change.txt'), 'change')
            await git(cwd, 'add', '.')
            await git(cwd, 'commit', '-m', 'workspace change')
            return { output: [{ type: 'text', text: 'committed' }] }
          },
        }),
      ],
    }),
  )
  const route: FauxResponseFactory = (transcript) => {
    prepared.faux!.appendResponses([route])
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    const text =
      typeof last.content === 'string'
        ? last.content
        : last.content.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('')
    if (last.role === 'user' && text.startsWith('ASK ')) {
      asked.push(transcript)
      return fauxAssistantMessage('Nothing landed yet.')
    }
    if (last.role === 'user' && text.startsWith('CALL ')) {
      const { tool, args } = JSON.parse(text.slice(5))
      return fauxAssistantMessage(fauxToolCall(tool, args), { stopReason: 'toolUse' })
    }
    if (last.role === 'toolResult') return fauxAssistantMessage(text)
    return fauxAssistantMessage('finished')
  }
  prepared.faux!.setResponses([route])
  opened = await prepared.open()
  for (const open of openers) await open()
  await runReadies()
  started = true
  cleanup.push(async () => {
    for (const close of closers) await close()
    await opened.close()
  })
  const create = async () => {
    const result = await actions.create({}, { host } as ActionContext)
    await opened.harness.commit(
      (tx) => tx.appendEntry(result.id, { kind: 'test.submission', data: {} }),
      context,
    )
    return result.id
  }
  const call = async (id: ConversationId, tool: string, args: object = {}) => {
    const conversation = (await opened.harness.conversation(id, context))!
    await (
      await conversation.submit(
        { type: 'input', content: `CALL ${JSON.stringify({ tool, args })}` },
        context,
      )
    ).wait(context)
    await conversation.waitForIdle(context)
    const view = await conversation.context(context)
    return view.entries.filter((entry) => entry.kind === 'pi.tool-result').at(-1)?.model?.[0]
  }
  return {
    ...paths,
    prepared,
    host,
    service,
    restart,
    notice,
    create,
    call,
    get opened() {
      return opened
    },
    get writes() {
      return writes
    },
    asked,
    reopen: async () => {
      for (const close of closers) await close()
      await opened.close()
      opened = await prepared.open()
      for (const open of openers) await open()
      await runReadies()
    },
  }
}
async function commit(path: string, name = 'change.txt') {
  await writeFile(join(path, name), name)
  await git(path, 'add', '.')
  await git(path, 'commit', '-m', name)
  return git(path, 'rev-parse', 'HEAD')
}
/**
 * Hold the first `git <command>` in the repository at `path` (and its worktrees) at its first ref update, with a
 * reference-transaction hook, until `release`; with `fail`, that update then fails, after the command changed the files.
 */
async function holdGit(path: string, command: string, fail = false) {
  const started = join(path, `.git/${command}-started`)
  const gate = join(path, `.git/${command}-gate`)
  await writeFile(
    join(path, '.git/hooks/reference-transaction'),
    `#!/bin/sh
cat >/dev/null
[ "$1" = prepared ] && [ ! -f '${started}' ] || exit 0
# Git 2.39 runs worktree hooks in its branch/reset subprocess; find the original command in its parents.
parent=$PPID
matched=false
while [ "$parent" -gt 1 ]; do
  case "$(ps -ww -p "$parent" -o args=)" in "git ${command} "*) matched=true; break ;; esac
  parent=$(ps -p "$parent" -o ppid= | tr -d ' ')
  [ -n "$parent" ] || break
done
[ "$matched" = true ] || exit 0
mkfifo '${gate}'
touch '${started}'
read release < '${gate}'
${fail ? 'exit 1' : ''}
`,
    { mode: 0o755 },
  )
  return {
    started: () =>
      until(() =>
        access(started).then(
          () => true,
          () => false,
        ),
      ),
    release: () => writeFile(gate, 'ready\n'),
  }
}
it.concurrent('serializes concurrent lander checkout creation', async () => {
  const { home, projectRoot } = await repository()
  const path = await landerPath(home, projectRoot, {})
  // Recover an unregistered directory left by an interrupted creation, too.
  await mkdir(path)
  await writeFile(join(path, 'incomplete'), 'interrupted')
  const results = await Promise.allSettled([
    landerCheckout(home, projectRoot, {}),
    landerCheckout(home, projectRoot, {}),
  ])
  expect(results).toEqual([
    { status: 'fulfilled', value: path },
    { status: 'fulfilled', value: path },
  ])
  const entries = (await git(projectRoot, 'worktree', 'list', '--porcelain')).split('\n\n')
  expect(entries.filter((entry) => entry.split('\n').includes(`worktree ${path}`))).toHaveLength(1)
  expect(await readFile(join(path, 'base.txt'), 'utf8')).toBe('base')
  expect(await readdir(path)).not.toContain('incomplete')
  // An existing checkout must be left alone, even when another tip is requested.
  await writeFile(join(path, 'keep.txt'), 'keep')
  expect(await landerCheckout(home, projectRoot, {}, 'missing-tip')).toBe(path)
  expect(await readFile(join(path, 'keep.txt'), 'utf8')).toBe('keep')
})
it.concurrent('retries lander checkout creation after a failure', async () => {
  const { home, projectRoot } = await repository()
  await expect(landerCheckout(home, projectRoot, {}, 'missing-tip')).rejects.toThrow('missing-tip')
  expect(await landerCheckout(home, projectRoot, {})).toBe(await landerPath(home, projectRoot, {}))
})
it.concurrent('creates through the action; setup receives ULTIMATE_SOURCE and the first model request waits for ready', async () => {
  const f = await fixture()
  const sourceFile = join(f.directory, 'source-env')
  const gate = join(f.directory, 'setup-gate')
  f.host.projectSettings = async () => ({
    isolates: {
      worktree: {
        setup: [
          `mkfifo '${gate}'; echo "$ULTIMATE_SOURCE" > '${sourceFile}'; read release < '${gate}'`,
        ],
      },
    },
  })
  let seen = ''
  f.prepared.faux!.setResponses([
    async () => {
      seen = (await f.service.get(id, context))!.state
      return fauxAssistantMessage('ready')
    },
  ])
  const id = await f.create()
  const pending = (await f.service.get(id, context))!
  expect(pending.state).toBe('preparing')
  expect(pending.path).toBe(join(f.home, 'worktrees', String(id)))
  const conversation = (await f.opened.harness.conversation(id, context))!
  expect((await conversation.agent(context)).cwd).toBe(pending.path)
  const input = await conversation.submit({ type: 'input', content: 'go' }, context)
  await until(() =>
    access(sourceFile).then(
      () => true,
      () => false,
    ),
  )
  expect(seen).toBe('')
  await writeFile(gate, 'ready\n')
  await input.wait(context)
  expect(seen).toBe('ready')
  expect((await readFile(sourceFile, 'utf8')).trim()).toBe(f.projectRoot)
  expect(await git(pending.path, 'branch', '--show-current')).toBe(pending.branch)
  expect(await git(f.projectRoot, 'status', '--porcelain')).toBe('')
})
it.concurrent('creates and removes checkouts where isolates.worktree.path says, through its add and remove commands', async () => {
  const f = await fixture()
  const log = join(f.directory, 'tree commands')
  f.host.projectSettings = async () => ({
    isolates: {
      worktree: {
        // A folder with a space: the commands get {name} and {path} as single shell words.
        path: join(f.directory, 'my trees', '{name}', 'src'),
        add: `echo add {name} >> '${log}' && git worktree add --detach {path} HEAD`,
        remove: `echo remove {name} >> '${log}' && git worktree remove {path}`,
      },
    },
  })
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const name = `ult-${workspace.branch.slice('ultimate/'.length)}`
  expect(workspace.path).toBe(join(await realpath(f.directory), 'my trees', name, 'src'))
  expect(await git(workspace.path, 'branch', '--show-current')).toBe(workspace.branch)
  await f.service.discard(id, context)
  expect(await git(f.projectRoot, 'worktree', 'list', '--porcelain')).not.toContain(workspace.path)
  expect((await readFile(log, 'utf8')).trim().split('\n')).toEqual([
    `add ${name}`,
    `remove ${name}`,
  ])
})
it.concurrent('fails preparation when the configured add command leaves no worktree at the path', async () => {
  const f = await fixture()
  f.host.projectSettings = async () => ({
    isolates: { worktree: { path: join(f.directory, 'trees', '{name}'), add: 'true' } },
  })
  const id = await f.create()
  await f.service.ready(id, context)
  expect((await f.service.get(id, context))!).toMatchObject({
    state: 'failed',
    error: expect.stringContaining('isolates.worktree.add left no worktree'),
  })
})
it.concurrent('opens a conversation started in a subfolder of the repository in that subfolder of its checkout', async () => {
  const f = await fixture()
  await mkdir(join(f.projectRoot, 'app'))
  await writeFile(join(f.projectRoot, 'app/package.json'), '{}')
  await git(f.projectRoot, 'add', '.')
  await git(f.projectRoot, 'commit', '-m', 'app')
  const { id } = await actions.create({ cwd: join(f.projectRoot, 'app') }, {
    host: f.host,
  } as ActionContext)
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const conversation = (await f.opened.harness.conversation(id, context))!
  expect((await conversation.agent(context)).cwd).toBe(join(workspace.path, 'app'))
})
it.concurrent('renders workspace preparation before project context in the first composed provider request', async () => {
  const paths = await repository()
  const marker = 'CHECKOUT_RULE_ULT_123: preserve the release manifest.'
  await writeFile(join(paths.projectRoot, 'AGENTS.md'), marker)
  await git(paths.projectRoot, 'add', 'AGENTS.md')
  await git(paths.projectRoot, 'commit', '-m', 'checkout instructions')
  const f = await fixture([], paths)
  f.host.build = () =>
    ({ id: 'test-build', generation: 1, core: 'core', extensions: {}, changed: [] }) as never
  // As the server orders them: the workspace section waits for preparation before project context renders.
  f.prepared.extensionOrders.set('workspaces', workspacesOrder)
  f.prepared.extensionOrders.set('prompt', promptOrder)
  f.prepared.registry.install(promptExtension(f.host))
  const requests: string[] = []
  f.prepared.faux!.setResponses([
    (transcript) => {
      requests.push(
        JSON.stringify(transcript.messages.filter((message) => message.role === 'system')),
      )
      return fauxAssistantMessage('instructions read')
    },
  ])
  const worktree = await holdGit(f.projectRoot, 'worktree')
  const id = await f.create()
  const workspace = (await f.service.get(id, context))!
  await worktree.started()
  await expect(access(join(workspace.path, 'AGENTS.md'))).rejects.toThrow('ENOENT')
  const conversation = (await f.opened.harness.conversation(id, context))!
  const submission = await conversation.submit(
    { type: 'input', content: 'Read the checkout rules.' },
    context,
  )
  expect((await f.service.get(id, context))!.state).toBe('preparing')
  await worktree.release()
  await submission.wait(context)
  expect(requests).toHaveLength(1)
  expect(requests[0]).toContain(marker)
  expect(await readFile(join(workspace.path, 'AGENTS.md'), 'utf8')).toBe(marker)
})
it.concurrent('setup closes stdin so commands waiting for EOF finish', async () => {
  const paths = await repository()
  await setup(
    paths.projectRoot,
    paths.projectRoot,
    {
      isolates: { worktree: { setup: ['cat >/dev/null; echo eof > eof.txt'] } },
    },
    AbortSignal.timeout(2000),
  )
  expect(await readFile(join(paths.projectRoot, 'eof.txt'), 'utf8')).toBe('eof\n')
})
it.concurrent('failed setup keeps its output tail, removes its empty branch, and blocks tools rather than writing in the source', async () => {
  const f = await fixture(['echo SETUP_OUTPUT_TAIL >&2; exit 1'])
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  expect(workspace.state).toBe('failed')
  expect(workspace.error).toContain('SETUP_OUTPUT_TAIL')
  expect(await git(f.projectRoot, 'branch', '--list', workspace.branch)).toBe('')
  const result = await f.call(id, 'write_commit')
  expect(result?.role === 'toolResult' && result.isError).toBe(true)
  expect(JSON.stringify(result)).toContain('Workspace setup failed:')
  expect(JSON.stringify(result)).toContain('call a tool again to retry the setup')
  expect(f.writes).toBe(0)
  await expect(access(join(f.projectRoot, 'change.txt'))).rejects.toThrow('ENOENT')
})
it.concurrent('retries a failed setup on the next tool call, so a fixed environment takes effect without a new conversation', async () => {
  // The setup fails until the environment is fixed, as a unit PATH without pnpm did.
  const f = await fixture(['test -f "$ULTIMATE_SOURCE/fixed" || { echo NOT_FIXED >&2; exit 1; }'])
  const id = await f.create()
  await f.service.ready(id, context)
  expect((await f.service.get(id, context))!.state).toBe('failed')
  const failed = await f.call(id, 'write_commit')
  expect(JSON.stringify(failed)).toContain('NOT_FIXED')
  expect(f.writes).toBe(0)

  await writeFile(join(f.projectRoot, 'fixed'), '')
  const result = await f.call(id, 'write_commit')
  expect(result?.role === 'toolResult' && result.isError).toBe(false)
  const workspace = (await f.service.get(id, context))!
  expect(workspace.state).toBe('ready')
  expect(workspace.error).toBeUndefined()
  expect(f.writes).toBe(1)
  expect(await readFile(join(workspace.path, 'change.txt'), 'utf8')).toBe('change')
  await expect(access(join(f.projectRoot, 'change.txt'))).rejects.toThrow('ENOENT')
})
it.concurrent('runs shared-only until a fresh repository has its first commit, then stands its lander without a reopen', async () => {
  const directory = await temp('ultimate-workspaces-fresh-')
  const projectRoot = join(directory, 'project')
  await mkdir(projectRoot)
  const f = await fixture([], { directory, projectRoot, home: join(directory, 'state') })
  const isolation = () => actions.isolation({}, { host: f.host } as ActionContext)
  const landers = async () =>
    Object.keys(
      (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
        .landerConversations,
    )
  expect(await isolation()).toEqual({ reason: 'Isolation needs a Git repository', empty: true })
  await git(projectRoot, 'init', '-b', 'main')
  await f.reopen()
  expect(await isolation()).toEqual({ reason: 'Isolation needs a first commit', empty: true })
  await writeFile(join(projectRoot, 'README.md'), 'app\n')
  expect(await isolation()).toEqual({ reason: 'Isolation needs a first commit', empty: false })
  await expect(f.create()).rejects.toThrow('Isolation needs a first commit')
  expect(await landers()).toEqual([])
  await git(projectRoot, 'config', 'user.email', 'test@example.com')
  await git(projectRoot, 'config', 'user.name', 'Test')
  await commit(projectRoot)
  expect(await Promise.all([isolation(), isolation()])).toEqual([{}, {}])
  expect(await landers()).toEqual([await realpath(projectRoot)])
  await f.service.ready(await f.create(), context)
})
it.concurrent('rejects a detached source and preserves existing paths and branches instead of adopting them', async () => {
  const f = await fixture()
  await git(f.projectRoot, 'switch', '--detach')
  await expect(f.create()).rejects.toThrow('Isolation needs a checked-out branch')
  await git(f.projectRoot, 'switch', 'main')
  for (const existing of ['path', 'branch'] as const) {
    const id = await f.opened.harness.commit(async (tx) => {
      const child = await tx.createConversation({ ownership: { kind: 'ownerless' } })
      const workspace = await f.service.create(tx, child.id, f.projectRoot)
      if (existing === 'path') {
        await git(
          f.projectRoot,
          'worktree',
          'add',
          '-b',
          workspace.branch,
          workspace.path,
          workspace.base,
        )
        await writeFile(join(workspace.path, 'keep.txt'), 'keep')
      } else await git(f.projectRoot, 'branch', workspace.branch, workspace.base)
      return child.id
    }, context)
    await f.service.ready(id, context)
    const workspace = (await f.service.get(id, context))!
    expect(workspace.state).toBe('failed')
    expect(workspace.error).toContain(`Workspace ${existing} already exists`)
    expect(await git(f.projectRoot, 'rev-parse', workspace.branch)).toBe(workspace.base)
    expect(await readFile(join(workspace.path, 'keep.txt'), 'utf8').catch(() => undefined)).toBe(
      existing === 'path' ? 'keep' : undefined,
    )
  }
})

it.concurrent('queued landing reads the current record after another workspace lands', async () => {
  const f = await fixture()
  const first = await f.create()
  const second = await f.create()
  await f.service.ready(first, context)
  await f.service.ready(second, context)
  await commit((await f.service.get(first, context))!.path)
  const merge = await holdGit(f.projectRoot, 'merge')
  const landing = f.service.land(first, context)
  await merge.started()
  const queued = f.service.land(second, context).catch((error: Error) => error)
  try {
    await actions.discard({ id: second }, { host: f.host } as ActionContext)
  } finally {
    await merge.release()
  }
  await landing
  expect(await queued).toMatchObject({ message: 'Workspace is removed' })
})
it.concurrent('requires nonempty divergence for submit before queuing anything', async () => {
  const f = await lander({})
  const id = await f.create()
  await f.service.ready(id, context)
  for (const args of [{ action: 'submit' }, { action: 'submit', divergence: '   ' }]) {
    const result = await f.call(id, 'workspace', args)
    expect(JSON.stringify(result)).toContain('Submitting requires divergence')
  }
  expect(
    (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!.queue,
  ).toHaveLength(0)
})

it.concurrent('refuses dirty workspaces, overlapping dirty targets, changed branches and diverged targets', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await writeFile(join(workspace.path, 'change.txt'), 'dirty')
  await expect(f.service.land(id, context)).rejects.toThrow('Worktree is dirty')
  await git(workspace.path, 'add', '.')
  await git(workspace.path, 'commit', '-m', 'change')
  await writeFile(join(f.projectRoot, 'change.txt'), 'dirty')
  await expect(f.service.land(id, context)).rejects.toThrow('change.txt')
  await writeFile(join(f.projectRoot, 'source.txt'), 'dirty')
  await git(f.projectRoot, 'add', '.')
  await git(f.projectRoot, 'commit', '-m', 'source')
  await expect(f.service.land(id, context)).rejects.toThrow(
    'update the workspace onto main and verify again',
  )
  await git(f.projectRoot, 'switch', '-c', 'changed')
  await expect(f.service.land(id, context)).rejects.toThrow('Target branch changed')
})

it.concurrent('discard refuses dirty, keeps the branch until reuse, and recreates before tools', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await writeFile(join(workspace.path, 'change.txt'), 'dirty')
  await expect(f.service.discard(id, context)).rejects.toThrow('modified or untracked')
  const tip = await commit(workspace.path)
  await actions.discard({ id }, { host: f.host } as ActionContext)
  expect(await git(f.projectRoot, 'rev-parse', workspace.branch)).toBe(tip)
  const result = await f.call(id, 'bash', { command: 'git rev-parse HEAD' })
  expect(JSON.stringify(result)).toContain(tip)
  expect(f.writes).toBe(0)
  expect((await f.service.get(id, context))!).toMatchObject({ state: 'ready', base: tip })
  await expect(access(join(f.projectRoot, 'change.txt'))).rejects.toThrow('ENOENT')
})
// Serial, like every test below that reads a mock's call history: Vitest clears all mocks before each test, so a
// concurrent sibling starting mid-flight would erase the calls this one is about to assert on.
it('isolated restart refuses before landing and accepts a clean running clone at the landed tip', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  expect(JSON.stringify(await f.call(id, 'restart'))).toContain('land your workspace into')
  expect(f.restart).not.toHaveBeenCalled()
  const workspace = (await f.service.get(id, context))!
  await commit(workspace.path)
  await f.service.land(id, context)
  expect(JSON.stringify(await f.call(id, 'restart'))).toContain('RESTART_CALLED')
  expect(f.restart).toHaveBeenCalledOnce()
  await writeFile(join(f.projectRoot, 'dirty.txt'), 'dirty')
  expect(JSON.stringify(await f.call(id, 'restart'))).toContain('land your workspace into')
  expect(f.restart).toHaveBeenCalledOnce()
})
it.concurrent('applies an ordinary conversation definition through the existing worktree provider', async () => {
  const f = await fixture()
  const backend = await createConversationHost(f.prepared, f.opened, {
    configurationServices: () => ({
      persona: f.host.want(PersonaApplication),
      summaries: setAutomaticSummaries,
    }),
  })
  backend.openAdmission()
  try {
    const created = await backend.channelHost.conversations.create({ definition: 'worker' })
    const id = created.id as ConversationId
    await until(async () => (await f.service.get(id, context))?.state === 'ready')
    const workspace = (await f.service.get(id, context))!
    const agent = await (await f.opened.harness.conversation(id, context))!.agent(context)
    expect(agent.cwd).toBe(workspace.path)
    expect(agent.instructions).toContain(`Work only in ${workspace.path}`)
    expect(await readFile(join(agent.cwd!, 'base.txt'), 'utf8')).toBe('base')
    const shared = await backend.channelHost.conversations.create({})
    const persona = f.host.want(PersonaApplication)!
    const refreshed = await f.opened.harness.commit(
      async (tx) => ({
        isolated: await persona.refreshInstructions!(
          tx,
          id,
          'Updated ordinary worker instructions.',
        ),
        shared: await persona.refreshInstructions!(
          tx,
          shared.id as ConversationId,
          'Updated ordinary worker instructions.',
        ),
      }),
      context,
    )
    expect(refreshed.isolated).toBe(
      `Updated ordinary worker instructions.\nWork only in ${workspace.path} on ${workspace.branch}, cut from ${workspace.base}. Commit your work on this branch with clear messages. Never push and never touch other checkouts.`,
    )
    expect(refreshed.shared).toBe('Updated ordinary worker instructions.')
    const selected = await backend.channelHost.conversations.configure(shared.id, {
      definition: 'worker',
    })
    expect(selected.definition).toBe('worker')
    const sharedId = shared.id as ConversationId
    await f.service.ready(sharedId, context)
    const configured = (await f.service.get(sharedId, context))!
    expect(configured.state).toBe('ready')
    const configuredAgent = await (await f.opened.harness.conversation(sharedId, context))!.agent(
      context,
    )
    expect(configuredAgent.cwd).toBe(configured.path)
    expect((await backend.channelHost.conversations.get(id)).configuration.definition).toBe(
      'worker',
    )
    expect(
      (await backend.channelHost.conversations.get(id)).summary.parentConversationId,
    ).toBeUndefined()
    await expect(
      backend.channelHost.conversations.configure(id, { definition: null }),
    ).rejects.toMatchObject({
      code: 'conflict',
      message: 'Change an isolated profile in a new conversation',
    })
    expect((await backend.channelHost.conversations.get(id)).configuration.definition).toBe(
      'worker',
    )
    expect(await (await f.opened.harness.conversation(id, context))!.agent(context)).toMatchObject({
      cwd: agent.cwd,
      instructions: agent.instructions,
      model: agent.model,
      thinkingLevel: agent.thinkingLevel,
    })
  } finally {
    await backend.close()
  }
})
it.concurrent('does not invoke a model when an ordinary chat checkout fails setup', async () => {
  const f = await fixture(['echo CHAT_SETUP_FAILURE >&2; exit 1'])
  const backend = await createConversationHost(f.prepared, f.opened, {
    configurationServices: () => ({ persona: f.host.want(PersonaApplication) }),
  })
  const respond = vi.fn<FauxResponseFactory>(() => fauxAssistantMessage('Unexpected model request'))
  f.prepared.faux!.setResponses([respond])
  backend.openAdmission()
  try {
    const { id } = await backend.channelHost.conversations.create({ definition: 'worker' })
    const conversationId = id as ConversationId
    const conversation = (await f.opened.harness.conversation(conversationId, context))!
    await expect(
      backend.channelHost.conversations.submit(id, { text: 'Start immediately' }),
    ).rejects.toMatchObject({
      code: 'unavailable',
      message: expect.stringContaining('CHAT_SETUP_FAILURE'),
    })
    await expect(
      conversation.submit({ type: 'input', content: 'Native input' }, context),
    ).rejects.toThrow('CHAT_SETUP_FAILURE')
    await conversation.waitForIdle(context)
    expect(await f.service.get(conversationId, context)).toMatchObject({
      state: 'failed',
      error: expect.stringContaining('CHAT_SETUP_FAILURE'),
    })
    expect(respond).not.toHaveBeenCalled()
    expect(await readFile(join(f.projectRoot, 'base.txt'), 'utf8')).toBe('base')
  } finally {
    await backend.close()
  }
})
it.concurrent('rejects an isolation mode its backend does not support before any write', async () => {
  const f = await fixture()
  const persona = f.host.want(PersonaApplication)!
  const backend = await createConversationHost(f.prepared, f.opened, {
    configurationServices: () => ({
      persona: { ...persona, accepts: () => false },
      summaries: setAutomaticSummaries,
    }),
  })
  backend.openAdmission()
  try {
    const before = (await backend.channelHost.conversations.list()).length
    await expect(
      backend.channelHost.conversations.create({ definition: 'worker' }),
    ).rejects.toMatchObject({ code: 'unavailable', message: 'Worktree isolation is not available' })
    expect((await backend.channelHost.conversations.list()).length).toBe(before)
  } finally {
    await backend.close()
  }
})

it.concurrent.each([
  { name: 'named worktree default', args: { agent: 'worker' }, isolated: true },
  {
    name: 'writable agent made on the fly',
    args: { label: 'writer', model: 'faux/faux-1', tools: ['read', 'write'] },
    isolated: true,
  },
  {
    name: 'read-only agent made on the fly',
    args: { label: 'reader', model: 'faux/faux-1', tools: ['read'] },
    isolated: false,
  },
  {
    name: 'explicit shared workspace for a writable agent made on the fly',
    args: { label: 'shared writer', model: 'faux/faux-1', tools: ['write'], isolate: 'none' },
    isolated: false,
  },
  {
    name: 'explicit shared workspace over a worktree definition',
    args: { agent: 'worker', isolate: 'none' },
    isolated: false,
  },
])('preserves $name when the parent has uncommitted changes', async ({ args, isolated }) => {
  const f = await fixture()
  await writeFile(join(f.projectRoot, 'base.txt'), 'parent change')
  const result = await f.call(f.opened.root.id, 'subagent', {
    action: 'start',
    task: 'finish',
    ...args,
  })
  const children = Object.values(
    (await f.opened.harness.snapshot(Subagents, f.opened.root.id, context))!.agents,
  )
  expect(children).toHaveLength(1)
  const id = children[0].conversationId
  const child = (await f.opened.harness.conversation(id, context))!
  const agent = await child.agent(context)
  const workspace = await f.service.get(id, context)
  expect(workspace?.state).toBe(isolated ? 'ready' : undefined)
  expect(agent.cwd).toBe(isolated ? workspace!.path : f.projectRoot)
  expect(await readFile(join(agent.cwd!, 'base.txt'), 'utf8')).toBe(
    isolated ? 'base' : 'parent change',
  )
  expect(JSON.stringify(result).includes('Warning: parent has uncommitted changes')).toBe(isolated)
  expect(await readFile(join(f.projectRoot, 'base.txt'), 'utf8')).toBe('parent change')
})

it.concurrent('starts a worker isolate, commits in the child and lands it through the parent tool', async () => {
  const f = await fixture()
  const result = await f.call(f.opened.root.id, 'subagent', {
    action: 'start',
    agent: 'worker',
    task: 'CALL {"tool":"write_commit","args":{}}',
    isolate: 'worktree',
  })
  expect(JSON.stringify(result)).toContain('committed')
  const child = Object.values(
    (await f.opened.harness.snapshot(Subagents, f.opened.root.id, context))!.agents,
  )[0]
  const workspace = (await f.service.get(child.conversationId, context))!
  expect(workspace.state).toBe('ready')
  await expect(access(join(f.projectRoot, 'change.txt'))).rejects.toThrow('ENOENT')
  const landed = await f.call(f.opened.root.id, 'subagent', {
    action: 'land',
    id: child.conversationId,
  })
  expect(JSON.stringify(landed)).toContain('Landed commits')
  expect(await readFile(join(f.projectRoot, 'change.txt'), 'utf8')).toBe('change')
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD')).toBe(
    await git(workspace.path, 'rev-parse', 'HEAD'),
  )
})
it.concurrent('stop lists what a worker left uncommitted and keeps it', async () => {
  const f = await fixture()
  await f.call(f.opened.root.id, 'subagent', {
    action: 'start',
    agent: 'worker',
    task: 'finish',
    isolate: 'worktree',
  })
  const child = Object.values(
    (await f.opened.harness.snapshot(Subagents, f.opened.root.id, context))!.agents,
  )[0].conversationId
  const workspace = (await f.service.get(child, context))!
  const stopped = async () =>
    JSON.stringify((await f.call(f.opened.root.id, 'subagent', { action: 'stop', id: child }))!)
  expect(await stopped()).toContain(`Stopped ${child}."`)
  await writeFile(join(workspace.path, 'draft.txt'), 'draft')
  // An unstaged edit of a tracked file: porcelain starts its line with a space (' M base.txt').
  await writeFile(join(workspace.path, 'base.txt'), 'edited')
  expect(await stopped()).toContain(
    `Stopped ${child}.\\nLeft uncommitted in ${workspace.path}: base.txt, draft.txt`,
  )
  // A staged change whose working copy was restored, and a name that starts with a space.
  await git(workspace.path, 'checkout', '--', 'base.txt')
  await writeFile(join(workspace.path, 'staged.txt'), 'staged')
  await git(workspace.path, 'add', 'staged.txt')
  await unlink(join(workspace.path, 'staged.txt'))
  await writeFile(join(workspace.path, ' lead.txt'), 'lead')
  await git(workspace.path, 'add', ' lead.txt')
  expect(await stopped()).toContain(
    `Stopped ${child}.\\nLeft uncommitted in ${workspace.path}:  lead.txt, staged.txt, draft.txt`,
  )
  expect(await readFile(join(workspace.path, 'draft.txt'), 'utf8')).toBe('draft')
})
async function submitted(f: Awaited<ReturnType<typeof fixture>>, id: ConversationId) {
  await until(async () => {
    const index = (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
    return !index.queue.length && !Object.keys(index.landers).length
  })
  const conversation = (await f.opened.harness.conversation(id, context))!
  await conversation.waitForIdle(context)
  const view = await conversation.context(context)
  const reports = view.entries.filter((entry) => entry.kind === 'workspaces.lander-report')
  for (const report of reports) {
    const { id: submission, outcome } = report.data as {
      id: string
      outcome: WorkspaceIndex['results'][string]
    }
    const index = (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
    expect(outcome).toEqual(index.results[submission])
    expect(outcome.lander).toBeGreaterThan(0)
    expect(outcome.steps.length).toBeGreaterThan(0)
  }
  return reports.map((entry) => JSON.stringify(entry.model))
}
/** The lander conversation of the project source and its `ultimate.lander` log. */
async function landerLog(f: Awaited<ReturnType<typeof fixture>>) {
  const index = (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
  const id = index.landerConversations[await realpath(f.projectRoot)] as ConversationId
  const conversation = (await f.opened.harness.conversation(id, context))!
  const view = await conversation.context(context)
  return {
    id,
    metadata: await f.opened.harness.snapshot(Metadata, id, context),
    cwd: (await conversation.agent(context)).cwd,
    kinds: view.entries.map((entry) => entry.kind),
    log: view.entries
      .filter((entry) => entry.kind === 'ultimate.lander')
      .map((entry) => entry.data as LanderEntry),
  }
}
/** Wait until every reactor has handled every event so far. */
const reacted = (f: Awaited<ReturnType<typeof fixture>>) =>
  until(async () => (await f.host.eventLog.reactors()).every((reactor) => reactor.lag === 0))
async function rootNotes(f: Awaited<ReturnType<typeof fixture>>) {
  const root = (await f.opened.harness.conversation(ROOT_CONVERSATION_ID, context))!
  const view = await root.context(context)
  return view.entries.filter((entry) => entry.kind === 'lineage.note')
}

it.concurrent('emits one landed event and notes the root once, across replayed delivery and a reopen', async () => {
  const f = await lander({})
  f.prepared.registry.install(lineage(f.host))
  const task = createLander(f.host, Workspaces, (_source, operation) => operation(), {
    starter: async () => undefined,
    conclude: async () => false,
    stop: async () => {},
    release: async () => [],
  })
  const deliver = task.definition.phases.deliver
  let replays = 0
  f.prepared.registry.install(
    defineExtension({
      ...workspaceExtension(f.host),
      tasks: [
        ...(workspaceExtension(f.host).tasks ?? []).filter(
          (item) => item.definition.name !== task.definition.name,
        ),
        {
          definition: {
            ...task.definition,
            phases: {
              ...task.definition.phases,
              deliver: async (...[current, runtime, ctx]: Parameters<typeof deliver>) => {
                // Deliver on the saved decision but leave its checkpoint for replay.
                await deliver(current, { ...runtime, commit: async () => undefined }, ctx)
                replays++
                await deliver(current, runtime, ctx)
              },
            },
          },
        },
      ],
    }),
  )
  // The submitter is a branch of the root, so its landing is the root's tally.
  const at = await f.opened.harness.commit(
    async (tx) =>
      (await tx.appendEntry(f.opened.root.id, { kind: 'test.branch-point', data: {} })).id,
    context,
  )
  const { id } = await f.opened.root.fork(at, { ownership: { kind: 'ownerless' } }, context)
  const submittedAt = await f.opened.harness.commit(
    async (tx) => (await tx.appendEntry(id, { kind: 'test.submit-point', data: {} })).id,
    context,
  )
  await f.opened.harness.commit((tx) => f.service.create(tx, id, f.projectRoot), context)
  await f.service.ready(id, context)
  const sha = await commit((await f.service.get(id, context))!.path, 'landed.txt')
  f.host.implement(
    ConversationsApi,
    conversations({
      concluded: async () => new Set<ConversationId>(),
      subject: (conversation, ctx) => subject(f.host, conversation, ctx),
    }),
  )
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Metadata, id)).title = 'Write the feature'
    Object.assign(await tx.doc(Summaries, id), {
      summary: 'Adds the landed file.',
      feature: 'Landing',
    })
  }, context)
  const { id: submission } = await f.service.submit(
    id,
    'Added a landing file instead of changing the UI.',
    context,
  )
  // A retitle after submitting does not rename what lands.
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Metadata, id)).title = 'Renamed later'
  }, context)
  expect(await submitted(f, id)).toHaveLength(1)
  const featureOf = {
    title: 'Write the feature',
    summary: 'Adds the landed file.',
    feature: 'Landing',
  }
  expect(
    (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!.results[
      submission
    ],
  ).toMatchObject({
    conversationId: id,
    subject: featureOf,
    at: submittedAt,
    divergence: 'Added a landing file instead of changing the UI.',
  })
  expect(
    (await landerLog(f)).log.filter((line) => line.step === 'started' || line.outcome),
  ).toEqual([
    expect.objectContaining({ subject: featureOf }),
    expect.objectContaining({ subject: featureOf }),
  ])
  expect(replays).toBe(1)
  const landings = await f.host.eventLog.recent({ events: [SubmissionLanded] })
  const landedAt = landings[0]?.data.landedAt
  expect(landedAt).toEqual(expect.any(Number))
  expect(landings.map((event) => event.data)).toEqual([
    {
      submission,
      conversationId: id,
      at: submittedAt,
      sha,
      base: expect.any(String),
      target: 'main',
      lander: (await landerLog(f)).id,
      divergence: 'Added a landing file instead of changing the UI.',
      title: 'Write the feature',
      summary: 'Adds the landed file.',
      feature: 'Landing',
      commits: [{ sha: sha.slice(0, 7), subject: 'landed.txt' }],
      commitCount: 1,
      paths: ['landed.txt'],
      landedAt,
    },
  ])
  // Lineage's reactor notes the root; it is no tally, so a delivery task writes the note.
  await reacted(f)
  await until(async () => (await rootNotes(f)).length > 0)
  // A rerun of that delivery reuses the same write request.
  await leaveNote(f.host, ROOT_CONVERSATION_ID, 'duplicate delivery', {
    source: 'lander',
    from: id,
    requestId: `lander-root:${submission}`,
  })
  const notes = await rootNotes(f)
  expect(notes).toHaveLength(1)
  expect(notes[0].data).toMatchObject({
    source: 'lander',
    from: id,
    at: submittedAt,
    divergence: 'Added a landing file instead of changing the UI.',
    sha,
    target: 'main',
    title: 'Write the feature',
    summary: 'Adds the landed file.',
    feature: 'Landing',
    commits: [{ sha: sha.slice(0, 7), subject: 'landed.txt' }],
    paths: ['landed.txt'],
    landedAt,
  })
  expect((notes[0].data as { text: string }).text).toContain(
    `Landed ${sha.slice(0, 7)} on main from #${id}/${submittedAt} Write the feature (Landing):\nDiverged: Added a landing file instead of changing the UI.`,
  )
  await f.reopen()
  await reacted(f)
  await (await f.opened.harness.conversation(ROOT_CONVERSATION_ID, context))!.waitForIdle(context)
  expect(await rootNotes(f)).toHaveLength(1)
  expect(await f.host.eventLog.recent({ events: [SubmissionLanded] })).toHaveLength(1)
})

it.concurrent('does not note the root about its own submission', async () => {
  const f = await lander({})
  f.prepared.registry.install(lineage(f.host))
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path)
  await f.service.submit(id, 'None', context)
  expect((await submitted(f, id))[0]).toContain('landed as')
  await reacted(f)
  const view = await (await f.opened.harness.conversation(id, context))!.context(context)
  expect(view.entries.filter((entry) => entry.kind === 'lineage.note')).toHaveLength(0)
  expect(await rootNotes(f)).toHaveLength(0)
})

it.concurrent('notes every landing in conversation 1, whichever conversation submitted it', async () => {
  const f = await lander({})
  f.prepared.registry.install(lineage(f.host))
  // A branch of a second conversation lands, and so does a conversation outside any branch.
  const other = await f.opened.harness.createConversation(
    { ownership: { kind: 'ownerless' } },
    context,
  )
  const at = await f.opened.harness.commit(
    async (tx) => (await tx.appendEntry(other.id, { kind: 'test.branch-point', data: {} })).id,
    context,
  )
  const branch = await other.fork(at, { ownership: { kind: 'ownerless' } }, context)
  await f.opened.harness.commit((tx) => f.service.create(tx, branch.id, f.projectRoot), context)
  await f.service.ready(branch.id, context)
  await commit((await f.service.get(branch.id, context))!.path, 'branch.txt')
  await f.service.submit(branch.id, 'None', context)
  expect((await submitted(f, branch.id))[0]).toContain('landed as')
  const unrooted = await f.create()
  await f.service.ready(unrooted, context)
  await commit((await f.service.get(unrooted, context))!.path, 'unrooted.txt')
  await f.service.submit(unrooted, 'None', context)
  expect((await submitted(f, unrooted))[0]).toContain('landed as')
  await reacted(f)
  await until(async () => (await rootNotes(f)).length === 2)
  expect((await rootNotes(f)).map((note) => (note.data as { from: number }).from)).toEqual(
    expect.arrayContaining([branch.id, unrooted]),
  )
})

const messageLog = async (f: Awaited<ReturnType<typeof fixture>>) =>
  (await f.opened.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))?.messages ?? []

async function lander(
  settings: JsonObject,
  existing?: Awaited<ReturnType<typeof repository>>,
  messagesEnabled = false,
) {
  const f = await fixture([], existing, messagesEnabled)
  f.host.projectSettings = async () => ({ lander: settings })
  return f
}
it.concurrent('lets an ownerless history fork submit its own workspace', async () => {
  const f = await lander({ checks: ['test -f base.txt'] })
  const entry = await f.opened.harness.commit(
    (tx) => tx.appendEntry(f.opened.root.id, { kind: 'test.branch-point', data: {} }),
    context,
  )
  const fork = await f.opened.root.fork(entry.id, { ownership: { kind: 'ownerless' } }, context)
  await f.opened.harness.commit((tx) => f.service.create(tx, fork.id, f.projectRoot), context)
  await f.service.ready(fork.id, context)
  await commit((await f.service.get(fork.id, context))!.path, 'branch.txt')
  const result = await f.call(fork.id, 'workspace', { action: 'submit', divergence: 'None' })
  expect(JSON.stringify(result)).toContain('Landed')
  expect(await submitted(f, fork.id)).toHaveLength(0)
  expect(await readFile(join(f.projectRoot, 'branch.txt'), 'utf8')).toBe('branch.txt')
})
it.concurrent('lands and reports a submission without a lineage provider', async () => {
  const f = await lander({ checks: ['test -f base.txt'] })
  expect(f.host.want(LineageApi)).toBeUndefined()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await commit(workspace.path, 'no-lineage.txt')
  await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('landed as')
  expect(await readFile(join(f.projectRoot, 'no-lineage.txt'), 'utf8')).toBe('no-lineage.txt')
  expect(await rootNotes(f)).toHaveLength(0)
})
it.concurrent('records neither the submission nor the landing report in the message log', async () => {
  const f = await lander({}, undefined, true)
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await commit(workspace.path, 'first.txt')
  await commit(workspace.path, 'second.txt')
  const result = await f.service.submit(id, 'None', context)
  await submitted(f, id)
  expect(await messageLog(f)).toEqual([])
  const report = await f.opened.harness.commit(
    (tx) => tx.submissionByRequest(id, `lander:${result.id}`),
    context,
  )
  expect(report!.entry).toBeDefined()
})

const concludedIds = async (f: Awaited<ReturnType<typeof fixture>>) =>
  ((await f.opened.harness.snapshot(UiState, ROOT_CONVERSATION_ID, context))?.[
    'ext.conversations.concluded'
  ] ?? []) as number[]
/** A lander fixture with the real message branches provider, conclude and release. */
async function concluding() {
  const f = await lander({}, undefined, true)
  f.prepared.registry.install(conversationsExtension(f.host))
  f.prepared.registry.install(lineage(f.host))
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path, 'concluded.txt')
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Started, id)).by = ROOT_CONVERSATION_ID
    // The lineage Branch document marks a branch, not the Started.by record (watchdog README), and the
    // watchdog writes its stale card for a branch only. Without it the card tests wait for nothing.
    // `at: 0` is a synthetic entry id; no stale card test reads it.
    ;(await tx.doc(Branch, id)).branch = { from: ROOT_CONVERSATION_ID, at: 0, intent: 'test' }
  }, context)
  return { f, id }
}

it.concurrent('notes a clean landing without a branch run, concludes and releases it, and wakes its starter once across replay', async () => {
  const { f, id } = await concluding()
  const workspace = (await f.service.get(id, context))!
  const task = f.service.Lander
  const deliver = task.definition.phases.deliver
  let replays = 0
  f.prepared.registry.install(
    defineExtension({
      ...workspaceExtension(f.host),
      tasks: [
        ...(workspaceExtension(f.host).tasks ?? []).filter(
          (item) => item.definition.name !== task.definition.name,
        ),
        {
          definition: {
            ...task.definition,
            phases: {
              ...task.definition.phases,
              deliver: async (...[current, runtime, ctx]: Parameters<typeof deliver>) => {
                // The report decision is durable; repeat its deliveries before advancing.
                await deliver(current, { ...runtime, commit: async () => undefined }, ctx)
                replays++
                await deliver(current, runtime, ctx)
              },
            },
          },
        },
      ],
    }),
  )
  const { id: submission } = await f.service.submit(id, 'None', context)
  expect(await submitted(f, id)).toHaveLength(1)
  await f.opened.root.waitForIdle(context)
  expect(replays).toBe(1)
  expect(await concludedIds(f)).toContain(id)
  expect((await f.service.get(id, context))!.state).toBe('removed')
  await expect(access(workspace.path)).rejects.toThrow('ENOENT')
  expect(await git(f.projectRoot, 'branch', '--list', workspace.branch)).toBe('')
  const checkReports = async () => {
    const requests = await f.opened.harness.commit(
      async (tx) => ({
        branch: await tx.submissionByRequest(id, `lander:${submission}`),
        starter: await tx.submissionByRequest(ROOT_CONVERSATION_ID, `lander:${submission}`),
      }),
      context,
    )
    expect(requests.branch).toMatchObject({ type: 'write' })
    expect(requests.starter).toMatchObject({ type: 'input' })
    const branch = (await f.opened.harness.conversation(id, context))!
    const entries = (await branch.context(context)).entries
    expect(entries.filter((entry) => entry.kind === 'pi.assistant')).toHaveLength(0)
    expect(entries.filter((entry) => entry.kind === 'workspaces.lander-report')).toHaveLength(1)
    const reports = (await f.opened.root.context(context)).entries.filter(
      (entry) => entry.kind === 'workspaces.lander-report',
    )
    expect(reports).toHaveLength(1)
    expect(JSON.stringify(reports[0].model)).toContain(`#${id} is concluded.`)
  }
  await checkReports()
  await f.reopen()
  await checkReports()
})
it.concurrent('wakes the starter once with the card when stopping the landed branch fails, and moves on', async () => {
  const { f, id } = await concluding()
  f.host.implement(Previews, {
    stop: async () => {
      throw new Error('test previews failed')
    },
  })
  const { id: submission } = await f.service.submit(id, 'None', context)
  const notices = () => f.notice.mock.calls.map(([message]) => message)
  await until(() => notices().some((message) => message.startsWith(`Stopping #${id}`)))
  expect(notices()).toContain(`Stopping #${id} after landing failed: Error: test previews failed`)
  // Only the `next` phase removes the lander, once the queue is empty.
  await until(
    async () =>
      Object.keys(
        (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!.landers,
      ).length === 0,
  )
  expect(await concludedIds(f)).toContain(id)
  const reports = (await f.opened.root.context(context)).entries.filter(
    (entry) => entry.kind === 'workspaces.lander-report',
  )
  expect(reports).toHaveLength(1)
  expect(JSON.stringify(reports[0].model)).toContain(`#${id} is concluded.`)
  expect(
    await f.opened.harness.commit(
      (tx) => tx.submissionByRequest(ROOT_CONVERSATION_ID, `lander:${submission}`),
      context,
    ),
  ).toMatchObject({ type: 'input' })
})
/**
 * A `concluding()` branch with the real watchdog's stale card open ("Conclude #id …?"), and the user text of every
 * model request since.
 */
async function staleCard() {
  const { f, id } = await concluding()
  // Fail at the fixture, not as a timeout below: a predicate that stops reading the lineage Branch document
  // makes the watchdog write no card for this conversation.
  expect(
    (await f.opened.harness.snapshot(Branch, id, context))?.branch,
    'the fixture conversation needs the lineage Branch document, or no stale card is written',
  ).toBeDefined()
  // As in the server: the conversations hooks run after the watchdog's.
  f.prepared.extensionOrders.set('conversations', conversationsOrder)
  // The fixture host has no release hook; the watchdog's failure watch stops with the fixture.
  f.prepared.registry.install(watchdog({ ...f.host, onRelease: () => {} }))
  await updateSettings(userSettingsPath(f.prepared.userHome), (value) => {
    value.watchdog = { quietMinutes: 0.001, staleHours: 0.00001 }
  })
  const inputs: string[] = []
  const route: FauxResponseFactory = (transcript) => {
    f.prepared.faux!.appendResponses([route])
    for (const message of transcript.messages)
      if (message.role === 'user') inputs.push(JSON.stringify(message.content))
    return fauxAssistantMessage('finished')
  }
  f.prepared.faux!.setResponses([route])
  const branch = (await f.opened.harness.conversation(id, context))!
  await (await branch.submit({ type: 'input', content: 'Work' }, context)).wait(context)
  const card = async () =>
    (await f.opened.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))!.messages.find(
      (m) => m.from === id && m.to === 'user' && m.parked?.system,
    )
  await until(async () => {
    const open = await card()
    return !!open && openQuestion(open)
  })
  const { text, parked } = (await card())!
  expect(text).toBe(`Conclude #${id} Untitled?`)
  return { f, id, branch, card, text, watch: parked!.task, inputs }
}
/** Log an open message to the branch after its card, as one that arrived while the card waits; no input wakes it. */
const owedAfterCard = (f: Awaited<ReturnType<typeof fixture>>, id: ConversationId) =>
  f.opened.harness.commit(
    async (tx) =>
      (
        await f.host.need(MessagesApi).append(tx, {
          from: ROOT_CONVERSATION_ID,
          to: id,
          text: 'Can you reply?',
          reply: true,
          state: 'delivered',
        })
      ).id,
    context,
  )
const stateOf = async (f: Awaited<ReturnType<typeof fixture>>, message: number) =>
  (await f.opened.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))!.messages.find(
    (m) => m.id === message,
  )?.state

it.concurrent.each(['user input', 'agent_message'])(
  'places a %s to a branch with an open stale card, starts its run and dismisses the card',
  async (kind) => {
    const { f, id, branch, card, text, watch, inputs } = await staleCard()
    const content = `Go on after the ${kind}`
    if (kind === 'user input')
      await (await branch.submit({ type: 'input', content }, context)).wait(context)
    else
      await f.host
        .need(MessagesApi)
        .dispatch(ROOT_CONVERSATION_ID, { to: `#${id}`, text: content, reply: false }, context)
    await until(() => inputs.some((input) => input.includes(content)))
    await branch.waitForIdle(context)
    expect((await card())!.state).toBe('dismissed')
    expect(await f.opened.harness.waitForTask(watch, context)).toMatchObject({
      state: { status: 'terminal', outcome: { status: 'completed' } },
    })
    expect(await concludedIds(f)).not.toContain(id)
    // The card is the user's cleanup ask, not the branch's question.
    expect(inputs.filter((input) => input.includes(text))).toEqual([])
  },
)
it.concurrent('concludes a branch with an open stale card through the Conclude action', async () => {
  const { f, id, card, watch } = await staleCard()
  const owed = await owedAfterCard(f, id)
  await f.host.need(ConversationsApi).conclude([id], {}, context)
  expect(await concludedIds(f)).toContain(id)
  expect(await stateOf(f, owed)).toBe('unanswered')
  expect(openQuestion((await card())!)).toBe(false)
  expect((await f.opened.harness.waitForTask(watch, context)).state.status).toBe('terminal')
})
it.concurrent('concludes a branch on a Yes to its stale card, stops its tree but not the watchdog, and wakes nobody', async () => {
  const { f, id, card, text, watch, inputs } = await staleCard()
  const workspace = (await f.service.get(id, context))!
  // A clean checkout: nothing uncommitted or unlanded, so the release rules remove it.
  await git(workspace.path, 'reset', '--hard', 'main')
  // Non-waking bookkeeping exercises tree cleanup. Real active branch work must block Yes.
  const Hold = defineTask<null, { phase: 'wait' | 'done' }, null>({
    name: 'test.stale-hold',
    version: 1,
    initial: () => ({ phase: 'wait' }),
    phases: {
      wait: (_task, runtime, ctx) =>
        runtime.sleepUntil(Number.MAX_SAFE_INTEGER, { phase: 'done' }, ctx),
      done: (_task, runtime, ctx) =>
        runtime.commit(
          () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
          ctx,
        ),
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
  f.prepared.registry.install(defineExtension({ name: 'test-stale-hold', tasks: [Hold] }))
  const hold = await f.opened.harness.commit(async (tx) => {
    const owner = await tx.createTask(Hold, null, {
      conversationId: id,
      ownership: { kind: 'conversation' },
      background: true,
    })
    const child = await tx.createConversation({ ownership: { kind: 'task', taskId: owner } })
    return tx.createTask(Hold, null, {
      conversationId: child.id,
      ownership: { kind: 'conversation' },
      background: true,
    })
  }, context)
  f.opened.harness.resume()
  const owed = await owedAfterCard(f, id)
  const asked = await f.opened.harness.commit(
    async (tx) =>
      (
        await f.host.need(MessagesApi).append(tx, {
          from: id,
          to: ROOT_CONVERSATION_ID,
          text: 'Which one?',
          reply: true,
          state: 'delivered',
        })
      ).id,
    context,
  )
  // The watchdog's quiet note may still be running in the starter; only what follows the answer counts.
  await f.opened.root.waitForIdle(context)
  const rootBefore = (await f.opened.root.context(context)).entries
  const { id: cardId } = (await card())!
  await f.host.need(MessagesApi).answer(cardId, 'Yes', context)
  expect(await f.opened.harness.waitForTask(watch, context)).toMatchObject({
    state: { status: 'terminal', outcome: { status: 'completed' } },
  })
  expect(await f.opened.harness.waitForTask(hold, context)).toMatchObject({
    state: { status: 'terminal', outcome: { status: 'aborted' } },
  })
  expect(await concludedIds(f)).toContain(id)
  expect(openQuestion((await card())!)).toBe(false)
  expect(await stateOf(f, owed)).toBe('unanswered')
  expect(await stateOf(f, asked)).toBe('unanswered')
  expect((await f.service.get(id, context))!.state).toBe('removed')
  await expect(access(workspace.path)).rejects.toThrow('ENOENT')
  await f.opened.harness.waitForIdle(context)
  const added = (await f.opened.root.context(context)).entries.slice(rootBefore.length)
  expect(added.filter((entry) => entry.kind === 'pi.assistant')).toEqual([])
  expect(JSON.stringify(added)).not.toContain(text)
  expect(JSON.stringify(added)).not.toContain(`message ${cardId}`)
  // The card is the user's cleanup ask, not the branch's question.
  expect(inputs.filter((input) => input.includes(text))).toEqual([])
})
it.concurrent('lands a branch with an open stale card, closes the card and wakes the starter', async () => {
  const { f, id, card, watch } = await staleCard()
  const owed = await owedAfterCard(f, id)
  const { id: submission } = await f.service.submit(id, 'None', context)
  expect(await submitted(f, id)).toHaveLength(1)
  expect(await concludedIds(f)).toContain(id)
  expect(await stateOf(f, owed)).toBe('unanswered')
  expect(openQuestion((await card())!)).toBe(false)
  expect((await f.opened.harness.waitForTask(watch, context)).state.status).toBe('terminal')
  expect(
    await f.opened.harness.commit(
      (tx) => tx.submissionByRequest(ROOT_CONVERSATION_ID, `lander:${submission}`),
      context,
    ),
  ).toMatchObject({ type: 'input' })
})
it.concurrent('concludes a parked submitter, closes its records, and wakes its starter once', async () => {
  const { f, id } = await concluding()
  const gate = join(f.directory, 'allow-landing')
  f.host.projectSettings = async () => ({
    lander: { checks: [`until test -f '${gate}'; do sleep 0.02; done`] },
  })
  await f.opened.harness.commit(async (tx) => {
    const log = await tx.doc(Messages, ROOT_CONVERSATION_ID)
    for (const [from, to] of [
      [id, ROOT_CONVERSATION_ID],
      [ROOT_CONVERSATION_ID, id],
    ])
      log.messages.push({
        id: log.next++,
        from,
        to,
        text: 'Review this?',
        at: 1,
        reply: true,
        state: 'delivered',
      })
  }, context)
  const result = f.call(id, 'workspace', { action: 'submit', divergence: 'None' })
  try {
    await parkedSubmit(f, id)
    expect(await concludedIds(f)).not.toContain(id)
  } finally {
    await writeFile(gate, '')
  }
  const toolResult = await result
  const sha = await git(f.projectRoot, 'rev-parse', 'HEAD')
  expect(toolResult).toMatchObject({
    content: [{ type: 'text', text: `Landed \`${sha}\`. You are concluded.` }],
  })
  expect(await submitted(f, id)).toHaveLength(0)
  await f.opened.root.waitForIdle(context)
  expect(await concludedIds(f)).toContain(id)
  await until(async () => (await f.service.get(id, context))?.state === 'removed')
  expect((await messageLog(f)).filter((m) => m.reply).map((m) => m.state)).toEqual([
    'unanswered',
    'unanswered',
  ])
  const reports = (await f.opened.root.context(context)).entries.filter(
    (entry) => entry.kind === 'workspaces.lander-report',
  )
  expect(reports).toHaveLength(1)
  expect(JSON.stringify(reports[0].model)).toContain(`#${id} is concluded.`)
})
async function parkedSubmit(f: Awaited<ReturnType<typeof fixture>>, id: ConversationId) {
  await until(async () =>
    (await f.opened.harness.inspect(context)).tasks.some(
      ({ record }) =>
        record.conversationId === id &&
        record.kind === 'pi.tool' &&
        record.state.status === 'sleeping',
    ),
  )
}
it.concurrent('a user input queued during submit resumes the concluded branch', async () => {
  const { f, id } = await concluding()
  const gate = join(f.directory, 'allow-landing-with-follow-up')
  f.host.projectSettings = async () => ({
    lander: { checks: [`until test -f '${gate}'; do sleep 0.02; done`] },
  })
  const branch = (await f.opened.harness.conversation(id, context))!
  const result = f.call(id, 'workspace', { action: 'submit', divergence: 'None' })
  const queued = async () => {
    await parkedSubmit(f, id)
    const followUp = await branch.submit(
      { type: 'input', content: 'Next request', whenBusy: 'followUp' },
      context,
    )
    expect((await followUp.status(context)).status).toBe('queued')
    return followUp
  }
  const followUp = await queued().finally(() => writeFile(gate, ''))
  expect(JSON.stringify(await result)).toContain('You are concluded.')
  expect(await followUp.wait(context)).toMatchObject({ status: 'done' })
  expect(await submitted(f, id)).toHaveLength(0)
  expect(await concludedIds(f)).not.toContain(id)
  expect((await f.service.get(id, context))!.state).toBe('ready')
})

it.concurrent('returns a failed landing to the parked submit call in the same turn', async () => {
  const { f, id } = await concluding()
  const gate = join(f.directory, 'allow-failure')
  f.host.projectSettings = async () => ({
    lander: { checks: [`until test -f '${gate}'; do sleep 0.02; done; exit 1`] },
  })
  const result = f.call(id, 'workspace', { action: 'submit', divergence: 'None' })
  try {
    await parkedSubmit(f, id)
  } finally {
    await writeFile(gate, '')
  }
  expect(JSON.stringify(await result)).toContain('was not landed: check failed twice')
  expect(await submitted(f, id)).toHaveLength(0)
  const branch = (await f.opened.harness.conversation(id, context))!
  expect((await branch.context(context)).messages.at(-1)?.role).toBe('assistant')
  expect(await concludedIds(f)).not.toContain(id)
  expect(
    (await f.opened.root.context(context)).entries.filter(
      (entry) => entry.kind === 'workspaces.lander-report',
    ),
  ).toHaveLength(0)
})

it.concurrent('rejects a second same-tip submit while the first still waits for the landing', async () => {
  const { f, id } = await concluding()
  const gate = join(f.directory, 'allow-original-landing')
  f.host.projectSettings = async () => ({
    lander: { checks: [`until test -f '${gate}'; do sleep 0.02; done`] },
  })
  const first = f.call(id, 'workspace', { action: 'submit', divergence: 'None' })
  const queue = async () =>
    (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!.queue
  try {
    await parkedSubmit(f, id)
    const [original] = await queue()
    const wait = original.wait!
    const firstTask = (await f.opened.harness.getTask(wait.task, context))!
    // A second turn would normally queue behind the first. Exercise concurrent admission directly.
    await expect(
      f.service.submit(id, 'None', context, { ...wait, task: firstTask.owner!, key: 'other-call' }),
    ).rejects.toThrow('Another workspace submit call is still waiting for this tip to land.')
    expect(await f.service.submit(id, 'None', context, wait)).toMatchObject({ id: original.id })
    const entries = await queue()
    expect(entries.map((entry) => ({ id: entry.id, wait: entry.wait }))).toEqual([
      { id: original.id, wait },
    ])
  } finally {
    await writeFile(gate, '')
  }
  expect(JSON.stringify(await first)).toContain('You are concluded.')
  expect(await submitted(f, id)).toHaveLength(0)
  expect(await f.host.eventLog.recent({ events: [SubmissionLanded] })).toHaveLength(1)
})

it.concurrent.each(['live', 'stopped', 'expired', 'reopened'] as const)(
  'assigns a same-tip result through the report window (%s)',
  async (mode) => {
    const { f, id } = await concluding()
    const extension = workspaceExtension(f.host)
    const task = f.service.Lander
    const phases = task.definition.phases
    const reached = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    let firstCall = true
    let reportAttempts = 0
    f.prepared.registry.install(
      defineExtension({
        ...extension,
        tools: extension.tools?.map((tool) => {
          if (mode !== 'expired' || tool.name !== 'workspace') return tool
          return {
            ...tool,
            execute(args, api, ctx) {
              if (!firstCall) return tool.execute(args, api, ctx)
              firstCall = false
              // Keep Pi's real signal expiry, but shorten only this submit's 30-minute wait.
              return tool.execute(args, { ...api, now: () => Date.now() - 30 * 60_000 + 500 }, ctx)
            },
          }
        }),
        tasks: [
          ...extension.tasks!.filter((item) => item.definition.name !== task.definition.name),
          {
            definition: {
              ...task.definition,
              phases: {
                ...phases,
                report: async (...[current, runtime, ctx]: Parameters<typeof phases.report>) => {
                  reportAttempts++
                  reached.resolve()
                  await awaitWithContext(release.promise, ctx)
                  await phases.report(current, runtime, ctx)
                },
              },
            },
          },
        ],
      }),
    )
    const branch = (await f.opened.harness.conversation(id, context))!
    const args = { action: 'submit', divergence: 'None' }
    const first = f.call(id, 'workspace', args)
    let receiver = first
    const index = async () =>
      (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
    const submitting = () =>
      f.opened.harness.commit((tx) => f.host.need(LineageApi).working(tx, id), context)
    let submission: string
    try {
      await reached.promise
      const [entry] = (await index()).queue
      submission = entry.id
      expect(entry.step).toBe('reporting')
      expect((await index()).results[submission]).toBeUndefined()
      expect(await submitting()).toBe(true)
      const contend = async () => {
        await parkedSubmit(f, id)
        const wait = entry.wait!
        const tool = (await f.opened.harness.getTask(wait.task, context))!
        await expect(
          f.service.submit(id, 'None', context, { ...wait, task: tool.owner!, key: 'other-call' }),
        ).rejects.toThrow('Another workspace submit call is still waiting for this tip to land.')
      }
      const expire = async () => {
        expect(JSON.stringify(await first)).toContain('Still landing; the result arrives as input.')
      }
      if (mode === 'live') await contend()
      else {
        if (mode === 'expired') await expire()
        else {
          await parkedSubmit(f, id)
          await branch.abort(context)
          await first
          // A replacement lander must also resume the report, not merge or emit the outcome again.
          if (mode === 'stopped') {
            const landerId = (await index()).landers[entry.source] as TaskId
            await f.opened.harness.abortTask(landerId, context)
            await f.opened.harness.waitForTask(landerId, context)
          } else await f.reopen()
        }
        receiver = f.call(id, 'workspace', args)
        await parkedSubmit(f, id)
      }
      const [current, ...rest] = (await index()).queue
      expect(rest).toEqual([])
      expect(current.id).toBe(submission)
      expect(current.wait?.task === entry.wait?.task).toBe(mode === 'live')
      expect(await submitting()).toBe(true)
      if (mode === 'stopped' || mode === 'reopened') await until(() => reportAttempts === 2)
    } finally {
      release.resolve()
    }
    expect(JSON.stringify(await receiver)).toContain('You are concluded.')
    expect(await submitting()).toBe(false)
    expect((await index()).results[submission]).toMatchObject({ outcome: 'landed' })
    expect(await submitted(f, id)).toHaveLength(0)
    expect(
      (await f.host.eventLog.recent({ events: [SubmissionLanded] })).map(
        (event) => event.data.submission,
      ),
    ).toEqual([submission])
  },
)

it.concurrent('a submit after Stop takes the landing result for the same tip', async () => {
  const { f, id } = await concluding()
  const gate = join(f.directory, 'allow-resubmitted-landing')
  f.host.projectSettings = async () => ({
    lander: { checks: [`until test -f '${gate}'; do sleep 0.02; done`] },
  })
  const branch = (await f.opened.harness.conversation(id, context))!
  const args = { action: 'submit', divergence: 'None' }
  const first = f.call(id, 'workspace', args)
  const queue = async () =>
    (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!.queue
  let second: ReturnType<typeof f.call> | undefined
  try {
    await parkedSubmit(f, id)
    const [original] = await queue()
    await branch.abort(context)
    await first
    second = f.call(id, 'workspace', args)
    await parkedSubmit(f, id)
    const entries = await queue()
    expect(entries).toHaveLength(1)
    expect(entries[0].id).toBe(original.id)
    expect(entries[0].wait?.task).not.toBe(original.wait?.task)
    expect(entries[0].wait?.key).not.toBe(original.wait?.key)
  } finally {
    await writeFile(gate, '')
  }
  expect(JSON.stringify(await second)).toContain('You are concluded.')
  expect(await submitted(f, id)).toHaveLength(0)
})

it.concurrent('parks and concludes a chat with an isolated persona and no starter', async () => {
  const f = await lander({})
  f.prepared.registry.install(conversationsExtension(f.host))
  const backend = await createConversationHost(f.prepared, f.opened, {
    configurationServices: () => ({
      persona: f.host.want(PersonaApplication),
      summaries: setAutomaticSummaries,
    }),
  })
  backend.openAdmission()
  const gate = join(f.directory, 'allow-chat-landing')
  try {
    const { id: created } = await backend.channelHost.conversations.create({ definition: 'worker' })
    const id = created as ConversationId
    await f.service.ready(id, context)
    await commit((await f.service.get(id, context))!.path, 'persona.txt')
    f.host.projectSettings = async () => ({
      lander: { checks: [`until test -f '${gate}'; do sleep 0.02; done`] },
    })
    expect((await f.opened.harness.snapshot(Started, id, context))?.by).toBeUndefined()
    const result = f.call(id, 'workspace', { action: 'submit', divergence: 'None' })
    await parkedSubmit(f, id)
    await writeFile(gate, '')
    expect(JSON.stringify(await result)).toContain('You are concluded.')
    expect(await submitted(f, id)).toHaveLength(0)
    expect(await concludedIds(f)).toContain(id)
    expect(
      (await f.opened.root.context(context)).entries.filter(
        (entry) => entry.kind === 'workspaces.lander-report',
      ),
    ).toHaveLength(0)
  } finally {
    await writeFile(gate, '')
    await backend.close()
  }
})

it.concurrent('retains the pending report and rolls back its signal and conclusion if a listener rejects', async () => {
  const { f, id } = await concluding()
  f.host.implement(OnConclude, {
    prepare: async () => async () => {
      throw new Error('test listener rejected')
    },
  })
  const branch = (await f.opened.harness.conversation(id, context))!
  const result = f.call(id, 'workspace', { action: 'submit', divergence: 'None' })
  try {
    await parkedSubmit(f, id)
    const task = (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
      .landers[(await f.service.get(id, context))!.source] as TaskId
    expect(await f.opened.harness.waitForTask(task, context)).toMatchObject({
      state: {
        status: 'terminal',
        outcome: { status: 'faulted', error: { message: 'test listener rejected' } },
      },
    })
    expect(await concludedIds(f)).not.toContain(id)
    const index = (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
    expect(index.queue).toHaveLength(1)
    expect(index.queue[0].report?.outcome.outcome).toBe('landed')
    expect(index.results[index.queue[0].id]).toBeUndefined()
    await parkedSubmit(f, id)
  } finally {
    await branch.abort(context)
    await result
  }
})

it.concurrent('wakes only the submitter on a failed landing and leaves it open', async () => {
  const { f, id } = await concluding()
  f.host.projectSettings = async () => ({ lander: { checks: ['exit 1'] } })
  const { id: submission } = await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('was not landed: check failed twice: exit 1')
  expect(await f.host.eventLog.recent({ events: [SubmissionFailed] })).toMatchObject([
    {
      fails: 'workspaces.landed',
      data: { submission, conversationId: id, reason: 'check failed twice: exit 1' },
    },
  ])
  expect(await concludedIds(f)).not.toContain(id)
  expect((await f.service.get(id, context))!.state).toBe('ready')
  const requests = await f.opened.harness.commit(
    async (tx) => ({
      branch: await tx.submissionByRequest(id, `lander:${submission}`),
      starter: await tx.submissionByRequest(ROOT_CONVERSATION_ID, `lander:${submission}`),
    }),
    context,
  )
  expect(requests.branch).toMatchObject({ type: 'input', status: 'done' })
  expect(requests.starter).toBeUndefined()
  expect(
    (await f.opened.root.context(context)).entries.filter(
      (entry) => entry.kind === 'workspaces.lander-report',
    ),
  ).toHaveLength(0)
})
it.concurrent('delivers a message to a resumed branch whose checkout conclude released', async () => {
  const { f, id } = await concluding()
  await f.service.submit(id, 'None', context)
  await until(async () => (await concludedIds(f)).includes(id))
  await until(async () => (await f.service.get(id, context))?.state === 'removed')
  const { path } = (await f.service.get(id, context))!
  // Release marks the record removed before it deletes the folder.
  await until(() =>
    access(path).then(
      () => false,
      () => true,
    ),
  )
  // Another branch landed meanwhile, so the resumed branch catches up on main.
  await commit(f.projectRoot, 'meanwhile.txt')
  await conversationActions.resume({ ids: [id] }, { host: f.host } as ActionContext)
  f.prepared.faux!.setResponses([() => fauxAssistantMessage('Back on it.')])
  const messages = f.host.want(MessagesApi)!
  const sent = await messages.send(
    ROOT_CONVERSATION_ID,
    { to: `#${id}`, text: 'Phase two, go.', reply: false },
    'resumed-message',
    context,
  )
  const stored = async () =>
    (await f.opened.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))!.messages.find(
      (message) => message.id === sent,
    )!
  await until(async () => (await stored()).state !== 'sent')
  expect((await stored()).error).toBeUndefined()
  expect(await stored()).toMatchObject({ state: 'delivered', entry: expect.any(Number) })
  await f.opened.harness.waitForIdle(context)
  // Its run recreated the checkout.
  expect((await f.service.get(id, context))?.state).toBe('ready')
  await access(path)
})

it.concurrent('does not record a failed landing in the message log', async () => {
  const f = await lander({ checks: ['echo REJECTED; false'] }, undefined, true)
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path)
  await f.service.submit(id, 'None', context)
  await submitted(f, id)
  expect(await messageLog(f)).toEqual([])
})
const gatePass: LandingGateVerdict = { result: 'passed' }
const gateBlock = (message: string): LandingGateVerdict => ({ result: 'blocked', message })
const gateAt = (f: Awaited<ReturnType<typeof fixture>>) => f.host.need(WorkspacesApi)
const gateProgress = (steps: LanderStep[]) =>
  steps.filter((row) => row.runsGate !== undefined || row.gate !== undefined)
const gateResult = (steps: LanderStep[], id: string) =>
  steps.find((row) => row.gate?.id === id)?.gate
const gatesRun = (steps: LanderStep[]) => steps.flatMap((row) => row.runsGate ?? [])
const gateLog = (log: LanderEntry[]) => log.flatMap((line) => line.gate ?? [])
/** The worktree index: the lander queue and the outcomes it kept. */
const indexOf = async (f: Awaited<ReturnType<typeof fixture>>) =>
  (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
/** How many override attempts the result of a blocked submit says are left. */
function attemptsLeft(result: string) {
  const match =
    /(\d+)\s+(?:of\s+\d+\s+)?(?:override\s+)?attempts?\s+(?:left|remaining)/i.exec(result) ??
    /(?:override\s+)?attempts?\s+(?:left|remaining)\s*:?\s*(\d+)/i.exec(result)
  expect(match).not.toBeNull()
  return Number(match![1])
}
const overrideSpent = (result: string) => /no override attempt is left/i.test(result)
/** `id`'s saved outcome and steps, once its submission left the lander. */
async function submissionResult(f: Awaited<ReturnType<typeof fixture>>, id: ConversationId) {
  await submitted(f, id)
  const latest = Object.entries((await indexOf(f)).results)
    .filter(([, result]) => result.conversationId === id)
    .at(-1)
  expect(latest).toBeDefined()
  const [submission, result] = latest!
  return { id: submission, ...result }
}
/** A submit through the tool: a normal one, or one that gives the gates `override` reasons. */
const submitCall = (
  f: Awaited<ReturnType<typeof fixture>>,
  id: ConversationId,
  override?: Record<string, string>,
) =>
  f.call(id, 'workspace', {
    action: 'submit',
    divergence: 'None',
    ...(override ? { override } : {}),
  })

it.concurrent('runs two registered gates in order before the merge and lands when both pass', async () => {
  const f = await fixture()
  const ran: string[] = []
  const seen: LandingGateContext[] = []
  const gate = (id: string) => async (gateContext: LandingGateContext) => {
    ran.push(id)
    seen.push(gateContext)
    return gatePass
  }
  const gates = gateAt(f)
  gates.registerGate('audit', gate('audit'))
  gates.registerGate('owner', gate('owner'))
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const tip = await commit(workspace.path)
  expect(JSON.stringify(await submitCall(f, id))).toContain('Landed')
  expect(ran).toEqual(['audit', 'owner'])
  const saved = await submissionResult(f, id)
  expect(gatesRun(saved.steps)).toEqual(['audit', 'owner'])
  expect(gateResult(saved.steps, 'audit')).toEqual({ id: 'audit', result: 'passed' })
  expect(gateResult(saved.steps, 'owner')).toEqual({ id: 'owner', result: 'passed' })
  // Each gate gets the submission it checks, and no reason until an override submit brings one.
  const checked = (gateContext: LandingGateContext) => ({
    submissionId: gateContext.submissionId,
    conversationId: gateContext.conversationId,
    source: gateContext.source,
    target: gateContext.target,
    tip: gateContext.tip,
    divergence: gateContext.divergence,
    overrideReason: gateContext.overrideReason,
  })
  const expected = {
    submissionId: saved.id,
    conversationId: id,
    source: workspace.source,
    target: 'main',
    tip,
    divergence: 'None',
    overrideReason: undefined,
  }
  expect(seen.map(checked)).toEqual([expected, expected])
  for (const gateContext of seen) {
    expect(gateContext.sourceEntry).toBeGreaterThan(0)
    expect(gateContext.signal).toBeInstanceOf(AbortSignal)
  }
})
it.concurrent('blocks a submit at the gates, names both failed gates, and never merges', async () => {
  const f = await fixture()
  const ran: string[] = []
  const gates = gateAt(f)
  gates.registerGate('audit', async () => {
    ran.push('audit')
    return gateBlock('The audit found no verification.')
  })
  gates.registerGate('owner', async () => {
    ran.push('owner')
    return gateBlock('The owner did not approve it.')
  })
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const head = await git(f.projectRoot, 'rev-parse', 'main')
  await commit(workspace.path)
  const result = JSON.stringify(await submitCall(f, id))
  // A block does not stop the gates after it.
  expect(ran).toEqual(['audit', 'owner'])
  // The result names each failed gate, its message, the retry with a reason, and the attempts left.
  expect(result).toContain('audit')
  expect(result).toContain('The audit found no verification.')
  expect(result).toContain('owner')
  expect(result).toContain('The owner did not approve it.')
  expect(result).toMatch(/override/i)
  expect(attemptsLeft(result)).toBe(3)
  const saved = await submissionResult(f, id)
  expect(saved.outcome).toBe('failed')
  expect(gatesRun(saved.steps)).toEqual(['audit', 'owner'])
  expect(gateResult(saved.steps, 'audit')).toEqual({
    id: 'audit',
    result: 'blocked',
    message: 'The audit found no verification.',
  })
  expect(gateResult(saved.steps, 'owner')).toEqual({
    id: 'owner',
    result: 'blocked',
    message: 'The owner did not approve it.',
  })
  // No merge ran and the target did not move.
  expect(saved.steps.map((step) => step.step)).not.toContain('merging')
  expect(await git(f.projectRoot, 'rev-parse', 'main')).toBe(head)
})
// Serial, like every test that reads a mock's history: `f.notice` records the warning of the gate error.
it('reports a gate that throws as a technical error and warns about it', async () => {
  const f = await fixture()
  gateAt(f).registerGate('audit', async () => {
    throw new Error('the task could not be read')
  })
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path)
  expect(JSON.stringify(await submitCall(f, id))).toContain('audit')
  const saved = await submissionResult(f, id)
  expect(saved.outcome).toBe('failed')
  expect(gateResult(saved.steps, 'audit')).toEqual({
    id: 'audit',
    result: 'error',
    message: expect.stringContaining('the task could not be read'),
  })
  // The warning notice names the gate, and the lander log holds the same row.
  expect(f.notice.mock.calls.map(([message]) => message).join('\n')).toContain('audit')
  expect(gateLog((await landerLog(f)).log)).toEqual([
    expect.objectContaining({ id: 'audit', result: 'error' }),
  ])
})
it.concurrent('rejects a gate ID that is already registered', async () => {
  const f = await fixture()
  const gates = gateAt(f)
  gates.registerGate('audit', async () => gatePass)
  // The registration fails with the ID it repeats.
  expect(() => gates.registerGate('audit', async () => gatePass)).toThrow('audit')
})
it.concurrent('rejects an override that no gate failure of this tip allows', async () => {
  const f = await fixture()
  gateAt(f).registerGate('audit', async () => gateBlock('The audit found no verification.'))
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const tip = await commit(workspace.path)
  const override = { audit: 'the user allowed it' }
  // No normal submit failed at the gates yet: the call fails before the queue, and the gate never runs.
  const first = JSON.stringify(await submitCall(f, id, override))
  expect(first).toMatch(/override/i)
  expect(first).not.toContain('The audit found no verification.')
  expect((await indexOf(f)).queue).toHaveLength(0)
  expect(
    Object.values((await indexOf(f)).results).filter((result) => result.conversationId === id),
  ).toHaveLength(0)
  // A normal submit fails at the gates of this tip.
  expect(JSON.stringify(await submitCall(f, id))).toContain('The audit found no verification.')
  // A later tip needs its own normal submit first.
  await commit(workspace.path, 'next.txt')
  const next = JSON.stringify(await submitCall(f, id, override))
  expect(next).toMatch(/override/i)
  expect(next).not.toContain('The audit found no verification.')
  expect((await indexOf(f)).queue).toHaveLength(0)
  // The gate ran for the failed submit of the first tip only.
  expect((await submissionResult(f, id)).tip).toBe(tip)
})
it.concurrent('gives each gate only its own override reason and reports the reasons of the landing', async () => {
  const f = await fixture()
  const reasons: Record<string, (string | undefined)[]> = { audit: [], owner: [] }
  const gate = (id: 'audit' | 'owner') => async (gateContext: LandingGateContext) => {
    reasons[id].push(gateContext.overrideReason)
    return gateContext.overrideReason ? gatePass : gateBlock(`${id} needs a reason.`)
  }
  const gates = gateAt(f)
  gates.registerGate('audit', gate('audit'))
  gates.registerGate('owner', gate('owner'))
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await commit(workspace.path)
  const blind = JSON.stringify(await submitCall(f, id))
  expect(blind).toContain('audit needs a reason.')
  expect(blind).toContain('owner needs a reason.')
  const override = { audit: 'the user allowed the audit failure', owner: 'the owner approved it' }
  expect(JSON.stringify(await submitCall(f, id, override))).toContain('Landed')
  expect(reasons).toEqual({
    audit: [undefined, 'the user allowed the audit failure'],
    owner: [undefined, 'the owner approved it'],
  })
  // The landing event, and the saved outcome, carry the submitted reasons by gate ID.
  const [event] = await f.host.eventLog.recent({ events: [SubmissionLanded] })
  expect(event.data.override).toEqual(override)
  const saved = await submissionResult(f, id)
  expect(saved.override).toEqual(override)
})
it.concurrent('still blocks an override submit that leaves a failed gate without a reason', async () => {
  const f = await fixture()
  const gates = gateAt(f)
  gates.registerGate('audit', async ({ overrideReason }) =>
    overrideReason ? gatePass : gateBlock('The audit needs a reason.'),
  )
  gates.registerGate('owner', async ({ overrideReason }) =>
    overrideReason ? gatePass : gateBlock('The owner needs a reason.'),
  )
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const head = await git(f.projectRoot, 'rev-parse', 'main')
  await commit(workspace.path)
  expect(JSON.stringify(await submitCall(f, id))).toContain('The audit needs a reason.')
  const result = JSON.stringify(
    await submitCall(f, id, { audit: 'the user allowed the audit failure' }),
  )
  // The gate without a reason still blocks, and the submission does not merge.
  expect(result).toContain('The owner needs a reason.')
  expect(await git(f.projectRoot, 'rev-parse', 'main')).toBe(head)
  const saved = await submissionResult(f, id)
  expect(gateResult(saved.steps, 'audit')).toEqual({ id: 'audit', result: 'passed' })
  expect(gateResult(saved.steps, 'owner')).toEqual({
    id: 'owner',
    result: 'blocked',
    message: 'The owner needs a reason.',
  })
})
it.concurrent('admits three override attempts per tip across a restart, refuses the fourth, and still lands a normal submit', async () => {
  const f = await fixture()
  const hold = join(f.directory, 'hold-audit')
  await writeFile(hold, '')
  gateAt(f).registerGate('audit', async () =>
    (await access(hold).then(
      () => true,
      () => false,
    ))
      ? gateBlock('The audit still fails.')
      : gatePass,
  )
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await commit(workspace.path)
  const override = { audit: 'the user allowed the audit failure' }
  const attempt = async (reasons?: Record<string, string>) =>
    JSON.stringify(await submitCall(f, id, reasons))
  // A normal submit makes the gate eligible; the first override leaves two attempts.
  expect(await attempt()).toContain('The audit still fails.')
  expect(attemptsLeft(await attempt(override))).toBe(2)
  // A later normal submit does not reset the count.
  expect(attemptsLeft(await attempt())).toBe(2)
  // The count is durable: it survives a restart.
  await f.reopen()
  expect(attemptsLeft(await attempt(override))).toBe(1)
  expect(overrideSpent(await attempt(override))).toBe(true)
  // The fourth attempt fails before it enters the queue, and runs no gate.
  const refused = await attempt(override)
  expect(refused).toMatch(/override/i)
  expect(refused).not.toContain('The audit still fails.')
  expect((await indexOf(f)).queue).toHaveLength(0)
  // The limit does not block a normal submit, which lands once the gate passes.
  await unlink(hold)
  expect(await attempt()).toContain('Landed')
})
it.concurrent('takes over an identical override wait without counting an attempt or changing its reasons', async () => {
  const f = await fixture()
  const hold = join(f.directory, 'hold-override')
  const reasons: (string | undefined)[] = []
  gateAt(f).registerGate('audit', async ({ overrideReason }) => {
    reasons.push(overrideReason)
    if (overrideReason)
      await until(() =>
        access(hold).then(
          () => true,
          () => false,
        ),
      )
    return gateBlock('The audit still fails.')
  })
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await commit(workspace.path)
  const override = { audit: 'the user allowed the audit failure' }
  expect(JSON.stringify(await submitCall(f, id))).toContain('The audit still fails.')
  // The override waits at the gate, so its submission is still in the queue.
  const first = submitCall(f, id, override)
  await until(() => reasons.length === 2)
  const [entry] = (await indexOf(f)).queue
  expect(entry.override).toEqual(override)
  // An interrupted call: the identical one takes over the same queue entry and its wait.
  await (await f.opened.harness.conversation(id, context))!.abort(context)
  await first
  const second = submitCall(f, id, override)
  await parkedSubmit(f, id)
  const [taken] = (await indexOf(f)).queue
  expect(taken.id).toBe(entry.id)
  expect(taken.wait?.task).not.toBe(entry.wait?.task)
  expect(taken.override).toEqual(override)
  await writeFile(hold, '')
  const result = JSON.stringify(await second)
  expect(result).toContain('The audit still fails.')
  // One admitted attempt, and the gate still got the first reason only.
  expect(attemptsLeft(result)).toBe(2)
  expect(reasons).toEqual([undefined, 'the user allowed the audit failure'])
  const saved = await submissionResult(f, id)
  expect(saved.override).toEqual(override)
})
it.concurrent('still fails an override submit at a lander check', async () => {
  const f = await lander({ checks: ['test ! -f fail.txt'] })
  gateAt(f).registerGate('audit', async ({ overrideReason }) =>
    overrideReason ? gatePass : gateBlock('The audit needs a reason.'),
  )
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const head = await git(f.projectRoot, 'rev-parse', 'main')
  await commit(workspace.path, 'fail.txt')
  expect(JSON.stringify(await submitCall(f, id))).toContain('The audit needs a reason.')
  // The reasons do not skip the checks.
  expect(JSON.stringify(await submitCall(f, id, { audit: 'the user allowed it' }))).toContain(
    'check failed twice',
  )
  expect(await git(f.projectRoot, 'rev-parse', 'main')).toBe(head)
  const saved = await submissionResult(f, id)
  expect(saved.outcome).toBe('failed')
  expect(gateResult(saved.steps, 'audit')).toEqual({ id: 'audit', result: 'passed' })
})
it.concurrent('treats a captured gate that is gone when it must run as a technical error', async () => {
  const f = await fixture()
  const hold = join(f.directory, 'hold-first-gate')
  const started = join(f.directory, 'first-gate-started')
  const gates = gateAt(f)
  gates.registerGate('audit', async () => {
    await writeFile(started, '')
    await until(() =>
      access(hold).then(
        () => true,
        () => false,
      ),
    )
    return gatePass
  })
  const removeOwner = gates.registerGate('owner', async () => gatePass)
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const head = await git(f.projectRoot, 'rev-parse', 'main')
  await commit(workspace.path)
  const result = submitCall(f, id)
  // The first gate holds, so the second is still to run when its provider removes it.
  await until(() =>
    access(started).then(
      () => true,
      () => false,
    ),
  )
  removeOwner()
  await writeFile(hold, '')
  expect(JSON.stringify(await result)).toContain('owner')
  const saved = await submissionResult(f, id)
  expect(gateResult(saved.steps, 'audit')).toEqual({ id: 'audit', result: 'passed' })
  expect(gateResult(saved.steps, 'owner')).toMatchObject({ id: 'owner', result: 'error' })
  expect(await git(f.projectRoot, 'rev-parse', 'main')).toBe(head)
})
it.concurrent('applies a gate registered after a submit only to the next submit', async () => {
  const f = await fixture()
  const hold = join(f.directory, 'hold-check')
  f.host.projectSettings = async () => ({
    lander: { checks: [`until test -f '${hold}'; do sleep 0.02; done; exit 1`] },
  })
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await commit(workspace.path)
  const first = submitCall(f, id)
  await parkedSubmit(f, id)
  const [entry] = (await indexOf(f)).queue
  // The gates of this submission are already captured, so a later registration applies to the next one.
  gateAt(f).registerGate('audit', async () => gateBlock('The audit needs a reason.'))
  await writeFile(hold, '')
  expect(JSON.stringify(await first)).toContain('check failed twice')
  await until(async () => (await indexOf(f)).results[entry.id] !== undefined)
  expect(gateProgress((await indexOf(f)).results[entry.id].steps)).toEqual([])
  // The next submit runs it.
  expect(JSON.stringify(await submitCall(f, id))).toContain('The audit needs a reason.')
  const saved = await submissionResult(f, id)
  expect(saved.id).not.toBe(entry.id)
  expect(gateResult(saved.steps, 'audit')).toEqual({
    id: 'audit',
    result: 'blocked',
    message: 'The audit needs a reason.',
  })
})
it.concurrent('does not run a passed gate again when a reopened host resumes the submit', async () => {
  const f = await fixture()
  const runs: string[] = []
  gateAt(f).registerGate('audit', async () => {
    runs.push('audit')
    return gatePass
  })
  const hold = join(f.directory, 'hold-check')
  const checked = join(f.directory, 'check-started')
  f.host.projectSettings = async () => ({
    lander: { checks: [`touch '${checked}'; until test -f '${hold}'; do sleep 0.02; done`] },
  })
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path)
  await f.service.submit(id, 'None', context)
  await until(() =>
    access(checked).then(
      () => true,
      () => false,
    ),
  )
  expect(runs).toEqual(['audit'])
  await f.reopen()
  await writeFile(hold, '')
  expect((await submitted(f, id)).at(-1)).toContain('landed as')
  expect(runs).toEqual(['audit'])
})
it.concurrent('gives a check failure no override shortcut', async () => {
  const f = await lander({ checks: ['test ! -f fail.txt'] })
  gateAt(f).registerGate('audit', async () => gatePass)
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const head = await git(f.projectRoot, 'rev-parse', 'main')
  await commit(workspace.path, 'fail.txt')
  expect(JSON.stringify(await submitCall(f, id))).toContain('check failed twice')
  // The gate passed, so there is no failed gate an override could name: the call fails before the queue.
  const result = JSON.stringify(await submitCall(f, id, { audit: 'the user allowed it' }))
  expect(result).toMatch(/override/i)
  expect(result).not.toContain('check failed twice')
  expect((await indexOf(f)).queue).toHaveLength(0)
  expect(await git(f.projectRoot, 'rev-parse', 'main')).toBe(head)
})

it.concurrent('lands two submissions in order onto a moved target and reports both', async () => {
  const f = await lander({ checks: ['test -f base.txt'] })
  const first = await f.create()
  const second = await f.create()
  await f.service.ready(first, context)
  await f.service.ready(second, context)
  const one = (await f.service.get(first, context))!
  const two = (await f.service.get(second, context))!
  await commit(one.path, 'one.txt')
  await commit(two.path, 'two.txt')
  await commit(f.projectRoot, 'moved.txt')
  await f.service.submit(first, 'None', context)
  await f.service.submit(second, 'None', context)
  const [reportOne] = await submitted(f, first)
  const [reportTwo] = await submitted(f, second)
  expect(reportOne).toContain('landed as')
  expect(reportOne).toContain('one.txt')
  expect(reportOne).toContain('Not pushed.')
  expect(reportTwo).toContain('two.txt')
  expect(await git(f.projectRoot, 'log', '--first-parent', '--format=%s', '-3')).toMatch(
    new RegExp(
      `^Merge .* from #${second} into main\nMerge .* from #${first} into main\nmoved.txt$`,
    ),
  )
  expect(
    await git(
      f.projectRoot,
      'log',
      '-1',
      '--format=%(trailers:key=Ultimate-Conversation,valueonly)',
    ),
  ).toBe(String(second))
  expect(await git(f.projectRoot, 'status', '--porcelain')).toBe('')
  for (const name of ['one.txt', 'two.txt', 'moved.txt'])
    expect(await readFile(join(f.projectRoot, name), 'utf8')).toBe(name)
  expect((await f.service.get(second, context))!.landed).toBe(
    await git(f.projectRoot, 'rev-parse', 'HEAD'),
  )
  // Both submissions logged into one lander conversation, each ending with its landed outcome.
  const { id, metadata, cwd, kinds, log } = await landerLog(f)
  expect(metadata).toEqual({ title: '@lander', label: 'lander' })
  // The lander the submission created is standing at once: concluding it is refused.
  await expect(
    f.opened.harness.commit((tx) => concludeIn(f.host, tx, [id]), context),
  ).rejects.toThrow(`#${id} is a standing agent`)
  expect(cwd).toMatch(/\/lander\/[0-9a-f]{12}$/)
  expect(kinds.every((kind) => kind === 'ultimate.lander')).toBe(true)
  expect(reportOne).toContain(`lander conversation #${id}`)
  const [submissionOne, submissionTwo] = [...new Set(log.map((line) => line.submission))]
  expect(reportOne).toContain(`Submission ${submissionOne} (#${first}, `)
  expect(reportTwo).toContain(`Submission ${submissionTwo} (#${second}, `)
  const firstLog = log.filter((line) => line.submission === submissionOne)
  expect(firstLog.map((line) => line.step ?? line.outcome)).toEqual([
    'queued',
    'started',
    'preparing',
    'merging',
    'setting up',
    'checking: test -f base.txt',
    'checked: test -f base.txt',
    'fast-forwarding',
    'landed',
  ])
  expect(firstLog[5].runs).toBe('test -f base.txt')
  expect(firstLog[6].check).toEqual({ command: 'test -f base.txt', result: 'passed' })
  const landedOne = firstLog.at(-1)!
  expect(landedOne).toMatchObject({ conversationId: first, outcome: 'landed' })
  expect(landedOne.commits).toEqual([
    expect.stringContaining(`from #${first} into main`),
    expect.stringContaining('one.txt'),
  ])
  expect(landedOne.paths).toContain('one.txt')
  expect(landedOne.pushed).toBeUndefined()
  expect(log.filter((line) => line.submission === submissionTwo).at(-1)).toMatchObject({
    conversationId: second,
    outcome: 'landed',
    sha: await git(f.projectRoot, 'rev-parse', 'HEAD'),
  })
  const index = (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
  expect(index.results[submissionTwo]).toMatchObject({ outcome: 'landed' })
  // Lineage is disabled in this fixture: landings leave no root note.
  expect(await rootNotes(f)).toHaveLength(0)
})
it.concurrent('lands a target that moved during the checks without a new check, with the queue off', async () => {
  const f = await fixture()
  const checked = join(f.directory, 'check-started')
  const hold = join(f.directory, 'check-hold')
  f.host.projectSettings = async () => ({
    lander: {
      queue: false,
      checks: [`touch '${checked}'; until test -f '${hold}'; do sleep 0.02; done`],
    },
  })
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path, 'work.txt')
  await f.service.submit(id, 'None', context)
  await until(() =>
    access(checked).then(
      () => true,
      () => false,
    ),
  )
  // Another writer commits on the target while the check runs.
  await commit(f.projectRoot, 'arrived.txt')
  await writeFile(hold, '')
  const saved = await submissionResult(f, id)
  expect(saved.outcome).toBe('landed')
  expect(saved.steps.map((row) => row.step)).toContain('landing on the moved target')
  const [report] = await submitted(f, id)
  expect(report).toContain('main moved during the checks: 1 commit arrived; no check ran again.')
  // No check ran again: the landing joined the commit that arrived instead of starting the attempt again.
  const checks = await f.host.eventLog.recent({ events: [CheckRan], limit: 20 })
  expect(checks.filter((event) => event.data.submission === saved.id)).toHaveLength(1)
  expect(await git(f.projectRoot, 'rev-parse', 'main')).toBe(saved.sha)
  for (const name of ['work.txt', 'arrived.txt'])
    expect(await readFile(join(f.projectRoot, name), 'utf8')).toBe(name)
})
it.concurrent('runs a check group concurrently and records each summary', async () => {
  const f = await fixture()
  /** Both checks must start before either gate is released; serial execution cannot pass. */
  const meet = (name: string) =>
    `mkfifo '${join(f.directory, name)}.gate'; touch '${join(f.directory, name)}'; read release < '${join(f.directory, name)}.gate'; printf 'log\\n\\033[32m${name} met\\033[0m\\n\\n'`
  const group = [meet('one'), meet('two')]
  f.host.projectSettings = async () => ({ lander: { checks: ['true', group] } })
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path)
  await f.service.submit(id, 'None', context)
  await until(async () => {
    const started = await Promise.all(
      ['one', 'two'].map((name) =>
        access(join(f.directory, name)).then(
          () => true,
          () => false,
        ),
      ),
    )
    return started.every(Boolean)
  })
  await Promise.all(
    ['one', 'two'].map((name) => writeFile(join(f.directory, name) + '.gate', 'ready\n')),
  )
  const [report] = await submitted(f, id)
  expect(report).toContain('landed as')
  expect(report).not.toContain('Flaky')
  const checks = (await landerLog(f)).log.flatMap((line) => (line.check ? [line.check] : []))
  expect(checks[0]).toEqual({ command: 'true', result: 'passed' })
  // ANSI stripped, trailing blank lines skipped.
  expect(checks.slice(1)).toEqual(
    expect.arrayContaining(
      ['one met', 'two met'].map((summary) =>
        expect.objectContaining({ result: 'passed', summary }),
      ),
    ),
  )
  expect(checks).toHaveLength(3)
})
it.concurrent('reruns only the failing command of a group, reports its output twice failed, and lands a flaky one', async () => {
  const f = await lander({
    checks: [['echo PASSING_SUMMARY', 'echo CHECK_OUTPUT_TAIL; test ! -f fail.txt']],
  })
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const head = await git(f.projectRoot, 'rev-parse', 'HEAD')
  await commit(workspace.path, 'fail.txt')
  await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('check failed twice')
  expect(report).toContain('CHECK_OUTPUT_TAIL')
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD')).toBe(head)
  const failed = (await landerLog(f)).log
  expect(
    failed.filter((line) => line.step?.startsWith('rerunning:')).map((line) => line.step),
  ).toEqual(['rerunning: echo CHECK_OUTPUT_TAIL; test ! -f fail.txt'])
  expect(failed.filter((line) => line.check).map((line) => line.check)).toEqual(
    expect.arrayContaining([
      { command: 'echo PASSING_SUMMARY', result: 'passed', summary: 'PASSING_SUMMARY' },
      { command: 'echo CHECK_OUTPUT_TAIL; test ! -f fail.txt', result: 'failed' },
    ]),
  )
  expect(failed.at(-1)).toMatchObject({
    outcome: 'failed',
    reason: 'check failed twice: echo CHECK_OUTPUT_TAIL; test ! -f fail.txt',
    output: expect.stringContaining('CHECK_OUTPUT_TAIL'),
  })
  expect(failed.at(-1)!.sha).toBeUndefined()
  // A failed landing leaves no note in the root.
  expect(await rootNotes(f)).toHaveLength(0)
  const marker = join(f.directory, 'flaky')
  f.host.projectSettings = async () => ({
    lander: {
      checks: [
        [
          'true',
          `if [ -f '${marker}' ]; then echo ok; exit 0; fi; touch '${marker}'; echo FIRST_RUN_FAILED; exit 1`,
        ],
      ],
    },
  })
  await git(workspace.path, 'rm', '-q', 'fail.txt')
  await git(workspace.path, 'commit', '-qm', 'fix')
  await f.service.submit(id, 'None', context)
  const reports = await submitted(f, id)
  expect(reports.at(-1)).toContain('landed as')
  expect(reports.at(-1)).toContain('Flaky: if [')
  const flaky = (await landerLog(f)).log
  expect(flaky.findLast((line) => line.check)!.check).toMatchObject({
    result: 'flaky',
    summary: 'ok',
  })
  // The run that failed keeps its output in the log, so the flake can be diagnosed later.
  expect(flaky.findLast((line) => line.check?.result === 'failed')).toMatchObject({
    output: expect.stringContaining('FIRST_RUN_FAILED'),
  })
  expect(flaky.at(-1)).toMatchObject({
    outcome: 'landed',
    flaky: [expect.stringContaining('if [')],
  })
  // Every run is one event, reruns included: the failing submission's, then the flaky one's.
  const checks = await f.host.eventLog.recent({ events: [CheckRan], limit: 20 })
  const runs = (submission: string) =>
    checks
      .filter((event) => event.data.submission === submission)
      .map((event) => `${event.data.command.split(' ', 2).join(' ')} ${event.data.result}`)
      .toSorted()
  const submissions = [...new Set(checks.map((event) => event.data.submission))]
  expect(submissions).toHaveLength(2)
  expect(runs(submissions[1])).toEqual([
    'echo CHECK_OUTPUT_TAIL; failed',
    'echo CHECK_OUTPUT_TAIL; failed',
    'echo PASSING_SUMMARY passed',
  ])
  expect(runs(submissions[0])).toEqual(['if [ failed', 'if [ flaky', 'true passed'])
  for (const event of checks) expect(event.data.ms).toEqual(expect.any(Number))
})
it.concurrent('fast-forwards the worktree that has the target checked out, past unrelated dirty files but not over overlapping ones', async () => {
  const f = await lander({})
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  // The target lives in another worktree than the project checkout.
  await git(f.projectRoot, 'switch', '-q', '-c', 'other')
  const elsewhere = join(f.directory, 'elsewhere')
  await git(f.projectRoot, 'worktree', 'add', '-q', elsewhere, 'main')
  await writeFile(join(elsewhere, 'unrelated.txt'), 'dirty')
  const tip = await commit(workspace.path)
  await f.service.submit(id, 'None', context)
  expect((await submitted(f, id))[0]).toContain('landed as')
  expect(await git(elsewhere, 'rev-parse', 'HEAD')).toBe(tip)
  expect(await readFile(join(elsewhere, 'change.txt'), 'utf8')).toBe('change.txt')
  expect(await readFile(join(elsewhere, 'unrelated.txt'), 'utf8')).toBe('dirty')
  expect(await git(f.projectRoot, 'status', '--porcelain')).toBe('')
  await writeFile(join(elsewhere, 'overlap.txt'), 'dirty')
  await commit(workspace.path, 'overlap.txt')
  await f.service.submit(id, 'None', context)
  const reports = await submitted(f, id)
  expect(reports.at(-1)).toContain('refused the fast-forward')
  expect(reports.at(-1)).toContain('overlap.txt')
  expect(await git(elsewhere, 'rev-parse', 'HEAD')).toBe(tip)
})
it.concurrent('counts checkouts by state, commits and uncommitted changes, and measures their disk once a minute', async () => {
  const f = await fixture()
  const landed = await f.create()
  const ahead = await f.create()
  const dirty = await f.create()
  const removed = await f.create()
  for (const id of [landed, ahead, dirty, removed]) await f.service.ready(id, context)
  await commit((await f.service.get(landed, context))!.path)
  await f.service.land(landed, context)
  await commit((await f.service.get(ahead, context))!.path, 'ahead.txt')
  await writeFile(join((await f.service.get(dirty, context))!.path, 'dirty.txt'), 'dirty')
  await f.service.discard(removed, context)
  const stats = await actions.stats({}, { host: f.host } as ActionContext)
  expect(stats).toEqual({
    total: 4,
    ready: 3,
    preparing: 0,
    failed: 0,
    removed: 1,
    landed: 1,
    ahead: 1,
    fresh: 1,
    dirty: 1,
  })
  const disk = await actions.disk({}, { host: f.host } as ActionContext)
  expect(disk.bytes).toBeGreaterThan(0)
  expect(await actions.disk({}, { host: f.host } as ActionContext)).toBe(disk)
  // Counting never removes anything.
  expect((await f.service.get(landed, context))!.state).toBe('ready')
})
it.concurrent('kills the whole process group of a running check when the lander is aborted', async () => {
  const f = await fixture()
  const pidFile = join(f.directory, 'child.pid')
  f.host.projectSettings = async () => ({
    // An indefinitely blocked child lets the test observe process-group cancellation, not elapsed time.
    lander: { checks: [`tail -f /dev/null & echo $! > '${pidFile}'; wait`] },
  })
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path)
  await f.service.submit(id, 'None', context)
  await until(() =>
    readFile(pidFile, 'utf8').then(
      (text) => text.trim() !== '',
      () => false,
    ),
  )
  const pid = Number(await readFile(pidFile, 'utf8'))
  expect(() => process.kill(pid, 0)).not.toThrow()
  const index = (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
  await f.opened.harness.abortTask(Object.values(index.landers)[0] as TaskId, context)
  await until(() => {
    try {
      process.kill(pid, 0)
      return false
    } catch {
      return true
    }
  }, 5000)
})
it.concurrent('runs worktree setup on the merged revision before the checks', async () => {
  const f = await fixture()
  await writeFile(join(f.projectRoot, '.gitignore'), 'have.txt\n')
  await writeFile(join(f.projectRoot, 'want.txt'), 'one')
  await git(f.projectRoot, 'add', '.')
  await git(f.projectRoot, 'commit', '-qm', 'setup inputs')
  f.host.projectSettings = async () => ({
    isolates: { worktree: { setup: ['cp want.txt have.txt'] } },
    lander: { checks: ['cmp want.txt have.txt'] },
  })
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  // The check passes only when setup copies the merged want.txt, not the target's.
  await writeFile(join(workspace.path, 'want.txt'), 'two')
  await git(workspace.path, 'commit', '-qam', 'needs setup')
  await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('landed as')
  expect(report).not.toContain('Flaky')
})
async function withRemote() {
  const paths = await repository()
  const bare = join(paths.directory, 'remote.git')
  await git(paths.directory, 'init', '-q', '--bare', '-b', 'main', bare)
  await git(paths.projectRoot, 'remote', 'add', 'origin', bare)
  await git(paths.projectRoot, 'push', '-q', 'origin', 'main')
  return { paths, bare }
}
/** Hold the lander's pushes from the project checkout with a pre-push hook until `release`. */
async function holdPush(
  f: Awaited<ReturnType<typeof fixture>>,
  hooks = join(f.projectRoot, '.git/hooks'),
) {
  const started = join(f.directory, 'push-started')
  const gate = join(f.directory, 'push-gate')
  await writeFile(
    join(hooks, 'pre-push'),
    `#!/bin/sh\ncat >/dev/null\ntouch '${started}'\nwhile [ ! -f '${gate}' ]; do sleep 0.02; done\n`,
    { mode: 0o755 },
  )
  return {
    started: () =>
      until(() =>
        access(started).then(
          () => true,
          () => false,
        ),
      ),
    release: () => writeFile(gate, ''),
  }
}
it.concurrent('resumes a landing interrupted before its push: pushes and reports what it landed, not the moved target', async () => {
  const { paths, bare } = await withRemote()
  const f = await lander({ push: 'origin' }, paths, true)
  const id = await f.create()
  const other = await f.create()
  await f.service.ready(id, context)
  await f.service.ready(other, context)
  await commit((await f.service.get(id, context))!.path, 'landed.txt')
  const push = await holdPush(f)
  const { id: submission } = await f.service.submit(id, 'None', context)
  await push.started()
  // Fast-forwarded, push pending: the lander task ends here, as one faulted by a reload of its code does.
  const index = () => f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context)
  const landed = await git(f.projectRoot, 'rev-parse', 'main')
  expect((await index())!.queue[0].landed).toMatchObject({
    sha: landed,
    commits: [expect.stringContaining('landed.txt')],
  })
  const first = Object.values((await index())!.landers)[0] as TaskId
  await f.opened.harness.abortTask(first, context)
  await until(
    async () =>
      (await f.opened.harness.commit((tx) => tx.task(first), context))!.state.status === 'terminal',
  )
  await push.release()
  expect(await git(bare, 'rev-parse', 'main')).not.toBe(landed)
  expect((await index())!.queue).toMatchObject([{ id: submission, state: 'queued' }])
  // The target advances past the landing before its push.
  const later = (await f.service.get(other, context))!.path
  await git(later, 'merge', '-q', landed)
  await commit(later, 'later.txt')
  expect((await f.service.land(other, context)).landed).not.toBe(landed)
  // Opening starts a lander for the queue left behind, without a new submit.
  await f.reopen()
  const [report] = await submitted(f, id)
  expect(report).toContain(`landed as ${landed.slice(0, 7)} on main.`)
  expect(report).toContain('landed.txt')
  expect(report).toContain('Pushed to origin/main.')
  expect(report).not.toContain('nothing new')
  expect(await git(bare, 'rev-parse', 'main')).toBe(landed)
  const result = (await index())!.results[submission]
  expect(result).toMatchObject({ outcome: 'landed', sha: landed, pushed: 'origin/main' })
  // The resumed task merged and checked nothing again: it pushed what had landed.
  const steps = result.steps.map((row) => row.step)
  expect(steps.slice(steps.lastIndexOf('started'))).toEqual(['started', 'pushing to origin'])
  expect(await messageLog(f)).toEqual([])
})
it.concurrent('reports a local landing whose push retry conflicts as landed locally', async () => {
  const { paths, bare } = await withRemote()
  const f = await lander({ push: 'origin' }, paths)
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await writeFile(join(workspace.path, 'base.txt'), 'workspace')
  const tip = await commit(workspace.path)
  const push = await holdPush(f)
  await f.service.submit(id, 'None', context)
  await push.started()
  // The remote moves with a conflicting change while the lander pushes.
  const other = join(f.directory, 'other')
  await git(f.directory, 'clone', '-q', bare, other)
  await writeFile(join(other, 'base.txt'), 'remote')
  await git(other, '-c', 'user.email=t@e.com', '-c', 'user.name=T', 'commit', '-qam', 'remote')
  await git(other, 'push', '-q', 'origin', 'main')
  await push.release()
  const [report] = await submitted(f, id)
  const landed = await git(f.projectRoot, 'rev-parse', 'main')
  expect(report).toContain(`landed locally as ${landed.slice(0, 7)} on main.`)
  expect(report).toContain('Push failed: origin/main conflicts with local main in:')
  expect(report).not.toContain('was not landed')
  expect(
    await git(f.projectRoot, 'merge-base', '--is-ancestor', tip, landed).then(() => true),
  ).toBe(true)
  expect((await f.service.get(id, context))!.landed).toBe(landed)
})
it.concurrent('resumes checks after a restart without rerunning passed ones and keeps flaky notes', async () => {
  const f = await fixture()
  const log = join(f.directory, 'runs')
  const marker = join(f.directory, 'failed-once')
  const gate = join(f.directory, 'rerun-gate')
  f.host.projectSettings = async () => ({
    lander: {
      checks: [
        `echo first >> '${log}'`,
        `echo second >> '${log}'; if [ ! -f '${marker}' ]; then touch '${marker}'; exit 1; fi; while [ ! -f '${gate}' ]; do sleep 0.05; done`,
      ],
    },
  })
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path)
  await f.service.submit(id, 'None', context)
  const runs = () => readFile(log, 'utf8').catch(() => '')
  await until(async () => (await runs()) === 'first\nsecond\nsecond\n')
  const merged = await git(
    join(f.home, 'lander', (await readdir(join(f.home, 'lander')))[0]),
    'rev-parse',
    'HEAD',
  )
  await f.reopen()
  await writeFile(gate, '')
  const [report] = await submitted(f, id)
  expect(await runs()).toBe('first\nsecond\nsecond\nsecond\n')
  expect(report).toContain('landed as')
  expect(report).toContain(`Flaky: echo second`)
  expect(await git(f.projectRoot, 'rev-parse', 'main')).toBe(merged)
})
it.concurrent('starts a lander for queued submissions left by a lander task that ended', async () => {
  const f = await lander({})
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path, 'left.txt')
  // A held check keeps the first task landing; then it ends without draining its queue.
  const gate = join(f.directory, 'gate')
  f.host.projectSettings = async () => ({
    lander: { checks: [`while [ ! -f '${gate}' ]; do sleep 0.05; done`] },
  })
  await f.service.submit(id, 'None', context)
  const index = () => f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context)
  await until(async () => (await index())!.queue[0]?.state === 'landing')
  const first = Object.values((await index())!.landers)[0] as TaskId
  await f.opened.harness.abortTask(first, context)
  await until(
    async () =>
      (await f.opened.harness.commit((tx) => tx.task(first), context))!.state.status === 'terminal',
  )
  expect((await index())!.queue).toMatchObject([{ state: 'queued' }])
  await writeFile(gate, '')
  await f.reopen()
  const second = Object.values((await index())!.landers)[0]
  expect(second).not.toBe(first)
  expect((await submitted(f, id))[0]).toContain('landed as')
  expect(await readFile(join(f.projectRoot, 'left.txt'), 'utf8')).toBe('left.txt')
  // Opening again with nothing queued starts nothing.
  await f.reopen()
  expect((await index())!.landers).toEqual({})
})

it.concurrent('starts an isolated branch of a tally whose first request sees its ready checkout', async () => {
  const f = await fixture()
  // Its prompt task delivers the first input.
  f.prepared.registry.install(lineage(f.host))
  await seedHead(f.opened.harness)
  const { id } = await forkBranch(
    f.host,
    {
      from: ROOT_CONVERSATION_ID,
      prompt: 'ASK where am I?',
      // Isolation is the caller's: lineage only forks.
      setup: (tx, forked) => f.service.create(tx, forked, f.projectRoot).then(() => undefined),
    },
    context,
  )
  // The root is a tally that never runs, so it gets no checkout; its branch does.
  const conversation = (await f.opened.harness.conversation(id, context))!
  await until(async () => f.asked.length > 0)
  await conversation.waitForIdle(context)
  const workspace = (await f.service.get(id, context))!
  expect(workspace.state).toBe('ready')
  expect((await conversation.agent(context)).cwd).toBe(workspace.path)
  const [request] = f.asked
  expect(JSON.stringify(request.messages)).toContain(`Workspace: ${workspace.path}`)
  expect(await f.service.get(ROOT_CONVERSATION_ID, context)).toBeUndefined()
})

it.concurrent('refuses input to the model-free lander conversation', async () => {
  const f = await lander({})
  const { id } = await landerLog(f)
  const conversation = (await f.opened.harness.conversation(id, context))!
  await expect(
    conversation.submit({ type: 'input', content: 'What landed?' }, context),
  ).rejects.toThrow('The lander runs no model; its conversation is the landing log')
})
it.concurrent('gives the standing lander a checkout at the target tip before any submission', async () => {
  const f = await lander({})
  const { id, cwd } = await landerLog(f)
  expect(cwd).toMatch(/\/lander\/[0-9a-f]{12}$/)
  expect(await git(cwd!, 'rev-parse', 'HEAD')).toBe(await git(f.projectRoot, 'rev-parse', 'HEAD'))
  // Opening again keeps the checkout and updates an existing lander's old title.
  await writeFile(join(cwd!, 'kept.txt'), 'kept')
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Metadata, id)).title = 'Lander · main'
  }, context)
  await f.reopen()
  expect(await readFile(join(cwd!, 'kept.txt'), 'utf8')).toBe('kept')
  expect((await landerLog(f)).metadata).toEqual({ title: '@lander', label: 'lander' })
})

/** A check that marks `started` and waits for `gate`; both files live in the test directory. */
function heldCheck(f: Awaited<ReturnType<typeof fixture>>, then = 'true') {
  const started = join(f.directory, 'check-started')
  const gate = join(f.directory, 'check-gate')
  return {
    command: `touch '${started}'; while [ ! -f '${gate}' ]; do sleep 0.05; done; ${then}`,
    started: () =>
      until(() =>
        access(started).then(
          () => true,
          () => false,
        ),
      ),
    release: () => writeFile(gate, ''),
  }
}

it.concurrent('lands only the commit every check ran on, never one added to its checkout meanwhile', async () => {
  const f = await fixture()
  const held = heldCheck(f)
  f.host.projectSettings = async () => ({ lander: { checks: [held.command] } })
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path, 'submitted.txt')
  const head = await git(f.projectRoot, 'rev-parse', 'HEAD')
  await f.service.submit(id, 'None', context)
  await held.started()
  // As a tool call started before the landing would: no hook stops it.
  await commit(join(f.home, 'lander', (await readdir(join(f.home, 'lander')))[0]), 'sneaked.txt')
  await held.release()
  const [report] = await submitted(f, id)
  expect(report).toContain('was not landed: the integration checkout changed during checks')
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD')).toBe(head)
})

it.concurrent('resumes a group after a restart without a third run of its twice-failed member', async () => {
  const f = await fixture()
  const runs = join(f.directory, 'runs')
  const held = heldCheck(f)
  const failing = `echo failing >> '${runs}'; echo FAILING_OUTPUT; exit 1`
  f.host.projectSettings = async () => ({ lander: { checks: [[failing, held.command]] } })
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path)
  const head = await git(f.projectRoot, 'rev-parse', 'HEAD')
  const { id: submission } = await f.service.submit(id, 'None', context)
  const index = () => f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context)
  const task = Object.values((await index())!.landers)[0] as TaskId
  // The failing member's rerun outcome is stored while its sibling still runs.
  await until(async () => {
    const record = await f.opened.harness.commit((tx) => tx.task(task), context)
    return record?.memos?.[`check:${submission}:1:0.0:rerun`] !== undefined
  })
  await held.started()
  await f.reopen()
  await held.release()
  const [report] = await submitted(f, id)
  expect(await readFile(runs, 'utf8')).toBe('failing\nfailing\n')
  expect(report).toContain(`was not landed: check failed twice: ${failing}`)
  expect(report).toContain('FAILING_OUTPUT')
  expect((await index())!.results[submission]).toMatchObject({
    outcome: 'failed',
    output: expect.stringContaining('FAILING_OUTPUT'),
  })
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD')).toBe(head)
})

it.concurrent('pending warns about branch commits; release keeps only dirty or detached work and input restores branch commits', async () => {
  const f = await fixture()
  const clean = await f.create()
  const dirty = await f.create()
  const ahead = await f.create()
  for (const id of [clean, dirty, ahead]) await f.service.ready(id, context)
  const cleanWorkspace = (await f.service.get(clean, context))!
  const dirtyWorkspace = (await f.service.get(dirty, context))!
  const aheadWorkspace = (await f.service.get(ahead, context))!
  await commit(cleanWorkspace.path)
  await f.service.land(clean, context)
  await writeFile(join(dirtyWorkspace.path, 'dirty.txt'), 'dirty')
  const aheadTip = await commit(aheadWorkspace.path, 'ahead.txt')
  const expected = [
    { id: dirty, uncommitted: 1, unlanded: 0 },
    { id: ahead, uncommitted: 0, unlanded: 1 },
  ]
  expect(
    await actions.pending({ ids: [clean, dirty, ahead] }, { host: f.host } as ActionContext),
  ).toEqual(expected)
  // An in-flight row's work: every ready worktree, the landed one with nothing left, an unknown id left out.
  expect(
    await actions.progress({ ids: [clean, dirty, ahead, 999] }, { host: f.host } as ActionContext),
  ).toEqual([{ id: clean, uncommitted: 0, unlanded: 0 }, ...expected])
  expect(await f.service.release([clean, dirty, ahead], context)).toEqual([expected[0]])
  await expect(access(cleanWorkspace.path)).rejects.toThrow('ENOENT')
  expect(await git(f.projectRoot, 'worktree', 'list', '--porcelain')).not.toContain(
    cleanWorkspace.path,
  )
  expect(await git(f.projectRoot, 'branch', '--list', cleanWorkspace.branch)).toBe('')
  expect((await f.service.get(clean, context))!.state).toBe('removed')
  expect(await readFile(join(dirtyWorkspace.path, 'dirty.txt'), 'utf8')).toBe('dirty')
  await expect(access(aheadWorkspace.path)).rejects.toThrow('ENOENT')
  expect((await f.service.get(ahead, context))!.state).toBe('removed')
  expect(await git(f.projectRoot, 'rev-parse', aheadWorkspace.branch)).toBe(aheadTip)
  expect(JSON.stringify(await f.call(ahead, 'bash', { command: 'git rev-parse HEAD' }))).toContain(
    aheadTip,
  )
  expect(await readFile(join(aheadWorkspace.path, 'ahead.txt'), 'utf8')).toBe('ahead.txt')
  await git(aheadWorkspace.path, 'checkout', '--detach')
  const detachedTip = await commit(aheadWorkspace.path, 'detached.txt')
  expect(await f.service.release([ahead], context)).toEqual([
    { id: ahead, uncommitted: 0, unlanded: 1 },
  ])
  expect((await f.service.get(ahead, context))!.state).toBe('ready')
  expect(await git(aheadWorkspace.path, 'rev-parse', 'HEAD')).toBe(detachedTip)
  expect(await git(f.projectRoot, 'rev-parse', aheadWorkspace.branch)).toBe(aheadTip)
  expect(await f.service.release([clean], context)).toEqual([])
})

it('sweep removes unrecorded clean worktrees and merged branches but keeps and reports dirty ones', async () => {
  const f = await fixture()
  await mkdir(join(f.home, 'worktrees'), { recursive: true })
  const clean = join(f.home, 'worktrees', '999')
  const dirty = join(f.home, 'worktrees', '998')
  await git(f.projectRoot, 'worktree', 'add', clean, '-b', 'ultimate/x-999')
  await git(f.projectRoot, 'worktree', 'add', dirty, '-b', 'ultimate/x-998')
  await writeFile(join(dirty, 'draft.txt'), 'draft')
  expect(await f.service.sweep(context)).toEqual([dirty])
  await expect(access(clean)).rejects.toThrow('ENOENT')
  expect(await git(f.projectRoot, 'branch', '--list', 'ultimate/x-999')).toBe('')
  expect(await readFile(join(dirty, 'draft.txt'), 'utf8')).toBe('draft')
  expect(await git(f.projectRoot, 'worktree', 'list', '--porcelain')).toContain(dirty)
  expect(await git(f.projectRoot, 'branch', '--list', 'ultimate/x-998')).toContain('ultimate/x-998')
  expect(f.notice.mock.calls.map(([message]) => message).join('\n')).toContain(
    `unrecorded worktrees with changes: ${dirty}`,
  )
})
it.concurrent('release includes transitively owned checkouts but not unrelated conversations', async () => {
  const f = await fixture()
  const parent = await f.create()
  await f.service.ready(parent, context)
  const Owner = defineTask<null, { phase: 'done' }, null>({
    name: 'test.owner',
    version: 1,
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
    initial: () => ({ phase: 'done' }),
    phases: {
      done: (_task, runtime, ctx) =>
        runtime.commit(
          () => ({ status: 'terminal', outcome: { status: 'completed', result: null } }),
          ctx,
        ),
    },
  })
  f.prepared.registry.install(defineExtension({ name: 'test-owner', tasks: [Owner] }))
  const childOf = async (owner: ConversationId) => {
    const id = await f.opened.harness.commit(async (tx) => {
      const taskId = await tx.createTask(Owner, null, {
        conversationId: owner,
        ownership: { kind: 'conversation' },
        background: true,
      })
      const child = await tx.createConversation({ ownership: { kind: 'task', taskId } })
      await f.service.create(tx, child.id, f.projectRoot)
      return child.id
    }, context)
    f.opened.harness.resume()
    await f.service.ready(id, context)
    return id
  }
  const child = await childOf(parent)
  const grandchild = await childOf(child)
  const unrelated = await f.create()
  await f.service.ready(unrelated, context)
  const dirty = (await f.service.get(grandchild, context))!
  await writeFile(join(dirty.path, 'dirty.txt'), 'dirty')
  const expected = [{ id: grandchild, uncommitted: 1, unlanded: 0 }]
  expect(await f.service.pending([parent], context)).toEqual(expected)
  expect(await f.service.release([parent], context)).toEqual([
    ...expected,
    { id: child, uncommitted: 0, unlanded: 0, descendant: grandchild },
    { id: parent, uncommitted: 0, unlanded: 0, descendant: child },
  ])
  for (const id of [parent, child]) {
    const workspace = (await f.service.get(id, context))!
    expect(workspace.state).toBe('ready')
    await access(workspace.path)
  }
  expect((await f.service.get(unrelated, context))!.state).toBe('ready')
})

it.concurrent('release keeps a busy clean checkout without waiting', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  let finish!: () => void
  const gate = new Promise<void>((resolve) => {
    finish = resolve
  })
  f.prepared.faux!.setResponses([
    async () => {
      await gate
      return fauxAssistantMessage('done')
    },
  ])
  const conversation = (await f.opened.harness.conversation(id, context))!
  const submission = await conversation.submit({ type: 'input', content: 'hold' }, context)
  try {
    expect(await f.service.release([id], context)).toEqual([
      { id, uncommitted: 0, unlanded: 0, busy: expect.stringMatching(/running|queued/) },
    ])
    expect((await f.service.get(id, context))!.state).toBe('ready')
  } finally {
    finish()
    await submission.wait(context)
    await conversation.waitForIdle(context)
  }
})

it.concurrent('next input recreates a released checkout at the current target and reruns setup before the model', async () => {
  const f = await fixture(['printf setup > setup-marker; printf setup-marker > .gitignore'])
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  // Commit setup output so release can safely remove the checkout.
  await git(workspace.path, 'add', '.gitignore')
  await git(workspace.path, 'commit', '-m', 'ignore setup marker')
  await f.service.land(id, context)
  expect(await f.service.release([id], context)).toEqual([])
  const tip = await commit(f.projectRoot, 'new-target.txt')
  let requested = false
  f.prepared.faux!.setResponses([
    async () => {
      expect((await f.service.get(id, context))!.state).toBe('ready')
      expect(await git(workspace.path, 'rev-parse', 'HEAD')).toBe(tip)
      expect(await readFile(join(workspace.path, 'setup-marker'), 'utf8')).toBe('setup')
      requested = true
      return fauxAssistantMessage('recreated')
    },
  ])
  const conversation = (await f.opened.harness.conversation(id, context))!
  await (await conversation.submit({ type: 'input', content: 'resume' }, context)).wait(context)
  await conversation.waitForIdle(context)
  expect(requested).toBe(true)
  expect((await f.service.get(id, context))!).toMatchObject({
    state: 'ready',
    path: workspace.path,
    base: tip,
  })
  expect(await git(workspace.path, 'status', '--porcelain')).toBe('')
})

it.concurrent('open reconciles concluded checkouts in the background', async () => {
  const f = await fixture()
  const concluded = await f.create()
  const active = await f.create()
  for (const id of [concluded, active]) await f.service.ready(id, context)
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(UiState, ROOT_CONVERSATION_ID))['ext.conversations.concluded'] = [concluded]
  }, context)
  f.host.implement(
    ConversationsApi,
    conversations({
      concluded: async () => new Set([concluded]),
    }),
  )
  await f.reopen()
  await until(async () =>
    access((await f.service.get(concluded, context))!.path).then(
      () => false,
      () => true,
    ),
  )
  await expect(access((await f.service.get(concluded, context))!.path)).rejects.toThrow('ENOENT')
  expect((await f.service.get(active, context))!.state).toBe('ready')
})

it.concurrent('release handles failed checkouts but never removes detached unlanded work', async () => {
  const f = await fixture()
  const failed = await f.create()
  const detached = await f.create()
  for (const id of [failed, detached]) await f.service.ready(id, context)
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(failed)].state = 'failed'
  }, context)
  const failedWorkspace = (await f.service.get(failed, context))!
  await writeFile(join(failedWorkspace.path, 'output.txt'), 'failed setup output')
  expect(await f.service.pending([failed], context)).toEqual([
    { id: failed, uncommitted: 1, unlanded: 0 },
  ])
  expect(await f.service.release([failed], context)).toEqual([
    { id: failed, uncommitted: 1, unlanded: 0 },
  ])
  await unlink(join(failedWorkspace.path, 'output.txt'))
  expect(await f.service.release([failed], context)).toEqual([])
  const workspace = (await f.service.get(detached, context))!
  await git(workspace.path, 'checkout', '--detach')
  const tip = await commit(workspace.path)
  expect(await f.service.release([detached], context)).toEqual([
    { id: detached, uncommitted: 0, unlanded: 1 },
  ])
  expect((await f.service.get(detached, context))!.state).toBe('ready')
  expect(
    JSON.stringify(await f.call(detached, 'bash', { command: 'git rev-parse HEAD' })),
  ).toContain(tip)
  expect(await git(workspace.path, 'rev-parse', 'HEAD')).toBe(tip)
})

it.concurrent('aborting release finishes the current checkout and leaves the remaining batch untouched', async () => {
  const f = await fixture()
  const ids = [await f.create(), await f.create(), await f.create()]
  for (const id of ids) await f.service.ready(id, context)
  const workspacesBefore = await Promise.all(ids.map((id) => f.service.get(id, context)))
  const deletingBranch = await holdGit(f.projectRoot, 'branch')
  const controller = new AbortController()
  let finished = false
  const releasing = f.service.release(ids, context, controller.signal).then((kept) => {
    finished = true
    return kept
  })
  try {
    // Hold the first checkout's final branch deletion, after its folder has been removed.
    await deletingBranch.started()
    controller.abort()
    expect(finished).toBe(false)
    await expect(access(workspacesBefore[0]!.path)).rejects.toThrow('ENOENT')
  } finally {
    await deletingBranch.release()
    await releasing
  }
  expect(finished).toBe(true)
  expect(await git(f.projectRoot, 'branch', '--list', workspacesBefore[0]!.branch)).toBe('')
  const registered = await git(f.projectRoot, 'worktree', 'list', '--porcelain')
  for (let i = 1; i < ids.length; i++) {
    const workspace = workspacesBefore[i]!
    expect((await f.service.get(ids[i], context))!.state).toBe('ready')
    await access(workspace.path)
    expect(registered).toContain(workspace.path)
    expect(await git(f.projectRoot, 'branch', '--list', workspace.branch)).toContain(
      workspace.branch,
    )
  }
})

it.concurrent('input admitted after release marks removed waits for deletion and recreates a usable checkout', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const harness = f.opened.harness
  const original = harness.commit.bind(harness)
  let proceed!: () => void
  let reached!: () => void
  const gate = new Promise<void>((resolve) => {
    proceed = resolve
  })
  const marked = new Promise<void>((resolve) => {
    reached = resolve
  })
  let held = false
  const spy = vi
    .spyOn(harness, 'commit')
    .mockImplementation(
      async <T>(change: (tx: Tx) => T | Promise<T>, ctx: typeof context): Promise<T> => {
        const result = await original(change, ctx)
        if (!held && (await f.service.get(id, context))!.state === 'removed') {
          held = true
          reached()
          await gate
        }
        return result
      },
    )
  const releasing = f.service.release([id], context)
  const conversation = (await harness.conversation(id, context))!
  let request!: Promise<Submission>
  try {
    await marked
    // The idle check and removed state are committed, but filesystem removal has not started.
    await access(workspace.path)
    request = conversation.submit({ type: 'input', content: 'resume during release' }, context)
    await request
  } finally {
    proceed()
    await releasing
    spy.mockRestore()
  }
  await (await request).wait(context)
  await conversation.waitForIdle(context)
  expect((await f.service.get(id, context))!.state).toBe('ready')
  await access(workspace.path)
  expect(await git(workspace.path, 'rev-parse', 'HEAD')).toBe(
    await git(f.projectRoot, 'rev-parse', 'HEAD'),
  )
})

it.concurrent.each([false, true])(
  'reopen finishes an interrupted release (folder already removed: %s)',
  async (removed) => {
    const f = await fixture()
    const id = await f.create()
    await f.service.ready(id, context)
    const workspace = (await f.service.get(id, context))!
    if (removed) await git(workspace.source, 'worktree', 'remove', workspace.path)
    // Both interruption windows: old removal-before-state, and state-before-removal.
    await f.opened.harness.commit(async (tx) => {
      ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(id)].state = removed
        ? 'ready'
        : 'removed'
    }, context)
    f.host.implement(
      ConversationsApi,
      conversations({
        concluded: async () => new Set([id]),
      }),
    )
    await f.reopen()
    await until(async () => !(await git(f.projectRoot, 'branch', '--list', workspace.branch)))
    expect((await f.service.get(id, context))!.state).toBe('removed')
    await expect(access(workspace.path)).rejects.toThrow('ENOENT')
    await f.call(id, 'bash', { command: 'pwd' })
    expect((await f.service.get(id, context))!.state).toBe('ready')
    await access(workspace.path)
  },
)

it.concurrent('reconcile and recreate keep new work found in an interrupted removal', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await writeFile(join(workspace.path, 'precious.txt'), 'keep me')
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(id)].state = 'removed'
  }, context)
  expect(await f.service.release([id], context)).toEqual([{ id, uncommitted: 1, unlanded: 0 }])
  await f.opened.harness.commit(async (tx) => {
    ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(id)].state = 'removed'
  }, context)
  await f.call(id, 'bash', { command: 'cat precious.txt' })
  expect((await f.service.get(id, context))!.state).toBe('ready')
  expect(await readFile(join(workspace.path, 'precious.txt'), 'utf8')).toBe('keep me')
})

async function nestedFixture() {
  const f = await fixture()
  const parent = await f.create()
  await f.service.ready(parent, context)
  const parentWorkspace = (await f.service.get(parent, context))!
  await f.call(parent, 'subagent', {
    action: 'start',
    agent: 'worker',
    task: 'finish',
    isolate: 'worktree',
  })
  const child = Object.values(
    (await f.opened.harness.snapshot(Subagents, parent, context))!.agents,
  )[0].conversationId
  const childWorkspace = (await f.service.get(child, context))!
  return { f, parent, child, parentWorkspace, childWorkspace }
}
it.concurrent('nested isolates release child before its source parent and can recreate both', async () => {
  const { f, parent, child, parentWorkspace, childWorkspace } = await nestedFixture()
  expect(childWorkspace.source).toBe(parentWorkspace.path)
  expect(await f.service.release([parent], context)).toEqual([])
  for (const workspace of [childWorkspace, parentWorkspace]) {
    await expect(access(workspace.path)).rejects.toThrow('ENOENT')
    expect(await git(f.projectRoot, 'branch', '--list', workspace.branch)).toBe('')
  }
  expect(await f.service.release([parent], context)).toEqual([])
  await f.call(child, 'bash', { command: 'pwd' })
  for (const id of [parent, child]) {
    const workspace = (await f.service.get(id, context))!
    expect(workspace.state).toBe('ready')
    await access(workspace.path)
  }
})
it.concurrent('a dirty nested isolate keeps its source parent checkout', async () => {
  const { f, parent, child, parentWorkspace, childWorkspace } = await nestedFixture()
  expect(childWorkspace.source).toBe(parentWorkspace.path)
  await writeFile(join(childWorkspace.path, 'precious.txt'), 'keep me')
  expect(await f.service.release([parent], context)).toEqual([
    { id: child, uncommitted: 1, unlanded: 0 },
    { id: parent, uncommitted: 0, unlanded: 0, descendant: child },
  ])
  for (const workspace of [childWorkspace, parentWorkspace]) await access(workspace.path)
})

it.concurrent('failed setup while recreating a discarded branch preserves its unlanded commits', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const tip = await commit(workspace.path)
  await f.service.discard(id, context)
  f.host.projectSettings = async () => ({ isolates: { worktree: { setup: ['exit 1'] } } })
  await f.call(id, 'bash', { command: 'pwd' })
  expect((await f.service.get(id, context))!.state).toBe('failed')
  expect(await git(f.projectRoot, 'rev-parse', workspace.branch)).toBe(tip)
})

it('resuming a child after its removal keeps the parent in the same release batch', async () => {
  const { f, parent, child, parentWorkspace, childWorkspace } = await nestedFixture()
  const deletingChildBranch = await holdGit(f.projectRoot, 'branch')
  const queues = f.host.resource('workspaces.land', () => new Map<string, Promise<unknown>>())
  const queued = vi.spyOn(queues, 'set')
  const releasing = f.service.release([parent], context)
  const conversation = (await f.opened.harness.conversation(child, context))!
  let request!: Promise<Submission>
  try {
    await deletingChildBranch.started()
    expect((await f.service.get(child, context))!.state).toBe('removed')
    await expect(access(childWorkspace.path)).rejects.toThrow('ENOENT')
    request = conversation.submit(
      { type: 'input', content: 'resume child between removals' },
      context,
    )
    await request
    // The child readies its parent, then holds the parent's source queue while waiting for child removal.
    await until(
      () => queued.mock.calls.filter(([source]) => source === parentWorkspace.source).length >= 2,
    )
  } finally {
    await deletingChildBranch.release()
  }
  const kept = await releasing
  queued.mockRestore()
  await (await request).wait(context)
  await conversation.waitForIdle(context)
  expect(kept).toEqual([{ id: parent, uncommitted: 0, unlanded: 0, descendant: child }])
  for (const id of [parent, child]) {
    const workspace = (await f.service.get(id, context))!
    expect(workspace.state).toBe('ready')
    await access(workspace.path)
  }
})

it.concurrent('releases a detached checkout with no commits outside its branch or target and recreates at the target', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const tip = await commit(workspace.path)
  await f.service.land(id, context)
  await git(workspace.path, 'checkout', '--detach', workspace.base)
  expect(await f.service.release([id], context)).toEqual([])
  expect((await f.service.get(id, context))!.state).toBe('removed')
  await expect(access(workspace.path)).rejects.toThrow('ENOENT')
  expect(JSON.stringify(await f.call(id, 'bash', { command: 'git rev-parse HEAD' }))).toContain(tip)
  expect((await f.service.get(id, context))!.state).toBe('ready')
})

it.concurrent('a branch deletion failure after removing the worktree stays removed and the next request recreates it', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const branch = await holdGit(f.projectRoot, 'branch', true)
  const releasing = f.service.release([id], context)
  try {
    await branch.started()
    await expect(access(workspace.path)).rejects.toThrow('ENOENT')
  } finally {
    await branch.release()
  }
  expect(await releasing).toEqual([{ id, uncommitted: 0, unlanded: 0, reason: expect.any(String) }])
  expect((await f.service.get(id, context))!).toMatchObject({
    state: 'removed',
    error: expect.any(String),
  })
  expect(await git(f.projectRoot, 'worktree', 'list', '--porcelain')).not.toContain(workspace.path)
  const result = await f.call(id, 'bash', { command: 'pwd' })
  expect(JSON.stringify(result)).toContain(workspace.path)
  expect((await f.service.get(id, context))!.state).toBe('ready')
  await access(workspace.path)
})

it.concurrent('a persistent branch deletion failure blocks tools with its reason while the model can explain', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await writeFile(
    join(f.projectRoot, '.git/hooks/reference-transaction'),
    `#!/bin/sh
cat >/dev/null
[ "$1" = prepared ] || exit 0
case "$(ps -ww -p "$PPID" -o args=)" in "git branch -D "*) exit 1 ;; esac
`,
    { mode: 0o755 },
  )
  const kept = await f.service.release([id], context)
  expect(kept).toEqual([{ id, uncommitted: 0, unlanded: 0, reason: expect.any(String) }])
  const result = await f.call(id, 'write_commit')
  expect(result?.role === 'toolResult' && result.isError).toBe(true)
  expect(
    result?.role === 'toolResult' &&
      result.content.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n'),
  ).toContain(kept[0].reason!)
  expect(f.writes).toBe(0)
  const conversation = (await f.opened.harness.conversation(id, context))!
  const view = await conversation.context(context)
  const reply = view.entries
    .flatMap((entry) => entry.model ?? [])
    .findLast((message) => message.role === 'assistant')
  expect(
    reply?.role === 'assistant' &&
      reply.content.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n'),
  ).toContain(kept[0].reason!)
  expect((await f.service.get(id, context))!).toMatchObject({
    state: 'removed',
    error: kept[0].reason,
  })
  await expect(access(workspace.path)).rejects.toThrow('ENOENT')
})

it.concurrent('recovery does not mark an unregistered folder ready or run tools there', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await f.service.release([id], context)
  await mkdir(workspace.path)
  await writeFile(join(workspace.path, 'unrelated.txt'), 'keep me')
  const result = await f.call(id, 'write_commit')
  expect(result?.role === 'toolResult' && result.isError).toBe(true)
  expect(JSON.stringify(result)).toContain('Workspace is removed:')
  expect(f.writes).toBe(0)
  expect((await f.service.get(id, context))!.state).toBe('removed')
  expect(await readFile(join(workspace.path, 'unrelated.txt'), 'utf8')).toBe('keep me')
})

it.concurrent('a tool call recreates a released checkout over a leftover folder of ignored files', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await f.service.release([id], context)
  // A dev server still running in the released folder writes its cache back.
  await writeFile(join(f.projectRoot, '.git/info/exclude'), '.vite/\n')
  await mkdir(join(workspace.path, '.vite/deps'), { recursive: true })
  await writeFile(join(workspace.path, '.vite/deps/chunk.js'), '')
  const result = await f.call(id, 'bash', { command: 'pwd' })
  expect(JSON.stringify(result)).toContain(workspace.path)
  expect(JSON.stringify(result)).not.toContain('Workspace is removed')
  expect((await f.service.get(id, context))!.state).toBe('ready')
  await expect(access(join(workspace.path, '.vite'))).rejects.toThrow('ENOENT')
})
it.concurrent('a tool call mid-run recreates a checkout released after the run began', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  f.prepared.faux!.setResponses([
    async () => {
      await git(workspace.source, 'worktree', 'remove', workspace.path)
      await f.opened.harness.commit(async (tx) => {
        ;(await tx.doc(Workspaces, ROOT_CONVERSATION_ID)).items[String(id)].state = 'removed'
      }, context)
      return fauxAssistantMessage(fauxToolCall('write_commit', {}), { stopReason: 'toolUse' })
    },
    fauxAssistantMessage('done'),
  ])
  const result = await f.call(id, 'write_commit')
  expect(result?.role === 'toolResult' && result.isError).toBe(false)
  expect(f.writes).toBe(1)
  expect((await f.service.get(id, context))!.state).toBe('ready')
})

/** A ready workspace whose worktree Git removed, leaving its folder with only ignored local state, as `wrangler dev` does. */
async function leftover(unlanded: boolean) {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  if (unlanded) await commit(workspace.path, 'unlanded.txt')
  else {
    await commit(workspace.path)
    await f.service.land(id, context)
  }
  await git(workspace.source, 'worktree', 'remove', workspace.path)
  await mkdir(join(workspace.path, '.wrangler'), { recursive: true })
  await writeFile(join(workspace.path, '.wrangler/state.json'), '{}')
  return { f, id, workspace }
}
it.concurrent('release removes the leftover folder of a worktree Git already removed', async () => {
  const { f, id, workspace } = await leftover(false)
  expect(await f.service.pending([id], context)).toEqual([])
  expect(await f.service.release([id], context)).toEqual([])
  await expect(access(workspace.path)).rejects.toThrow('ENOENT')
  expect(await git(f.projectRoot, 'branch', '--list', workspace.branch)).toBe('')
  expect((await f.service.get(id, context))!.state).toBe('removed')
  expect(await git(f.projectRoot, 'status', '--porcelain')).toBe('')
})
it.concurrent('release keeps the unlanded branch of a worktree Git already removed', async () => {
  const { f, id, workspace } = await leftover(true)
  const tip = await git(f.projectRoot, 'rev-parse', workspace.branch)
  expect(await f.service.pending([id], context)).toEqual([])
  expect(await f.service.release([id], context)).toEqual([])
  expect(await git(f.projectRoot, 'rev-parse', workspace.branch)).toBe(tip)
  expect((await f.service.get(id, context))!.state).toBe('removed')
  await expect(access(workspace.path)).rejects.toThrow('ENOENT')
})
it.concurrent('release never removes a registered checkout whose .git file is broken', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  await writeFile(join(workspace.path, 'precious.txt'), 'keep me')
  await writeFile(join(workspace.path, '.git'), 'gitdir: /nowhere\n')
  await expect(f.service.release([id], context)).rejects.toThrow(
    /not a git repository|gitfile does not point to a valid repository/,
  )
  expect((await f.service.get(id, context))!).toMatchObject({
    state: 'ready',
    path: workspace.path,
  })
  expect(await readFile(join(workspace.path, 'precious.txt'), 'utf8')).toBe('keep me')
})
it.concurrent('release leaves a folder that a failed preparation found at the path', async () => {
  const f = await fixture()
  const id = await f.create()
  const workspace = (await f.service.get(id, context))!
  await mkdir(workspace.path, { recursive: true })
  await writeFile(join(workspace.path, 'foreign.txt'), 'not ours')
  await f.service.ready(id, context)
  expect((await f.service.get(id, context))!.state).toBe('failed')
  expect(await f.service.release([id], context)).toEqual([
    {
      id,
      uncommitted: 0,
      unlanded: 0,
      reason: expect.stringContaining('not a registered checkout'),
    },
  ])
  expect(await readFile(join(workspace.path, 'foreign.txt'), 'utf8')).toBe('not ours')
})

it.concurrent('the tool gate blocks a checkout removed after the provider request began', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  f.prepared.faux!.setResponses([
    async () => {
      await git(workspace.source, 'worktree', 'remove', workspace.path)
      return fauxAssistantMessage(fauxToolCall('write_commit', {}), { stopReason: 'toolUse' })
    },
    fauxAssistantMessage('blocked'),
  ])
  const result = await f.call(id, 'write_commit')
  expect(result?.role === 'toolResult' && result.isError).toBe(true)
  expect(JSON.stringify(result)).toContain('Workspace checkout is missing or unregistered:')
  expect(f.writes).toBe(0)
})

it.concurrent('a conversation whose checkout is gone can still message', async () => {
  const f = await fixture()
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  f.prepared.faux!.setResponses([
    async () => {
      await git(workspace.source, 'worktree', 'remove', workspace.path)
      return fauxAssistantMessage(fauxToolCall('write_commit', {}), { stopReason: 'toolUse' })
    },
    fauxAssistantMessage(fauxToolCall('agent_message', {}), { stopReason: 'toolUse' }),
    fauxAssistantMessage('reported'),
  ])
  await f.call(id, 'write_commit')
  const conversation = (await f.opened.harness.conversation(id, context))!
  const results = (await conversation.context(context)).entries
    .filter((entry) => entry.kind === 'pi.tool-result')
    .map((entry) => entry.model?.[0])
  expect(results).toHaveLength(2)
  const [blocked, sent] = results
  // Every tool is blocked, with a reason that names the way out; `agent_message` goes through.
  expect(blocked?.role === 'toolResult' && blocked.isError).toBe(true)
  expect(JSON.stringify(blocked)).toContain('Workspace checkout is missing or unregistered:')
  expect(JSON.stringify(blocked)).toContain('You can still use `agent_message`')
  expect(sent?.role === 'toolResult' && sent.isError).toBe(false)
  expect(JSON.stringify(sent)).toContain('Message 1 sent.')
  expect(f.writes).toBe(0)
})

// Commits in the submodule's repositories need an identity, and `git submodule add` of a local URL the file protocol.
process.env.GIT_AUTHOR_NAME = process.env.GIT_COMMITTER_NAME = 'Test'
process.env.GIT_AUTHOR_EMAIL = process.env.GIT_COMMITTER_EMAIL = 'test@example.com'
/** Run `run` with the environment's git identity removed and a global identity of someone else in its place. */
async function withGlobalIdentity<T>(run: () => Promise<T>) {
  const file = join(await temp('ultimate-identity-'), 'gitconfig')
  await writeFile(file, '[user]\n\tname = Global Person\n\temail = global@example.com\n')
  const keys = [
    'GIT_AUTHOR_NAME',
    'GIT_AUTHOR_EMAIL',
    'GIT_COMMITTER_NAME',
    'GIT_COMMITTER_EMAIL',
    'GIT_CONFIG_GLOBAL',
  ]
  const saved = keys.map((key) => [key, process.env[key]] as const)
  for (const key of keys) delete process.env[key]
  process.env.GIT_CONFIG_GLOBAL = file
  try {
    return await run()
  } finally {
    for (const [key, value] of saved)
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
  }
}
/** A project whose `src` is a submodule (remote `sub.git`, on `main`) and whose own remote `origin` is `remote.git`. */
async function withSubmodule() {
  const paths = await repository()
  const sub = join(paths.directory, 'sub.git')
  const seed = join(paths.directory, 'sub-seed')
  await git(paths.directory, 'init', '-q', '--bare', '-b', 'main', sub)
  await git(paths.directory, 'clone', '-q', sub, seed)
  await writeFile(join(seed, 'app.txt'), 'one')
  await git(seed, 'add', '.')
  await git(seed, 'commit', '-qm', 'sub')
  await git(seed, 'push', '-q', 'origin', 'HEAD:main')
  await git(
    paths.projectRoot,
    '-c',
    'protocol.file.allow=always',
    'submodule',
    'add',
    '-q',
    '-b',
    'main',
    sub,
    'src',
  )
  await git(paths.projectRoot, 'commit', '-qm', 'add src')
  const bare = join(paths.directory, 'remote.git')
  await git(paths.directory, 'init', '-q', '--bare', '-b', 'main', bare)
  await git(paths.projectRoot, 'remote', 'add', 'origin', bare)
  await git(paths.projectRoot, 'push', '-q', 'origin', 'main')
  return { paths, sub, bare, inside: join(paths.projectRoot, 'src') }
}
/** A workspace of `f` whose submodule has `files` committed, and whose commit bumps the pointer to it. */
async function changeSubmodule(
  f: Awaited<ReturnType<typeof fixture>>,
  files: Record<string, string>,
) {
  const id = await f.create()
  await f.service.ready(id, context)
  const workspace = (await f.service.get(id, context))!
  const inside = join(workspace.path, 'src')
  for (const [name, text] of Object.entries(files)) {
    await mkdir(join(inside, name, '..'), { recursive: true })
    await writeFile(join(inside, name), text)
  }
  await git(inside, 'add', '.')
  await git(inside, 'commit', '-qm', 'submodule change')
  await git(workspace.path, 'add', 'src')
  await git(workspace.path, 'commit', '-qm', 'bump src')
  return { id, tip: await git(inside, 'rev-parse', 'HEAD') }
}
/** The index's outcome of submission `id`. */
const outcomeOf = async (f: Awaited<ReturnType<typeof fixture>>, id: string) =>
  (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!.results[id]
it.concurrent('lands a submodule change: checks it, fast-forwards the source and pushes both remotes', async () => {
  const { paths, sub, bare, inside } = await withSubmodule()
  const f = await lander({ push: 'origin', checks: ['test -f src/new.txt'] }, paths)
  const { id, tip } = await changeSubmodule(f, { 'new.txt': 'new' })
  const { id: submission } = await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('landed as')
  expect(report).toContain('Pushed src to origin/main.')
  // The check saw the merged submodule code; then the source's submodule branch, both remotes and the pointer moved.
  expect(await git(inside, 'rev-parse', 'main')).toBe(tip)
  expect(await git(sub, 'rev-parse', 'main')).toBe(tip)
  expect(await readFile(join(inside, 'new.txt'), 'utf8')).toBe('new')
  const landed = await git(paths.projectRoot, 'rev-parse', 'main')
  expect(await git(bare, 'rev-parse', 'main')).toBe(landed)
  expect(await git(paths.projectRoot, 'rev-parse', 'main:src')).toBe(tip)
  expect(await git(paths.projectRoot, 'status', '--porcelain')).toBe('')
  expect((await outcomeOf(f, submission)).paths).toContain('src/new.txt')
})
it.concurrent('needs a restart when the landing changes server code of a submodule that is the running Ultimate', async () => {
  const { paths, inside } = await withSubmodule()
  const f = await lander({}, paths)
  Object.assign(f.host, { ultimateRoot: inside })
  const { id } = await changeSubmodule(f, { 'server/x.ts': 'x' })
  const { id: submission } = await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('Needs restart.')
  expect(await outcomeOf(f, submission)).toMatchObject({ needsRestart: true })
})
it.concurrent('does not ask for a restart for a submodule that is not the running Ultimate', async () => {
  const { paths } = await withSubmodule()
  const f = await lander({}, paths)
  const { id } = await changeSubmodule(f, { 'server/x.ts': 'x' })
  await f.service.submit(id, 'None', context)
  expect((await submitted(f, id))[0]).not.toContain('Needs restart.')
})
async function pushRemoteChange(f: { directory: string }, sub: string, name: string, text: string) {
  const other = join(f.directory, `other-${name}`)
  await git(f.directory, 'clone', '-q', sub, other)
  await writeFile(join(other, name), text)
  await git(other, 'add', '.')
  await git(other, 'commit', '-qm', `remote ${name}`)
  await git(other, 'push', '-q', 'origin', 'main')
  return git(other, 'rev-parse', 'HEAD')
}
it.concurrent('merges a moved remote target of the submodule and lands on top of it', async () => {
  const { paths, sub, bare, inside } = await withSubmodule()
  const f = await lander({ push: 'origin' }, paths)
  const { id, tip } = await changeSubmodule(f, { 'new.txt': 'new' })
  const remoteTip = await pushRemoteChange(paths, sub, 'remote.txt', 'remote')
  await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('landed as')
  const merged = await git(inside, 'rev-parse', 'main')
  for (const parent of [tip, remoteTip])
    await git(inside, 'merge-base', '--is-ancestor', parent, merged)
  expect(await readFile(join(inside, 'remote.txt'), 'utf8')).toBe('remote')
  expect(await git(sub, 'rev-parse', 'main')).toBe(merged)
  expect(await git(paths.projectRoot, 'rev-parse', 'main:src')).toBe(merged)
  expect(await git(bare, 'rev-parse', 'main')).toBe(
    await git(paths.projectRoot, 'rev-parse', 'main'),
  )
})
it("merges in the lander's submodule with the identity of the source's submodule, not the global one", async () => {
  const { paths, sub, inside } = await withSubmodule()
  await git(inside, 'config', 'user.name', 'Source Person')
  await git(inside, 'config', 'user.email', 'source@example.com')
  const f = await lander({ push: 'origin' }, paths)
  const { id } = await changeSubmodule(f, { 'new.txt': 'new' })
  await pushRemoteChange(paths, sub, 'remote.txt', 'remote')
  await withGlobalIdentity(async () => {
    await f.service.submit(id, 'None', context)
    expect((await submitted(f, id))[0]).toContain('landed as')
  })
  // The submodule's target merged the remote one: a merge commit made in the lander's checkout of the submodule.
  const merged = await git(inside, 'rev-parse', 'main')
  expect(await git(inside, 'rev-list', '--parents', '-n', '1', merged)).toMatch(/^\w+ \w+ \w+$/)
  expect(await git(inside, 'log', '-1', '--format=%an <%ae> | %cn <%ce>', merged)).toBe(
    'Source Person <source@example.com> | Source Person <source@example.com>',
  )
})
it.concurrent('fails a submission whose submodule conflicts with the moved remote target, and moves nothing', async () => {
  const { paths, sub, bare, inside } = await withSubmodule()
  const f = await lander({ push: 'origin' }, paths)
  const { id } = await changeSubmodule(f, { 'app.txt': 'workspace' })
  await pushRemoteChange(paths, sub, 'app.txt', 'remote')
  const before = {
    inside: await git(inside, 'rev-parse', 'main'),
    sub: await git(sub, 'rev-parse', 'main'),
    bare: await git(bare, 'rev-parse', 'main'),
    root: await git(paths.projectRoot, 'rev-parse', 'main'),
  }
  await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain(
    'was not landed: origin/main conflicts with the submitted submodule src in:',
  )
  expect(report).toContain('src/app.txt')
  expect(await git(inside, 'rev-parse', 'main')).toBe(before.inside)
  expect(await git(paths.projectRoot, 'rev-parse', 'main')).toBe(before.root)
  expect(await git(bare, 'rev-parse', 'main')).toBe(before.bare)
  // The submodule's remote is the one the test moved, and nothing was pushed to it.
  expect(await git(sub, 'rev-parse', 'main')).not.toBe(before.inside)
})
it.concurrent('resumes a landing interrupted between its fast-forwards and its pushes: each remote ends at the landed commits', async () => {
  const { paths, sub, bare, inside } = await withSubmodule()
  const f = await lander({ push: 'origin' }, paths)
  const { id, tip } = await changeSubmodule(f, { 'new.txt': 'new' })
  // The submodule is pushed first: hold that push, after both fast-forwards.
  const push = await holdPush(f, join(paths.projectRoot, '.git/modules/src/hooks'))
  const { id: submission } = await f.service.submit(id, 'None', context)
  await push.started()
  const index = () => f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context)
  const landed = await git(paths.projectRoot, 'rev-parse', 'main')
  expect((await index())!.queue[0].landed).toMatchObject({
    sha: landed,
    submodules: [{ path: 'src', target: 'main', sha: tip }],
  })
  expect(await git(inside, 'rev-parse', 'main')).toBe(tip)
  const first = Object.values((await index())!.landers)[0] as TaskId
  await f.opened.harness.abortTask(first, context)
  await until(
    async () =>
      (await f.opened.harness.commit((tx) => tx.task(first), context))!.state.status === 'terminal',
  )
  await push.release()
  expect(await git(sub, 'rev-parse', 'main')).not.toBe(tip)
  expect(await git(bare, 'rev-parse', 'main')).not.toBe(landed)
  await f.reopen()
  const [report] = await submitted(f, id)
  expect(report).toContain(`landed as ${landed.slice(0, 7)} on main.`)
  expect(report).toContain('Pushed src to origin/main.')
  expect(await git(sub, 'rev-parse', 'main')).toBe(tip)
  expect(await git(bare, 'rev-parse', 'main')).toBe(landed)
  const steps = (await outcomeOf(f, submission)).steps.map((row) => row.step)
  expect(steps.slice(steps.lastIndexOf('started'))).toEqual(['started', 'pushing to origin'])
})

it.concurrent('lands on top of a source submodule branch that is ahead of the wrapper pointer, never moving it back', async () => {
  const { paths, inside } = await withSubmodule()
  const f = await lander({}, paths)
  const { id, tip } = await changeSubmodule(f, { 'new.txt': 'new' })
  // The source's submodule branch has a commit the wrapper does not point to; the submission is built from the old pointer.
  const ahead = await commit(inside, 'ahead.txt')
  await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('landed as')
  const landed = await git(inside, 'rev-parse', 'main')
  for (const parent of [ahead, tip])
    await git(inside, 'merge-base', '--is-ancestor', parent, landed)
  expect(await git(paths.projectRoot, 'rev-parse', 'main:src')).toBe(landed)
  expect(await git(paths.projectRoot, 'status', '--porcelain')).toBe('')
  expect(await readFile(join(inside, 'ahead.txt'), 'utf8')).toBe('ahead.txt')
  expect(await readFile(join(inside, 'new.txt'), 'utf8')).toBe('new')
})
it.concurrent('lands a wrapper-only submission whose submodule has no remote, and leaves the submodule alone', async () => {
  const { paths, inside } = await withSubmodule()
  const f = await lander({ push: 'origin' }, paths)
  await git(inside, 'remote', 'remove', 'origin')
  const before = await git(inside, 'rev-parse', 'main')
  const id = await f.create()
  await f.service.ready(id, context)
  await commit((await f.service.get(id, context))!.path, 'wrapper-only.txt')
  await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('landed as')
  expect(report).toContain('Pushed to origin/main.')
  expect(await git(inside, 'rev-parse', 'main')).toBe(before)
})
it.concurrent('keeps a checkout whose submodule has a stash or a tag only it holds', async () => {
  const { paths } = await withSubmodule()
  const f = await fixture([], paths)
  const id = await f.create()
  await f.service.ready(id, context)
  const inside = join((await f.service.get(id, context))!.path, 'src')
  await writeFile(join(inside, 'app.txt'), 'stashed')
  await git(inside, 'stash')
  expect(await f.service.release([id], context)).toEqual([
    { id, uncommitted: 0, unlanded: expect.any(Number) },
  ])
  expect((await f.service.progress([id], context))[0].unlanded).toBeGreaterThan(0)
  await git(inside, 'stash', 'drop')
  // A tag on a commit no branch has.
  await git(inside, 'checkout', '-q', '--detach')
  const lone = await commit(inside, 'lone.txt')
  await git(inside, 'tag', 'lone', lone)
  await git(inside, 'checkout', '-q', (await f.service.get(id, context))!.branch)
  await git(inside, 'reflog', 'expire', '--expire=now', '--all')
  expect((await f.service.release([id], context))[0]).toMatchObject({ id })
  expect((await f.service.get(id, context))!.state).toBe('ready')
})

it.concurrent('brings the submodule of a moved remote superproject that bumps it, for a wrapper-only submission', async () => {
  const { paths, sub, bare, inside } = await withSubmodule()
  const f = await lander({ push: 'origin' }, paths)
  // Someone pushed a submodule commit to its remote, then a wrapper commit that bumps the pointer to it.
  const other = join(paths.directory, 'other-wrapper')
  await git(paths.directory, 'clone', '-q', bare, other)
  await git(other, '-c', 'protocol.file.allow=always', 'submodule', 'update', '--init', '-q')
  const bumped = await commit(join(other, 'src'), 'remote-sub.txt')
  await git(join(other, 'src'), 'push', '-q', 'origin', 'HEAD:main')
  await git(other, 'add', 'src')
  await git(other, 'commit', '-qm', 'bump src')
  await git(other, 'push', '-q', 'origin', 'main')
  const id = await f.create()
  await f.service.ready(id, context)
  const tip = await commit((await f.service.get(id, context))!.path, 'wrapper-only.txt')
  await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('landed as')
  expect(await git(inside, 'rev-parse', 'main')).toBe(bumped)
  expect(await readFile(join(inside, 'remote-sub.txt'), 'utf8')).toBe('remote-sub.txt')
  expect(await git(paths.projectRoot, 'rev-parse', 'main:src')).toBe(bumped)
  expect(await git(paths.projectRoot, 'status', '--porcelain')).toBe('')
  const landed = await git(paths.projectRoot, 'rev-parse', 'main')
  expect(await git(bare, 'rev-parse', 'main')).toBe(landed)
  await git(bare, 'merge-base', '--is-ancestor', tip, landed)
  expect(await git(sub, 'rev-parse', 'main')).toBe(bumped)
})

/** A submodule `lib` of the project's repository, a repository of its own on `main`; its real path. */
async function withLib(f: Awaited<ReturnType<typeof fixture>>) {
  const origin = join(f.directory, 'lib-origin')
  await mkdir(origin)
  await git(origin, 'init', '-b', 'main')
  await git(origin, 'config', 'user.email', 'test@example.com')
  await git(origin, 'config', 'user.name', 'Test')
  await writeFile(join(origin, 'lib.txt'), 'lib')
  await git(origin, 'add', '.')
  await git(origin, 'commit', '-m', 'lib')
  await git(f.projectRoot, '-c', 'protocol.file.allow=always', 'submodule', 'add', origin, 'lib')
  await git(f.projectRoot, 'commit', '-m', 'add lib')
  const lib = await realpath(join(f.projectRoot, 'lib'))
  await git(lib, 'config', 'user.email', 'test@example.com')
  await git(lib, 'config', 'user.name', 'Test')
  return lib
}
/** A conversation isolated in `cwd`, with an entry to submit from. */
async function createIn(f: Awaited<ReturnType<typeof fixture>>, cwd: string) {
  const { id } = await actions.create({ cwd }, { host: f.host } as ActionContext)
  await f.opened.harness.commit(
    (tx) => tx.appendEntry(id, { kind: 'test.submission', data: {} }),
    context,
  )
  await f.service.ready(id, context)
  return { id, workspace: (await f.service.get(id, context))! }
}

it.concurrent('lands a submodule listed in folders on its own, with its own checks and lander', async () => {
  const f = await fixture()
  const lib = await withLib(f)
  // The project's checks would refuse every landing: the submodule's entry replaces them.
  f.host.projectSettings = async () => ({
    lander: { checks: ['false'] },
    folders: { lib: { lander: { checks: ['test -f lib.txt'] } } },
  })
  const pointer = await git(f.projectRoot, 'rev-parse', 'HEAD:lib')
  const { id, workspace } = await createIn(f, lib)
  expect(workspace).toMatchObject({ source: lib, target: 'main', folder: 'lib', state: 'ready' })
  expect(await git(workspace.path, 'rev-parse', '--show-toplevel')).toBe(workspace.path)
  await commit(workspace.path, 'feature.txt')
  await f.service.submit(id, 'None', context)
  const [report] = await submitted(f, id)
  expect(report).toContain('landed as')
  expect(report).toContain(
    "lib is now ahead of the project's pointer; commit the pointer in the project.",
  )
  expect(await readFile(join(lib, 'feature.txt'), 'utf8')).toBe('feature.txt')
  // The project's repository did not move: only its pointer is behind now.
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD:lib')).toBe(pointer)
  expect(await git(f.projectRoot, 'status', '--porcelain')).toBe('M lib')
  const index = (await f.opened.harness.snapshot(Workspaces, ROOT_CONVERSATION_ID, context))!
  const own = index.landerConversations[lib] as ConversationId
  expect((await f.opened.harness.snapshot(Metadata, own, context))?.title).toBe('@lander lib')
  const [landing] = await f.host.eventLog.recent({ events: [SubmissionLanded] })
  expect(landing.data.repository).toEqual({ folder: 'lib', github: null })
})

it.concurrent('refuses to land a repository the project stopped listing', async () => {
  const f = await fixture()
  const lib = await withLib(f)
  f.host.projectSettings = async () => ({ folders: { lib: {} } })
  const { id, workspace } = await createIn(f, lib)
  await commit(workspace.path, 'feature.txt')
  const tip = await git(lib, 'rev-parse', 'main')
  f.host.projectSettings = async () => ({})
  await expect(f.service.submit(id, 'None', context)).rejects.toThrow(
    "lib is another repository; list it in the project's folders setting to isolate it",
  )
  expect(await git(lib, 'rev-parse', 'main')).toBe(tip)
})

it.concurrent('isolates a writable child of a checkout of a listed repository in that repository', async () => {
  const f = await fixture()
  const lib = await withLib(f)
  f.host.projectSettings = async () => ({ folders: { lib: {} } })
  const { workspace: parent } = await createIn(f, lib)
  const persona = f.host.want(PersonaApplication)!
  const child = await f.opened.harness.commit(async (tx) => {
    const conversation = await tx.createConversation({ ownership: { kind: 'ownerless' } })
    await persona.apply(
      tx,
      conversation.id,
      {
        kind: 'child-start',
        adhoc: true,
        definition: undefined,
        cwd: parent.path,
        instructions: 'Work.',
      },
      context,
    )
    return conversation.id
  }, context)
  await f.service.ready(child, context)
  expect(await f.service.get(child, context)).toMatchObject({
    source: parent.path,
    target: parent.branch,
    folder: 'lib',
    state: 'ready',
  })
})

it.concurrent('names a repository in folders only by its top folder', async () => {
  const f = await fixture()
  const lib = await withLib(f)
  await mkdir(join(lib, 'deep'))
  await writeFile(join(lib, 'deep/file.txt'), 'deep')
  f.host.projectSettings = async () => ({ folders: { 'lib/deep': {} } })
  await expect(actions.create({ cwd: lib }, { host: f.host } as ActionContext)).rejects.toThrow(
    'lib is another repository',
  )
})

it.concurrent('lands a submission on lib and a project submission that moves lib, both kept', async () => {
  const f = await fixture()
  const lib = await withLib(f)
  f.host.projectSettings = async () => ({ folders: { lib: {} } })
  const project = await createIn(f, f.projectRoot)
  const own = await createIn(f, lib)
  await commit(join(project.workspace.path, 'lib'), 'from-project.txt')
  await git(project.workspace.path, 'add', 'lib')
  await git(project.workspace.path, 'commit', '-m', 'bump lib')
  await commit(own.workspace.path, 'from-lib.txt')
  // Two landers write lib's main: the project's moves it with the pointer, lib's own lands on it.
  await Promise.all([
    f.service.submit(project.id, 'None', context),
    f.service.submit(own.id, 'None', context),
  ])
  expect((await submitted(f, project.id)).at(-1)).toContain('landed as')
  expect((await submitted(f, own.id)).at(-1)).toContain('landed as')
  expect(await readFile(join(lib, 'from-project.txt'), 'utf8')).toBe('from-project.txt')
  expect(await readFile(join(lib, 'from-lib.txt'), 'utf8')).toBe('from-lib.txt')
})

it.concurrent('isolates another repository only when folders lists it', async () => {
  const f = await fixture()
  const lib = await withLib(f)
  const reason = "lib is another repository; list it in the project's folders setting to isolate it"
  await expect(actions.create({ cwd: lib }, { host: f.host } as ActionContext)).rejects.toThrow(
    reason,
  )
  // A branch that leaves isolation to the provider shares the folder and learns why.
  const persona = f.host.want(PersonaApplication)!
  const note = await f.opened.harness.commit(async (tx) => {
    const conversation = await tx.createConversation({ ownership: { kind: 'ownerless' } })
    return persona.apply(
      tx,
      conversation.id,
      { kind: 'branch-start', definition: undefined, cwd: lib, instructions: 'Work.' },
      context,
    )
  }, context)
  expect(note).toBe(`Shared folder: ${reason}`)
  // A folder in the project's own repository needs no entry, and opens in that folder of the checkout.
  await mkdir(join(f.projectRoot, 'docs'))
  const { workspace } = await createIn(f, join(f.projectRoot, 'docs'))
  expect(workspace.source).toBe(await realpath(f.projectRoot))
  expect(workspace.folder).toBeUndefined()
})

it.concurrent('sweeps unrecorded checkouts of a repository folders lists', async () => {
  const f = await fixture()
  const lib = await withLib(f)
  f.host.projectSettings = async () => ({ folders: { lib: {} } })
  await mkdir(join(f.home, 'worktrees'), { recursive: true })
  const clean = join(f.home, 'worktrees', '997')
  const dirty = join(f.home, 'worktrees', '996')
  await git(lib, 'worktree', 'add', clean, '-b', 'ultimate/x-997')
  await git(lib, 'worktree', 'add', dirty, '-b', 'ultimate/x-996')
  await writeFile(join(dirty, 'draft.txt'), 'draft')
  expect(await f.service.sweep(context)).toEqual([dirty])
  await expect(access(clean)).rejects.toThrow('ENOENT')
  expect(await git(lib, 'branch', '--list', 'ultimate/x-997')).toBe('')
  expect(await readFile(join(dirty, 'draft.txt'), 'utf8')).toBe('draft')
})
