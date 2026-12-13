import { afterEach, expect, it, vi } from 'vitest'
import type { LandingGate } from '../api.ts'
import {
  attemptsLeft,
  overrideRefusal,
  recordGateFailure,
  recordSubmission,
  retryHint,
  runGate,
} from '../gates.ts'

afterEach(() => vi.useRealTimers())

it('names the fix before the override in the hint after a block, with the attempts left', () => {
  const hint = retryHint(2)
  expect(hint).toBe(
    'Fix the cause of each block and submit again. Use `override` only for a block that cannot be fixed before the landing: give a reason for each failed gate ID you name. 2 of 3 override attempts left for this tip.',
  )
  expect(hint.indexOf('Fix the cause')).toBeLessThan(hint.indexOf('`override`'))
  expect(retryHint(0)).toBe(
    'No override attempt is left for this tip; fix the cause and submit normally.',
  )
})

const input = {
  submissionId: '7-ab12cd3',
  conversationId: 7,
  sourceEntry: 12,
  source: '/repo',
  target: 'main',
  tip: 'a'.repeat(40),
  divergence: 'None',
}

it('moves on with a technical error and aborts the gate signal after ten minutes', async () => {
  vi.useFakeTimers()
  let signal: AbortSignal | undefined
  const gate: LandingGate = (context) => {
    signal = context.signal
    return new Promise(() => {})
  }
  const verdict = runGate(gate, input)
  await vi.advanceTimersByTimeAsync(599_999)
  expect(signal?.aborted).toBe(false)
  await vi.advanceTimersByTimeAsync(1)
  expect(await verdict).toEqual({ result: 'error', message: 'Timed out after 10 min' })
  expect(signal?.aborted).toBe(true)
  expect(vi.getTimerCount()).toBe(0)
})

it('takes its deadline as an injected limit', async () => {
  vi.useFakeTimers()
  const verdict = runGate(() => new Promise(() => {}), input, undefined, { deadline: 1 })
  await vi.advanceTimersByTimeAsync(1000)
  expect(await verdict).toEqual({ result: 'error', message: 'Timed out after 1 s' })
})

it('stops waiting for a gate that ignores cancellation of the lander task', async () => {
  const controller = new AbortController()
  const verdict = runGate(() => new Promise(() => {}), input, controller.signal)
  controller.abort(new Error('Task cancelled'))
  await expect(verdict).rejects.toThrow('Task cancelled')
})

it('keeps a tip’s attempt limit if the conversation returns to that tip', () => {
  const record = { attempts: {} }
  recordSubmission(record, input, 'normal-1', false)
  recordGateFailure(record, 'normal-1', ['audit'])
  for (let attempt = 0; attempt < 3; attempt++)
    recordSubmission(record, input, `override-${attempt}`, true)

  const next = { ...input, tip: 'b'.repeat(40) }
  recordSubmission(record, next, 'normal-2', false)
  expect(attemptsLeft(record, next)).toBe(3)
  recordSubmission(record, input, 'normal-3', false)
  recordGateFailure(record, 'normal-3', ['audit'])
  expect(overrideRefusal(record, input, { audit: 'Reviewed' }, () => true)).toContain(
    'used its 3 override attempts',
  )
})

it('does not use the verdict of a normal submit superseded by another normal submit', () => {
  const record = { attempts: {} }
  recordSubmission(record, input, 'normal-1', false)
  recordSubmission(record, input, 'normal-2', false)
  recordGateFailure(record, 'normal-1', ['audit'])
  expect(overrideRefusal(record, input, { audit: 'Reviewed' }, () => true)).toContain(
    'Submit normally first',
  )
})
