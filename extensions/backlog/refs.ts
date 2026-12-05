/** Read the Backlog task board, milestone progress, and task details. Browser-safe. */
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

/** Return the current board or a reason why the ledger is not available. */
export const BoardAction = actionRef<null, ReadResult<Board>>('backlog', 'board')
/** Return details for a task ID or a reason why the task is not available. */
export const TaskAction = actionRef<string, ReadResult<TaskDetail>>('backlog', 'task')
/** Return where the ledger is and which branch a write lands on. */
export const LocationAction = actionRef<null, LedgerLocation>('backlog', 'location')
