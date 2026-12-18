/**
 * The extension list and the memory tools with memory enabled and disabled: `memory` is an optional extension enabled
 * by default, wants only `subagents`, and turning memory off removes its tools and leaves no missing provider or
 * diagnostic.
 */
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { docs } from '../server.ts'
import { fixture } from './fixture.ts'

const tools = async (server: Awaited<ReturnType<typeof fixture>>['server']) => {
  const agent = await server.root.agent(context)
  return [...agent.tools, ...agent.deferred].map((tool) => tool.name)
}

it.concurrent('lists memory as an optional extension enabled by default and no recall', async () => {
  const { server } = await fixture()
  const info = server.info()
  const memory = info.find((entry) => entry.name === 'memory')
  expect(memory).toMatchObject({ enabled: true })
  expect(memory?.core).toBeUndefined()
  expect(info.find((entry) => entry.name === 'recall')).toBeUndefined()
  expect(docs).toHaveLength(1)
  expect((docs[0] as unknown as { definition: { kind: string } }).definition.kind).toBe(
    'lineage.memory',
  )
  expect(await tools(server)).toEqual(expect.arrayContaining(['memory', 'remember']))
  const api = (name: string) => server.catalogue().apis.find((entry) => entry.name === name)
  expect(
    server
      .catalogue()
      .apis.some((entry) => entry.name === 'classify' && entry.wants.includes('memory')),
  ).toBe(false)
  expect(api('subagents')?.wants).toContain('memory')
  expect(api('conversations')?.needs).toContain('memory')
})

it.concurrent('boots without the memory tools and without a missing provider or diagnostic when memory is disabled', async () => {
  const { server } = await fixture({
    settings: { extensions: { disable: ['web', 'memory'] } },
  })
  const info = server.info()
  expect(info.find((entry) => entry.name === 'memory')).toMatchObject({ enabled: false })
  const names = await tools(server)
  expect(names).not.toContain('memory')
  expect(names).not.toContain('remember')
  expect(server.catalogue().missing).toEqual([])
  expect(server.diagnostics()).toEqual([])
})
