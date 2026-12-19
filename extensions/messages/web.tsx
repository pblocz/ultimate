import type { EntryRecord } from '@earendil-works/pi-durable'
import { MailIcon, MessageCircleQuestionIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  api,
  attention,
  cn,
  ConversationKind,
  defineWebExtension,
  events,
  InputSummary,
  provide,
  useConversation,
  useDocOf,
  useEvent,
  TurnAnchors,
  useReady,
  useUltimate,
} from '@/sdk'
import type { InputLine, TurnAnchor } from '@/sdk'
import { plainText } from '@ultimate/lib/plain.ts'
import {
  Address,
  MessageInput,
  BranchCall,
  CompactAnswer,
  MessageCall,
  StretchSummary,
  useAccentOf,
} from './cards.tsx'
import {
  answeredMessages,
  emptyMessages,
  openQuestion,
  scriptMessaged,
  threadRow,
  ultimateCompact,
} from './data.tsx'
import { callerOf } from './caller.ts'
import { AgentMessageCall, Finished, Note } from './notes.tsx'
import { OpenMessages } from './open.tsx'
import { QuestionPointer } from './pointer.tsx'
import { OffscreenQuestions } from './waiting.tsx'
import { CoordinatorDoc, StandingDoc, useDefaultConversation } from '@ultimate/ext/subagents/ui.tsx'
import { accentOf } from './accent.tsx'
import { questionLine } from './plain.ts'
import { MessagesDoc, CallerAction } from './refs.ts'
import type { Message, MessagesData } from './refs.ts'

function MessageAnswerLabel({ entry }: { entry: EntryRecord }) {
  const log = useDocOf(1, MessagesDoc) ?? emptyMessages
  const conversation = useConversation((value) => value.id)
  const messages =
    conversation === undefined ? [] : answeredMessages(log.messages, conversation, entry.id)
  return messages.map((message) => (
    <span
      key={message.id}
      className="inline-flex max-w-full min-w-0 flex-wrap items-center gap-1 text-muted-foreground"
    >
      {message.reply ? '↩ sent to' : 'not sent · one-way from'}{' '}
      <Address id={message.from} remote={message.remote} />
    </span>
  ))
}

/**
 * Stay mounted across surfaces so an Open click can reveal after Agent mounts and loads. `messages:open` names the entry,
 * or the tool call that sent a message (`call`): the response that made it, found in the loaded entries or else in the
 * stored history, which the transcript then pages in. It may name a question to the user instead (`message`, its id in
 * the log), as a link `?conversation=<c>&message=<m>` does once on load.
 */
function MessageNavigation() {
  const { id, entries, loading } = useConversation()
  const { surface, showSurface } = useUltimate()
  // A cold load mounts the overlays first: the transcript that reveals comes with the page.
  const { ready } = useReady()
  const log = useDocOf(1, MessagesDoc)
  const [target, setTarget] = useState<{
    conversation: number
    entry?: number
    call?: string
    message?: number
  }>()
  useEvent('messages:open', (value) => setTarget(value as NonNullable<typeof target>))
  // `?conversation=` stays the shell's; `?message=` leaves the address, so a reload does not jump again.
  useEffect(() => {
    const url = new URL(location.href)
    const message = Number(url.searchParams.get('message'))
    const conversation = Number(url.searchParams.get('conversation'))
    if (!url.searchParams.has('message')) return
    url.searchParams.delete('message')
    history.replaceState(history.state, '', url)
    if (Number.isSafeInteger(message) && Number.isSafeInteger(conversation) && conversation > 0)
      setTarget({ conversation, message })
  }, [])
  // Only a question still waiting on the user, asked in that conversation: otherwise the conversation just opens.
  useEffect(() => {
    if (target?.message === undefined || !log) return
    const asked = log.messages.find((m) => m.id === target.message)
    if (asked?.call && asked.from === target.conversation && openQuestion(asked)) {
      showSurface('agent')
      setTarget({ conversation: target.conversation, call: asked.call })
    } else setTarget(undefined)
  }, [target, log, showSurface])
  useEffect(() => {
    if (
      !target ||
      target.message !== undefined ||
      !ready ||
      surface !== 'agent' ||
      id !== target.conversation ||
      loading
    )
      return undefined
    const { call } = target
    // The call that sent the message, where its card shows: the response's top may be text before it.
    const toolCallId = call?.split('/')[0]
    const reveal = (entry: number) =>
      events.emit('ultimate:reveal-entry', { conversationId: id, entryId: entry, toolCallId })
    const loaded = target.entry ?? (toolCallId && callerOf(entries, toolCallId)?.id)
    if (loaded) {
      // Cleared in the frame: clearing it first re-runs this effect, whose cleanup cancelled the frame before it revealed.
      const frame = requestAnimationFrame(() => {
        setTarget(undefined)
        reveal(loaded)
      })
      return () => cancelAnimationFrame(frame)
    }
    setTarget(undefined)
    if (call)
      api.action(CallerAction, { conversation: id, call }).then(
        ({ entry }) => entry !== undefined && reveal(entry),
        // The conversation is open either way; only the scroll to the question is lost.
        () => undefined,
      )
    return undefined
  }, [surface, id, entries, loading, target, ready])
  return null
}

