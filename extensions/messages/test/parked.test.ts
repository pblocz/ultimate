import type { ToolExecutionApi } from '@earendil-works/pi-durable'
import type { ExtensionHost } from '@ultimate/server/extensions.ts'
import { context } from '@ultimate/server/harness.ts'
import { expect, it } from 'vitest'
import { askUserTool } from '../ask-user.ts'
import {
  answeredResult,
  answersTo,
  PARKED_BOUNDS_TEXT,
  PARKED_DEADLINE_MS,
  PARKED_MAX_TIMEOUT_S,
  PARKED_MIN_TIMEOUT_S,
  parkTimeout,
  timedOut,
  timeoutText,
} from '../parked.ts'
import type { Answer } from '../parked.ts'

const which = { text: 'Which path?', kind: 'choice' as const, ref: '1' }
const more = { text: 'Anything else?', kind: 'text' as const, ref: '2' }

it('reads a card answer per question, and a reply that names none as unanswered', () => {
  expect(answersTo([which, more], '1a. Which path?: Fast path', 'answered')).toEqual([
    { ref: '1', question: 'Which path?', status: 'answered', answer: 'Fast path' },
    { ref: '2', question: 'Anything else?', status: 'skipped' },
  ])
  // A typed answer names only its number; the card writes the question itself when the message numbered nothing.
  expect(answersTo([{ text: 'When?', kind: 'text', ref: '3' }], '3: tomorrow', 'answered')).toEqual(
    [{ ref: '3', question: 'When?', status: 'answered', answer: 'tomorrow' }],
  )
  expect(
    answersTo([{ text: 'Which path?', kind: 'text' }], 'Which path?: Fast path', 'answered'),
  ).toEqual([{ question: 'Which path?', status: 'answered', answer: 'Fast path' }])
  expect(answersTo([which, more], 'Go ahead', 'answered')).toEqual([
    { ref: '1', question: 'Which path?', status: 'unanswered' },
    { ref: '2', question: 'Anything else?', status: 'unanswered' },
  ])
  // A dismissal answers none of them, and a note never claims a question.
  expect(answersTo([which, more], 'Note: later', 'dismissed')).toEqual([
    { ref: '1', question: 'Which path?', status: 'skipped' },
    { ref: '2', question: 'Anything else?', status: 'skipped' },
  ])
})

/** The tool over a board holding `messages`, and a call api whose signal holds `state`. */
function call(state: unknown, messages: object[] = [], timeoutMs?: number) {
  const host = {
    harness: () => ({ snapshot: async () => ({ messages, next: messages.length + 1 }) }),
  } as unknown as ExtensionHost
  const api = {
    checkpoint: { message: 7, deadline: 1_000, ...(timeoutMs ? { timeoutMs } : {}) },
    wake: { reason: 'signal', signal: 'messages.question-answered', key: '7' },
    readSignal: async () => state,
    now: () => 500,
  } as unknown as ToolExecutionApi
  const tool = askUserTool(host)
  const run = () =>
    tool.execute({ text: 'Which path?', questions: [which] }, api, context) as Promise<{
      output?: { text: string }[]
      sleep?: { until?: number; checkpoint?: { message: number; deadline: number } }
    }>
  return { run }
}
const said = (answer: Answer) => Promise.resolve({ value: answer })

it('answers a woken call with the delivered answer, never a second card', async () => {
  const answer = {
    outcome: 'answered' as const,
    text: '1a. Which path?: Fast path',
    answers: answersTo([which], '1a. Which path?: Fast path', 'answered'),
  }
  const { run } = call(await said(answer))
  expect((await run()).output?.map((part) => part.text).join('')).toBe(answeredResult(7, answer))
})

it('prefers the answer the board recorded over the signal copy', async () => {
  const { run } = call(
    await said({ outcome: 'answered' as const, text: 'older copy', answers: [] }),
    [
      { id: 7, from: 1, to: 'user', text: 'Which path?', at: 1, reply: true, state: 'answered' },
      {
        id: 8,
        from: 'user',
        to: 1,
        text: '1a. Which path?: Fast path',
        at: 2,
        reply: false,
        re: 7,
        state: 'delivered',
      },
    ],
  )
  const output = (await run()).output!.map((part) => part.text).join('')
  expect(output).toContain('Fast path')
  expect(output).not.toContain('older copy')
})

