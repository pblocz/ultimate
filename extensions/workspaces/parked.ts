/** A submit call's durable receipt and the result it waits for. */
import { defineDoc, defineSignal } from '@earendil-works/pi-durable'
import type { TaskId, ToolPark } from '@earendil-works/pi-durable'
import { bool, obj, opt, str } from '@earendil-works/pi-schema'
import type { SubmitResult } from './types.ts'

export type SubmitWait = { task: TaskId; key: string; until: number }
export type SubmitPark = { wait: SubmitWait; submitted: SubmitResult }
export const Submitted = defineDoc<{ park?: SubmitPark }>({
  kind: 'workspaces.submitted-call',
  version: 1,
  scope: 'task',
  checkpointWhen: () => false,
  initial: () => ({}),
})
export const LandingResult = defineSignal({
  name: 'workspaces.landing-result',
  version: 1,
  schema: obj({ text: str(), sha: opt(str()), concluded: opt(bool()) }),
})
export const parked = (checkpoint: SubmitPark): ToolPark => ({
  sleep: {
    checkpoint,
    signals: [LandingResult.key(checkpoint.wait.key)],
    until: checkpoint.wait.until,
  },
})
