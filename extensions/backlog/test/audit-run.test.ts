/**
 * The audit conversation of a branch, driven in-process: the root's audit records held in memory, a scripted subagents
 * service, and the gate for real. Two submits of one branch reach one conversation, and each input names the commit
 * that the conversation's last verdict covered.
 */
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { ConversationId } from '@earendil-works/pi-durable'
import { SubagentsApi } from '@ultimate/ext/subagents/api.ts'
import type { LandingGateContext } from '@ultimate/ext/workspaces/api.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { apis, temp } from '@ultimate/test/helpers.ts'
import type { exec } from '@ultimate/lib/exec.ts'
import { expect, it, vi } from 'vitest'
import { auditGate, auditRun } from '../audit.ts'
import type { AuditSources } from '../audit.ts'
import type { TaskDetail } from '../refs.ts'
import { auditCovered } from '../server.ts'

vi.mock('@ultimate/lib/exec.ts', async (original) => ({
  ...(await original<typeof import('@ultimate/lib/exec.ts')>()),
  // The gate checks the worktree for uncommitted changes before it audits. The fixture has no worktree, so every
  // `git diff` is empty and the check passes.
  exec: vi.fn<typeof exec>(async () => ({ stdout: '', stderr: '' })),
}))

const WORKFLOW = { refine: 'To refine', implement: 'To implement', inProgress: 'In progress' }

/** The task the gate audits: in progress, with two criteria that the answer has to cover. */
const TASK: TaskDetail & { archived: boolean } = {
  id: 'WORK-1',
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
  archived: false,
}

/** The answer of an audit that passes: one row for each criterion of `TASK`, in one fenced JSON block. */
const PASS = [
  'Findings of the audit.',
  '',
  '```json',
  JSON.stringify({
    decision: 'pass',
    summary: 'The export works.',
    evidence: [
      { criterion: 1, met: true, reason: 'The commit message shows check 1.' },
      { criterion: 2, met: true, reason: 'The commit message shows check 2.' },
    ],
    scope: { extra: [], unchanged: [] },
    accepted: [],
  }),
  '```',
].join('\n')

/** The line of `content` that starts with `key`, without its key and its `: `. */
const line = (content: string, key: string) =>
  content.split('\n').find((text) => text.startsWith(`${key}: `))

type StoredRecord = { conversation: ConversationId; commit?: string }

/**
 * A host with the root's audit records in memory, one conversation per defined audit, and the branch worktree replaced
 * by a directory. The gate runs as it does in the lander, so the input of each submit is the one it would send.
 */
async function fixture() {
  const root = await temp()
  const project = join(root, 'project')
  const home = join(root, 'home')
  await mkdir(project, { recursive: true })
  await mkdir(home, { recursive: true })
  /** The root's audit records, as the stored document holds them. */
  const records: Record<string, StoredRecord> = {}
  /** The input each audit conversation took, in the order the gate sent them. */
  const inputs: { audit: ConversationId; content: string }[] = []
  /** The audit conversations that the gate created, and the ones that it stopped. */
  const created: number[] = []
  const stopped: number[] = []
  /** How many times a write opened the root's audit records. */
  let writes = 0
  let answer = PASS
  let task = 500
  let audit = 900
  /** Whether the next read of the document misses, as a read before another run commits does. */
  let stale = false
  const harness = {
    snapshot: async () => {
      const missed = stale
      stale = false
      // An empty document is one that no run has written, which the harness reports as absent.
      return missed || !Object.keys(records).length ? undefined : records
    },
    conversation: async (id: ConversationId) => ({
      agent: async () => ({}),
      submit: async ({ content }: { content: string }) => {
        inputs.push({ audit: id, content })
        return { wait: async () => ({ status: 'done', type: 'input', answer: 1 }) }
      },
      abort: async () => {
        stopped.push(id)
      },
    }),
    commit: async (work: (tx: unknown) => Promise<unknown>) =>
      work({
        doc: async () => {
          writes++
          return records
        },
        createTask: async () => ++task,
        entry: async () => ({
          model: [{ role: 'assistant', content: [{ type: 'text', text: answer }] }],
        }),
      }),
  }
  const provided = new Map<string, unknown>()
  const host = {
    ...apis(provided),
    harness: () => harness,
    notice: () => {},
    modelRuntime: { getAvailableSnapshot: () => [] },
    settings: {
      getDefaultProvider: () => undefined,
      getDefaultModel: () => undefined,
      getDefaultThinkingLevel: () => 'off',
    },
    ultimateRoot: join(root, 'ultimate'),
    projectRoot: project,
    userHome: home,
    agentFolders: () => [join(import.meta.dirname, '../agents')],
  } as unknown as ExtensionHost
  // A child of the branch that is also the audit's owner: the gate creates one task per audit conversation.
  provided.set(SubagentsApi.name, {
    createChild: async () => {
      created.push(++audit)
      return { id: audit }
    },
  })

  /** Run the gate as the lander does for `branch`, submitting commit `tip`. */
  const gate = async (
    branch: number,
    tip: string,
    submissionId: string,
    signal = new AbortController().signal,
  ) => {
    const sources: AuditSources = {
      link: async () => ({ id: TASK.id, kind: 'implementation' }),
      task: async () => ({ root: project, task: { ...TASK } }),
      workflow: async () => WORKFLOW,
      workspace: async () => project,
      audit: auditRun(host),
      covered: auditCovered(host),
      record: async () => {},
      findings: async () => {},
      keep: async () => {},
    }
    const context: LandingGateContext = {
      submissionId,
      conversationId: branch,
      sourceEntry: 1,
      source: project,
      target: 'main',
      tip,
      divergence: 'None',
      signal,
    }
    return auditGate(host, sources)(context)
  }
  return {
    gate,
    records,
    inputs,
    created,
    stopped,
    /** How many writes opened the root's audit records. */
    writes: () => writes,
    /** What the next audit answers. */
    answer: (text: string) => {
      answer = text
    },
    /** Make the next read of the document miss, as a read before another run commits misses. */
    stale: () => {
      stale = true
    },
  }
}

