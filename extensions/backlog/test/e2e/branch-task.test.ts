/**
 * A branch started from a ledger task, end to end. The test makes a real ledger with the Backlog CLI in a real
 * checkout, and starts branches with `settings: {task}` through the `branch` tool and `startBranch`. It covers the
 * ledger check before the start, the status write after it, the ledger edit that returns an approved task to
 * refinement, and the prompt section the linked branch gets.
 */
import { execFile } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { Roots } from '@ultimate/ext/lineage/api.ts'
import { BranchSettingsDoc } from '@ultimate/ext/coding-workflow/api.ts'
import { fauxServer, post, seedTally, sourceCopy, temp, until } from '@ultimate/test/helpers.ts'

let ultimateRoot: string
beforeAll(async () => {
  ultimateRoot = await sourceCopy(await temp())
})
const servers: Awaited<ReturnType<typeof fauxServer>>[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

const run = promisify(execFile)
const git = async (cwd: string, ...args: string[]) =>
  (await run('git', args, { cwd, env: { ...process.env, GIT_CONFIG_COUNT: '0' } })).stdout.trim()

const textOf = (content: unknown) =>
  typeof content === 'string'
    ? content
    : ((content ?? []) as { type: string; text?: string }[])
        .flatMap((part) => (part.type === 'text' ? [part.text!] : []))
        .join('')

/** The workflow statuses, as `backlog.workflow` names them; the defaults when a fixture sets none. */
type Workflow = { refine: string; implement: string; inProgress: string }
const DEFAULTS: Workflow = { refine: 'To refine', implement: 'To implement', inProgress: 'In progress' }

/**
 * A committed ledger in `projectRoot`: two approved tasks, an archived task, and tasks in `Done` and in progress.
 * TASK-10 exists so a text filter on `TASK-1` finds two events, as the Backlog README warns. With `workflow`, the
 * ledger and the `backlog.workflow` setting use those statuses.
 */
async function seedLedger(projectRoot: string, workflow?: Workflow) {
  const { refine, implement, inProgress } = workflow ?? DEFAULTS
  // The statuses the project configures. Each kind of start has one.
  const STATUSES = [refine, implement, inProgress, 'Done']
  const planning = join(projectRoot, 'planning')
  await mkdir(planning)
  const cli = async (...args: string[]) => (await run('backlog', args, { cwd: planning })).stdout
  await git(projectRoot, 'init', '-q', '-b', 'main')
  await git(projectRoot, 'config', 'user.name', 'Test')
  await git(projectRoot, 'config', 'user.email', 'test@example.com')
  await cli(
    'init',
    'Test',
    '--defaults',
    '--integration-mode',
    'none',
    '--auto-open-browser',
    'false',
    '--check-branches',
    'false',
  )
  // A ledger configures its own statuses, and the CLI has no command to set them.
  const config = join(planning, 'backlog', 'config.yml')
  const text = await readFile(config, 'utf8')
  await writeFile(
    config,
    text
      .replace(/^default_status: .*$/m, `default_status: "${STATUSES[0]}"`)
      .replace(
        /^statuses: .*$/m,
        `statuses: [${STATUSES.map((status) => `"${status}"`).join(', ')}]`,
      ),
  )
  await cli('task', 'create', 'Refine the export button', '-s', implement)
  await cli('task', 'create', 'Build the export button', '-s', implement)
  await cli('task', 'create', 'Refine an archived task')
  await cli('task', 'archive', 'TASK-3')
  await cli('task', 'create', 'Close the export button', '-s', 'Done')
  await cli('task', 'create', 'Improve the export button', '-s', inProgress)
  for (const number of [6, 7, 8, 9, 10]) await cli('task', 'create', `Placeholder ${number}`)
  await mkdir(join(projectRoot, '.ultimate'))
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({ backlog: { root: 'planning/backlog', ...(workflow ? { workflow } : {}) } }),
  )
  await git(projectRoot, 'add', '--', 'planning/backlog', '.ultimate/settings.json')
  await git(projectRoot, 'commit', '-qm', 'Initial ledger')
  const view = async (id: string) =>
    JSON.parse(await cli('task', 'view', id, '--json')).task as {
      id: string
      status: string
      archived?: boolean
    }
  return { view }
}

/**
 * A host on a new project that has the committed ledger, the one tree a branch forks from, and @ultimate as its
 * standing agent. `BRANCH <json>` and `BACKLOG <json>` call those tools. The model answers `ok` otherwise.
 */
