/**
 * The memory advice on the note tool: while `memory` is enabled, the `agent_message` description recommends
 * `remember` for a note; while it is disabled, no tool description or prompt names `memory` or `remember`.
 */
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { temp } from '@ultimate/test/helpers.ts'
import { fixture } from './fixture.ts'

it('recommends remember on agent_message while memory is enabled, and names neither memory nor remember with memory disabled', async () => {
  const { server: enabled } = await fixture({ home: await temp('ultimate-hint-') })
  const agent = await enabled.root.agent(context)
  const message = [...agent.tools, ...agent.deferred].find((tool) => tool.name === 'agent_message')
  expect(message).toBeDefined()
  expect(message!.description).toContain('`remember`')
  expect(message!.description).toContain('rather than a note')

  const { server: disabled } = await fixture({
    home: await temp('ultimate-hint-'),
    settings: { extensions: { disable: ['web', 'update', 'memory'] } },
  })
  expect(disabled.host.registry.snapshot().extension('memory')).toBeUndefined()
  const plain = await disabled.root.agent(context)
  const descriptions = [...plain.tools, ...plain.deferred].map(
    (tool) => `${tool.name}: ${tool.description ?? ''}`,
  )
  expect(descriptions.length).toBeGreaterThan(0)
  for (const text of descriptions) expect(text).not.toMatch(/\b(memory|remember)\b/i)
  const prompts: string[] = []
  for (const { extension, section } of disabled.host.registry.snapshot().sections()) {
    const text = await section.render(
      {
        conversationId: ROOT_CONVERSATION_ID,
        agent: plain,
        env: undefined,
        shown: {},
        read: disabled.harness,
      },
      context,
    )
    if (text) prompts.push(`${extension.name}/${section.key}: ${text}`)
  }
  expect(prompts.length).toBeGreaterThan(0)
  for (const text of prompts) expect(text).not.toMatch(/\b(memory|remember)\b/i)
})
