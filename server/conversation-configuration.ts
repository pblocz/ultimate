/** Apply the existing agent definition mechanism to ordinary conversations, without creating a resident or child. */
import { configure } from '@earendil-works/pi-durable'
import type { Agent, ConversationId, Tx } from '@earendil-works/pi-durable'
import { discoverAgents, definitionAgent, definitionFamily } from '../lib/agents.ts'
import type { AgentRoots } from '../lib/agents.ts'
import { Family, Profile } from '../shared/conversation-configuration.ts'
import { ChannelError } from '../shared/channel-host.ts'
import type { PersonaApplicationService } from '../shared/persona-application.ts'
import type { PreparedHost } from './harness.ts'

type DefinitionHost = AgentRoots & Pick<PreparedHost, 'modelRuntime'>

/** The core's default persona of a new ordinary chat, shipped next to `scout.md`. */
const DEFAULT_CHAT_DEFINITION = 'assistant'

/** Existing optional conversation operations, resolved from the extension host for each public mutation. */
export type ConfigurationServices = {
  persona?: PersonaApplicationService
  summaries?: (tx: Tx, id: ConversationId, enabled: boolean) => Promise<void>
}

/** Resolve before the mutation transaction, using the same discovery, overlays, and model overrides as child agents. */
export async function prepareDefinition(
  host: DefinitionHost,
  base: Agent,
  name: string | null,
  overrides: Parameters<typeof definitionAgent>[3] = {},
  /** Keep `base`'s model, thinking level and preset when the definition names none of them (a persona change). */
  keepSelection = false,
) {
  if (name !== null && (typeof name !== 'string' || !name.trim()))
    throw new ChannelError('invalid_input', 'Expected definition name')
  const discovered = name === null ? undefined : await discoverAgents(host, host.modelRuntime)
  const definition = discovered?.definitions.find((candidate) => candidate.name === name)
  if (name !== null && !definition)
    throw new ChannelError('invalid_input', `Unknown agent definition: ${name}`)
  return preparedFrom(host, base, definition, overrides, keepSelection)
}

/**
 * Prepare `assistant` for a new chat whose create request names no `definition`. When discovery finds no `assistant`
 * definition, the chat starts with no persona (undefined), so a missing default never fails a create.
 */
export async function prepareDefaultDefinition(host: DefinitionHost, base: Agent) {
  const { definitions } = await discoverAgents(host, host.modelRuntime)
  const definition = definitions.find((candidate) => candidate.name === DEFAULT_CHAT_DEFINITION)
  if (!definition) return undefined
  return preparedFrom(host, base, definition)
}

function preparedFrom(
  host: DefinitionHost,
  base: Agent,
  definition: Awaited<ReturnType<typeof discoverAgents>>['definitions'][number] | undefined,
  overrides: Parameters<typeof definitionAgent>[3] = {},
  keepSelection = false,
) {
  // A definition without a model, family or thinking level configures no model, so the current selection stays.
  const keep = keepSelection && !definition?.model && !definition?.family && !definition?.thinking
  const change = definitionAgent(
    definition,
    base,
    host.modelRuntime,
    keep
      ? { ...overrides, ...(base.model && { model: base.model }), thinking: base.thinkingLevel }
      : overrides,
  )
  return {
    definition,
    change,
    // Undefined leaves the recorded preset as it is.
    family: keep ? undefined : overrides.model ? null : definitionFamily(definition, change),
    requirement: definition?.isolate,
  }
}

/** Persist selection and effective fields together. Optional workspace/summary effects use their existing services. */
export async function applyDefinition(
  tx: Tx,
  id: ConversationId,
  prepared: Awaited<ReturnType<typeof prepareDefinition>>,
) {
  await configure(tx, id, prepared.change)
  const profile = await tx.doc(Profile, id)
  if (prepared.definition) profile.definition = prepared.definition.name
  else delete profile.definition
  delete profile.adhoc
  if (prepared.family !== undefined) (await tx.doc(Family, id)).name = prepared.family
}
