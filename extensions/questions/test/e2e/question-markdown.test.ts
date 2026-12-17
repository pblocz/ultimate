// A question card draws the Markdown its question text and options write: paragraphs and bullets above the options,
// inline marks in a label, and after the answer a card that keeps the question with the chosen option under it and
// the note, today and after a reload. A question answered after its call was stopped draws the same. The reply names
// each answer by its number alone (`1a. …`), so a multi-paragraph question cannot break it. The card draws whatever
// the reply names: a note sent on its own, and text typed in the transcript, keep every question `skipped` with the
// words on the note row, a question left out of a partial answer keeps `skipped`, and a dismissal reads `not answered`.
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fauxAssistantMessage, fauxToolCall } from '@earendil-works/pi-ai/providers/faux'
import type { FauxResponseFactory } from '@earendil-works/pi-ai/providers/faux'
import type { JsonValue } from '@earendil-works/chord/json'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import type { ConversationId } from '@earendil-works/pi-durable'
import { chromium } from 'playwright-core'
import type { Locator, Page } from 'playwright-core'
import { afterEach, expect, it } from 'vitest'
import { browserBinary } from '@ultimate/ext/browser/server.ts'
import { Messages } from '@ultimate/ext/messages/api.ts'
import { context } from '@ultimate/server/harness.ts'
import { fauxServer, post, removeTemp, temp, until } from '@ultimate/test/helpers.ts'

const NOTE = 'Keep the audit in the record.'

const questions: JsonValue[] = [
  {
    text: 'The landing audit blocked ULT-54 in two ways.\n\nHere are the facts for each.\n\n- criterion 10 is unobservable\n- three files are small changes',
    kind: 'choice',
    ref: '1',
    options: [
      {
        label: 'Override the audit with these `reasons`',
        key: 'a',
        recommended: true,
        detail: 'The reasons name **criterion 10**.',
      },
      { label: 'Make a card name the lander first', key: 'b', detail: 'New work.' },
    ],
  },
]

const twoQuestions: JsonValue[] = [
  {
    text: 'Where should the first thing show?\n\n- in the handle\n- in the title',
    kind: 'choice',
    ref: '1',
    options: [
      { label: 'First path', key: 'a', recommended: true },
      { label: 'Other path', key: 'b' },
    ],
  },
  {
    text: 'How should the **second** thing show?\n\n- in the title\n- in the handle',
    kind: 'choice',
    ref: '2',
    options: [
      { label: 'First path', key: 'a' },
      { label: 'Other path', key: 'b' },
    ],
  },
]

const cleanup: (() => Promise<void>)[] = []
afterEach(async () => {
  for (const close of cleanup.splice(0).toReversed()) await close()
})

/** A picture of a card, for a person to compare with the approved mocks: `ULT82_SHOTS=<dir> pnpm test:e2e`. */
async function shoot(card: Locator, name: string) {
  const dir = process.env.ULT82_SHOTS
  if (!dir) return
  await mkdir(dir, { recursive: true })
  await card.screenshot({ path: join(dir, `${name}.png`) })
}

/** `text` on one line, for a comparison with words that wrap in the DOM. */
const normalized = (text: string) => text.replace(/\s+/g, ' ').trim()