async function fixture(workflow?: Workflow) {
  const home = await temp('ultimate-backlog-branch-')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot)
  const ledger = await seedLedger(projectRoot, workflow)
  const agents = join(home, '.ultimate/agents')
  await mkdir(agents, { recursive: true })
  await writeFile(join(agents, 'ultimate.md'), '---\nname: ultimate\naddTools: [backlog]\n---\n')
  const server = await fauxServer({
    ultimateRoot,
    home: join(home, 'state'),
    userHome: home,
    projectRoot,
  })
  servers.push(server)
  const route: FauxResponseFactory = (transcript) => {
    server.host.faux!.appendResponses([route])
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    const text = textOf(last.content)
    if (last.role === 'user' && text.startsWith('BRANCH '))
      return fauxAssistantMessage([fauxToolCall('branch', JSON.parse(text.slice(7)))], {
        stopReason: 'toolUse',
      })
    if (last.role === 'user' && text.startsWith('BACKLOG '))
      return fauxAssistantMessage([fauxToolCall('backlog', JSON.parse(text.slice(8)))], {
        stopReason: 'toolUse',
      })
    return fauxAssistantMessage('ok')
  }
  server.host.faux!.setResponses([route])
  await seedTally(server.harness)
  await server.harness.commit(async (tx) => {
    ;(await tx.doc(Roots, ROOT_CONVERSATION_ID)).roots = [ROOT_CONVERSATION_ID]
  }, context)
  const standing = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  expect(standing.status).toBe(200)
  const ultimate = standing.data.result as number

  const conversationOf = async (id: number) =>
    (await server.harness.conversation(id as ConversationId, context))!

  /** @ultimate calls the tool `name` with `args`: its result text, whether it failed, and the branch it named. */
  async function callTool(name: string, args: Record<string, unknown>) {
    const conversation = await conversationOf(ultimate)
    const results = () =>
      server.harness.commit(async (tx) => {
        const page = await tx.scanEntries(
          { conversationId: ultimate as ConversationId, order: 'ascending' },
          1000,
        )
        return page.items.filter((entry) => entry.kind === 'pi.tool-result')
      }, context)
    const before = (await results()).length
    const call = name.toUpperCase() + ' ' + JSON.stringify(args)
    await (await conversation.submit({ type: 'input', content: call }, context)).wait(context)
    await conversation.waitForIdle(context)
    const after = await results()
    expect(after).toHaveLength(before + 1)
    const result = after.at(-1)!.model![0] as {
      content: { type: string; text?: string }[]
      isError?: boolean
    }
    const text = textOf(result.content)
    const started = /^Branch #(\d+) /.exec(text)
    return { text, isError: result.isError === true, id: started ? Number(started[1]) : undefined }
  }
  const branch = (args: Record<string, unknown>) => callTool('branch', args)

  /** What the `branch` tool tells the model about its `settings`. */
  const toolHelp = async () => {
    const agent = await (await conversationOf(ultimate)).agent(context)
    const tool = agent.tools.find((candidate) => candidate.name === 'branch') as unknown as {
      parameters: { properties: { settings: { description: string } } }
    }
    return tool.parameters.properties.settings.description
  }

  /** The prompt sections the branch sends, by key, as each one renders for it. */
  const sections = async (id: number) => {
    const agent = await (await conversationOf(id)).agent(context)
    const rendered: Record<string, string> = {}
    for (const item of agent.sections) {
      const value = await item.render(
        { conversationId: id as ConversationId, agent, env: undefined, shown: {}, read: server.harness },
        context,
      )
      if (value !== undefined) rendered[item.key] = value
    }
    return rendered
  }

  /** The one prompt section a linked branch adds, and nothing else identifies it. */
  const ledgerSection = async (id: number) => {
    const found = Object.entries(await sections(id)).filter(([, text]) =>
      /^Ledger task\b/.test(text),
    )
    expect(found).toHaveLength(1)
    return found[0][1]
  }

  /** The stream rows the Backlog README's lookup reads: the events, filtered by the task ID as text. */
  const rows = async (text: string) => {
    const args = { sources: ['event'], kinds: ['coding-workflow.branch-started'], text }
    const page = (await server.extensions.invoke(
      'system',
      'stream',
      args,
      new AbortController().signal,
    )) as { rows: { summary: string }[] }
    return page.rows
  }

  /** The branch the README's lookup finds for `id`: the event whose canonical task ID is exactly this one. */
  const branchOf = async (id: string) => {
    const found: number[] = []
    for (const { summary } of await rows(id)) {
      if (summary.endsWith('…')) continue
      const data = JSON.parse(summary) as {
        branch: number
        settings?: { task?: { id?: string } }
      }
      if (data.settings?.task?.id === id) found.push(data.branch)
    }
    return found
  }

  return {
    server,
    projectRoot,
    view: ledger.view,
    branch,
    backlog: (args: Record<string, unknown>) => callTool('backlog', args),
    toolHelp,
    sections,
    ledgerSection,
    rows,
    branchOf,
    startBranch: (args: unknown) =>
      post(server, '/api/extensions/coding-workflow/actions/startBranch', {
        args,
        conversationId: ultimate,
      }),
    settingsOf: (id: number) =>
      server.harness.snapshot(BranchSettingsDoc, id as ConversationId, context),
    conversations: () =>
      server.harness.commit(
        async (tx) => (await tx.scanConversations({}, 100)).items.length,
        context,
      ),
    /** The checkout of a branch, once its start is done. */
    cwdOf: async (id: number) => {
      const conversation = await conversationOf(id)
      await conversation.waitForIdle(context)
      return (await conversation.agent(context)).cwd!
    },
    head: () => git(projectRoot, 'rev-parse', 'HEAD'),
    status: () => git(projectRoot, 'status', '--porcelain'),
  }
}

