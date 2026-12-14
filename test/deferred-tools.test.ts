import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Agent } from '@earendil-works/pi-durable'
import { ModelRuntime } from '@earendil-works/pi-coding-agent'
import type { ModelRuntime as Runtime } from '@earendil-works/pi-coding-agent'
import { afterEach, expect, it } from 'vitest'
import { definitionAgent, discoverAgents, parseDefinition, parseOverlay } from '../lib/agents.ts'
import type { AgentDefinition } from '../lib/agents.ts'
import { removeTemp, temp } from './helpers.ts'

const runtime = {
  getAvailableSnapshot: () => [],
  getModel: () => undefined,
} as unknown as Runtime
// The root's tools, and the deferred ones an extension registers: only a definition that names one loads it.
const parent = {
  tools: ['read', 'edit', 'agent_message', 'subagent', 'workspace'].map((name) => ({ name })),
  deferred: ['branch', 'compact', 'remember', 'conclude'].map((name) => ({
    name,
    deferred: true,
  })),
  extensions: [],
} as unknown as Agent

const change = (fields: Partial<AgentDefinition>) =>
  definitionAgent(
    { name: 'helper', description: 'Helps', path: 'helper.md', instructions: '', ...fields },
    parent,
    runtime,
  )
const names = (tools: readonly { name: string }[]) => tools.map((tool) => tool.name)
/** The tools a request offers the model. */
const offered = (fields: Partial<AgentDefinition>) =>
  names(change(fields).tools as readonly { name: string }[])
/** The deferred tools loaded for the conversation, from the filter's `add` list. */
const loaded = (fields: Partial<AgentDefinition>) => {
  const filter = change(fields).modelTools
  return names(filter && 'add' in filter ? (filter.add ?? []) : [])
}

it('offers every inherited tool and loads only the deferred tools a definition without a tools list names', () => {
  const fields = { deferredTools: ['branch'], denyTools: ['conclude', 'subagent', 'workspace'] }
  expect(offered(fields)).toEqual([
    'read',
    'edit',
    'agent_message',
    'branch',
    'compact',
    'remember',
  ])
  expect(loaded(fields)).toEqual(['branch'])
  // Without the field no deferred tool loads, though every one is offered.
  expect(loaded({})).toEqual([])
  expect(offered({})).toEqual([
    'read',
    'edit',
    'agent_message',
    'subagent',
    'workspace',
    'branch',
    'compact',
    'remember',
    'conclude',
  ])
})

it('offers and loads a named deferred tool with a tools list, as listing it there does', () => {
  const named = { tools: ['read'], deferredTools: ['remember'] }
  expect(offered(named)).toEqual(['read', 'remember'])
  expect(loaded(named)).toEqual(['remember'])
  // The same tool named in the list behaves the same way, grant included.
  expect(offered({ tools: ['read', 'branch'] })).toEqual(['read', 'agent_message', 'branch'])
  expect(loaded({ tools: ['read', 'branch'] })).toEqual(['branch'])
})

const directories: string[] = []
afterEach(async () => {
  for (const path of directories.splice(0)) await removeTemp(path)
})

/** A definition in `agents/` and a user overlay over it, discovered as the running app reads them. */
async function discover(base: string, overlay: string) {
  const root = await temp('ultimate-deferred-')
  directories.push(root)
  const userHome = join(root, 'user')
  await mkdir(join(root, 'agents'))
  await mkdir(join(userHome, '.ultimate/agents'), { recursive: true })
  await writeFile(
    join(root, 'agents/helper.md'),
    `---\nname: helper\ndescription: Helps\n${base}\n---\nHelp.\n`,
  )
  await writeFile(
    join(userHome, '.ultimate/agents/helper.md'),
    `---\nname: helper\naddTools: []\n${overlay}\n---\n`,
  )
  return discoverAgents(
    { ultimateRoot: root, projectRoot: root, userHome, agentFolders: () => [] },
    await ModelRuntime.create(),
  )
}

it('adds an overlay deferred tool to the base list', async () => {
  const found = await discover('deferredTools: [branch]', 'deferredTools: [remember, branch]')
  expect(found.errors).toEqual([])
  expect(found.definitions).toMatchObject([
    { name: 'helper', deferredTools: ['branch', 'remember'] },
  ])
  // A base that names none keeps only what the overlay adds.
  const added = await discover('', 'deferredTools: [remember]')
  expect(added.definitions).toMatchObject([{ name: 'helper', deferredTools: ['remember'] }])
  // A base with a tools list keeps it, and the overlay's names join the deferred list all the same.
  const listed = await discover(
    'tools: [read]\ndeferredTools: [branch]',
    'deferredTools: [compact]',
  )
  expect(listed.definitions).toMatchObject([
    { name: 'helper', tools: ['read'], deferredTools: ['branch', 'compact'] },
  ])
})

it('refuses a deferredTools value that is not a list of names', async () => {
  const modelRuntime = await ModelRuntime.create()
  const definition = (fields: string) =>
    `---\nname: helper\ndescription: Helps\n${fields}\n---\nHelp.\n`
  for (const value of ['remember', '[remember, 1]', 'null', '{remember: true}'])
    expect(() => parseDefinition(definition(`deferredTools: ${value}`), 'helper.md')).toThrow(
      'deferredTools must be a list of tool names',
    )
  expect(
    parseDefinition(definition('deferredTools: [remember]'), 'helper.md').deferredTools,
  ).toEqual(['remember'])
  for (const value of ['remember', '{remember: true}'])
    expect(() =>
      parseOverlay(definition(`addTools: []\ndeferredTools: ${value}`), 'overlay.md', modelRuntime),
    ).toThrow('deferredTools must be a list of tool names')
})