it('sends a second submit of a branch to the conversation of the first', async () => {
  const f = await fixture()

  expect(await f.gate(5, 'aaaaaaa1', 's1')).toEqual({ result: 'passed' })
  const first = f.writes()
  expect(await f.gate(5, 'bbbbbbb2', 's2')).toEqual({ result: 'passed' })

  // One audit conversation, which took both inputs, and one child for the branch whose audit it is.
  expect(f.inputs.map(({ audit }) => audit)).toEqual([901, 901])
  expect(f.created).toEqual([901])
  // The later submit opens the record once, to keep the commit that its verdict covered. It does not open it again to
  // look for a conversation to start.
  expect(f.writes() - first).toBe(1)
})

it('uses the conversation that another run committed while this one read', async () => {
  const f = await fixture()
  await f.gate(5, 'aaaaaaa1', 's1')
  // This run reads the document before the earlier run commits it, and finds the record inside its own write.
  f.stale()

  expect(await f.gate(5, 'bbbbbbb2', 's2')).toEqual({ result: 'passed' })

  expect(f.inputs.map(({ audit }) => audit)).toEqual([901, 901])
  expect(f.created).toEqual([901])
})

it('starts an audit conversation for each branch', async () => {
  const f = await fixture()

  expect(await f.gate(5, 'aaaaaaa1', 's1')).toEqual({ result: 'passed' })
  expect(await f.gate(6, 'bbbbbbb2', 's2')).toEqual({ result: 'passed' })

  expect(f.inputs.map(({ audit }) => audit)).toEqual([901, 902])
})

it('ignores a record that the version before this one stored by submission', async () => {
  const f = await fixture()
  // That version keyed the document by submission: the record stays, holds no branch, and does not stop the gate.
  f.records.s1 = { conversation: 800 as ConversationId }

  expect(await f.gate(5, 'aaaaaaa1', 's1')).toEqual({ result: 'passed' })

  expect(f.inputs.map(({ audit }) => audit)).toEqual([901])
})

it('names in a later input the commit that the conversation last covered', async () => {
  const f = await fixture()

  await f.gate(5, 'aaaaaaa1', 's1')
  await f.gate(5, 'bbbbbbb2', 's2')

  expect(line(f.inputs[0].content, 'Previous commit')).toBe('Previous commit: none')
  expect(line(f.inputs[1].content, 'Previous commit')).toBe('Previous commit: "aaaaaaa"')
})

it('keeps the covered commit when the answer gives no verdict', async () => {
  const f = await fixture()
  await f.gate(5, 'aaaaaaa1', 's1')

  f.answer('All criteria are met.')
  await expect(f.gate(5, 'bbbbbbb2', 's2')).rejects.toThrow('The audit answer has no fenced JSON block')

  // The answer gave no verdict, so the conversation still covers the commit of its last verdict.
  expect(f.records['5']).toEqual({ conversation: 901, commit: 'aaaaaaa' })
  f.answer(PASS)
  await f.gate(5, 'ccccccc3', 's3')
  expect(line(f.inputs[2].content, 'Previous commit')).toBe('Previous commit: "aaaaaaa"')
})

it('stops the audit conversation only when the gate ends its run', async () => {
  const f = await fixture()
  // An answer with no text is a technical error. A live signal is no reason to stop the conversation.
  f.answer('')
  await expect(f.gate(5, 'aaaaaaa1', 's1')).rejects.toThrow('ended without an answer')
  expect(f.stopped).toEqual([])

  // At the gate's deadline the run stops its conversation.
  const deadline = new AbortController()
  deadline.abort()
  await expect(f.gate(5, 'bbbbbbb2', 's2', deadline.signal)).rejects.toThrow(
    'ended without an answer',
  )
  expect(f.stopped).toEqual([901])
})
