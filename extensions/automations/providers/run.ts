/** Parts the conversation and codemode actions share: the run task's agent definition, settle and result line. */
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { discoverAgents } from '@ultimate/lib/agents.ts'
import type { Run, RunPatch } from '../types.ts'

/** Settle one run in `tx`; a run no longer kept changes nothing. */
export function settle(
  state: { automations: Record<string, { runs: Run[] }> },
  id: string,
  runId: string,
  patch: RunPatch,
) {
  const run = state.automations[id]?.runs.find((item) => item.id === runId)
  if (!run) return
  Object.assign(run, patch)
  if (run.outcome !== 'running') run.finishedAt = Date.now()
}

/** The definition a run starts with, or undefined for a copy of the root agent. */
export async function profileOf(host: ExtensionHost, name: string | undefined) {
  if (!name) return undefined
  const found = (await discoverAgents(host, host.modelRuntime)).definitions.find(
    (definition) => definition.name === name,
  )
  if (!found) throw new Error(`Unknown agent: ${name}`)
  return found
}

/** The first line of `text`, at most 200 characters. */
export function firstLine(text: string) {
  return text.trim().split('\n')[0].slice(0, 200)
}