it('records an implementation branch, moves its task to In progress and keeps the branch worktree clean', async () => {
  const f = await fixture()
  // The model sees the setting on the tool, with the statuses it accepts (criterion 1).
  expect(await f.toolHelp()).toContain('task: ')
  expect(await f.toolHelp()).toContain('To refine')

  const seeded = await f.head()
  // The action takes the same setting as the tool, and the ID it records is the ledger's canonical one.
  const started = await f.startBranch({ text: 'Build the export button', settings: { task: 'task-2' } })
  expect(started.status).toBe(200)
  expect(started.data.error).toBeUndefined()
  const id = started.data.result.id as number
  expect(await f.settingsOf(id)).toEqual({ task: { id: 'TASK-2', kind: 'implementation' } })

  // The branch-start event moves the task, and the write commits only the task file in the main checkout.
  await until(async () => (await f.head()) !== seeded)
  expect(await f.view('TASK-2')).toMatchObject({ status: 'In progress', archived: false })
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD^')).toBe(seeded)
  const changed = (
    await git(f.projectRoot, 'show', '--name-only', '--pretty=format:', 'HEAD')
  )
    .split('\n')
    .filter(Boolean)
  expect(changed).toEqual([expect.stringMatching(/^planning\/backlog\/tasks\/task-2 - .+\.md$/u)])
  expect(await git(f.projectRoot, 'log', '-1', '--pretty=%s')).toContain('TASK-2')
  // The branch worktree keeps the ledger as the start found it.
  const cwd = await f.cwdOf(id)
  expect(cwd).not.toBe(f.projectRoot)
  expect(await git(cwd, 'status', '--porcelain')).toBe('')
  expect(await git(cwd, 'log', '-1', '--pretty=%s')).toBe('Initial ledger')

  // The documented event lookup finds this branch for the exact task ID.
  expect(await f.branchOf('TASK-2')).toEqual([id])

  // The prompt names the task, the type, and the approved task to read (criterion 18).
  const section = await f.ledgerSection(id)
  expect(section).toMatch(/^Ledger task: TASK-2 \(implementation\)\./u)
  expect(section).toContain('TASK-2')
  expect(section).toMatch(/approved task/i)
})

it('returns an approved task to refinement, starts a refinement branch, and reads the exact task ID', async () => {
  const f = await fixture()
  // The ledger skill's step for a task that needs more refinement: the ledger edit moves it back to `To refine`.
  const edit = await f.backlog({ action: 'edit', id: 'TASK-1', status: 'To refine' })
  expect(edit).toMatchObject({ isError: false })
  expect(await f.view('TASK-1')).toMatchObject({ status: 'To refine' })
  expect(await git(f.projectRoot, 'log', '-1', '--pretty=%s')).toContain('TASK-1')
  expect(await f.status()).toBe('')

  // The baseline is the ledger after that move: the refinement start below writes nothing (criterion 9).
  const seeded = await f.head()
  const branch = await f.branch({
    prompt: 'Refine the export button',
    settings: { task: 'task-1' },
  })
  expect(branch).toMatchObject({ isError: false })
  const id = branch.id!
  expect(await f.settingsOf(id)).toEqual({ task: { id: 'TASK-1', kind: 'refinement' } })
  expect(await f.head()).toBe(seeded)
  expect(await f.status()).toBe('')
  expect(await f.view('TASK-1')).toMatchObject({ status: 'To refine' })

  // The prompt names the task, the type, the skill, and the no-code rule (criterion 17).
  const section = await f.ledgerSection(id)
  expect(section).toMatch(/^Ledger task: TASK-1 \(refinement\)\./u)
  expect(section).toContain('refine-task')
  expect(section).toMatch(/do not write code/i)

  // TASK-1 and TASK-10 both match the text filter, so only the exact ID names the branch (criterion 12).
  const decoy = await f.startBranch({ text: 'Placeholder 10', settings: { task: 'TASK-10' } })
  const decoyId = decoy.data.result.id as number
  expect(await f.settingsOf(decoyId)).toEqual({ task: { id: 'TASK-10', kind: 'refinement' } })
  expect(await f.rows('TASK-1')).toHaveLength(2)
  expect(await f.branchOf('TASK-1')).toEqual([id])
  expect(await f.branchOf('TASK-10')).toEqual([decoyId])
  // Both were refinement starts, so the ledger is still as the start found it.
  expect(await f.head()).toBe(seeded)
})