it('answers a dismissal with the note that closed the question', async () => {
  const note = 'The user dismissed your question (message 7): Which path?'
  const { run } = call(
    await said({
      outcome: 'dismissed' as const,
      text: note,
      answers: answersTo([which], note, 'dismissed'),
    }),
    [{ id: 7, from: 1, to: 'user', text: 'Which path?', at: 1, reply: true, state: 'dismissed' }],
  )
  const output = (await run()).output!.map((part) => part.text).join('')
  expect(output).toBe(note)
})

it('reads an expired signal as a timeout, and waits again when nothing arrived yet', async () => {
  const expired = await call({ expired: true }).run()
  expect(expired.output?.map((part) => part.text).join('')).toBe(timedOut(7))
  expect(timedOut(7)).toContain(`${PARKED_DEADLINE_MS / 3_600_000} hours`)
  // A rerun after a restart while still parked waits out the rest of the same deadline.
  const again = await call(undefined).run()
  expect(again.sleep).toEqual({
    until: 1_000,
    signals: [{ signal: 'messages.question-answered', key: '7' }],
    checkpoint: { message: 7, deadline: 1_000 },
  })
})

it('defaults the wait to 24 hours, and honours the timeout the call asked for', () => {
  // Omitted: the unchanged default, which is also what the expiry of a call parked before timeouts existed reads.
  expect(parkTimeout()).toBe(PARKED_DEADLINE_MS)
  expect(parkTimeout(undefined)).toBe(PARKED_DEADLINE_MS)
  expect(timeoutText(PARKED_DEADLINE_MS)).toBe('24 hours')
  // Asked for: the same minutes flow to the park's deadline, its marker, and its expiry text.
  expect(parkTimeout(600)).toBe(600_000)
  expect(timeoutText(600_000)).toBe('10 minutes')
  expect(timeoutText(PARKED_MAX_TIMEOUT_S * 1000)).toBe('24 hours')
  expect(timeoutText(5_400_000)).toBe('1.5 hours')
  expect(timedOut(7, 600_000)).toContain('within 10 minutes')
  expect(timedOut(7, 600_000)).not.toContain('24 hours')
})

it('refuses a timeout outside thirty seconds to seven days with the guided error', () => {
  for (const seconds of [0, -1, 29, 86_401, 604_800, 1.5, Number.NaN])
    expect(() => parkTimeout(seconds)).toThrow(
      `timeout is optional whole seconds to wait for the answer, from ${PARKED_BOUNDS_TEXT}; omit it for the default 24 hours.`,
    )
  // The bounds themselves are accepted, and the short floor reads in seconds.
  expect(PARKED_MIN_TIMEOUT_S).toBe(30)
  expect(timeoutText(PARKED_MIN_TIMEOUT_S * 1000)).toBe('30 seconds')
  expect(parkTimeout(PARKED_MIN_TIMEOUT_S)).toBe(30_000)
  expect(parkTimeout(PARKED_MAX_TIMEOUT_S)).toBe(86_400_000)
})

it('refuses the bounds from the tool itself, before any card goes out', async () => {
  const host = {
    harness: () => ({ snapshot: async () => ({ messages: [], next: 1 }) }),
  } as unknown as ExtensionHost
  const tool = askUserTool(host)
  const api = {
    checkpoint: undefined,
    callId: 'call_outer',
    now: () => 500,
  } as unknown as ToolExecutionApi
  // The guided error reaches the model, so it asks again with a wait it may have instead of reading the schema.
  for (const timeout of [10, 900_000])
    await expect(
      tool.execute({ text: 'Which path?', questions: [which], timeout }, api, context),
    ).rejects.toThrow(/^timeout is optional whole seconds to wait for the answer/)
})

it('refuses a parked ask from a Codemode script before any card goes out', async () => {
  // The host is never asked for anything: the refusal comes first, so no card can commit and wait on nothing.
  const host = {
    harness: () => {
      throw new Error('no card should go out')
    },
  } as unknown as ExtensionHost
  const tool = askUserTool(host)
  // Codemode derives a nested call's id as `${outer}/${n}`; the outer call's own id has no slash.
  const api = {
    checkpoint: undefined,
    callId: 'call_abc123/1',
    now: () => 500,
  } as unknown as ToolExecutionApi
  await expect(
    tool.execute({ text: 'Which path?', questions: [which], timeout: 600 }, api, context),
  ).rejects.toThrow(/^ask_user is not available here: a Codemode script cannot wait/)
})

it('states the timeout the call asked for in its expiry, not the default', async () => {
  const expired = await call({ expired: true }, [], 600_000).run()
  const output = expired.output?.map((part) => part.text).join('')
  expect(output).toBe(timedOut(7, 600_000))
  expect(output).toContain('within 10 minutes')
})
