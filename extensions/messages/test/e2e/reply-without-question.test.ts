// A message that asked no question keeps its reply: the settled heading and the words the user sent, drawn by the
// messages extension under the message. A message asked before questions were declared has no questions on it, so its
// card is the plain answer field and its answer is text that names no question.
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

const REPLY = 'Yes, go on.'

const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
})

/** @ultimate's conversation, one card it asked, and a browser on it. */
async function openCard() {
  const home = await temp('ultimate-reply-without-question-')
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
    if (last.role !== 'user' || typeof last.content !== 'string' || !last.content.startsWith('ask'))
      return fauxAssistantMessage('Noted.')
    return fauxAssistantMessage(
      [
        fauxToolCall('ask_user', {
          text: 'One update before I go on.',
          questions: [{ text: 'Go on?', kind: 'confirm', ref: '1' }],
        }),
      ],
      { stopReason: 'toolUse' },
    )
  }
  server.host.faux!.setResponses([route])
  const { data } = await post(server, '/api/extensions/subagents/actions/standing', {
    args: { name: 'ultimate' },
  })
  const ultimate = data.result as ConversationId
  const conversation = (await server.harness.conversation(ultimate, context))!
  await conversation.submit({ type: 'input', content: 'ask' }, context)
  const asked = async () =>
    (await server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context))?.messages.findLast(
      (m) => m.to === 'user' && m.reply,
    )
  await until(async () => !!(await asked()))
  const message = (await asked())!
  // The shape of a message asked before questions were declared: nothing names a question on it.
  await server.harness.commit(async (tx) => {
    delete (await tx.doc(Messages, ROOT_CONVERSATION_ID)).messages.find((m) => m.id === message.id)!
      .questions
  }, context)
  const browser = await chromium.launch({
    executablePath: await browserBinary(),
    headless: true,
    // Keep the profile in the test's TMPDIR, but let Chromium put its singleton socket in the short system temp path.
    env: { ...process.env, TMPDIR: undefined },
  })
  cleanup.push(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(`${server.url}/?conversation=${ultimate}`)
  return { server, page, message }
}

it('keeps the reply under a message that asked no question, with the settled heading', async () => {
  const { page, message } = await openCard()
  // Its card is the plain answer field, which replies with text that names no question.
  const card = page.locator(`[data-questions-card="message:${message.id}"]`)
  const field = card.locator('input[aria-label="Your answer"]')
  await field.waitFor()
  await field.fill(REPLY)
  await card.getByRole('button', { name: 'Send', exact: true }).click()
  const reply = page
    .locator(`[data-message-outgoing="${message.id}"] [data-compact-answer]`)
    .first()
  await reply.waitFor()
  const words = await reply.innerText()
  expect(words).toContain('You answered')
  expect(words).toContain(REPLY)
})