it('starts nothing for an invalid, unknown, archived or wrong-status task', async () => {
  const f = await fixture()
  const seeded = await f.head()
  const before = await f.conversations()
  expect(await f.view('TASK-3')).toMatchObject({ archived: true, status: 'To refine' })
  for (const [task, reason] of [
    ['not-a-task', /task ID/i],
    ['TASK-99', /not found/i],
    ['TASK-3', /archived/i],
    ['TASK-4', /status Done/],
    ['TASK-5', /status In progress/],
  ] as const) {
    expect(await f.branch({ prompt: 'Do the task', settings: { task } })).toMatchObject({
      isError: true,
      text: expect.stringMatching(reason),
      id: undefined,
    })
  }
  // No branch started, and no ledger write happened.
  expect(await f.conversations()).toBe(before)
  expect(await f.head()).toBe(seeded)
  expect(await f.status()).toBe('')
})

it('starts a branch without task with no prompt section and no ledger write', async () => {
  const f = await fixture()
  const seeded = await f.head()
  const plain = await f.startBranch({ text: 'Sort the notes' })
  expect(plain.data.error).toBeUndefined()
  const linked = await f.startBranch({
    text: 'Refine task 10',
    settings: { task: 'TASK-10' },
  })
  expect(linked.data.error).toBeUndefined()
  const plainSections = await f.sections(plain.data.result.id as number)
  const linkedSections = await f.sections(linked.data.result.id as number)
  // The linked branch adds one section, `ledger_task`, and the plain branch has none of it (criterion 19).
  const added = Object.keys(linkedSections).filter((key) => !(key in plainSections))
  expect(added).toEqual(['ledger_task'])
  expect(linkedSections.ledger_task).toMatch(/^Ledger task: TASK-10 \(refinement\)\./u)
  expect(Object.values(plainSections).some((text) => /^Ledger task\b/.test(text))).toBe(false)
  expect(Object.keys(plainSections)).toEqual(
    Object.keys(linkedSections).filter((key) => key !== 'ledger_task'),
  )
  // Neither start wrote the ledger (criterion 20).
  expect(await f.head()).toBe(seeded)
  expect(await f.status()).toBe('')
})

it('uses the statuses of backlog.workflow for the branch type, the status write and the help text', async () => {
  const f = await fixture({ refine: 'Idea', implement: 'Ready', inProgress: 'Doing' })
  // The help text names the configured statuses, not the defaults (criterion 28).
  const help = await f.toolHelp()
  expect(help).toContain('task: Backlog task ID in Idea or Ready')
  expect(help).not.toContain('To refine')

  // A task in the configured implement status starts an implementation branch (criterion 26), and the start moves it
  // to the configured in-progress status (criterion 27).
  const seeded = await f.head()
  const started = await f.startBranch({ text: 'Build the export button', settings: { task: 'TASK-2' } })
  expect(started.data.error).toBeUndefined()
  const id = started.data.result.id as number
  expect(await f.settingsOf(id)).toEqual({ task: { id: 'TASK-2', kind: 'implementation' } })
  await until(async () => (await f.head()) !== seeded)
  expect(await f.view('TASK-2')).toMatchObject({ status: 'Doing' })
  expect(await git(f.projectRoot, 'log', '-1', '--pretty=%s')).toBe('Ledger: edit TASK-2 - status Doing')

  // A task in the configured refine status starts a refinement branch (criterion 26).
  const refine = await f.startBranch({ text: 'Refine task 10', settings: { task: 'TASK-10' } })
  expect(await f.settingsOf(refine.data.result.id as number)).toEqual({
    task: { id: 'TASK-10', kind: 'refinement' },
  })
  // The default names are statuses like any other here: a task in `Doing` starts nothing.
  expect(await f.branch({ prompt: 'Do the task', settings: { task: 'TASK-5' } })).toMatchObject({
    isError: true,
    text: expect.stringMatching(/status Doing\. Use Idea or Ready/),
  })
})
