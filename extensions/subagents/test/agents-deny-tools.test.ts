// Load the faux provider's token-pacing mock before server modules.
import { fauxProvider } from '@earendil-works/pi-ai/providers/faux'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { ModelRuntime } from '@earendil-works/pi-coding-agent'
import { CodingTools } from '@earendil-works/pi-durable/tools'
import { afterEach, expect, it } from 'vitest'
import { discoverAgents, parseDefinition, parseOverlay } from '@ultimate/lib/agents.ts'
import { prepareHarness } from '@ultimate/server/harness.ts'
import type { OpenHost } from '@ultimate/server/harness.ts'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { context } from '@ultimate/server/harness.ts'
import { emit } from '@ultimate/server/events.ts'
import { Metadata } from '@ultimate/server/metadata.ts'
import { idleNeed, removeTemp, temp } from '@ultimate/test/helpers.ts'
import instance from '@ultimate/ext/instance/server.ts'
import subagents from '../server.ts'
import { Subagents } from '../api.ts'

const definition = (fields: string) =>
  `---\nname: restricted\ndescription: Restricted helper\n${fields}\n---\nDo the assigned work.\n`

const opened: OpenHost[] = []
const directories: string[] = []
afterEach(async () => {
  for (const host of opened.splice(0)) await host.close()
  for (const path of directories.splice(0)) await removeTemp(path)
})

it('parses denyTools as a string list without validating names', async () => {
  const modelRuntime = await ModelRuntime.create()
  expect(
    parseDefinition(definition('denyTools: [instance, unknown-tool]'), 'agent.md'),
  ).toMatchObject({
    denyTools: ['instance', 'unknown-tool'],
  })
  expect(parseDefinition(definition('denyTools: []'), 'agent.md').denyTools).toEqual([])
  for (const value of ['instance', '[instance, 1]', 'null', '{instance: true}']) {
    expect(() => parseDefinition(definition(`denyTools: ${value}`), 'agent.md')).toThrow(
      'denyTools must be a list of tool names',
    )
    expect(() =>
      parseOverlay(definition(`addTools: []\ndenyTools: ${value}`), 'overlay.md', modelRuntime),
    ).toThrow('denyTools must be a list of tool names')
  }
})

it('adds overlay denials to the base list, preserving it through an empty overlay', async () => {
  const root = await temp('ultimate-deny-overlay-')
  const userHome = join(root, 'user')
  await mkdir(join(root, 'agents'))
  await mkdir(join(userHome, '.ultimate/agents'), { recursive: true })
  await writeFile(join(root, 'agents/restricted.md'), definition('denyTools: [instance]'))
  await writeFile(
    join(userHome, '.ultimate/agents/01-deny.md'),
    definition('addTools: []\ndenyTools: [instance, unknown-tool]'),
  )
  await writeFile(
    join(userHome, '.ultimate/agents/02-empty.md'),
    definition('addTools: []\ndenyTools: []'),
  )
  const discovered = await discoverAgents(
    { ultimateRoot: root, projectRoot: root, userHome, agentFolders: () => [] },
    await ModelRuntime.create(),
  )
  expect(discovered.errors).toEqual([])
  expect(discovered.definitions).toMatchObject([
    { name: 'restricted', denyTools: ['instance', 'unknown-tool'] },
  ])
})

it('replaces the definition skill list with the overlay list, including an empty list', async () => {
  const root = await temp('ultimate-skills-overlay-')
  const userHome = join(root, 'user')
  const overlay = join(userHome, '.ultimate/agents/restricted.md')
  await mkdir(join(root, 'agents'))
  await mkdir(join(overlay, '..'), { recursive: true })
  await writeFile(join(root, 'agents/restricted.md'), definition('skills: [first, second]'))
  const runtime = await ModelRuntime.create()
  for (const [value, expected] of [
    ['[third]', ['third']],
    ['[]', []],
  ] as const) {
    await writeFile(overlay, definition(`addTools: []\nskills: ${value}`))
    const found = await discoverAgents(
      { ultimateRoot: root, projectRoot: root, userHome, agentFolders: () => [] },
      runtime,
    )
    expect(found.errors).toEqual([])
    expect(found.definitions).toMatchObject([{ name: 'restricted', skills: expected }])
  }
})

