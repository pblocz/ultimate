/** Read the Backlog task board, milestone progress and task details, and write the ledger through the CLI. Browser-safe. */
import { actionRef } from '@ultimate/shared/extension-api.ts'

export type TaskSummary = {
  id: string
  title: string
  status: string
  priority: string | null
  labels: string[]
  milestone: string | null
  acceptanceCriteriaCompleted: number
  acceptanceCriteriaCount: number
}

export type ChecklistItem = { index: number; text: string; checked: boolean }

export type TaskDetail = TaskSummary & {
  description: string | null
  acceptanceCriteria: ChecklistItem[]
  definitionOfDone: ChecklistItem[]
  implementationPlan: string | null
  implementationNotes: string | null
  comments: string[]
  finalSummary: string | null
  dependencies: string[]
  subtasks: string[]
}

export type Milestone = { id: string; title: string; done: number; total: number }

export type Board = {
  revision: string
  statuses: string[]
  tasks: TaskSummary[]
  milestones: Milestone[]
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
  status?: string
  milestone?: string
}

/** The task to archive, by ID: archiving keeps the task's record and links in the ledger. */
export type ArchiveTask = { id: string }

/** The milestone to start from the board. */
export type NewMilestone = { title: string }

/** The milestone to remove, by ID or title. Its tasks keep the milestone value they have. */
export type RemovedMilestone = { milestone: string }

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
/** Start a milestone in the ledger, and return what the write committed. */
export const AddMilestoneAction = actionRef<NewMilestone, WriteResult>('backlog', 'addMilestone')
/** Remove a milestone. Its tasks stay and keep the milestone value they have. */
export const RemoveMilestoneAction = actionRef<RemovedMilestone, WriteResult>('backlog', 'removeMilestone')
