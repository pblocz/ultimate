import type { EntryRecord } from '@earendil-works/pi-durable'
import { describe, expect, it } from 'vitest'
import { accentOf } from '../../accent.tsx'
import { callerOf } from '../../caller.ts'
import {
  answerTo,
  answeredMessages,
  branchAsked,
  branchStarted,
  messageStatus,
  offscreen,
  openMessages,
  outgoingState,
  sentStatus,
  waitingOnUser,
} from '../../data.tsx'
import { conversationState, stateWord } from '@ultimate/lib/message-state.ts'
import type { Message } from '../../refs.ts'

const response = (id: number, calls: string[]) =>
  ({
    id,
    conversationId: 7,
    kind: 'pi.assistant',
    model: [
      {
        role: 'assistant',
        content: calls.map((call) => ({ type: 'toolCall', id: call, name: 'message' })),
      },
    ],
  }) as unknown as EntryRecord

describe('offscreen', () => {
  it('points each way at the nearest question out of view, counting those that way, never at those in view', () => {
    expect(
      offscreen([
        { key: 1, place: 'above' },
        { key: 2, place: 'above' },
        { key: 3, place: 'visible' },
        { key: 4, place: 'below' },
        { key: 5, place: 'below' },
      ]),
    ).toEqual({ up: { count: 2, nearest: 2 }, down: { count: 2, nearest: 4 } })
    expect(offscreen([{ key: 1, place: 'visible' }])).toEqual({ up: undefined, down: undefined })
  })
})

describe('callerOf', () => {
  const entries = [response(1, ['a']), response(2, ['b', 'c'])]
  it('finds the response whose tool call sent a message', () => {
    expect(callerOf(entries, 'c')?.id).toBe(2)
    expect(callerOf(entries, 'a')?.id).toBe(1)
  })
  it('finds nothing for a call outside the loaded entries', () => {
    expect(callerOf(entries, 'z')).toBeUndefined()
  })
})

describe('messages answer labels', () => {
  const request = {
    id: 1,
    from: 'user' as const,
    to: 2,
    text: 'Question',
    at: 0,
    reply: true,
    state: 'answered' as const,
    answer: 10,
  }
  it('selects a reply-enabled request for the answering entry', () => {
    expect(answeredMessages([request], 2, 10)).toEqual([request])
  })
  it('includes one-way deliveries without requiring the answered state', () => {
    const oneWay = { ...request, from: 4, reply: false, state: 'delivered' as const }
    expect(answeredMessages([oneWay], 2, 10)).toEqual([oneWay])
  })
  it('ignores other answers, conversations and requests with no answer', () => {
    expect(
      answeredMessages(
        [
          { ...request, answer: 11 },
          { ...request, to: 3 },
          { ...request, answer: undefined },
        ],
        2,
        10,
      ),
    ).toEqual([])
  })
  it('keeps every matching request in log order, excluding outgoing replies', () => {
    const second = { ...request, id: 2, from: 4, reply: false }
    expect(answeredMessages([request, second, { ...request, id: 3, to: 'user' }], 2, 10)).toEqual([
      request,
      second,
    ])
  })
})

describe('compact messages', () => {
  const base = { text: '', at: 0, reply: true, state: 'delivered' as const }
  // #2 is @ultimate, #4 a branch it started.
  const messages: Message[] = [
    { ...base, id: 1, from: 2, to: 'user' }, // @ultimate asks the user
    { ...base, id: 2, from: 'user', to: 2 }, // the user asks @ultimate
    { ...base, id: 3, from: 2, to: 4 }, // @ultimate asks the branch
    { ...base, id: 4, from: 2, to: 4, state: 'answered' },
    { ...base, id: 5, from: 4, to: 2, reply: false, re: 4 }, // the branch's answer
    { ...base, id: 6, from: 2, to: 'user', reply: false }, // one-way update
    { ...base, id: 7, from: 'user', to: 4, state: 'sent' },
    { ...base, id: 8, from: 2, to: 4, state: 'failed' },
  ]
  it('says who waits: open questions to the user apart from other open requests', () => {
    expect(messages.map(messageStatus)).toEqual([
      'yours',
      'waiting',
      'waiting',
      'answered',
      'reply',
      'one-way',
      'waiting',
      'failed',
    ])
    expect(messageStatus({ ...messages[5], state: 'sent' })).toBe('sending')
  })
  it('counts only open reply-enabled questions to the user', () => {
    // #1 is open; the one-way update, the answered and sending ones and those to others do not wait on the user.
    expect(
      waitingOnUser({
        messages: [
          ...messages,
          { ...base, id: 9, from: 2, to: 'user', state: 'answered' },
          { ...base, id: 10, from: 2, to: 'user', state: 'sent' },
          { ...base, id: 11, from: 2, to: 'user', state: 'dismissed' },
        ],
        next: 12,
      }),
    ).toBe(1)
    expect(waitingOnUser({ messages: [], next: 1 })).toBe(0)
  })
})

