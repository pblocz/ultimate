import type { ReactNode } from 'react'
import { definePoint } from '@/sdk'
import type { Message } from './refs.ts'

/** What shows under a message to the user (`questions` provides its answer card). */
export const MessageAnswers = definePoint<Message, ReactNode>('messages.answers')

/**
 * A message to the user that was answered or dismissed, and how: what `questions` draws its answered card from. The
 * card always draws for a message that asked a question; a message that asked none shows the messages extension's own
 * plain reply.
 */
export type AnsweredCard = {
  /** The message that asked. */
  question: Message
  /** The user's reply to it: the record the answers and the note read. */
  answer: Message
  /** How the answer reads: `You answered`, `@ultimate answered for you`, `You dismissed it`. */
  settled: string
  /** The way back to the user's input, when @ultimate settled the card for them. */
  source?: ReactNode
}
/**
 * What a message to the user draws once it was answered or dismissed (`questions` provides its answered card).
 * `messages` draws its own plain reply for a message that asked no question, and keeps that reply as the fallback
 * when no extension provides a card.
 */
export const MessageAnswered = definePoint<AnsweredCard, ReactNode>('messages.answered')

/**
 * The `@name` of a conversation that is not a standing agent (workspaces names its lander). Undefined shows a
 * conversation link.
 */
export const AgentName = definePoint<number, string | undefined>('messages.agent-name')