/** The subagents extension over one project, with the tools a parent and its children choose from. */
async function fixture() {
  const path = await temp('ultimate-deny-child-')
  directories.push(path)
  const root = join(path, 'root')
  const home = join(path, 'home')
  await mkdir(join(home, '.ultimate/agents'), { recursive: true })
  await mkdir(join(root, '.ultimate'), { recursive: true })
  // Children choose their tools from the definition alone, or from the list it names.
  for (const name of ['inherited', 'explicit'])
    await writeFile(
      join(home, `.ultimate/agents/${name}.md`),
      definition(
        `denyTools: [instance, unknown-tool]${name === 'explicit' ? '\ntools: [read, instance]' : ''}`,
      ).replace('name: restricted', `name: ${name}`),
    )
  await writeFile(
    join(root, '.ultimate/settings.json'),
    JSON.stringify({ summaryModel: 'unavailable/test' }),
  )
  const prepared = await prepareHarness({
    ultimateRoot: root,
    projectRoot: root,
    userHome: home,
    home: join(home, 'state'),
    faux: fauxProvider(),
  })
  prepared.registry.install(CodingTools)
  const onOpen: (() => Promise<void>)[] = []
  const onClose: (() => Promise<void>)[] = []
  let open: OpenHost | undefined
  const host = {
    ...prepared,
    projectSettings: async () => ({}),
    agentFolders: () => [],
    harness: () => open!.harness,
    metadata: Metadata,
    implement: () => {},
    need: idleNeed,
    want: () => undefined,
    resource: (_key: string, create: () => unknown) => create(),
    extensions: () => [],
    notice: () => {},
    onOpen: (callback: () => Promise<void>) => void onOpen.push(callback),
    onClose: (callback: () => Promise<void>) => void onClose.push(callback),
    emit,
  } as unknown as ExtensionHost
  prepared.registry.install(instance(host))
  prepared.registry.install(subagents(host))
  open = await prepared.open()
  const close = open.close.bind(open)
  open.close = async () => {
    for (const callback of onClose) await callback()
    await close()
  }
  for (const callback of onOpen) await callback()
  opened.push(open)
  return { opened: open, faux: prepared.faux! }
}

it('denies instance to children with inherited or explicit tools without changing the parent', async () => {
  const { opened: host, faux } = await fixture()
  const route: FauxResponseFactory = (transcript) => {
    faux.appendResponses([route])
    const last = transcript.messages.findLast((message) => message.role !== 'system')!
    if (
      last.role === 'user' &&
      typeof last.content === 'string' &&
      last.content.startsWith('CALL ')
    )
      return fauxAssistantMessage([fauxToolCall('subagent', JSON.parse(last.content.slice(5)))], {
        stopReason: 'toolUse',
      })
    return fauxAssistantMessage('Finished')
  }
  faux.setResponses([route])
  const parentTools = (await host.root.agent(context)).tools.map((tool) => tool.name)
  expect(parentTools).toContain('instance')
  for (const name of ['inherited', 'explicit']) {
    await (
      await host.root.submit(
        {
          type: 'input',
          content: `CALL ${JSON.stringify({ action: 'start', agent: name, task: 'Inspect tools' })}`,
        },
        context,
      )
    ).wait(context)
    const index = await host.harness.snapshot(Subagents, host.root.id, context)
    const record = Object.values(index!.agents).find((child) => child.agent === name)
    expect(record).toBeDefined()
    const child = (await host.harness.conversation(record!.conversationId, context))!
    const tools = (await child.agent(context)).tools.map((tool) => tool.name)
    expect(tools).toContain('read')
    expect(tools).not.toContain('instance')
    expect(tools).not.toContain('subagent')
    expect(tools).toEqual(
      name === 'explicit'
        ? parentTools.filter((tool) => ['read', 'agent_message'].includes(tool))
        : parentTools.filter((tool) => !['instance', 'subagent'].includes(tool)),
    )
    expect((await host.root.agent(context)).tools.map((tool) => tool.name)).toEqual(parentTools)
  }
})
