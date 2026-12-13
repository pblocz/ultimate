/**
 * The landing audit, end to end: a real ledger in a real checkout, branches started on its tasks, and submits through
 * the `workspace` tool that the lander decides with the gate `backlog.audit`. The audit agent's answer is scripted.
 */
import { execFile } from 'node:child_process'
import { mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import type { ConversationId } from '@earendil-works/pi-durable'
import { afterEach, beforeAll, expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import type { LandedData } from '@ultimate/ext/workspaces/refs.ts'
import { writeFamilies } from '@ultimate/lib/families-settings.ts'
import { Family, Profile } from '@ultimate/shared/conversation-configuration.ts'
import type { EventRecord } from '@ultimate/shared/events.ts'
import { fauxServer, held, post, seedHead, sourceCopy, temp, until } from '@ultimate/test/helpers.ts'
import { AuditReports } from '../../audit.ts'
import type { TaskDetail } from '../../refs.ts'

let ultimateRoot: string
beforeAll(async () => {
  ultimateRoot = await sourceCopy(await temp())
  // A probe that runs the registered gate with a short deadline, as the lander runs it with its own.
  const probe = join(ultimateRoot, 'extensions/audit-probe')
  await mkdir(probe, { recursive: true })
  await writeFile(
    join(probe, 'server.ts'),
    `import { join } from 'node:path'
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import { SubmissionLanded } from '@ultimate/ext/workspaces/api.ts'
import { gatesOf, runGate } from '@ultimate/ext/workspaces/gates.ts'
import { NoticeEvent } from '@ultimate/shared/events.ts'
export const actions = {
  landings: (_args, { host }) => host.eventLog.recent({ events: [SubmissionLanded] }),
  warnings: async (_args, { host }) => (await host.eventLog.recent({ events: [NoticeEvent] }))
    .filter(({ data }) => data.extension === 'backlog' && data.level === 'warning')
    .map(({ data }) => data.message),
  closeCursor: async (_args, { host }) => (await host.eventLog.reactors())
    .find(({ name }) => name === 'backlog/close-task'),
  redeliver: (data, { host }) => host.harness().commit(
    (tx) => host.emit(tx, SubmissionLanded, data), BACKGROUND_CONTEXT,
  ),
  gate: async ({ deadline, ...input }, { host }) => {
    const gate = gatesOf(host).get('backlog.audit')
    if (!gate) throw new Error('backlog.audit is not registered')
    return runGate(gate, input, undefined, { deadline })
  },
  omitAudit: (_args, { host }) => gatesOf(host).delete('backlog.audit'),
  editAfterAudit: (args, { host, exec }) => {
    gatesOf(host).set('audit-probe.edit', async ({ source }) => {
      await exec('backlog', ['task', 'edit', 'TASK-1', ...args], { cwd: join(source, 'planning') })
      await exec('git', ['commit', '-qm', 'Edit TASK-1 after the audit', '--', 'planning/backlog/tasks'], { cwd: source })
      return { result: 'passed' }
    })
  },
}
export default { name: 'audit-probe' }
`,
  )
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

/** How the audit's first input starts: the route answers a conversation that holds it as the audit. */
const AUDIT_INPUT = 'Audit this submit against its ledger task.'

const CLOSING_SUMMARY = 'The export works. The audit checked the evidence for the export.'

/** An audit answer: findings in prose, then the JSON block with the closing summary. */
const verdict = (data: {
  omitSummary?: boolean
  unmet?: number[]
  extra?: string[]
  unchanged?: string[]
  accepted?: ({ criterion: number } | { file: string })[]
}) =>
  [
    'Findings of the audit.',
    '',
    '```json',
    JSON.stringify(
      {
        // The agent's decision agrees with the findings: block while an unmet criterion or an extra file is not accepted.
        decision: [
          ...(data.unmet ?? []).map((criterion) => ({ criterion })),
          ...(data.extra ?? []).map((file) => ({ file })),
        ].every((finding) =>
          (data.accepted ?? []).some((item) => JSON.stringify(item) === JSON.stringify(finding)),
        )
          ? 'pass'
          : 'block',
        ...(data.omitSummary ? {} : { summary: CLOSING_SUMMARY }),
        evidence: [1, 2].map((criterion) =>
          data.unmet?.includes(criterion)
            ? { criterion, met: false, reason: `No commit message shows check ${criterion}.` }
            : { criterion, met: true, reason: `Commit message ran check ${criterion}.` },
        ),
        scope: {
          extra: (data.extra ?? []).map((file) => ({ file, reason: 'The Files list does not name it.' })),
          unchanged: data.unchanged ?? [],
        },
        accepted: (data.accepted ?? []).map((item) => ({
          ...item,
          reason: 'The override reason explains it.',
        })),
      },
      null,
      2,
    ),
    '```',
  ].join('\n')

/**
 * A committed ledger: TASK-1 and TASK-3 approved with two acceptance criteria each, and TASK-2 to refine. The project
 * runs the `fast` family on the faux model, so the audit runs on that family.
 */
async function seedProject(
  home: string,
  projectRoot: string,
  { push, final = 'Done' }: { push?: 'accept' | 'reject'; final?: string },
) {
  const planning = join(projectRoot, 'planning')
  await mkdir(planning, { recursive: true })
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
  const config = join(planning, 'backlog', 'config.yml')
  await writeFile(
    config,
    (await readFile(config, 'utf8'))
      .replace(/^default_status: .*$/m, 'default_status: "To refine"')
      .replace(/^statuses: .*$/m, `statuses: ["To refine", "To implement", "In progress", "${final}"]`),
  )
  const approved = (title: string) =>
    cli(
      'task',
      'create',
      title,
      '-s',
      'To implement',
      '-d',
      'Files: src/export.ts, docs/export.md',
      '--ac',
      'The export works.',
      '--ac',
      'The docs name the export.',
      '--dod',
      'Review the work.',
    )
  await approved('Build the export button')
  await cli('task', 'create', 'Refine the import')
  await approved('Build the import button')
  await mkdir(join(projectRoot, '.ultimate'))
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({ backlog: { root: 'planning/backlog' }, ...(push ? { lander: { push: 'origin' } } : {}) }),
  )
  await git(projectRoot, 'add', '--', 'planning/backlog', '.ultimate/settings.json')
  await git(projectRoot, 'commit', '-qm', 'Initial ledger')
  const remote = join(home, 'remote')
  if (push) {
    // A non-bare remote refuses a push to its checked-out branch.
    await git(home, 'clone', '-q', ...(push === 'accept' ? ['--bare'] : []), projectRoot, remote)
    if (push === 'reject') await git(remote, 'config', 'receive.denyCurrentBranch', 'refuse')
    await git(projectRoot, 'remote', 'add', 'origin', remote)
  }
  await writeFamilies(home, projectRoot, { families: { fast: { model: 'faux/faux-1' } } })
  return { cli, remote }
}

async function fixture(options: Parameters<typeof seedProject>[2] = {}) {
  const home = await temp('ultimate-backlog-audit-')
  const projectRoot = join(home, 'project')
  await mkdir(projectRoot)
  const { cli, remote } = await seedProject(home, projectRoot, options)

  /** What the audit answers next; the test sets it before each submit. */
  let auditReply: FauxResponseFactory = () => fauxAssistantMessage(verdict({}))
  /** How many model requests the audit conversations made. */
  let auditRequests = 0
  let server!: Awaited<ReturnType<typeof fauxServer>>
  const open = async () => {
    server = await fauxServer({ ultimateRoot, home: join(home, 'state'), userHome: home, projectRoot })
    servers.push(server)
    const route: FauxResponseFactory = (...args) => {
      const [transcript] = args
      server.host.faux!.appendResponses([route])
      const messages = transcript.messages.filter((message) => message.role === 'user')
      if (messages.some((message) => textOf(message.content).startsWith(AUDIT_INPUT))) {
        auditRequests++
        return auditReply(...args)
      }
      const last = transcript.messages.findLast((message) => message.role !== 'system')!
      const text = textOf(last.content)
      if (last.role === 'user' && text.startsWith('SUBMIT '))
        return fauxAssistantMessage([fauxToolCall('workspace', JSON.parse(text.slice(7)))], {
          stopReason: 'toolUse',
        })
      return fauxAssistantMessage('ok')
    }
    server.host.faux!.setResponses([route])
  }
  await open()
  await seedHead(server.harness)
  const standing = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  expect(standing.status).toBe(200)
  const ultimate = standing.data.result as number

  const conversationOf = async (id: number) =>
    (await server.harness.conversation(id as ConversationId, context))!
  const entriesOf = (id: number) =>
    server.harness.commit(
      async (tx) =>
        (await tx.scanEntries({ conversationId: id as ConversationId, order: 'ascending' }, 1000))
          .items,
      context,
    )
  const view = async (id: string) =>
    JSON.parse(await cli('task', 'view', id, '--json')).task as TaskDetail

  /** Start a branch, on task `task` when given, and wait until its start is done and its task is in progress. */
  async function start(task?: string) {
    const started = await post(server, '/api/extensions/coding-workflow/actions/startBranch', {
      args: { text: `Work on ${task ?? 'the notes'}`, ...(task ? { settings: { task } } : {}) },
      conversationId: ultimate,
    })
    expect(started.data.error).toBeUndefined()
    const id = started.data.result.id as number
    const conversation = await conversationOf(id)
    await conversation.waitForIdle(context)
    const cwd = (await conversation.agent(context)).cwd!
    expect(cwd).not.toBe(projectRoot)
    if (task && (await view(task)).status === 'To implement')
      await until(async () => (await view(task)).status === 'In progress')
    return { id, cwd }
  }

  /** Commit `file` in the branch worktree `cwd`, and return the new tip. */
  async function commit(cwd: string, file: string, text = 'export\n') {
    await mkdir(join(cwd, file, '..'), { recursive: true })
    await writeFile(join(cwd, file), text)
    await git(cwd, 'add', '--', file)
    await git(cwd, 'commit', '-qm', `Add ${file}`)
    return git(cwd, 'rev-parse', 'HEAD')
  }

  /** The text of the latest tool result in conversation `id`. */
  const lastResult = async (id: number) => {
    const results = (await entriesOf(id)).filter((entry) => entry.kind === 'pi.tool-result')
    return textOf((results.at(-1)?.model?.[0] as { content?: unknown } | undefined)?.content)
  }

  /** Submit branch `id` through the `workspace` tool, wait for the landing or the block, and return the result. */
  async function submit(id: number, override?: Record<string, string>) {
    const conversation = await conversationOf(id)
    const args = { action: 'submit', divergence: 'None', ...(override ? { override } : {}) }
    await (
      await conversation.submit({ type: 'input', content: `SUBMIT ${JSON.stringify(args)}` }, context)
    ).wait(context)
    await conversation.waitForIdle(context)
    return lastResult(id)
  }

  /** The audit conversations: those made from the `landing-audit` definition. */
  async function audits() {
    const page = await server.harness.commit((tx) => tx.scanConversations({}, 1000), context)
    const found: number[] = []
    for (const { id } of page.items)
      if ((await server.harness.snapshot(Profile, id, context))?.definition === 'landing-audit')
        found.push(id)
    return found
  }

  /** Every input of audit conversation `id`, in order. */
  const inputs = async (id: number) =>
    (await entriesOf(id))
      .filter((item) => item.kind === 'pi.user')
      .map((entry) => textOf((entry.model?.[0] as { content?: unknown } | undefined)?.content))

  /** The first input of audit conversation `id`. */
  const firstInput = async (id: number) => (await inputs(id))[0]

  /** The notes left in branch `id`. */
  const notes = async (id: number) =>
    (await entriesOf(id))
      .filter((entry) => entry.kind === 'lineage.note')
      .map((entry) => (entry.data as { text: string }).text)

  const closeNotes = async (id: number) =>
    (await notes(id)).filter((text) => /^Task TASK-\d+ (?:closed|did not close)/.test(text))
  const probe = (action: string, args: unknown = null) =>
    post(server, `/api/extensions/audit-probe/actions/${action}`, { args })
  const waitForClose = (event: number) => until(async () => {
    const close = (await probe('closeCursor')).data.result as { cursor: number; failure?: unknown }
    expect(close?.failure).toBeUndefined()
    return (close?.cursor ?? 0) >= event
  })
  const landed = async (branch: number) => {
    const events = (await probe('landings')).data.result as EventRecord<LandedData>[]
    const event = events.find(({ data }) => data.conversationId === branch)
    expect(event).toBeDefined()
    await waitForClose(event!.id)
    return event!
  }

  /** The summary the sidebar reads for conversation `id`. */
  const summaryOf = (id: number) => server.conversations().find((item) => item.id === id)

  return {
    home,
    projectRoot,
    remote,
    cli,
    get server() {
      return server
    },
    get auditRequests() {
      return auditRequests
    },
    answer(next: FauxResponseFactory | string) {
      auditReply = typeof next === 'string' ? () => fauxAssistantMessage(next) : next
    },
    async reopen() {
      await server.close()
      servers.splice(servers.indexOf(server), 1)
      await open()
    },
    view,
    summaryOf,
    start,
    commit,
    submit,
    lastResult,
    audits,
    inputs,
    firstInput,
    auditNotes: async (id: number) => (await notes(id)).filter((text) => text.startsWith('Task audit')),
    closeNotes,
    async waitForCloseNote(id: number) {
      await until(async () => (await closeNotes(id)).length > 0)
      return closeNotes(id)
    },
    landed,
    async landerOutcome({ lander, submission }: LandedData) {
      return (await entriesOf(lander))
        .filter((entry) => entry.kind === 'ultimate.lander')
        .map((entry) => entry.data as { submission: string; outcome?: string; reason?: string })
        .find((entry) => entry.submission === submission && entry.outcome)
    },
    async redeliver(data: LandedData) {
      const event = (await probe('redeliver', data)).data.result as EventRecord<LandedData>
      await waitForClose(event.id)
    },
    warnings: async () => (await probe('warnings')).data.result as string[],
    omitAudit: () => probe('omitAudit'),
    editAfterAudit: (args: string[]) => probe('editAfterAudit', args),
    reports: (id: number) => server.harness.snapshot(AuditReports, id as ConversationId, context),
    family: async (id: number) =>
      (await server.harness.snapshot(Family, id as ConversationId, context))?.name,
    submission: (audit: number, requestId: string) =>
      server.harness.commit(
        (tx) => tx.submissionByRequest(audit as ConversationId, requestId),
        context,
      ),
    /** Run the registered gate as the lander does, with a deadline of `deadline` seconds. */
    gate: async (deadline: number, input: Record<string, unknown>) =>
      (await post(server, '/api/extensions/audit-probe/actions/gate', { args: { deadline, ...input } }))
        .data.result as { result: string; message?: string },
  }
}

it('lands a submit without a task link and one from a refinement branch, with no audit', async () => {
  const f = await fixture()
  const plain = await f.start()
  await f.commit(plain.cwd, 'notes.md')
  expect(await f.submit(plain.id)).toContain('Landed')
  const plainLanding = await f.landed(plain.id)
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD')).toBe(plainLanding.data.sha)
  // Criterion 2: a refinement branch lands as before.
  const refinement = await f.start('TASK-2')
  await f.commit(refinement.cwd, 'refinement.md')
  expect(await f.submit(refinement.id)).toContain('Landed')
  const { data: landing } = await f.landed(refinement.id)
  expect(await f.audits()).toEqual([])
  expect(await f.view('TASK-2')).toMatchObject({ status: 'To refine', finalSummary: null })
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD')).toBe(landing.sha)
  expect(await f.closeNotes(plain.id)).toEqual([])
  expect(await f.closeNotes(refinement.id)).toEqual([])
})

it('blocks by code a task out of progress, archived or missing, and committed files with uncommitted changes', async () => {
  const f = await fixture()
  const branch = await f.start('TASK-1')
  await f.commit(branch.cwd, 'src/export.ts')
  const ledgerCommit = async (message: string) => {
    await git(f.projectRoot, 'add', '-A', '--', 'planning/backlog')
    await git(f.projectRoot, 'commit', '-qm', message)
  }

  // Criterion 3: another status blocks with the task ID, its status and the required status.
  await f.cli('task', 'edit', 'TASK-1', '-s', 'Done')
  await ledgerCommit('Close TASK-1')
  const done = await f.submit(branch.id)
  expect(done).toContain('backlog.audit')
  expect(done).toContain('Task TASK-1 has status Done. The audit needs In progress.')
  // Criterion 17: an override reason does not pass the status block.
  const override = await f.submit(branch.id, { 'backlog.audit': 'The task is finished.' })
  expect(override).toContain('Task TASK-1 has status Done. The audit needs In progress.')
  expect(override).not.toContain('Landed')

  // Criterion 4: an archived task blocks.
  await f.cli('task', 'archive', 'TASK-1')
  await ledgerCommit('Archive TASK-1')
  expect(await f.submit(branch.id)).toContain('Task TASK-1 is archived.')

  // Criterion 5: a task the ledger does not hold blocks.
  await git(f.projectRoot, 'rm', '-rq', '--', 'planning/backlog/archive/tasks')
  await git(f.projectRoot, 'commit', '-qm', 'Remove TASK-1')
  expect(await f.submit(branch.id)).toContain('Task TASK-1 is not in the ledger.')
  expect(await f.audits()).toEqual([])

  // Criterion 6: a committed file with uncommitted changes blocks, and names the path. `workspace submit` refuses a
  // dirty worktree itself, so the file changes after the submit, before the lander runs the gate: run it directly.
  const other = await f.start('TASK-3')
  const committed = await f.commit(other.cwd, 'src/export.ts')
  await writeFile(join(other.cwd, 'src/export.ts'), 'changed\n')
  expect(
    await f.gate(60, {
      submissionId: 'dirty-1',
      conversationId: other.id,
      sourceEntry: 1,
      source: f.projectRoot,
      target: 'main',
      tip: committed,
      divergence: 'None',
    }),
  ).toEqual({
    result: 'blocked',
    message:
      'The branch worktree has uncommitted changes in files that the submit commits: src/export.ts. Commit or revert them, then submit again.',
  })
  expect(await f.audits()).toEqual([])

  // Criterion 7: an uncommitted file that the submit does not commit does not block: the gate goes on to the audit.
  await git(other.cwd, 'checkout', '--', 'src/export.ts')
  await writeFile(join(other.cwd, 'scratch.txt'), 'scratch\n')
  expect(
    await f.gate(60, {
      submissionId: 'untracked-1',
      conversationId: other.id,
      sourceEntry: 1,
      source: f.projectRoot,
      target: 'main',
      tip: committed,
      divergence: 'None',
    }),
  ).toEqual({ result: 'passed' })
  const before = await f.audits()
  expect(before).toHaveLength(1)

  // Criterion 8: a submit starts one audit, from `landing-audit`, on the `fast` family.
  await rm(join(other.cwd, 'scratch.txt'))
  const tip = await git(other.cwd, 'rev-parse', 'HEAD')
  expect(await f.submit(other.id)).toContain('Landed')
  // The submit goes to the conversation that the earlier gate run started for this branch.
  const [audit, ...more] = await f.audits()
  expect(more).toEqual([])
  expect(await f.family(audit)).toBe('fast')
  // Criterion 9: the first input names the task, the ledger, the worktree, the target, the tip and the divergence.
  const input = await f.firstInput(audit)
  expect(input).toContain('Task: "TASK-3"')
  expect(input).toContain(
    `Ledger folder: ${JSON.stringify(await realpath(join(f.projectRoot, 'planning/backlog')))}`,
  )
  expect(input).toContain(`Branch worktree: ${JSON.stringify(other.cwd)}`)
  expect(input).toContain('Target: "main"')
  expect(input).toContain(`Tip: ${JSON.stringify(tip)}`)
  expect(input).toContain('Divergence: "None"')
  expect(input).toContain('Override reason: none')
  // Criterion 20: a clean pass leaves no note and no report.
  expect(await f.auditNotes(other.id)).toEqual([])
  expect(Object.keys((await f.reports(other.id)) ?? {})).toEqual([])
})

it('draws the audit as a child of the branch it audits', async () => {
  const f = await fixture()
  const branch = await f.start('TASK-1')
  await f.commit(branch.cwd, 'src/export.ts')
  expect(await f.submit(branch.id)).toContain('Landed')
  const [audit] = await f.audits()
  // Criterion 1: the sidebar lists a branch's subagents by the conversation record: a parent and the task that owns it.
  expect(f.summaryOf(audit)).toMatchObject({ parentConversationId: branch.id })
  expect(f.summaryOf(audit)?.ownerTaskId).toEqual(expect.any(Number))
})

it('passes a listed file that did not change, and reports the finding on the card and in a note', async () => {
  const f = await fixture()
  const branch = await f.start('TASK-1')
  await f.commit(branch.cwd, 'src/export.ts')
  f.answer(verdict({ unchanged: ['docs/export.md'] }))
  // Criterion 15: the finding does not block.
  expect(await f.submit(branch.id)).toContain('Landed')
  const [audit] = await f.audits()
  // Criterion 19: the note names the finding and the audit conversation.
  const notes = await f.auditNotes(branch.id)
  expect(notes).toHaveLength(1)
  expect(notes[0]).toContain(`Task audit #${audit} of TASK-1 passed with findings`)
  expect(notes[0]).toContain('docs/export.md')
  // The landing card reads the same findings, under the entry the submit was made at.
  const reports = Object.values((await f.reports(branch.id)) ?? {})
  expect(reports).toEqual([
    {
      task: 'TASK-1',
      audit,
      findings: [
        { subject: 'docs/export.md', reason: 'In the Files list, but the submit does not change it.' },
      ],
    },
  ])
})

it('blocks unmet criteria and extra files, then passes what the audit accepts for an override reason', async () => {
  const f = await fixture()
  const branch = await f.start('TASK-1')
  await f.commit(branch.cwd, 'src/export.ts')
  const tip = await f.commit(branch.cwd, 'src/extra.ts')
  // The agent accepts nothing without a reason, and names the findings it would accept with one.
  f.answer(verdict({ unmet: [2], extra: ['src/extra.ts'] }))
  const blocked = await f.submit(branch.id)
  const [first] = await f.audits()
  // Criterion 13: the unmet criterion by number with its reason, and the audit conversation.
  expect(blocked).toContain(`Task audit #${first} of TASK-1 blocked the submit`)
  expect(blocked).toContain('- Criterion 2: No commit message shows check 2.')
  // Criterion 14: the extra file, and the audit conversation.
  expect(blocked).toContain('- src/extra.ts: Not in the Files list')
  expect(blocked).not.toContain('Landed')
  expect((await f.view('TASK-1')).status).toBe('In progress')
  // Criterion 21: a block leaves no note and no report.
  expect(await f.auditNotes(branch.id)).toEqual([])
  expect(Object.keys((await f.reports(branch.id)) ?? {})).toEqual([])

  // Criterion 18: on the override retry, the accepted findings do not block.
  f.answer(
    verdict({
      unmet: [2],
      extra: ['src/extra.ts'],
      accepted: [{ criterion: 2 }, { file: 'src/extra.ts' }],
    }),
  )
  const reason = 'Check 2 runs on the deployed host. The task notes add src/extra.ts.'
  // A manual check of criterion 2 must not survive a verdict that accepted it as unmet.
  expect((await f.editAfterAudit(['--check-ac', '2'])).status).toBe(200)
  expect(await f.submit(branch.id, { 'backlog.audit': reason })).toContain('Landed')
  const { data: landing } = await f.landed(branch.id)
  const task = await f.view('TASK-1')
  expect(task.status).toBe('Done')
  expect(task.acceptanceCriteria.filter(({ checked }) => checked).map(({ index }) => index)).toEqual([1])
  expect(task.finalSummary).toBe(
    `Landed as ${landing.sha} on main (#${landing.lander}), ${landing.commitCount} commits.\n\n` +
      `- Override for backlog.audit: ${reason}\n` +
      '- Criterion 2 remains unchecked. Accepted: The override reason explains it.\n\n' +
      CLOSING_SUMMARY,
  )
  // The branch keeps its one audit conversation for the retry, which names the commit that the blocked verdict
  // covered.
  const audits = await f.audits()
  expect(audits).toEqual([first])
  const inputs = await f.inputs(first)
  expect(inputs).toHaveLength(2)
  // Criterion 16: the override reason reaches the input of the submit that gave it.
  expect(inputs[1]).toContain(`Override reason: ${JSON.stringify(reason)}`)
  expect(inputs[0]).toContain('Previous commit: none')
  expect(inputs[1]).toContain(`Previous commit: ${JSON.stringify(tip.slice(0, 7))}`)
  // Criterion 19: the note names each finding, each accepted reason and the audit conversation.
  const notes = await f.auditNotes(branch.id)
  expect(notes).toHaveLength(1)
  expect(notes[0]).toContain(`Task audit #${first} of TASK-1 passed with findings`)
  expect(notes[0]).toContain('- Criterion 2: No commit message shows check 2.')
  expect(notes[0]).toContain('- src/extra.ts: Not in the Files list')
  expect(notes[0]).toContain('Accepted: The override reason explains it.')
})

it('closes the task after a push, writes only its file, and ignores a duplicate landing', async () => {
  const f = await fixture({ push: 'accept', final: 'Complete' })
  const branch = await f.start('TASK-1')
  await f.commit(branch.cwd, 'src/export.ts')
  expect(await f.submit(branch.id)).toContain('Landed')
  const { data: landing } = await f.landed(branch.id)
  expect(await git(f.remote, 'rev-parse', 'refs/heads/main')).toBe(landing.sha)
  expect(await f.view('TASK-1')).toMatchObject({
    status: 'Complete',
    finalSummary: `Landed as ${landing.sha} on main (#${landing.lander}), ${landing.commitCount} commits, pushed to origin/main.\n\n${CLOSING_SUMMARY}`,
    acceptanceCriteria: [{ index: 1, checked: true }, { index: 2, checked: true }],
    definitionOfDone: [{ index: 1, checked: false }],
  })
  const close = await git(f.projectRoot, 'rev-parse', '--short', 'HEAD')
  expect(await git(f.projectRoot, 'show', '-s', '--format=%s', close)).toBe('Ledger: close TASK-1')
  expect(await git(f.projectRoot, 'show', '--format=', '--name-only', close)).toBe(
    'planning/backlog/tasks/task-1 - Build-the-export-button.md',
  )
  expect(await f.waitForCloseNote(branch.id)).toEqual([
    `Task TASK-1 closed to Complete after landing. Ledger commit: ${close}.`,
  ])
  await f.redeliver(landing)
  expect(await git(f.projectRoot, 'rev-parse', '--short', 'HEAD')).toBe(close)
  expect(await f.closeNotes(branch.id)).toHaveLength(1)
})

it('closes with only the landing line when the audit has no summary and the push fails', async () => {
  const f = await fixture({ push: 'reject' })
  const branch = await f.start('TASK-1')
  await f.commit(branch.cwd, 'src/export.ts')
  f.answer(verdict({ omitSummary: true }))
  expect(await f.submit(branch.id)).toContain('Landed')
  const { data: landing } = await f.landed(branch.id)
  expect(await f.landerOutcome(landing)).toMatchObject({
    outcome: 'landed',
    reason: expect.stringContaining('Push failed:'),
  })
  expect(landing.pushed).toBeUndefined()
  expect(await f.view('TASK-1')).toMatchObject({
    status: 'Done',
    finalSummary: `Landed as ${landing.sha} on main (#${landing.lander}), ${landing.commitCount} commits.`,
  })
  const [audit] = await f.audits()
  await until(async () => (await f.warnings()).some(
    (message) => message.includes(`task audit #${audit} of TASK-1 has no closing summary`),
  ))
})

it('does not write the task for a landing with no kept verdict', async () => {
  const f = await fixture()
  const branch = await f.start('TASK-1')
  await f.commit(branch.cwd, 'src/export.ts')
  // A submit that entered the queue without the audit gate can still land.
  expect((await f.omitAudit()).data.result).toBe(true)
  expect(await f.submit(branch.id)).toContain('Landed')
  const { data: landing } = await f.landed(branch.id)
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD')).toBe(landing.sha)
  expect(await f.view('TASK-1')).toMatchObject({ status: 'In progress', finalSummary: null })
  expect(await f.closeNotes(branch.id)).toEqual([])
})

it('does not close a task if its status changes after the audit', async () => {
  const f = await fixture()
  const branch = await f.start('TASK-1')
  await f.commit(branch.cwd, 'src/export.ts')
  expect((await f.editAfterAudit(['-s', 'To implement'])).status).toBe(200)
  expect(await f.submit(branch.id)).toContain('Landed')
  const { data: landing } = await f.landed(branch.id)
  expect(await f.view('TASK-1')).toMatchObject({ status: 'To implement', finalSummary: null })
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD')).toBe(landing.sha)
  expect(await f.waitForCloseNote(branch.id)).toEqual([
    'Task TASK-1 did not close after landing. Its status is To implement.',
  ])
})

it('does not close a task if a criterion changes text but keeps its number', async () => {
  const f = await fixture()
  const branch = await f.start('TASK-1')
  await f.commit(branch.cwd, 'src/export.ts')
  expect((await f.editAfterAudit([
    '--acceptance-criteria', 'The export works.',
    '--acceptance-criteria', 'The docs name the import.',
  ])).status).toBe(200)
  expect(await f.submit(branch.id)).toContain('Landed')
  const { data: landing } = await f.landed(branch.id)
  expect(await f.view('TASK-1')).toMatchObject({ status: 'In progress', finalSummary: null })
  expect(await git(f.projectRoot, 'rev-parse', 'HEAD')).toBe(landing.sha)
  expect(await f.waitForCloseNote(branch.id)).toEqual([
    'Task TASK-1 did not close after landing. Its acceptance criteria changed after the audit.',
  ])
})

it('waits for the same audit after a host restart', async () => {
  const f = await fixture()
  const branch = await f.start('TASK-1')
  await f.commit(branch.cwd, 'src/export.ts')
  // The audit does not answer before the host closes.
  f.answer(held)
  const pending = f.submit(branch.id).catch(() => undefined)
  await until(async () => f.auditRequests > 0)
  expect(await f.audits()).toHaveLength(1)
  const [first] = await f.audits()
  expect(f.summaryOf(first)?.parentConversationId).toBe(branch.id)
  await f.reopen()
  // The wait of the closed host ends with it.
  await pending
  f.answer(verdict({}))
  // Criterion 10: the gate run after the restart waits for the same audit, which answers now.
  await until(async () => (await f.lastResult(branch.id)).includes('Landed'))
  expect(await f.audits()).toEqual([first])
  expect(f.summaryOf(first)?.parentConversationId).toBe(branch.id)
})

it('stops the audit when the gate reaches its deadline', async () => {
  const f = await fixture()
  const branch = await f.start('TASK-1')
  const tip = await f.commit(branch.cwd, 'src/export.ts')
  f.answer(held)
  const result = await f.gate(5, {
    submissionId: 'deadline-1',
    conversationId: branch.id,
    sourceEntry: 1,
    source: f.projectRoot,
    target: 'main',
    tip,
    divergence: 'None',
  })
  expect(result).toEqual({ result: 'error', message: 'Timed out after 5 s' })
  // Criterion 11: the gate stops the audit: its input ends without an answer.
  const [audit] = await f.audits()
  await until(
    async () =>
      (await f.submission(audit, 'backlog.audit:deadline-1'))?.status === 'unanswered',
  )
})