describe('sender accents', () => {
  it('gives the user the brand colour and conversations a palette colour, the same one every time', () => {
    expect(accentOf('user')).toEqual({
      fill: 'bg-brand/5',
      edge: 'border-brand/20',
      name: 'text-brand',
    })
    expect(accentOf(97078)).toBe(accentOf(97078))
    const conversations = [2, 3, 4, 5, 6, 7].map(accentOf)
    expect(new Set(conversations).size).toBe(6)
    expect(conversations.map((accent) => accent.name)).not.toContain('text-brand')
  })
  it('gives @ultimate a fixed purple apart from the palette and the remote violet', () => {
    const ultimate = accentOf('ultimate')
    expect(ultimate.name).toBe('text-purple-700 dark:text-purple-300')
    expect([2, 3, 4, 5, 6, 7].map(accentOf)).not.toContain(ultimate)
    expect(accentOf('remote')).not.toBe(ultimate)
  })
})

describe('answerTo', () => {
  const base = { text: 'Ship it?', at: 100, state: 'answered' as const }
  const log: Message[] = [
    { ...base, id: 1, from: 4, to: 7, reply: true, answer: 30 },
    { ...base, id: 2, from: 7, to: 'user', reply: true, call: 'ask' },
    { ...base, id: 3, from: 'user', to: 7, reply: false, re: 2 },
    { ...base, id: 4, from: 7, to: 5, reply: true, call: 'tell' },
  ]
  it('pairs a question with your answer', () => {
    expect(answerTo(log, log[1])?.id).toBe(3)
    expect(answerTo(log, log[3])).toBeUndefined()
  })
})

describe('a sent message the log no longer holds', () => {
  const message: Message = {
    id: 1,
    from: 2,
    to: 'user',
    text: 'Ship it?',
    at: 0,
    reply: true,
    state: 'delivered',
  }
  it('reads as sending only while its call runs, then shows no state', () => {
    expect(sentStatus(undefined, true)).toBe('sending')
    expect(sentStatus(undefined, false)).toBeUndefined()
    expect(sentStatus(message, false)).toBe('yours')
    expect(outgoingState(undefined, true, true)).toBe('sending')
    expect(outgoingState(undefined, true, false)).toBeUndefined()
    expect(outgoingState(message, true, false)).toBe('awaiting your reply')
    expect(outgoingState({ ...message, reply: false }, true, false)).toBe('delivered')
  })
})

/** A log of reply-expected questions from conversation 2 to the user, each overridable. */
const messagesLog = (...messages: Partial<Message>[]) => ({
  messages: messages.map((message, index) => ({
    id: index + 1,
    from: 2,
    to: 'user' as const,
    text: 'Question',
    at: 0,
    reply: true,
    state: 'delivered' as const,
    ...message,
  })),
  next: messages.length + 1,
})

