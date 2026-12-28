import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux'
import { afterAll, expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { removeTemp, sharedSource, temp } from '@ultimate/test/helpers.ts'
import { writeSecret } from '../store.ts'

const servers: Awaited<ReturnType<typeof extensionHarness>>[] = []
const homes: string[] = []
afterAll(async () => {
  for (const server of servers.splice(0)) await server.close()
  for (const home of homes.splice(0)) await removeTemp(home)
})

it('stores redacted results for a real tool call and the final output of codemode', async () => {
  const root = await temp()
  homes.push(root)
  const projectRoot = join(root, 'project')
  const userHome = join(root, 'user')
  const home = join(root, 'home')
  await mkdir(projectRoot, { recursive: true })
  await mkdir(userHome, { recursive: true })
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  await writeFile(
    join(projectRoot, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web'] }, summaryModel: 'unavailable/test' }),
  )
  const value = 'values-shown-in-a-tool-result'
  const file = join(root, 'secret.txt')
  await writeFile(file, `${value}\n`)
  await writeSecret(userHome, 'HARNESS_TOKEN', value)
  const server = await extensionHarness({
    ultimateRoot: await sharedSource(),
    projectRoot,
    userHome,
    home,
    faux: fauxProvider(),
  })
  servers.push(server)
  server.host.faux!.setResponses([
    fauxAssistantMessage([fauxToolCall('read', { path: file })], { stopReason: 'toolUse' }),
    fauxAssistantMessage(
      [
        fauxToolCall('codemode', {
          code: `return await tools.read({ path: ${JSON.stringify(file)} })`,
        }),
      ],
      { stopReason: 'toolUse' },
    ),
    fauxAssistantMessage('done'),
  ])
  await server.root.submit({ type: 'input', content: 'show the file' }, context)
  await server.harness.waitForIdle(context)
  const view = await server.root.context(context)
  const results = view.entries.filter((entry) => entry.kind === 'pi.tool-result')
  const names = results.map(
    (entry) => (entry.model?.[0] as { toolName?: string } | undefined)?.toolName,
  )
  expect(names).toEqual(['read', 'codemode'])
  for (const entry of results) {
    const text = JSON.stringify(entry)
    expect(text).toContain('[secret HARNESS_TOKEN]')
    expect(text).not.toContain(value)
  }
})
