// fast-test-reason: the record is committed in a real git checkout, so these tests make a real temporary repository and a real linked worktree. The Backlog CLI itself is scripted.
/**
 * The landing audit's record on its Backlog task, driven in-process: a temporary ledger, the production ledger writer, a
 * scripted Backlog CLI and fake effects. Each case runs the whole gate, so the record it builds is the one a submit gets.
 */
import { execFile } from 'node:child_process'
import type { ExecFileOptions } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { promisify } from 'node:util'
import type { ConversationId } from '@earendil-works/pi-durable'
import { exec } from '@ultimate/lib/exec.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { temp } from '@ultimate/test/helpers.ts'
import type { LandingGateContext } from '@ultimate/ext/workspaces/api.ts'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'yaml'
import { auditGate, NoAnswer } from '../audit.ts'
import type { AuditCovered, AuditRun, AuditSources } from '../audit.ts'
import type { AuditReport, ClosingAudit, TaskComment, TaskDetail } from '../refs.ts'
import { auditRecorder } from '../server.ts'

vi.mock('@ultimate/lib/exec.ts', async (original) => ({
  ...(await original<typeof import('@ultimate/lib/exec.ts')>()),
  exec: vi.fn<typeof exec>(),
}))

const git = async (cwd: string, ...args: string[]) =>
  (await promisify(execFile)('git', args, { cwd, encoding: 'utf8' })).stdout

const TASK = 'WORK-1'
const LEDGER_FILE = 'backlog/tasks/work-1.md'
const WORKFLOW = { refine: 'To refine', implement: 'To implement', inProgress: 'In progress' }
const RECORD_SUBJECT = `Ledger: record audit #41 of ${TASK}`

/** A host resource as the host hands it out: the same value for the same key, made once. */
const resources = () => {
  const held = new Map<string, unknown>()
  return <T>(key: string, create: () => T): T => {
    if (!held.has(key)) held.set(key, create())
    return held.get(key) as T
  }
}