describe('conversation state', () => {
  const primary = { id: 2, kind: 'primary' as const }
  const toUser = messagesLog({ from: 2, to: 'user' })

  it('is paused, not working, while a pause parks its run', () => {
    expect(conversationState({ ...primary, busy: true, parked: true }, toUser)).toBe('paused')
    expect(
      conversationState({ ...primary, runState: 'working', parked: true }, messagesLog()),
    ).toBe('paused')
  })

  it('is working while it runs or has input queued, before anything else', () => {
    expect(conversationState({ ...primary, busy: true }, messagesLog())).toBe('working')
    expect(conversationState({ ...primary, runState: 'working' }, messagesLog())).toBe('working')
    expect(conversationState({ ...primary, runState: 'queued' }, messagesLog())).toBe('working')
  })

  it("waits only on its own open question, never for another conversation's card", () => {
    // The bug: @ultimate's row said `waits on you` for a card that a branch or a chat asked the user; the Inbox
    // holds that card, and the count under @ultimate's row.
    const asked = messagesLog({ from: 5, to: 'user' }, { from: 6, to: 'user' })
    expect(conversationState({ ...primary, busy: true }, asked)).toBe('working')
    expect(conversationState({ ...primary, runState: 'answered' }, asked)).toBe('idle')
    // A branch's question to @ultimate waits on it, not on the user.
    expect(conversationState({ ...primary, busy: true }, messagesLog({ from: 5, to: 2 }))).toBe(
      'working',
    )
  })

  it('waits for the primary agent with an open question to the user', () => {
    expect(conversationState({ ...primary, runState: 'answered' }, toUser)).toBe('waits')
    expect(conversationState({ ...primary, runState: 'answered' }, messagesLog())).toBe('idle')
    expect(
      conversationState({ ...primary, runState: 'answered' }, messagesLog({ state: 'answered' })),
    ).toBe('idle')
  })

  it('waits for a non-subagent question of its own, never for a subagent or an unrelated conversation', () => {
    expect(conversationState({ id: 2, kind: 'other', runState: 'answered' }, toUser)).toBe('waits')
    expect(conversationState({ id: 2, kind: 'subagent', runState: 'answered' }, toUser)).not.toBe(
      'waits',
    )
    expect(conversationState({ id: 3, kind: 'other', runState: 'answered' }, toUser)).not.toBe(
      'waits',
    )
  })

  it('waits on the user over working while a branch has its own question open', () => {
    // The bug: a branch whose worker ran showed `working` and hid the question it had asked the user.
    const branch = { id: 2, kind: 'other' as const }
    expect(conversationState({ ...branch, busy: true }, toUser)).toBe('waits')
    expect(conversationState({ ...branch, runState: 'working' }, toUser)).toBe('waits')
    expect(conversationState({ ...branch, busy: true }, messagesLog())).toBe('working')
  })

  it('awaits the primary agent while its reply-expected message to it is open', () => {
    const branch = { id: 5, kind: 'other' as const, runState: 'answered' as const, primary: 3 }
    for (const state of ['sent', 'delivered'] as const)
      expect(conversationState(branch, messagesLog({ from: 5, to: 3, state }))).toBe('awaiting')
    expect(conversationState(branch, messagesLog({ from: 5, to: 3, state: 'answered' }))).toBe(
      'idle',
    )
    expect(conversationState(branch, messagesLog({ from: 5, to: 3, reply: false }))).toBe('idle')
    const log = messagesLog({ from: 5, to: 3 }, { from: 3, to: 5, reply: false })
    expect(conversationState(branch, log)).toBe('awaiting')
    expect(openMessages(log.messages, 5).waiting).toEqual([log.messages[0]])
    expect(openMessages(log.messages, 3).owed).toEqual([log.messages[0]])
    // A coordinator's question to its own worker waits on no one the user watches.
    expect(conversationState(branch, messagesLog({ from: 5, to: 9 }))).toBe('idle')
    // A subagent's question goes to its parent, which answers it in its own run: it never shows as awaiting.
    expect(
      conversationState({ ...branch, kind: 'subagent' }, messagesLog({ from: 5, to: 3 })),
    ).toBe('done')
  })

  it('shows a closed unanswered message as no reply, not waiting or owed', () => {
    const message = messagesLog({ from: 5, to: 3, state: 'unanswered' }).messages[0]
    expect(sentStatus(message, false)).toBe('no reply')
    expect(outgoingState(message, false, false)).toBe('no reply')
    expect(openMessages([message], 3).owed).toEqual([])
    expect(openMessages([message], 5).waiting).toEqual([])
  })

  it('says every state in a word, so a standing row or lane never falls back to idle', () => {
    // A standing agent (not the primary) asking @ultimate shows it, rather than idle.
    const standing = { id: 7, kind: 'other' as const, runState: 'answered' as const, primary: 3 }
    expect(stateWord(conversationState(standing, messagesLog({ from: 7, to: 3 })))).toBe(
      'awaiting @ultimate',
    )
    expect(stateWord('waits')).toBe('waits on you')
    expect(stateWord('failed')).toBe('failed')
    expect(stateWord('done')).toBe('done')
    expect(stateWord('idle')).toBe('idle')
  })

  it('failed when its latest input ended without an answer', () => {
    expect(conversationState({ id: 5, kind: 'other', runState: 'error' }, messagesLog())).toBe(
      'failed',
    )
  })

  it('done for an answered subagent, idle for any other answered conversation', () => {
    expect(
      conversationState({ id: 5, kind: 'subagent', runState: 'answered' }, messagesLog()),
    ).toBe('done')
    expect(conversationState({ id: 5, kind: 'other', runState: 'answered' }, messagesLog())).toBe(
      'idle',
    )
  })
})

