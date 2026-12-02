/**
 * The `ask_user` tool's contract: the durable signal its call parks on, the park marker it leaves on the question's
 * message, and how a card's answer text reads per question.
 *
 * The signal's key is the card's message id, so `answer()` and `dismiss()` reach the waiting call from the message they
 * settle. Its value is the answer as the messages extension recorded it, committed in the same transaction, so the call
 * keeps it even if the bounded log later drops the message.
 */
import { defineSignal } from '@earendil-works/pi-durable'
import type { TaskId } from '@earendil-works/pi-durable'
import { arr, num, obj, opt, str } from '@earendil-works/pi-schema'
import { strEnum } from '@ultimate/lib/schema.ts'
import type { Question } from './refs.ts'

/** How long a parked question waits by default before its call gives up and reads the expiry. */
export const PARKED_DEADLINE_MS = 24 * 60 * 60 * 1000
/** The bounds a call's `timeout` may set, in seconds: 30 seconds is short enough not to thrash, a day is long enough. */
export const PARKED_MIN_TIMEOUT_S = 30
export const PARKED_MAX_TIMEOUT_S = 24 * 60 * 60

/** How a timeout reads: seconds below a minute, minutes below an hour, then hours, and whole days from two days up. */
export function timeoutText(ms: number): string {
  const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`
  const seconds = Math.round(ms / 1000)
  if (seconds < 60) return plural(seconds, 'second')
  if (seconds < 3600) return plural(Math.round(seconds / 60), 'minute')
  const hours = seconds / 3600
  if (hours >= 48 && hours % 24 === 0) return plural(hours / 24, 'day')
  return plural(Number(hours.toFixed(2)), 'hour')
}

/** The bounds as a call reads them, so the guided error and the parameter description cannot drift apart. */
export const PARKED_BOUNDS_TEXT = `${PARKED_MIN_TIMEOUT_S} (${timeoutText(PARKED_MIN_TIMEOUT_S * 1000)}) to ${PARKED_MAX_TIMEOUT_S} (${timeoutText(PARKED_MAX_TIMEOUT_S * 1000)})`

/**
 * The wait a parked call asked for, in milliseconds: its `timeout` in seconds, bounded, or the default. A bound is
 * refused with the guided error the model reads, so a wish to park for a month asks again instead of parking.
 */
export function parkTimeout(seconds?: number): number {
  if (seconds === undefined) return PARKED_DEADLINE_MS
  if (
    !Number.isInteger(seconds) ||
    seconds < PARKED_MIN_TIMEOUT_S ||
    seconds > PARKED_MAX_TIMEOUT_S
  )
    throw new Error(
      `timeout is optional whole seconds to wait for the answer, from ${PARKED_BOUNDS_TEXT}; omit it for the default ${timeoutText(PARKED_DEADLINE_MS)}.`,
    )
  return seconds * 1000
}

/** Where one question of the card stands in the answer the user gave. */
export type AnswerStatus = 'answered' | 'skipped' | 'unanswered'
/** One question's part of the answer: the question, and what the user said to it. */
export type Given = { ref?: string; question: string; status: AnswerStatus; answer?: string }
/** The user's answer to a parked question: what the call resumes with. */
export type Answer = { outcome: 'answered' | 'dismissed'; text: string; answers: Given[] }

/**
 * The user's answer to a parked question, delivered to the waiting call under the card's message id: `answered` with
 * the answer text, or `dismissed` with the note that closed it.
 */
export const QuestionAnswered = defineSignal({
  name: 'messages.question-answered',
  version: 1,
  schema: obj({
    outcome: strEnum(['answered', 'dismissed']),
    text: str(),
    at: opt(num()),
    answers: arr(
      obj({
        ref: opt(str()),
        question: str(),
        status: strEnum(['answered', 'skipped', 'unanswered']),
        answer: opt(str()),
      }),
    ),
  }),
})

/** The park marker on the question's message: the call waiting on it, its signal key, and when that wait gives up. */
export type Parked = { task: TaskId; signalKey: string; deadline: number; system?: true }

/** A whole card's answer, as the message records it while the answer commits. */
export const answerOf = (
  questions: Question[],
  text: string,
  outcome: Answer['outcome'],
): Answer => ({
  outcome,
  text,
  answers: answersTo(questions, text, outcome),
})

/**
 * The answer text's part per question: the card writes one paragraph per question, numbered by its `ref`
 * (`1a. Which path?: Fast path`, `2: anything`), or named by the question itself when the message numbered nothing.
 * A reply typed without the card's numbering names no question: every one is `unanswered`, which the text carries.
 */
export function answersTo(
  questions: Question[],
  text: string,
  outcome: Answer['outcome'],
): Given[] {
  const blocks = text
    .split('\n\n')
    .map((block) => block.trim())
    .filter(Boolean)
  const claimed = questions.map((question) => blockOf(blocks, question))
  return questions.map((question, index) => {
    const given = { ...(question.ref ? { ref: question.ref } : {}), question: question.text }
    if (outcome === 'dismissed') return { ...given, status: 'skipped' as const }
    const block = claimed[index]
    if (block === undefined)
      return {
        ...given,
        status: claimed.some((other) => other !== undefined)
          ? ('skipped' as const)
          : ('unanswered' as const),
      }
    const answer = answerIn(block, question)
    return { ...given, status: 'answered' as const, ...(answer ? { answer } : {}) }
  })
}
/** The paragraph that answers `question`: the one naming it, else the one its number starts. */
function blockOf(blocks: string[], question: Question) {
  const named = blocks.find((block) => block.includes(`${question.text}:`))
  if (named !== undefined) return named
  if (question.ref === undefined) return undefined
  const pattern = new RegExp(`^${question.ref}(?!\\d)`)
  return blocks.find((block) => pattern.test(block))
}
/** What the answer part of `block` says: after the question, or after the number of a typed answer. */
function answerIn(block: string, question: Question) {
  const at = block.indexOf(`${question.text}:`)
  const start = at >= 0 ? at + `${question.text}:`.length : block.indexOf(':') + 1
  return block.slice(start).trim()
}

/** What the model reads as a parked call's result: the answer, and which questions of the card it left. */
export function answeredResult(message: number, answer: Answer): string {
  if (answer.outcome === 'dismissed')
    return answer.text.trim() || `The user dismissed your question (message ${message}).`
  const lines = [
    `The user answered message ${message}:`,
    answer.text,
    ...(answer.answers.every((given) => given.status === 'answered')
      ? []
      : [
          '',
          ...answer.answers.map(
            (given, index) => `${given.ref ?? index + 1}. ${given.question} → ${given.status}`,
          ),
        ]),
  ]
  return lines.join('\n')
}

/**
 * What a parked call reads when its deadline came before any answer: the card stays open for a later input. It states
 * the wait this call actually asked for, falling back to the default for a call that parked before timeouts existed.
 */
export const timedOut = (message: number, timeoutMs: number = PARKED_DEADLINE_MS) =>
  `No answer came to message ${message} within ${timeoutText(timeoutMs)}. The card is still open on the user's panel: an answer there now arrives as a new input, not as this call's result. Do not ask the same question again.`
