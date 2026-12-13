/**
 * Messages for other extensions' browser code: its document and sent event, what waits on the user's answer, the
 * pieces a message card is drawn from, a row's state mark, and the point where an optional extension adds to a message
 * (its answer card).
 */
export {
  conversationState,
  emptyMessages,
  isOpen,
  isOwed,
  openQuestion,
  stateTone,
  stateWord,
  waitingOnUser,
} from './data.tsx'
export type { ConversationState } from './data.tsx'
export type { MessagesData } from './refs.ts'
export { MessagesDoc, MessageSent } from './refs.ts'
export { accentOf } from './accent.tsx'
export { Address, Body, Bubble, MessageImages, useAccentOf } from './cards.tsx'
export { isSettledState, settledState, StateMark } from './mark.tsx'
export type { SettledState } from './mark.tsx'
export { AgentName, MessageAnswered, MessageAnswers } from './points.tsx'
export type { AnsweredCard } from './points.tsx'
export { plainText, questionLine, replyOf } from './plain.ts'
export type { ReplyPart } from './plain.ts'
