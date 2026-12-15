/** The `board.route` drain. */
import { defineTask } from '@earendil-works/pi-durable'
import type { GenerationResult, SubmissionId, TaskId } from '@earendil-works/pi-durable'

// Drain tasks left by the old routing, as required by explicit-branch-messages-v3.
// Remove this task when no live state has a pending board.route task.
export function route() {
  const terminal = { status: 'terminal', outcome: { status: 'completed', result: null } } as const
  return defineTask<
    {
      generation: TaskId<GenerationResult>
      inputs: SubmissionId[]
      by: number
      /** The starter's own run: route its answer down to the branch it answers. */
      down?: boolean
    },
    { phase: 'observe' },
    null
  >({
    name: 'board.route',
    version: 1,
    initial: () => ({ phase: 'observe' }),
    phases: {
      observe: (_task, runtime, ctx) => runtime.commit(() => terminal, ctx),
    },
    abort: (_task, runtime, ctx) =>
      runtime.commit(() => ({ status: 'terminal', outcome: { status: 'aborted' } }), ctx),
  })
}