/** The answer of an audit that names its findings in prose, then in one fenced JSON block. */
const answer = (data: {
  unmet?: number[]
  extra?: string[]
  unchanged?: string[]
  accepted?: ({ criterion: number } | { file: string })[]
  omitSummary?: boolean
  /** Give the criteria in the order 2, 1: the record still follows the task's order. */
  reverse?: boolean
  /** Rows for criteria that the task does not list. */
  added?: { criterion: number; met: boolean }[]
  /** The agent's decision; by default, the one that agrees with the findings. */
  decision?: string
}) =>
  [
    'Findings of the audit.',
    '',
    '```json',
    JSON.stringify(
      {
        decision:
          data.decision ??
          ([
            ...(data.unmet ?? []).map((criterion) => ({ criterion })),
            ...(data.added ?? []).filter(({ met }) => !met).map(({ criterion }) => ({ criterion })),
            ...(data.extra ?? []).map((file) => ({ file })),
          ].every((finding) =>
            (data.accepted ?? []).some((item) => JSON.stringify(item) === JSON.stringify(finding)),
          )
            ? 'pass'
            : 'block'),
        ...(data.omitSummary
          ? {}
          : { summary: 'The export works. The audit checked the evidence of the export.' }),
        evidence: [
          ...(data.reverse ? [2, 1] : [1, 2]).map((criterion) =>
            data.unmet?.includes(criterion)
              ? { criterion, met: false, reason: `No commit message shows check ${criterion}.` }
              : { criterion, met: true, reason: `Commit message ran check ${criterion}.` },
          ),
          ...(data.added ?? []).map(({ criterion, met }) => ({
            criterion,
            met,
            reason: met ? `The review covers the tip.` : `No review covers the tip.`,
          })),
        ],
        scope: {
          extra: (data.extra ?? []).map((file) => ({
            file,
            reason: 'The Files list does not name it.',
          })),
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

/** A project whose ledger is on `main`, with a branch worktree and the task the audit reads. */
async function film() {
  const checkout = await temp()
  await git(checkout, 'init', '--quiet', '--initial-branch=main')
  await git(checkout, 'config', 'user.name', 'Test')
  await git(checkout, 'config', 'user.email', 'test@example.com')
  const ledger = join(checkout, 'backlog')
  await mkdir(join(ledger, 'tasks'), { recursive: true })
  await writeFile(join(ledger, 'config.yml'), 'statuses: ["To refine", "To implement", "In progress", "Done"]\n')
  const file = join(checkout, LEDGER_FILE)
  await writeFile(file, 'The task.\n')
  await git(checkout, 'add', '-A')
  await git(checkout, 'commit', '--quiet', '-m', 'Initial ledger')
  // The branch worktree holds one committed file, which the submit sends.
  const worktree = join(await temp(), 'branch')
  await git(checkout, 'worktree', 'add', '--quiet', '-b', 'branch', worktree, 'main')
  await mkdir(join(worktree, 'src'), { recursive: true })
  await writeFile(join(worktree, 'src', 'export.ts'), 'export\n')
  await mkdir(join(worktree, 'docs'), { recursive: true })
  await writeFile(join(worktree, 'docs', 'export.md'), 'The export.\n')
  await git(worktree, 'add', '--', 'src/export.ts', 'docs/export.md')
  await git(worktree, 'commit', '--quiet', '-m', 'Add the export and its docs')
  /** The task as the CLI reads it: an appended comment changes it, and the file the record commits. */
  const task: TaskDetail & { archived: boolean; path: string } = {
    id: TASK,
    title: 'The task',
    status: 'In progress',
    type: null,
    priority: null,
    labels: [],
    milestone: null,
    acceptanceCriteriaCompleted: 0,
    acceptanceCriteriaCount: 2,
    description: null,
    acceptanceCriteria: [
      { index: 1, text: 'The export works', checked: false },
      { index: 2, text: 'The docs name it', checked: false },
    ],
    definitionOfDone: [],
    implementationPlan: null,
    implementationNotes: null,
    comments: [],
    finalSummary: null,
    dependencies: [],
    subtasks: [],
    path: relative(checkout, file),
    archived: false,
  }
  /** The Backlog CLI: `task view` reads the fixture, and an appended comment changes the task file. */
  const cli = async (args: readonly string[]) => {
    if (args[0] === 'task' && args[1] === 'view' && args[2]?.toUpperCase() === TASK)
      return JSON.stringify({ kind: 'task-view', task })
    if (args[0] === 'task' && args[1] === 'edit' && args[2]?.toUpperCase() === TASK) {
      const body = args[args.indexOf('--comment') + 1]
      const author = args[args.indexOf('--comment-author') + 1]
      const comment: TaskComment = {
        index: task.comments.length + 1,
        body,
        author,
        createdAt: '2026-01-01T00:00:00Z',
      }
      task.comments.push(comment)
      await writeFile(file, `${await readFile(file, 'utf8')}\n${body}\n`)
      return `Updated task ${TASK}\n`
    }
    throw new Error(`Unexpected CLI command: ${args.join(' ')}`)
  }
  const host = {
    projectRoot: checkout,
    projectSettings: async () => ({ backlog: { root: 'backlog' } }),
    resource: resources(),
  } as unknown as Parameters<typeof auditRecorder>[0]
  vi.mocked(exec).mockImplementation(async (command, args = [], options?: ExecFileOptions) => {
    const cwd = options?.cwd
    if (typeof cwd !== 'string') throw new Error(`Expected a working directory for ${command}`)
    // The extension's own calls run git for real, and the Backlog CLI as the fixture describes it.
    if (command === 'git') return { stdout: await git(cwd, ...args), stderr: '' }
    expect(command).toBe('backlog')
    return { stdout: await cli(args), stderr: '' }
  })
  return {
    checkout,
    ledger,
    file,
    worktree,
    task,
    /** The commit the branch worktree holds, which the submit sends. */
    tip: async () => (await git(worktree, 'rev-parse', 'HEAD')).trim(),
    /** The ledger writer as the extension supplies it to the gate. */
    record: auditRecorder(host),
    head: async () => (await git(checkout, 'rev-parse', 'HEAD')).trim(),
    status: async () => (await git(checkout, 'status', '--porcelain')).trim(),
  }
}

/** Run the gate once with the fake effects a case describes, and report what it used. */
async function audit(
  filmOf: Awaited<ReturnType<typeof film>>,
  options: {
    answer?: string | NoAnswer
    /** The message of another failure of the audit run, such as a host close. */
    fails?: string
    audit?: number
    gate?: Partial<LandingGateContext>
    sources?: Partial<AuditSources>
  } = {},
) {
  const calls = { audit: 0 }
  const inputs: AuditRun[] = []
  const covered: AuditCovered[] = []
  const findings: AuditReport[] = []
  const kept: ClosingAudit[] = []
  const noticed: string[] = []
  const host = {
    notice: (message: string) => {
      noticed.push(message)
    },
  } as unknown as ExtensionHost
  const sources: AuditSources = {
    link: async () => ({ id: TASK, kind: 'implementation' }),
    task: async () => ({ root: filmOf.ledger, task: { ...filmOf.task } }),
    workflow: async () => WORKFLOW,
    workspace: async () => filmOf.worktree,
    audit: async (input) => {
      calls.audit++
      inputs.push(input)
      if (options.fails) throw new Error(options.fails)
      if (options.answer instanceof NoAnswer) throw options.answer
      return {
        audit: (options.audit ?? 41) as ConversationId,
        answer: typeof options.answer === 'string' ? options.answer : answer({}),
      }
    },
    record: filmOf.record,
    covered: async (input) => {
      covered.push(input)
    },
    findings: async (report) => {
      findings.push(report)
    },
    keep: async (verdict) => {
      kept.push(verdict)
    },
    ...options.sources,
  }
  const gate: LandingGateContext = {
    submissionId: 's1',
    conversationId: 5,
    sourceEntry: 9,
    source: filmOf.checkout,
    target: 'main',
    tip: await filmOf.tip(),
    divergence: 'None',
    signal: new AbortController().signal,
    ...options.gate,
  }
  return {
    run: () => auditGate(host, sources)(gate),
    gate,
    calls,
    inputs,
    covered,
    findings,
    kept,
    noticed,
    /** The comment bodies the ledger holds, newest last. */
    comments: () => filmOf.task.comments,
  }
}

describe('the record of a landing audit', () => {
  it('records a passed audit', async () => {
    const f = await film()
    const head = await f.head()
    const { run, gate, calls, inputs, findings, kept, noticed } = await audit(f)

    expect(await run()).toEqual({ result: 'passed' })
    expect(calls.audit).toBe(1)
    // One new commit, whose only change is the task file, and a clean worktree.
    expect(await f.head()).not.toBe(head)
    expect((await git(f.checkout, 'rev-parse', 'HEAD~1')).trim()).toBe(head)
    expect(await git(f.checkout, 'show', '--name-only', '--pretty=format:', 'HEAD')).toBe(
      `${LEDGER_FILE}\n`,
    )
    expect(await git(f.checkout, 'show', '-s', '--format=%s', 'HEAD')).toBe(`${RECORD_SUBJECT}\n`)
    expect(await f.status()).toBe('')
    // The record: one comment, authored `landing-audit`, with a line for each acceptance criterion.
    const [comment] = f.task.comments
    expect(comment.author).toBe('landing-audit')
    const [header, ...lines] = comment.body.split('\n')
    expect(header).toBe(`Landing audit #41 checked ${gate.tip.slice(0, 7)}: passed.`)
    expect(lines).toEqual([
      '- Criterion 1: met. Commit message ran check 1.',
      '- Criterion 2: met. Commit message ran check 2.',
    ])
    // The task file holds the record, since that is what the ledger committed.
    expect(await readFile(f.file, 'utf8')).toContain(comment.body)
    // The audit reads the task, the ledger, the worktree and the submit it decides.
    expect(inputs).toStrictEqual([
      {
        conversationId: 5,
        submissionId: 's1',
        task: TASK,
        ledger: f.ledger,
        worktree: f.worktree,
        target: 'main',
        tip: gate.tip,
        divergence: 'None',
      },
    ])
    // A clean pass keeps its verdict for the landing, and has no finding to report.
    expect(findings).toEqual([])
    expect(kept).toEqual([
      {
        task: TASK,
        ledger: f.ledger,
        summary: 'The export works. The audit checked the evidence of the export.',
        criteria: [
          { index: 1, text: 'The export works', met: true },
          { index: 2, text: 'The docs name it', met: true },
        ],
      },
    ])
    expect(noticed).toEqual([])
  })

  it('records a blocked audit', async () => {
    const f = await film()
    // The answer accepts a criterion that it found met, and the gate has no override reason: the gate ignores the list
    // rather than reject the answer, and every finding still blocks.
    const { run, gate, kept } = await audit(f, {
      answer: answer({ unmet: [2], extra: ['src/extra.ts'], accepted: [{ criterion: 1 }], reverse: true }),
    })

    expect((await run()).result).toBe('blocked')
    expect(kept).toEqual([])
    expect(f.task.comments).toHaveLength(1)
    const [comment] = f.task.comments
    const [header, ...lines] = comment.body.split('\n')
    expect(header).toBe(`Landing audit #41 checked ${gate.tip.slice(0, 7)}: blocked.`)
    // The answer lists criterion 2 first: the record follows the task's own order.
    expect(lines).toEqual([
      '- Criterion 1: met. Commit message ran check 1.',
      '- Criterion 2: unmet. No commit message shows check 2.',
      '- src/extra.ts: extra file. The Files list does not name it.',
    ])
  })

  it('records an accepted finding', async () => {
    const f = await film()
    const overrideReason = 'The check runs on the deployed host. The notes add src/extra.ts.'
    const { run, gate, kept, inputs } = await audit(f, {
      answer: answer({
        unmet: [2],
        extra: ['src/extra.ts'],
        accepted: [{ criterion: 2 }, { file: 'src/extra.ts' }],
      }),
      gate: { overrideReason },
    })

    expect(await run()).toEqual({ result: 'passed' })
    // The audit reads the override reason, and it is the only source that lets a finding pass.
    expect(inputs).toEqual([
      expect.objectContaining({ task: TASK, overrideReason }),
    ])
    // The landing keeps the accepted reason, and leaves the criterion unchecked.
    expect(kept).toEqual([
      {
        task: TASK,
        ledger: f.ledger,
        summary: 'The export works. The audit checked the evidence of the export.',
        criteria: [
          { index: 1, text: 'The export works', met: true },
          {
            index: 2,
            text: 'The docs name it',
            met: false,
            accepted: 'The override reason explains it.',
          },
        ],
      },
    ])
    const [comment] = f.task.comments
    const [header, ...lines] = comment.body.split('\n')
    expect(header).toBe(`Landing audit #41 checked ${gate.tip.slice(0, 7)}: passed with findings.`)
    // Each line still reads unmet, and holds both reasons.
    expect(lines).toEqual([
      '- Criterion 1: met. Commit message ran check 1.',
      '- Criterion 2: unmet. No commit message shows check 2. Accepted: The override reason explains it.',
      '- src/extra.ts: extra file. The Files list does not name it. Accepted: The override reason explains it.',
    ])
  })

  it('records a row the task does not list and a disagreement of the two decisions', async () => {
    const f = await film()
    // The ULT-108 case: the task lists criteria 1 and 2, and the audit adds the review criterion as 3. The agent says
    // pass, but the unmet added row blocks.
    const { run, gate, kept } = await audit(f, {
      answer: answer({ added: [{ criterion: 3, met: false }], decision: 'pass' }),
    })

    const result = await run()
    expect(result.result).toBe('blocked')
    expect(result).toMatchObject({
      message: expect.stringContaining('- Criterion 3 (not in the task): No review covers the tip.'),
    })
    expect(result).toMatchObject({
      message: expect.stringContaining('- Decision: The audit decided pass, but its findings give block.'),
    })
    expect(kept).toEqual([])
    const [header, ...lines] = f.task.comments[0].body.split('\n')
    expect(header).toBe(`Landing audit #41 checked ${gate.tip.slice(0, 7)}: blocked.`)
    expect(lines).toEqual([
      '- Criterion 1: met. Commit message ran check 1.',
      '- Criterion 2: met. Commit message ran check 2.',
      '- Criterion 3 (not in the task): unmet. No review covers the tip.',
      '- Decision: The audit decided pass, but its findings give block.',
    ])
  })

  it('matches the record lines by finding kind, not by display text', async () => {
    // A file named `Decision`, with decisions that agree: one file line and no disagreement line.
    const named = await film()
    const decision = await audit(named, { answer: answer({ extra: ['Decision'] }) })
    expect((await decision.run()).result).toBe('blocked')
    expect(named.task.comments[0].body.split('\n').slice(1)).toEqual([
      '- Criterion 1: met. Commit message ran check 1.',
      '- Criterion 2: met. Commit message ran check 2.',
      '- Decision: extra file. The Files list does not name it.',
    ])
    // An accepted file named like an added criterion does not mark that criterion accepted.
    const twin = await film()
    const subject = 'Criterion 3 (not in the task)'
    const lookalike = await audit(twin, {
      answer: answer({
        added: [{ criterion: 3, met: false }],
        extra: [subject],
        accepted: [{ file: subject }],
      }),
      gate: { overrideReason: 'The notes add the file.' },
    })
    expect((await lookalike.run()).result).toBe('blocked')
    expect(twin.task.comments[0].body.split('\n').slice(1)).toEqual([
      '- Criterion 1: met. Commit message ran check 1.',
      '- Criterion 2: met. Commit message ran check 2.',
      '- Criterion 3 (not in the task): unmet. No review covers the tip.',
      `- ${subject}: extra file. The Files list does not name it. Accepted: The override reason explains it.`,
    ])
  })

  it('records a pass with only an accepted criterion, or only an accepted file, as passed with findings', async () => {
    for (const accepted of [{ unmet: [2], accepted: [{ criterion: 2 }] }, { extra: ['src/extra.ts'], accepted: [{ file: 'src/extra.ts' }] }]) {
      const f = await film()
      const { run, gate } = await audit(f, {
        answer: answer(accepted),
        gate: { overrideReason: 'The notes explain it.' },
      })
      expect(await run()).toEqual({ result: 'passed' })
      expect(f.task.comments[0].body.split('\n')[0]).toBe(
        `Landing audit #41 checked ${gate.tip.slice(0, 7)}: passed with findings.`,
      )
    }
  })

  it('keeps only the task criteria in the closing verdict of a pass with an added row', async () => {
    const f = await film()
    const { run, kept } = await audit(f, { answer: answer({ added: [{ criterion: 3, met: true }] }) })

    expect(await run()).toEqual({ result: 'passed' })
    expect(kept.map(({ criteria }) => criteria.map(({ index }) => index))).toEqual([[1, 2]])
    expect(f.task.comments[0].body.split('\n').slice(1)).toEqual([
      '- Criterion 1: met. Commit message ran check 1.',
      '- Criterion 2: met. Commit message ran check 2.',
      '- Criterion 3 (not in the task): met. The review covers the tip.',
    ])
  })

  it('records a technical error', async () => {
    const f = await film()
    const { run, gate } = await audit(f, { answer: 'All criteria are met.' })

    const failure = await run().then(
      () => {
        throw new Error('The gate passed an answer it cannot parse.')
      },
      (error: Error) => error,
    )
    expect(failure.message).toBe(
      'Task audit #41: The audit answer has no fenced JSON block',
    )
    expect(failure.cause).toBeInstanceOf(Error)
    expect(f.task.comments).toHaveLength(1)
    const [comment] = f.task.comments
    expect(comment.body).toBe(
      `Landing audit #41 checked ${gate.tip.slice(0, 7)}: technical error, no verdict.`,
    )
    expect(comment.body).not.toContain('- Criterion')
  })

  it('records an audit without an answer', async () => {
    const f = await film()
    const { run, gate } = await audit(f, { answer: new NoAnswer(42 as ConversationId) })

    await expect(run()).rejects.toThrow('Task audit #42 ended without an answer.')
    expect(f.task.comments).toHaveLength(1)
    const [comment] = f.task.comments
    expect(comment.body).toBe(
      `Landing audit #42 checked ${gate.tip.slice(0, 7)}: technical error, no verdict.`,
    )
    expect(comment.body).not.toContain('- Criterion')

    // At the gate's deadline the audit ends the same way, and the runner reports the deadline itself: no record.
    const stopped = await film()
    const controller = new AbortController()
    controller.abort()
    const cut = await audit(stopped, {
      answer: new NoAnswer(43 as ConversationId),
      gate: { signal: controller.signal },
    })
    await expect(cut.run()).rejects.toThrow('Task audit #43 ended without an answer.')
    expect(stopped.task.comments).toEqual([])

    // An audit that ended for another reason, such as a host close, is not a record either.
    const closed = await film()
    const shut = await audit(closed, { fails: 'the harness closed' })
    await expect(shut.run()).rejects.toThrow('the harness closed')
    expect(closed.task.comments).toEqual([])
  })

  it('records a pass with a finding that does not block', async () => {
    const f = await film()
    const { run, findings, noticed } = await audit(f, {
      answer: answer({ unchanged: ['docs/export.md'], omitSummary: true }),
    })

    expect(await run()).toEqual({ result: 'passed' })
    // A listed file that did not change is a finding for the landing card, and it never blocks.
    expect(findings).toEqual([
      {
        task: TASK,
        audit: 41,
        findings: [
          { subject: 'docs/export.md', reason: 'In the Files list, but the submit does not change it.' },
        ],
      },
    ])
    expect(f.task.comments[0].body.split('\n')[0]).toBe(
      `Landing audit #41 checked ${(await f.tip()).slice(0, 7)}: passed.`,
    )
    // An answer without a closing summary still passes, and the host says what the landing will miss.
    expect(noticed).toEqual([`Backlog: task audit #41 of ${TASK} has no closing summary.`])
  })

  it('records nothing for a block by code', async () => {
    // A task out of progress, an archived task, a task the ledger does not hold, and a committed file with uncommitted
    // changes. Each blocks before an audit runs, so no record is written and the ledger does not move.
    const blocks: {
      message: string
      prepare?: (f: Awaited<ReturnType<typeof film>>) => Promise<void>
      sources: (f: Awaited<ReturnType<typeof film>>) => Partial<AuditSources>
    }[] = [
      {
        message: `Task ${TASK} has status Done. The audit needs In progress.`,
        sources: (f) => ({
          task: async () => ({ root: f.ledger, task: { ...f.task, status: 'Done' } }),
        }),
      },
      {
        message: `Task ${TASK} is archived.`,
        sources: (f) => ({
          task: async () => ({ root: f.ledger, task: { ...f.task, archived: true } }),
        }),
      },
      {
        message: `Task ${TASK} is not in the ledger.`,
        sources: () => ({ task: async () => undefined }),
      },
      {
        message:
          'The branch worktree has uncommitted changes in files that the submit commits: docs/export.md, src/export.ts. Commit or revert them, then submit again.',
        prepare: async (f) => {
          await writeFile(join(f.worktree, 'src', 'export.ts'), 'changed\n')
          await writeFile(join(f.worktree, 'docs', 'export.md'), 'changed\n')
        },
        sources: () => ({}),
      },
    ]
    for (const block of blocks) {
      const f = await film()
      const head = await f.head()
      await block.prepare?.(f)
      const { run, calls } = await audit(f, { sources: block.sources(f) })
      expect(await run()).toEqual({ result: 'blocked', message: block.message })
      expect(calls.audit).toBe(0)
      expect(f.task.comments).toEqual([])
      expect(await f.head()).toBe(head)
    }

    // A branch without a worktree is a technical error rather than a block: the gate has nothing to check the scope of.
    const orphan = await film()
    const head = await orphan.head()
    const nowhere = await audit(orphan, { sources: { workspace: async () => undefined } })
    await expect(nowhere.run()).rejects.toThrow('Branch #5 has no worktree to audit.')
    expect(nowhere.calls.audit).toBe(0)
    expect(orphan.task.comments).toEqual([])
    expect(await orphan.head()).toBe(head)
  })

  it('keeps the commit that a verdict covered, and none for an answer without a verdict', async () => {
    const f = await film()
    const passed = await audit(f)
    expect(await passed.run()).toEqual({ result: 'passed' })
    // The conversation covers the commit its verdict audited: a later submit of the branch compares from it.
    expect(passed.covered).toEqual([
      { conversationId: 5, audit: 41, commit: passed.gate.tip.slice(0, 7) },
    ])

    // An answer the parser rejected gives no verdict, so it leaves the last covered commit in place.
    const unparsed = await audit(f, { answer: 'All criteria are met.' })
    await expect(unparsed.run()).rejects.toThrow('The audit answer has no fenced JSON block')
    expect(unparsed.covered).toEqual([])

    // An audit that never answered gives no verdict either.
    const unanswered = await audit(f, { answer: new NoAnswer(42 as ConversationId) })
    await expect(unanswered.run()).rejects.toThrow('Task audit #42 ended without an answer.')
    expect(unanswered.covered).toEqual([])
  })

  it('does not repeat a record', async () => {
    const f = await film()
    const first = await audit(f)
    expect(await first.run()).toEqual({ result: 'passed' })
    const head = await f.head()

    // A new gate instance with new sources: the record the task holds is what stops a second one.
    const second = await audit(f)
    expect(await second.run()).toEqual({ result: 'passed' })
    expect(f.task.comments).toHaveLength(1)
    expect(await f.head()).toBe(head)
    expect(await f.status()).toBe('')
  })

  it('records each submission', async () => {
    const f = await film()
    const first = await audit(f, { audit: 41, gate: { submissionId: 's1' } })
    expect(await first.run()).toEqual({ result: 'passed' })
    const second = await audit(f, { audit: 42, gate: { submissionId: 's2' } })
    expect(await second.run()).toEqual({ result: 'passed' })

    const commit = first.gate.tip.slice(0, 7)
    expect(f.task.comments.map((comment) => comment.body.split('\n')[0])).toEqual([
      `Landing audit #41 checked ${commit}: passed.`,
      `Landing audit #42 checked ${commit}: passed.`,
    ])
  })

  it('records the verdict of a commit after its technical record', async () => {
    const f = await film()
    // The branch retries a commit whose audit ended without a verdict: the verdict follows the technical record.
    const failed = await audit(f, { answer: 'All criteria are met.' })
    await expect(failed.run()).rejects.toThrow('The audit answer has no fenced JSON block')
    const verdict = await audit(f, { answer: answer({}) })
    expect(await verdict.run()).toEqual({ result: 'passed' })
    const commit = verdict.gate.tip.slice(0, 7)
    expect(f.task.comments.map(({ body }) => body.split('\n')[0])).toEqual([
      `Landing audit #41 checked ${commit}: technical error, no verdict.`,
      `Landing audit #41 checked ${commit}: passed.`,
    ])

    // The verdict the task holds is the one it keeps: a second submit of the commit writes no third record.
    expect((await audit(f, { answer: answer({}) }).then(({ run }) => run())).result).toBe('passed')
    expect(f.task.comments).toHaveLength(2)

    // An answer that gives no verdict after the task holds one writes nothing either: the verdict stands.
    await expect((await audit(f, { answer: 'All criteria are met.' })).run()).rejects.toThrow(
      'The audit answer has no fenced JSON block',
    )
    await expect(
      (await audit(f, { answer: new NoAnswer(41 as ConversationId) })).run(),
    ).rejects.toThrow('Task audit #41 ended without an answer.')
    expect(f.task.comments).toHaveLength(2)
  })

  it('records one technical record for a commit, whichever way the audit ends', async () => {
    const f = await film()
    const unparsed = async () =>
      expect((await audit(f, { answer: 'All criteria are met.' })).run()).rejects.toThrow(
        'The audit answer has no fenced JSON block',
      )

    await unparsed()
    // A second answer without a verdict writes nothing: the task holds the technical record of that commit.
    await unparsed()
    expect(f.task.comments).toHaveLength(1)
    // An audit that never answers writes nothing either.
    await expect(
      (await audit(f, { answer: new NoAnswer(41 as ConversationId) })).run(),
    ).rejects.toThrow('Task audit #41 ended without an answer.')
    expect(f.task.comments).toHaveLength(1)
  })

  it('leaves the ledger as it was', async () => {
    // A task file with uncommitted changes: the record is not attempted, and the file stays as it is.
    const dirty = await film()
    const dirtyHead = await dirty.head()
    await writeFile(dirty.file, 'The task, edited.\n')
    const dirtyStatus = await dirty.status()
    const unchanged = await audit(dirty)
    expect((await unchanged.run()).result).toBe('passed')
    expect(unchanged.noticed).toEqual([
      `Backlog: could not record landing audit #41 of ${TASK} in the ledger: The task file has uncommitted changes.`,
    ])
    expect(await readFile(dirty.file, 'utf8')).toBe('The task, edited.\n')
    expect(await dirty.status()).toBe(dirtyStatus)
    expect(dirtyStatus).toBe(`M ${LEDGER_FILE}`)
    expect(await dirty.head()).toBe(dirtyHead)

    // A `pre-commit` hook that fails: the file, the index and HEAD stay as they were.
    const hooked = await film()
    const hook = join(hooked.checkout, '.git', 'hooks', 'pre-commit')
    await writeFile(hook, '#!/bin/sh\nexit 1\n', { mode: 0o755 })
    const hookedHead = await hooked.head()
    const before = await readFile(hooked.file, 'utf8')
    expect((await audit(hooked).then(({ run }) => run())).result).toBe('passed')
    expect(await readFile(hooked.file, 'utf8')).toBe(before)
    expect(await hooked.status()).toBe('')
    expect((await git(hooked.checkout, 'diff', '--cached', '--name-only')).trim()).toBe('')
    expect(await hooked.head()).toBe(hookedHead)
  })

  it('warns when the record fails', async () => {
    const f = await film()
    await writeFile(join(f.checkout, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\nexit 1\n', {
      mode: 0o755,
    })
    const { run, noticed } = await audit(f)

    // The verdict does not change; the host records a warning that names the task and the audit.
    expect(await run()).toEqual({ result: 'passed' })
    expect(noticed).toHaveLength(1)
    expect(noticed[0]).toContain(TASK)
    expect(noticed[0]).toContain('#41')
  })

  it('leaves unrelated changes alone', async () => {
    const f = await film()
    await writeFile(join(f.worktree, 'scratch.txt'), 'scratch\n')

    expect((await audit(f).then(({ run }) => run())).result).toBe('passed')
    expect(await readFile(join(f.worktree, 'scratch.txt'), 'utf8')).toBe('scratch\n')
    expect((await git(f.worktree, 'status', '--porcelain')).trim()).toBe('?? scratch.txt')
  })
})

describe('the refinement review definition', () => {
  it('reports the four kinds of findings in order, with the evidence and documentation piles', async () => {
    const definition = await readFile(join(import.meta.dirname, '../agents/refinement-review.md'), 'utf8')
    expect(definition).toContain('Report four kinds of findings, in this order: Evidence gap, Documentation gap, Gaps and Too much.')
    const order = ['**Evidence gap.**', '**Documentation gap.**', '**Gaps.**', '**Too much.**'].map((kind) =>
      definition.indexOf(kind),
    )
    expect(order.every((at) => at >= 0)).toBe(true)
    expect(order).toEqual(order.toSorted((a, b) => a - b))
    expect(definition).toContain('put it in a pile: `minor` when a sensible implementer can settle it, and `the user`')
    expect(definition).toContain('Put each one in the `the user` pile, because the user agrees to the text of each document.')
  })

  it('asks for a Files list of areas, and flags single tests, fixtures, screenshots and backlog files', async () => {
    const definition = await readFile(join(import.meta.dirname, '../agents/refinement-review.md'), 'utf8')
    expect(definition).toContain('The Files list names areas: a folder or a file')
    expect(definition).toContain(
      'a Files list that names single tests, fixtures, screenshots or files in the task ledger',
    )
  })
})

describe('the landing audit definition', () => {
  it('judges the review criterion itself: it adds the row once, and a user decision cannot waive the review', async () => {
    const definition = await readFile(join(import.meta.dirname, '../agents/landing-audit.md'), 'utf8')
    expect(definition).toContain('## The review criterion')
    expect(definition).toContain(
      'If the task does not list the criterion, add it once, as a row numbered after the task\'s last criterion. If the task lists it, use the task\'s row and add no second row.',
    )
    expect(definition).toContain('Review follow-up, #<same reviewer>, range <reviewed tip>..<new tip>:')
    expect(definition).toContain('A user decision cannot meet the review criterion without the review.')
    expect(definition).toContain('A P3 finding needs no result.')
    expect(definition).toContain('Review: not run, the branch changes no source file.')
  })

  /** The definition, as the audit conversation reads it: its frontmatter, and its instructions. */
  const read = async () => {
    const definition = await readFile(join(import.meta.dirname, '../agents/landing-audit.md'), 'utf8')
    return { definition, front: /^---\r?\n([\s\S]*?)\r?\n---/.exec(definition)?.[1] ?? '' }
  }

  it('gives the audit conversation read, bash and codemode', async () => {
    const { front } = await read()
    expect((parse(front) as { tools?: string[] }).tools).toEqual(['read', 'bash', 'codemode'])
  })

  it('keeps codemode to reads and forbids ultimate.action', async () => {
    const { definition } = await read()
    expect(definition).toContain('Use `codemode` for reads only')
    expect(definition).toContain('Do not call `ultimate.action`')
  })

  it('counts a user decision in the task notes as meeting a criterion, without an override', async () => {
    const { definition } = await read()
    expect(definition).toContain(
      "A criterion is also met when the task notes record the user's decision to land without its evidence",
    )
    expect(definition).toContain('A decision that only the branch states, or only the override reason states, is not a user decision')
    expect(definition).toContain(
      "unless the task notes record the user's decision to land before it is proved",
    )
    expect(definition).toContain('Quote that note in the reason')
    // Neither a user decision nor an override skips the review criterion, wherever it appears; one review finding can
    // still be settled by a user decision.
    expect(definition).toContain(
      'This rule does not apply to the review criterion: the criterion that asks for a recorded code review, whether the task lists it or your instructions add it',
    )
    expect(definition).toContain('A `user decision:` line can still settle one finding of the review')
    expect(definition).toContain('Do not accept an unmet review criterion')
    // The example shows a criterion met by a recorded user decision, quoted, and no override that marks it.
    expect(definition).toContain(
      '"reason": "The task notes hold `user decision: land now, check the deployed host after the landing`."',
    )
    expect(definition).not.toContain('The branch explains it in an override reason')
    expect(definition).not.toContain('The override reason says the check can run only after the landing')
  })

  it('asks for the decision and its rule, and numbers an added criterion after the last one', async () => {
    const { definition } = await read()
    expect(definition).toContain('"decision": "block"')
    expect(definition).toContain(
      '`decision` is `"block"` when an unmet criterion or an extra file is not in `accepted`',
    )
    expect(definition).toContain('When the two disagree, the gate blocks the submit')
    expect(definition).toContain("number it after the task's last criterion")
    expect(definition).toContain('Give each added criterion its own number, in order')
    expect(definition).toContain(
      'An entry in `accepted` counts only when the input gives an override reason',
    )
  })

  it('tells the audit to read the earlier records and when it may reuse a verdict', async () => {
    const { definition } = await read()
    // The reuse condition, the names of the audit and the commit, the reason for a new check, and the fallback.
    expect(definition).toContain('Read the earlier records of the task before you check a criterion')
    expect(definition).toContain(
      "only when neither the commits since that audit's commit nor anything else that audit read changed what the criterion rests on",
    )
    expect(definition).toContain('name the audit and the commit')
    expect(definition).toContain('say why you checked the criterion again')
    expect(definition).toContain(
      'When you cannot recover the earlier text or the commit, check the criterion again',
    )
  })

  it('reads the Files list as areas, and tells the audit what needs no entry', async () => {
    const { definition } = await read()
    // The Files list names areas: a folder entry covers every file under it, new files included.
    expect(definition).toContain('names the areas of the work. An area is a folder or a file')
    expect(definition).toContain('A folder entry covers every file under it, new files included')
    // Three kinds of change need no entry.
    expect(definition).toContain('A test or a test fixture that serves the task is not an extra file')
    expect(definition).toContain('A change under the ledger folder is not an extra file')
    expect(definition).toContain(
      'Documentation that relates to the task is not an extra file. It can be in a doc file, a README or a comment',
    )
    // Any other file outside the areas is extra, and a folder is unchanged only when no file under it changed.
    expect(definition).toContain('Any other changed file outside the areas is an extra file')
    expect(definition).toContain('is in `unchanged` only when no file under it changed')
  })

  it('keeps the approved scope change in the task notes as a way to add a file', async () => {
    const { definition } = await read()
    expect(definition).toContain(
      'When the task notes record an approved scope change that adds a file, that file is not extra.',
    )
  })

  it('tells the audit what a later submit in its own conversation adds', async () => {
    const { definition } = await read()
    // The previous commit of a later input, and the verdicts of the earlier submit that it may keep.
    expect(definition).toContain('A later input names the previous commit as well')
    expect(definition).toContain('Compare the previous commit with the new tip')
    expect(definition).toContain('Check a criterion again when what your earlier verdict rested on changed')
  })
})
