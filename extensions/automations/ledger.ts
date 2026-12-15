/** The automation ledger and the one write that settles a run whose work ended outside its fire. */
import { defineDoc } from '@earendil-works/pi-durable'
import { BACKGROUND_CONTEXT } from '@earendil-works/chord/context'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import type { Automation, RunPatch } from './types.ts'

export type Ledger = { next: number; nextRun: number; automations: Record<string, Automation> }
/**
 * Every automation with the fires it made, on the session. A record of an older shape stays as it is: nothing arms it,
 * nothing shows it, and `server.ts` names it in a notice once.
 */
export const Automations = defineDoc<Ledger>({
  kind: 'ultimate.automations',
  checkpointWhen: () => false,
  version: 4,
  scope: 'session',
  initial: () => ({ next: 1, nextRun: 0, automations: {} }),
  // An older store keeps its records as they are: `usable` skips them and the server names them in one notice.
  migrate: (value) => ({
    next: typeof value.next === 'number' ? value.next : 1,
    nextRun: typeof value.nextRun === 'number' ? value.nextRun : 0,
    automations: (value.automations ?? {}) as Ledger['automations'],
  }),
})

/** Whether a stored record has the shape this extension reads: older records are left alone. */
export function usable(value: unknown): value is Automation {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<Automation>
  return (
    typeof record.id === 'string' &&
    typeof record.name === 'string' &&
    !!record.trigger &&
    typeof record.trigger.kind === 'string' &&
    !!record.action &&
    typeof record.action.kind === 'string' &&
    (!record.condition || typeof record.condition.kind === 'string') &&
    Array.isArray(record.runs)
  )
}

/** Apply `patch` to one run of `automationId`; a run keeps its first end result, and one no longer kept changes nothing. */
export async function settleRun(
  host: ExtensionHost,
  automationId: string,
  runId: string,
  patch: RunPatch,
) {
  await host.harness().commit(async (tx) => {
    const record = (await tx.doc(Automations)).automations[automationId]
    const run = record?.runs?.find((item) => item.id === runId)
    if (!run || run.outcome !== 'running') return
    Object.assign(run, patch)
    if (run.outcome !== 'running') run.finishedAt = Date.now()
  }, BACKGROUND_CONTEXT)
}
