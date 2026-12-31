/** The shared conversation state helpers in lib/message-state.ts. */
import { expect, it } from 'vitest'
import {
  ConversationLogDoc,
  conversationState,
  emptyConversationLog,
  isSettledState,
  settledState,
  stateTone,
  stateWord,
} from '@ultimate/lib/message-state.ts'

const log = (
  messages: {
    from: number | 'user' | 'remote'
    to: number | 'user' | 'remote'
    reply: boolean
    state: string
  }[],
) => ({ messages })

it('reads the conversation log document and its empty value', () => {
  expect(ConversationLogDoc.kind).toBe('board')
  expect(emptyConversationLog).toEqual({ messages: [] })
  expect(conversationState({ id: 1, kind: 'other' }, emptyConversationLog)).toBe('idle')
})

it('keeps a subagent out of awaiting and settles only an answered subagent', () => {
  const openToPrimary = log([{ from: 5, to: 3, reply: true, state: 'delivered' }])
  expect(conversationState({ id: 5, kind: 'other', primary: 3 }, openToPrimary)).toBe('awaiting')
  expect(conversationState({ id: 6, kind: 'other', primary: 3 }, openToPrimary)).toBe('idle')
  // An open message that is not to the primary does not await it.
  expect(
    conversationState(
      { id: 5, kind: 'other', primary: 3 },
      log([{ from: 5, to: 9, reply: true, state: 'delivered' }]),
    ),
  ).toBe('idle')
  expect(conversationState({ id: 5, kind: 'subagent', primary: 3 }, openToPrimary)).toBe('idle')
  // A subagent never waits on a question of its own.
  const ownQuestion = log([{ from: 5, to: 'user', reply: true, state: 'delivered' }])
  expect(conversationState({ id: 5, kind: 'other' }, ownQuestion)).toBe('waits')
  expect(conversationState({ id: 5, kind: 'subagent' }, ownQuestion)).toBe('idle')
  expect(conversationState({ id: 5, kind: 'subagent', runState: 'answered' }, log([]))).toBe('done')
  expect(conversationState({ id: 5, kind: 'subagent', runState: 'idle' }, log([]))).toBe('idle')
  expect(conversationState({ id: 5, kind: 'other', runState: 'answered' }, log([]))).toBe('idle')
  expect(conversationState({ id: 5, kind: 'other', runState: 'working' }, log([]))).toBe('working')
  expect(conversationState({ id: 5, kind: 'other', runState: 'queued' }, log([]))).toBe('working')
})

it('gives each state its word, tone and settled icon', () => {
  expect(stateWord('waits')).toBe('waits on you')
  expect(stateWord('awaiting')).toBe('awaiting @ultimate')
  expect(stateWord('working')).toBe('working')
  expect(stateWord('idle')).toBe('idle')
  expect(stateTone).toEqual({
    paused: 'text-warning',
    working: 'text-brand',
    waits: 'text-amber-700 dark:text-amber-300',
    awaiting: 'text-brand',
    done: 'text-success',
    failed: 'text-error',
  })
  expect(settledState).toEqual({
    waits: { label: 'Waits on you', word: 'Waits on you' },
    awaiting: { label: 'Awaiting @ultimate', word: 'Awaiting @ultimate' },
    done: { label: 'Done: its answer went to its parent', word: 'Done' },
    failed: { label: 'Its latest run failed', word: 'Failed' },
    paused: { label: 'Paused: nothing runs until you resume', word: 'Paused' },
  })
  expect(isSettledState('waits')).toBe(true)
  expect(isSettledState('working')).toBe(false)
})
