/** Read the Backlog task board, milestone progress and task details, and write the ledger through the CLI. Browser-safe. */
import { actionRef, docRef } from '@ultimate/shared/extension-api.ts'

export type TaskSummary = {
  id: string
  title: string
  status: string
  /** The ledger's word for the kind of work, such as `bug`; null when the task has no type. */
  type: string | null
  priority: string | null
  labels: string[]
  milestone: string | null
  acceptanceCriteriaCompleted: number
  acceptanceCriteriaCount: number
}

export type ChecklistItem = { index: number; text: string; checked: boolean }

/** One comment of a task, as the Backlog CLI returns it: the record of a landing audit is one of these. */
export type TaskComment = {
  /** The comment's place in the task's comment list, counting from 1. */
  index: number
  /** The comment's text, as it was written. */
  body: string
  /** Who wrote it, such as `landing-audit`. */
  author: string
  /** When it was written, in ISO 8601. */
  createdAt: string
}

export type TaskDetail = TaskSummary & {
  description: string | null
  acceptanceCriteria: ChecklistItem[]
  definitionOfDone: ChecklistItem[]
  implementationPlan: string | null
  implementationNotes: string | null
  comments: TaskComment[]
  finalSummary: string | null
  dependencies: string[]
  /** Each subtask as the Backlog CLI returns it: its ID and its title. */
  subtasks: { id: string; title: string }[]
}

/**
 * What a task's place in the ledger adds to its summary. The board read has every task at once, so it counts both
 * relations; a read of one task knows its own lists but not the status of the tasks it waits on.
 */
export type TaskRelations = {
  /** The board tasks that name this task as their parent. */
  subtasks: number
  dependencies: number
  /** The dependencies whose task holds the ledger's last configured status. */
  dependenciesDone: number
}

export type BoardTask = TaskSummary & {
  relations: TaskRelations
  /** The creation date the ledger list prints for the task, in ISO 8601. */
  createdAt: string
  /** The last change date the ledger list prints for the task, in ISO 8601; null until the task's first change. */
  updatedAt: string | null
}

export type Milestone = { id: string; title: string; done: number; total: number }

/**
 * The three statuses of the branch workflow, from the `backlog.workflow` setting: a branch on a task in `refine` refines
 * it, a branch on a task in `implement` does it and moves it to `inProgress`, and the landing audit needs `inProgress`.
 */
export type Workflow = { refine: string; implement: string; inProgress: string }

export type Board = {
  revision: string
  statuses: string[]
  /** The types the ledger configures, in its order, for the New task dialog. */
  types: string[]
  tasks: BoardTask[]
  milestones: Milestone[]
  workflow: Workflow
}

export type ReadError = { state: 'missing-ledger' | 'missing-cli' | 'failed'; message: string }
export type ReadResult<T> = { state: 'ready'; data: T } | ReadError

/** Where the ledger is, and the checkout a write is committed in. */
export type LedgerLocation = {
  /** The ledger folder that is read and written: the main checkout's copy of it. */
  ledger: string
  /** The checkout that holds it; null when git knows no checkout that holds the ledger. */
  checkout: string | null
  /** The branch of that checkout; null on a detached HEAD or without a known checkout. */
  branch: string | null
}

/** What a write recorded, and where: the surface reports the subject it returns, never one it builds itself. */
export type WriteResult = {
  /** The commit subject, and so what the write recorded. */
  subject: string
  /** The ledger folder that was written: the main checkout's copy of it. */
  ledger: string
  checkout: string
  branch: string
  /** The commit the write made; null when the ledger had nothing new to commit. */
  commit: string | null
  /** The ID of the task a create made, when the CLI reported one. */
  task?: string
}

/** A task to start from the board: the title is required, the rest the CLI takes as options. */
export type NewTask = {
  title: string
  description?: string
  type?: string
  status?: string
  milestone?: string
}

/** The task to archive, by ID: archiving keeps the task's record and links in the ledger. */
export type ArchiveTask = { id: string }

/** The milestone to start from the board. */
export type NewMilestone = { title: string }

/** A task field the board edits: its status, or its milestone where `null` clears the milestone. */
export type EditTask = { id: string; status?: string; milestone?: string | null }

/** The milestone to remove, by ID or title. Its tasks keep the milestone value they have. */
export type RemovedMilestone = { milestone: string }

/** One finding of a landing audit that passed: a finding that does not block, or one the audit accepted. */
export type AuditFinding = {
  /** What the finding is about, such as `Criterion 3` or `extensions/my-app/server.ts`. */
  subject: string
  /** What the audit found. */
  reason: string
  /** Why the audit accepted a blocking finding, from the override reason; absent for a finding that never blocks. */
  accepted?: string
  /** How the branch fixes a finding that blocks; absent for a finding that passes. */
  fix?: string
}

/** The findings of a landing audit that passed with findings, for the landing cards of that submission. */
export type AuditReport = {
  task: string
  /** The audit conversation. */
  audit: number
  findings: AuditFinding[]
}

/** The evidence a passed submission keeps until its landing can close the task. */
export type ClosingAudit = {
  task: string
  ledger: string
  summary?: string
  criteria: { index: number; text: string; met: boolean; accepted?: string }[]
}

/**
 * The reports of the landing audits that passed with findings, on the submitting conversation, by the entry the
 * submit was made at (`sourceEntry` of the landing): every card of that submission shows them.
 */
export const AuditReportsDoc = docRef<Record<string, AuditReport>>('backlog.audit-reports')

/** Return the current board or a reason why the ledger is not available. */
export const BoardAction = actionRef<null, ReadResult<Board>>('backlog', 'board')
/** Return details for a task ID or a reason why the task is not available. */
export const TaskAction = actionRef<string, ReadResult<TaskDetail>>('backlog', 'task')
/** Return where the ledger is and which branch a write lands on. */
export const LocationAction = actionRef<null, LedgerLocation>('backlog', 'location')
/** Start a task in the ledger, and return what the write committed. */
export const CreateTaskAction = actionRef<NewTask, WriteResult>('backlog', 'createTask')
/** Archive a task: it leaves the board, keeps its ID and links, and the CLI can restore it. */
export const ArchiveTaskAction = actionRef<ArchiveTask, WriteResult>('backlog', 'archiveTask')
/** Change a task's status or milestone, and return what the write committed. */
export const EditTaskAction = actionRef<EditTask, WriteResult>('backlog', 'editTask')
/** Start a milestone in the ledger, and return what the write committed. */
export const AddMilestoneAction = actionRef<NewMilestone, WriteResult>('backlog', 'addMilestone')
/** Remove a milestone. Its tasks stay and keep the milestone value they have. */
export const RemoveMilestoneAction = actionRef<RemovedMilestone, WriteResult>('backlog', 'removeMilestone')
