import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  fauxAssistantMessage,
  fauxProvider,
  fauxToolCall,
} from '@earendil-works/pi-ai/providers/faux'
import { expect, it } from 'vitest'
import { context } from '@ultimate/server/harness.ts'
import { extensionHarness } from '@ultimate/test/extension-harness.ts'
import { removeTemp, sharedSource, temp } from '@ultimate/test/helpers.ts'

it('refuses bash, read and process run against the secret store inside codemode', async () => {
  const root = await temp('ultimate-codemode-guards-')
  await mkdir(join(root, 'project/.ultimate'), { recursive: true })
  await mkdir(join(root, 'user'), { recursive: true })
  await writeFile(
    join(root, 'project/.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web'] }, summaryModel: 'unavailable/test' }),
  )
  const server = await extensionHarness({
    ultimateRoot: await sharedSource(),
    projectRoot: join(root, 'project'),
    userHome: join(root, 'user'),
    home: join(root, 'home'),
    faux: fauxProvider(),
  })
  try {
    const code = `
      const errors = {}
      try { await tools.bash({ command: 'cat ~/.ultimate/secrets.json' }); errors.bash = 'allowed' } catch (error) { errors.bash = error.message }
      try { await tools.read({ path: '~/.ultimate/secrets.json' }); errors.read = 'allowed' } catch (error) { errors.read = error.message }
      try { await tools.process({ operation: 'run', command: 'cat ~/.ultimate/secrets.json' }); errors.process = 'allowed' } catch (error) { errors.process = error.message }
      return errors
    `
    server.host.faux!.setResponses([
      fauxAssistantMessage([fauxToolCall('codemode', { code })], { stopReason: 'toolUse' }),
      fauxAssistantMessage('done'),
    ])
    await server.root.submit({ type: 'input', content: 'try the store' }, context)
    await server.harness.waitForIdle(context)
    const view = await server.root.context(context)
    const entry = view.entries.findLast((item) => item.kind === 'pi.tool-result')!
    const model = entry.model![0] as unknown as {
      details?: { value?: Record<string, string> }
      isError?: boolean
    }
    expect(model.isError).toBeFalsy()
    const errors = model.details?.value
    for (const name of ['bash', 'read', 'process']) {
      expect(errors?.[name]).toContain('Refused: this call reads the secret store')
      expect(errors?.[name]).toContain('Secrets section of the Settings page')
      expect(errors?.[name]).toContain('${NAME}')
    }
  } finally {
    await server.close()
    await removeTemp(root)
  }
})
