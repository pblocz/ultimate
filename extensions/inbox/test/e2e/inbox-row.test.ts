// The Inbox row shows a message's question on one line, without the Markdown marks its text writes, so a reader who
// scans the list does not read `**` or backticks. The line itself belongs to the messages extension's one-line form.
import { join, resolve } from 'node:path'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { chromium } from 'playwright-core'
import { afterEach, expect, it } from 'vitest'
import { browserBinary } from '@ultimate/ext/browser/server.ts'
import { Messages } from '@ultimate/ext/messages/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { fauxServer, post, removeTemp, temp, until } from '@ultimate/test/helpers.ts'

const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
})

it("shows a row's question in one line, without its Markdown marks", async () => {
  const home = await temp('ultimate-inbox-row-')
  cleanup.push(() => removeTemp(home))
  const server = await fauxServer({
    ultimateRoot: resolve('.'),
    projectRoot: resolve('.'),
    userHome: home,
    home: join(home, 'state'),
    port: 0,
  })
  cleanup.push(() => server.close())
  const route: FauxResponseFactory = (transcript) => {
    server.host.faux!.appendResponses([route])
    const last = transcript.messages.at(-1)!
    return last.role === 'user'
      ? fauxAssistantMessage(
          [
            fauxToolCall('ask_user', {
              text: 'One decision before I go on.',
              questions: [
                {
                  text: 'Use **bold** and `code`?\n\nHere are the facts:\n\n- one\n- two',
                  kind: 'text',
                  ref: '1',
                },
              ],
            }),
          ],
          { stopReason: 'toolUse' },
        )
      : fauxAssistantMessage('Noted.')
  }
  server.host.faux!.setResponses([route])
  const { data } = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  const ultimate = data.result as ConversationId
  const conversation = (await server.harness.conversation(ultimate, context))!
  await conversation.submit({ type: 'input', content: 'ask' }, context)
  const log = () => server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context)
  const ask = async () => (await log())?.messages.findLast((m) => m.to === 'user' && m.reply)
  await until(async () => !!(await ask()))
  const asked = (await ask())!

  const browser = await chromium.launch({
    executablePath: await browserBinary(),
    headless: true,
    // Keep the profile in the test's TMPDIR, but let Chromium put its singleton socket in the short system temp path.
    env: { ...process.env, TMPDIR: undefined },
  })
  cleanup.push(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(`${server.url}/?conversation=${ultimate}`)
  await page.locator('[data-inbox-sidebar]').click()
  const row = page.locator(`[data-inbox-row="${asked.id}"]`)
  await row.waitFor()
  const shown = await row.innerText()
  expect(shown).toContain('Use bold and code? Here are the facts: one two')
  expect(shown).not.toContain('**')
  expect(shown).not.toContain('`')
})
