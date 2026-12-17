import type { UserMessage } from '@earendil-works/pi-ai'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { ArrowUpIcon, BotIcon, MailIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  cn,
  defineWebExtension,
  events,
  Provided,
  UserText,
  useConversation,
  useTranscript,
} from '@/sdk'
import { Address, useAccentOf } from '@ultimate/ext/messages/ui.tsx'
import { AgentSender } from '@ultimate/ext/subagents/ui.tsx'
import { firstLine, lastInput, oneLine, pinText } from './message.tsx'
import { useRowAbove } from './place.tsx'
import { InputSummary } from './ui.tsx'

const PIN_ROW =
  'flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md border px-2.5 text-left shadow-sm transition-colors max-sm:-mx-3 max-sm:h-[34px] max-sm:w-[calc(100%+1.5rem)] max-sm:rounded-none max-sm:border-x-0 max-sm:px-3 max-sm:shadow-none'
const NEUTRAL = 'border-border/80 bg-secondary/80 hover:bg-accent'
const PIN_LABEL =
  'min-w-0 max-w-[150px] shrink-0 truncate font-mono text-[10.5px] tracking-[0.02em] max-sm:max-w-[120px]'
const PIN_TEXT =
  'min-w-0 flex-1 truncate whitespace-nowrap text-[13px] leading-[1.4] text-foreground/90'
const PIN_ICON = 'size-3.5 shrink-0'
const MUTED_LABEL = 'text-muted-foreground/85'

/** One row of the strip: icon, label, one line of text and the jump arrow, in the source's tone or the neutral row. */
function PinButton({
  label,
  text,
  marked = false,
  row,
  onJump,
}: {
  label: ReactNode
  text: string
  /** A typed user message keeps `UserText`, so its mentions read as they do in the bubble. */
  marked?: boolean
  /** The source's tint, edge, label color and icon; absent for the neutral row. */
  row?: { fill: string; edge: string; tone: string; icon: ReactNode }
  onJump: () => void
}) {
  return (
    <button
      aria-label="Jump to the last input"
      className={cn(PIN_ROW, row ? cn(row.fill, row.edge) : NEUTRAL)}
      data-ui="last-user-pin"
      onClick={onJump}
      title={text}
      type="button"
    >
      {row?.icon}
      <span className={cn(PIN_LABEL, row ? row.tone : MUTED_LABEL)}>{label}</span>
      {marked ? (
        <UserText className={PIN_TEXT} text={text} />
      ) : (
        <span className={PIN_TEXT}>{text}</span>
      )}
      <ArrowUpIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground/75" />
    </button>
  )
}

/** The neutral row: a typed user message, a message from the user, or any input with no source of its own. */
function NeutralPin({
  label,
  text,
  marked,
  onJump,
}: {
  label: string
  text: string
  marked?: boolean
  onJump: () => void
}) {
  return <PinButton label={label} marked={marked} onJump={onJump} text={text} />
}

type MessageData = {
  from: number | 'user' | 'remote'
  text: string
  remote?: { project: string; machine: string }
}

/** A message or reply from another conversation in its sender's accent, with the mail icon. */
function MessagePin({
  origin,
  onJump,
}: {
  origin: MessageData & { from: number | 'remote' }
  onJump: () => void
}) {
  const accent = useAccentOf(origin.from)
  return (
    <PinButton
      label={<Address id={origin.from} remote={origin.remote} />}
      onJump={onJump}
      row={{
        fill: accent.fill,
        edge: accent.edge,
        tone: accent.name,
        icon: <MailIcon aria-hidden="true" className={cn(PIN_ICON, accent.name)} />,
      }}
      text={oneLine(origin.text)}
    />
  )
}

/** A subagent's instruction or report in the brand tone, with the bot icon and its sender. */
function SubagentPin({ entry, onJump }: { entry: EntryRecord; onJump: () => void }) {
  const origin = entry.data as {
    kind: 'instruction' | 'report'
    sender: number
    agent: string
    body: string
  }
  return (
    <PinButton
      label={<AgentSender origin={origin} />}
      onJump={onJump}
      row={{
        fill: 'bg-brand/5',
        edge: 'border-brand/20',
        tone: 'text-brand',
        icon: <BotIcon aria-hidden="true" className={cn(PIN_ICON, 'text-brand')} />,
      }}
      text={oneLine(origin.body)}
    />
  )
}

/** The strip row of the newest input: its source's label, tone, icon and text. */
function Pin({ entry, onJump }: { entry: EntryRecord; onJump: () => void }) {
  if (entry.kind === 'pi.user') {
    // `lastInput` keeps only a `pi.user` entry whose first model message is the user's.
    const message = entry.model![0] as UserMessage
    return <NeutralPin label="You" marked onJump={onJump} text={pinText(message)} />
  }
  if (entry.kind === 'board.message' || entry.kind === 'board.reply') {
    const data = entry.data as MessageData
    if (data.from === 'user')
      return <NeutralPin label="You" onJump={onJump} text={oneLine(data.text)} />
    return <MessagePin origin={data as MessageData & { from: number | 'remote' }} onJump={onJump} />
  }
  if (entry.kind === 'subagents.instruction' || entry.kind === 'subagents.report')
    return <SubagentPin entry={entry} onJump={onJump} />
  return (
    <Provided input={entry} point={InputSummary}>
      {(line) =>
        line ? (
          <PinButton label={line.label} onJump={onJump} row={line} text={line.text} />
        ) : (
          <NeutralPin label="system" onJump={onJump} text={firstLine(entry)} />
        )
      }
    </Provided>
  )
}

/**
 * The newest input of the shown conversation, pinned at the top of the transcript while its own row is above the
 * view. A click hides the strip before revealing the row, so the row lands below the top pins without its gap.
 */
function LastUserPin() {
  const id = useConversation((conversation) => conversation.id)
  const entries = useTranscript()
  const input = lastInput(entries, id)
  const above = useRowAbove(input?.id)
  const [hiding, setHiding] = useState(false)
  // The reveal moves the row into view in its layout effect, with the strip already gone; this lets the strip return
  // when the row scrolls above the view again.
  useEffect(() => {
    setHiding(false)
  }, [hiding])
  if (!(input && above) || hiding) return null
  const jump = () => {
    setHiding(true)
    events.emit('ultimate:reveal-entry', { conversationId: input.conversation, entryId: input.id })
  }
  return (
    <div className="pointer-events-auto bg-background pb-1 first:pt-2 max-sm:first:pt-2.5">
      <Pin entry={input.entry} onJump={jump} />
    </div>
  )
}

export default defineWebExtension({
  slots: { 'transcript.top': [{ component: LastUserPin, order: 1 }] },
})