describe('branchStarted', () => {
  it('reads the branch, its message and where it runs from the tool result', () => {
    expect(branchStarted('Branch #12 started in a worktree; message 5 sent.')).toEqual({
      id: 12,
      message: 5,
      mode: 'isolated',
    })
    expect(
      branchStarted(
        'Branch #12 started in the shared folder: Isolation needs a Git repository; message 5 sent.',
      ),
    ).toEqual({ id: 12, message: 5, mode: 'shared: Isolation needs a Git repository' })
    expect(branchStarted('Branch #12 started in the shared folder; message 5 sent.')).toEqual({
      id: 12,
      message: 5,
      mode: 'shared',
    })
    // A branch on another folder than the project root names it.
    expect(branchStarted('Branch #12 started in a worktree of src; message 5 sent.')).toEqual({
      id: 12,
      message: 5,
      mode: 'isolated in src',
    })
    expect(
      branchStarted(
        'Branch #12 started in the shared folder /work/notes: Isolation needs a Git repository; message 5 sent.',
      ),
    ).toEqual({
      id: 12,
      message: 5,
      mode: 'shared in /work/notes: Isolation needs a Git repository',
    })
    // A result from a version that never named the mode still points at the branch.
    expect(branchStarted('Branch #12 started; message 5 sent.')).toEqual({
      id: 12,
      message: 5,
      mode: undefined,
    })
    expect(branchStarted('<harness>\n[error] nope\n</harness>')).toBeUndefined()
  })

  it('reads the settings a branch started with, after any mode', () => {
    expect(
      branchStarted('Branch #12 started in a worktree; settings: task ULT-34.4; message 5 sent.'),
    ).toEqual({ id: 12, message: 5, mode: 'isolated', settings: 'task ULT-34.4' })
    // A reason with its own `; ` stays the reason; several keys keep their `, `.
    expect(
      branchStarted(
        'Branch #12 started in the shared folder lib: lib is another repository; list it in the project\'s folders setting to isolate it; settings: task ULT-1, notes {"a":1}; message 5 sent.',
      ),
    ).toEqual({
      id: 12,
      message: 5,
      mode: "shared in lib: lib is another repository; list it in the project's folders setting to isolate it",
      settings: 'task ULT-1, notes {"a":1}',
    })
    expect(branchStarted('Branch #12 started; settings: task ULT-1; message 5 sent.')).toEqual({
      id: 12,
      message: 5,
      mode: undefined,
      settings: 'task ULT-1',
    })
    // Without settings, nothing is added.
    expect(
      Object.keys(branchStarted('Branch #12 started in a worktree; message 5 sent.')!),
    ).not.toContain('settings')
  })

  it('shows what the call asked for while its result is not in, and nothing for an omitted argument', () => {
    expect(branchAsked(true)).toBe('isolated')
    expect(branchAsked(false)).toBe('shared')
    expect(branchAsked(undefined)).toBeUndefined()
  })
})
