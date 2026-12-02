import type { Agent } from '@earendil-works/pi-durable'
import type { ModelRuntime } from '@earendil-works/pi-coding-agent'
import { expect, it } from 'vitest'
import { definitionAgent } from '../lib/agents.ts'
import type { AgentDefinition } from '../lib/agents.ts'

const runtime = {
  getAvailableSnapshot: () => [],
  getModel: () => undefined,
} as unknown as ModelRuntime
const parent = {
  tools: ['read', 'agent_message', 'branch', 'subagent'].map((name) => ({ name })),
  deferred: [],
  extensions: [],
} as unknown as Agent
const offered = (
  fields: Partial<AgentDefinition>,
  options?: Parameters<typeof definitionAgent>[3],
) =>
  definitionAgent(
    { name: 'helper', description: 'Helps', path: 'helper.md', instructions: '', ...fields },
    parent,
    runtime,
    options,
  ).tools as readonly { name: string }[]
const tools = (...args: Parameters<typeof offered>) => offered(...args).map((tool) => tool.name)

it('gives agent_message to a definition that can start a branch or a subagent, or that the caller grants it', () => {
  expect(tools({ tools: ['read'] })).toEqual(['read'])
  expect(tools({ tools: ['read', 'subagent'] })).toEqual(['read', 'agent_message', 'subagent'])
  expect(tools({ tools: ['read', 'branch'] })).toEqual(['read', 'agent_message', 'branch'])
  // The subagent tool grants it to the children it starts.
  expect(tools({ tools: ['read'] }, { grantTools: ['agent_message'] })).toEqual([
    'read',
    'agent_message',
  ])
  // A starting tool the caller removes grants nothing.
  expect(tools({ tools: ['read', 'subagent'] }, { excludeTools: ['subagent'] })).toEqual(['read'])
})

it('removes agent_message that a definition denies, also when it can start a subagent or is granted it', () => {
  expect(
    tools(
      { tools: ['read', 'subagent'], denyTools: ['agent_message'] },
      { grantTools: ['agent_message'] },
    ),
  ).toEqual(['read', 'subagent'])
  expect(tools({ denyTools: ['agent_message'] })).toEqual(['read', 'branch', 'subagent'])
})