/** @ultimate's conversation, the card it asked, and a browser on it. `stop` ends the run parked on the card. */
async function openCard(stop = false, prompt = 'ask') {
  const home = await temp('ultimate-question-markdown-')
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
          text: 'One decision before I go on.',
          questions: last.content === 'ask two' ? twoQuestions : questions,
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
  await conversation.submit({ type: 'input', content: prompt }, context)
  const log = () => server.harness.snapshot(Messages, ROOT_CONVERSATION_ID, context)
  const ask = async () => (await log())?.messages.findLast((m) => m.to === 'user' && m.reply)
  await until(async () => !!(await ask()))
  const asked = (await ask())!
  if (stop) {
    await until(async () => !!(await ask())?.parked)
    await conversation.abort(context)
  }
  const browser = await chromium.launch({
    executablePath: await browserBinary(),
    headless: true,
    // Keep the profile in the test's TMPDIR, but let Chromium put its singleton socket in the short system temp path.
    env: { ...process.env, TMPDIR: undefined },
  })
  cleanup.push(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(`${server.url}/?conversation=${ultimate}`)
  const card = page.locator(`[data-questions-card="message:${asked.id}"]`)
  await card.locator('fieldset').first().waitFor()
  /** Asks the same card again, once the shown one is answered. */
  const again = async () => {
    const before = (await ask())!.id
    await conversation.submit({ type: 'input', content: 'ask' }, context)
    await until(async () => (await ask())!.id !== before)
    const next = (await ask())!
    const fresh = page.locator(`[data-questions-card="message:${next.id}"]`)
    await fresh.locator('fieldset').first().waitFor()
    return { message: next, card: fresh }
  }
  return { server, ultimate, conversation, log, asked, page, card, again }
}

/** Answers the open card with its first option and `note`, past the undo window. */
async function answer(card: Locator, page: Page, note: string, message: number) {
  await card.getByRole('button', { name: /Override the audit/ }).click()
  await card.locator('textarea[data-note]').fill(note)
  await card.getByRole('button', { name: 'Send', exact: true }).click()
  const answered = page.locator(`[data-message-outgoing="${message}"] [data-answered-card]`).first()
  await answered.waitFor()
  return answered
}

it('draws a question text as Markdown, above its options', async () => {
  const { card } = await openCard()
  const text = card.locator('[data-ui="question-text"]')
  // Two paragraphs and a bullet list, drawn as such: no `**` and no Markdown bullet shows.
  expect(await text.locator('p').count()).toBe(2)
  expect(await text.locator('li').count()).toBe(2)
  const shown = await text.innerText()
  expect(shown).toContain('The landing audit blocked ULT-54 in two ways.')
  expect(shown).toContain('criterion 10 is unobservable')
  expect(shown).not.toContain('**')
  expect(shown).not.toContain('\n- ')
  // The text reads at the options' size, not at the transcript's prose size.
  expect(
    await text
      .locator('.markdown')
      .first()
      .evaluate((node) => getComputedStyle(node).fontSize),
  ).toBe('13px')
  // An option's label keeps its inline marks, without the backticks.
  expect(await card.locator('code', { hasText: 'reasons' }).count()).toBe(1)
  expect(await card.innerText()).not.toContain('`')
  await shoot(card, 'card-markdown')
})

it('keeps the questions with the chosen option and the note, after a reload too', async () => {
  const { page, asked, card } = await openCard()
  const answered = await answer(card, page, NOTE, asked.id)
  const settled = async (shown: Locator) => {
    const words = await shown.innerText()
    expect(words).toContain('You answered')
    expect(words).toContain('Override the audit with these reasons')
    expect(words).toContain(NOTE)
    expect(words).not.toContain('**')
    // The question's own text stays, rendered, with its bullet list.
    expect(await shown.locator('[data-ui="question-text"] li').count()).toBe(2)
    // The chosen option sits under its own question, and the note on its own row below every question.
    expect(await shown.locator('[data-question="0"] [data-chosen-option]').count()).toBe(1)
    const note = shown.locator('[data-answered-note]')
    expect(await note.count()).toBe(1)
    expect(normalized(await note.innerText())).toBe(`note ${NOTE}`)
    expect(await shown.locator('[data-question] [data-answered-note]').count()).toBe(0)
  }
  await settled(answered)
  // The answered card answers nothing: no note field, no buttons, no keys, no undo bar.
  expect(await answered.locator('textarea[data-note]').count()).toBe(0)
  expect(await answered.locator('[data-countdown]').count()).toBe(0)
  for (const name of ['Send', 'Dismiss', 'Undo', 'Accept picks'])
    expect(await answered.getByRole('button', { name, exact: true }).count()).toBe(0)
  await shoot(answered, 'answered-card')
  // A reload draws the same card from the message and its reply.
  await page.reload()
  const again = page.locator(`[data-message-outgoing="${asked.id}"] [data-answered-card]`).first()
  await again.waitFor()
  await settled(again)
})

it('draws the answered card when the answer came after its call was stopped', async () => {
  const { page, asked, card } = await openCard(true)
  // The call is gone; the card stays open and takes the answer as an input.
  const answered = await answer(card, page, NOTE, asked.id)
  const words = await answered.innerText()
  expect(words).toContain('You answered')
  expect(words).toContain('Override the audit with these reasons')
  expect(words).toContain(NOTE)
})

it('folds each question of an answered card to a line with its answer', async () => {
  const { page, asked, card } = await openCard(false, 'ask two')
  // A folded question shows one line, without the marks its text writes.
  const folded = card.locator('button[aria-expanded="false"]').last()
  const foldedText = (await folded.innerText()).replace(/\s+/g, ' ').trim()
  expect(foldedText).toContain('How should the second thing show? in the title in the handle')
  expect(foldedText).not.toContain('**')
  expect(foldedText).not.toContain('`')
  // The composer keeps focus on desktop; the card takes the keys once the user leaves it.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  // The first answer stays on its question; ↓ opens the next, and Enter sends both once each has one.
  await page.keyboard.press('a')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('a')
  await page.keyboard.press('Enter')
  const answered = page
    .locator(`[data-message-outgoing="${asked.id}"] [data-answered-card]`)
    .first()
  await answered.waitFor()
  // Two questions, each folded to a line with its number, letter and answer.
  const rows = answered.locator('[data-question] > button')
  expect(await rows.count()).toBe(2)
  expect(await rows.first().innerText()).toContain('1a')
  expect(await rows.first().innerText()).toContain('First path')
  expect(await answered.locator('[data-ui="question-text"]').count()).toBe(0)
  // A click opens one: its text as Markdown, the chosen option under it.
  await rows.first().click()
  expect(await answered.locator('[data-ui="question-text"]').count()).toBe(1)
  expect(await answered.innerText()).toContain('Where should the first thing show?')
  expect(await answered.locator('[data-chosen-option]').count()).toBe(1)
  await shoot(answered, 'answered-two')
})

it("draws @ultimate's settlement, and a dismissal, in the headings the card names", async () => {
  const { server, ultimate, asked, page, card, again } = await openCard()
  await card.waitFor()
  // @ultimate settles the card for the user from what they said in its chat.
  const settled = await post(server, '/api/extensions/messages/actions/settle', {
    args: { messageId: asked.id, text: '1a. Override the audit with these reasons' },
    conversationId: ultimate,
  })
  expect([settled.status, settled.data.error]).toEqual([200, undefined])
  const answered = page
    .locator(`[data-message-outgoing="${asked.id}"] [data-answered-card]`)
    .first()
  await answered.waitFor()
  expect(await answered.innerText()).toContain('@ultimate answered for you')
  expect(await answered.innerText()).toContain('Override the audit with these reasons')

  // A fresh card, dismissed: the heading says so, and no note joins it.
  const fresh = await again()
  await fresh.card.getByRole('button', { name: 'Dismiss', exact: true }).click()
  const dismissed = page
    .locator(`[data-message-outgoing="${fresh.message.id}"] [data-answered-card]`)
    .filter({ hasText: 'You dismissed it' })
  await dismissed.waitFor()
  expect(await dismissed.innerText()).not.toContain(NOTE)
  // Nothing was answered: every question says so, and no note row joins them.
  expect(await dismissed.innerText()).toContain('not answered')
  expect(await dismissed.locator('[data-answered-note]').count()).toBe(0)

  // @ultimate's own dismissal for the user keeps the reason it gave.
  const closing = await again()
  const closed = await post(server, '/api/extensions/messages/actions/settle', {
    args: { messageId: closing.message.id, text: 'It no longer matters.', dismiss: true },
    conversationId: ultimate,
  })
  expect([closed.status, closed.data.error]).toEqual([200, undefined])
  const reason = page
    .locator(`[data-message-outgoing="${closing.message.id}"] [data-answered-card]`)
    .filter({ hasText: '@ultimate dismissed it for you' })
  await reason.waitFor()
  expect(await reason.innerText()).toContain('not answered')
  expect(await reason.innerText()).toContain('It no longer matters.')
})

it('keeps the card of a note sent on its own, every question skipped, after a reload too', async () => {
  const { page, asked, card } = await openCard()
  await card.locator('textarea[data-note]').fill('Yes.')
  await card.getByRole('button', { name: 'Send note', exact: true }).click()
  const answered = page
    .locator(`[data-message-outgoing="${asked.id}"] [data-answered-card]`)
    .first()
  await answered.waitFor()
  const settled = async (shown: Locator) => {
    const words = await shown.innerText()
    expect(words).toContain('You answered')
    expect(words).toContain('1 question')
    // The question keeps its number and its text, and reads `skipped`.
    const question = normalized(await shown.locator('[data-question="0"]').innerText())
    expect(question).toContain('1 The landing audit blocked')
    expect(question).toContain('criterion 10 is unobservable')
    expect(question).toContain('skipped')
    // The words the note held keep their own row.
    expect(normalized(await shown.locator('[data-answered-note]').innerText())).toBe('note Yes.')
    // The card answers nothing: no note field, no button of the open card, no countdown bar.
    expect(await shown.locator('textarea[data-note]').count()).toBe(0)
    expect(await shown.locator('[data-countdown]').count()).toBe(0)
    for (const name of ['Send note', 'Dismiss', 'Undo', 'Accept picks'])
      expect(await shown.getByRole('button', { name, exact: true }).count()).toBe(0)
  }
  await settled(answered)
  await shoot(answered, 'answered-note')
  // At phone width the card reads the words its live state showed while sending.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  const again = page.locator(`[data-message-outgoing="${asked.id}"] [data-answered-card]`).first()
  await again.waitFor()
  await settled(again)
  await shoot(again, 'answered-note-phone')
})

it('draws the card for a reply that names no question, with the words and every question skipped', async () => {
  const { server, page, asked } = await openCard()
  const { status, data } = await post(server, '/api/extensions/questions/actions/answer', {
    args: { messageId: asked.id, text: 'Go ahead.' },
  })
  expect([status, data.error]).toEqual([200, undefined])
  const answered = page
    .locator(`[data-message-outgoing="${asked.id}"] [data-answered-card]`)
    .first()
  await answered.waitFor()
  expect(await answered.innerText()).toContain('You answered')
  expect(await answered.locator('[data-question="0"]').innerText()).toContain('skipped')
  expect(normalized(await answered.locator('[data-answered-note]').innerText())).toBe(
    'note Go ahead.',
  )
})

it('keeps one answer under its own question and `skipped` under the question left open', async () => {
  const { page, asked, card } = await openCard(false, 'ask two')
  // The composer keeps focus on desktop; the card takes the keys once the user leaves it.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('a')
  await card.getByRole('button', { name: 'Send 1 of 2', exact: true }).click()
  const answered = page
    .locator(`[data-message-outgoing="${asked.id}"] [data-answered-card]`)
    .first()
  await answered.waitFor()
  const first = await answered.locator('[data-question="0"]').innerText()
  const second = await answered.locator('[data-question="1"]').innerText()
  expect(first).toContain('First path')
  expect(first).not.toContain('skipped')
  expect(second).toContain('skipped')
  expect(second).not.toContain('First path')
})
