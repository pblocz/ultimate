/**
 * Messages for other extensions' browser code: its document and sent event, what waits on the user's answer, the
 * pieces a message card is drawn from, a row's state mark, and the point where an optional extension adds to a message
 * (its answer card).
 */
export { emptyMessages, isOpen, isOwed, openQuestion, waitingOnUser } from './data.tsx'
export { MessagesDoc, MessageSent } from './refs.ts'
export { accentOf } from './accent.tsx'
export { Address, Body, Bubble, MessageImages, useAccentOf } from './cards.tsx'
export { MessageFiles } from './files.tsx'
export { AgentName, MessageAnswered, MessageAnswers } from './points.tsx'
export type { AnsweredCard } from './points.tsx'
export { questionLine, replyOf } from './plain.ts'
export type { ReplyPart } from './plain.ts'
