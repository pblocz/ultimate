import type { ReactNode } from 'react'
import { definePoint } from '@/sdk'
import type { Message } from './refs.ts'

/** What shows under a message to the user (`questions` provides its answer card). */
export const MessageAnswers = definePoint<Message, ReactNode>('messages.answers')

/**
 * A message to the user that was answered or dismissed, and how: what `questions` draws its answered card from. A
 * reply that names no question leaves the messages extension's own text block.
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
/** What an answered message shows in place of its plain reply (`questions` provides its answered card). */
export const MessageAnswered = definePoint<AnsweredCard, ReactNode>('messages.answered')

/**
 * The `@name` of a conversation that is not a standing agent (workspaces names its lander). Undefined shows a
 * conversation link.
 */
export const AgentName = definePoint<number, string | undefined>('messages.agent-name')