type BoardOrigin = {
  from: number | 'user' | 'remote'
  text: string
  remote?: { project: string; machine: string }
}

function boardOrigin(entry: EntryRecord): BoardOrigin | undefined {
  return entry.kind === 'board.message' || entry.kind === 'board.reply'
    ? (entry.data as BoardOrigin)
    : undefined
}

/** The input strip line of a message or reply: `You` in the neutral row, or its sender's accent and mail icon. */
function useMessageInput(entry: EntryRecord): InputLine | undefined {
  const origin = boardOrigin(entry)
  const accent = useAccentOf(origin && origin.from !== 'user' ? origin.from : 'user')
  if (!origin) return undefined
  if (origin.from === 'user') return { label: 'You', text: plainText(origin.text) }
  return {
    label: <Address id={origin.from} remote={origin.remote} />,
    text: plainText(origin.text),
    tint: {
      fill: accent.fill,
      edge: accent.edge,
      tone: accent.name,
      icon: <MailIcon aria-hidden="true" className={cn('size-3.5 shrink-0', accent.name)} />,
    },
  }
}

/** One line of a question card's text: its first question without marks, else the first line of the message text. */
const questionText = (message: Pick<Message, 'text' | 'questions'>) => {
  const asked = questionLine(message)
  if (asked !== undefined) return asked
  const line = message.text.split('\n').find((text) => text.trim())
  return line ? plainText(line) : ''
}

/** The strip line of a question card: its sender address, the card's accent fill and edge, a question icon and text. */
function questionInput(message: Message, destination: number | undefined): InputLine {
  const accent = accentOf(message.from === destination ? 'ultimate' : message.from)
  return {
    label: <Address id={message.from} remote={message.remote} />,
    text: questionText(message),
    tint: {
      fill: accent.fill,
      edge: accent.edge,
      tone: accent.name,
      icon: (
        <MessageCircleQuestionIcon
          aria-hidden="true"
          className={cn('size-3.5 shrink-0', accent.name)}
        />
      ),
    },
  }
}

/**
 * The blocking `ask_user` question cards of the shown conversation, in transcript order: a turn anchor at each card
 * that has its message in the log. A `wait: false` call and a call refused before any card showed give no anchor.
 */
function useTurnAnchors({
  conversation,
  entries,
}: {
  conversation: number | undefined
  entries: readonly EntryRecord[]
}): TurnAnchor[] {
  const messages = useDocOf(1, MessagesDoc)?.messages
  const { id: destination } = useDefaultConversation()
  if (!messages) return []
  const anchors: TurnAnchor[] = []
  for (const entry of entries) {
    if (entry.conversationId !== conversation) continue
    const model = entry.model?.[0]
    if (model?.role !== 'assistant') continue
    for (const block of model.content) {
      if (block.type !== 'toolCall' || block.name !== 'ask_user') continue
      if ((block.arguments as { wait?: unknown } | undefined)?.wait === false) continue
      const message = messages.find((item) => item.call === block.id)
      if (!message) continue
      anchors.push({
        entryId: entry.id,
        toolCallId: block.id,
        line: questionInput(message, destination),
      })
    }
  }
  return anchors
}

export default defineWebExtension({
  slots: {
    overlay: [MessageNavigation],
    'composer.status': [OpenMessages],
    // Under the pinned prompt, which comes first, so a mark never covers it.
    'transcript.top': [{ component: OffscreenQuestions, order: 1 }],
  },
  entries: {
    'board.message': MessageInput,
    'board.reply': MessageInput,
    // Kept stored entry names: old transcripts keep their note and finished cards here.
    'lineage.note': Note,
    'lineage.finished': Finished,
    'board.asked': attention(QuestionPointer),
    'board.answered': () => null,
    'board.user-input': () => null,
    // Retired: triage's wake-up pointer in older transcripts.
    'board.wake': () => null,
    // The agent's reminder of the questions still open; the user sees them in the Inbox.
    'board.open': () => null,
    'pi.assistant': CompactAnswer,
  },
  tools: {
    agent_message: AgentMessageCall,
    ask_user: MessageCall,
    report_user: MessageCall,
    branch: BranchCall,
  },
  compact: {
    when: (conversation, docs) =>
      ultimateCompact(conversation, docs[StandingDoc.kind], docs[CoordinatorDoc.kind]?.name),
    tools: [
      'agent_message',
      'ask_user',
      'report_user',
      'branch',
      'workspace',
      // A script that messaged you stays visible, so its messages show as bubbles, even when it was interrupted.
      (call, docs) => scriptMessaged(call, docs.board as MessagesData | null | undefined),
    ],
    docs: ['board', StandingDoc.kind, CoordinatorDoc.kind],
    // Your inputs and @ultimate's messages to you are what you read; everything between recedes into one line.
    thread: (row, docs) => threadRow(row, docs.board as MessagesData | null | undefined),
    summary: StretchSummary,
  },
  answerLabels: [MessageAnswerLabel],
  // The `branch` tool labels the coordinator branches it starts; the title bar names their kind before the agent.
  provides: [
    provide(ConversationKind, (conversation) =>
      conversation?.label === 'coordinator' ? 'branch · coordinator' : undefined,
    ),
    provide(InputSummary, useMessageInput),
    provide(TurnAnchors, useTurnAnchors),
  ],
})
