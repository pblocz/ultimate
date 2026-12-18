import type { UserMessage } from '@earendil-works/pi-ai'
import type { EntryRecord } from '@earendil-works/pi-durable'
import { ArrowUpIcon } from 'lucide-react'
import { useCallback, useSyncExternalStore } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useStickToBottomContext } from 'use-stick-to-bottom'
import { cn } from 'cn'
import { isInput } from '@ultimate/lib/entries.ts'
import { plainText } from '@ultimate/lib/plain.ts'
import { splitAttachments } from './attachments.ts'
import { AllProvided, Slot } from './boundary.tsx'
import { skillInput, textOf, UserText } from './user-turn.tsx'
import { events } from '../sdk/events.ts'
import { plural } from '../sdk/format.ts'
import { useConversation, useTranscript } from '../sdk/hooks.ts'
import { InputSummary } from '../sdk/types.ts'
import type { InputLine } from '../sdk/types.ts'

const PIN_ROW =
  'flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-md border px-2.5 text-left shadow-sm transition-colors max-sm:-mx-3 max-sm:h-[34px] max-sm:w-[calc(100%+1.5rem)] max-sm:rounded-none max-sm:border-x-0 max-sm:px-3 max-sm:shadow-none'
const NEUTRAL = 'border-border/80 bg-secondary/80 hover:bg-accent'
const PIN_LABEL =
  'min-w-0 max-w-[150px] shrink-0 truncate font-mono text-[10.5px] tracking-[0.02em] max-sm:max-w-[120px]'
const PIN_TEXT =
  'min-w-0 flex-1 truncate whitespace-nowrap text-[13px] leading-[1.4] text-foreground/90'
const MUTED_LABEL = 'text-muted-foreground/85'

/** A row's box in the transcript content: its top and height in viewport pixels. */
export type RowBox = { top: number; height: number }

/** The words of an entry's model input message, if it has one. */
export function inputText(entry: EntryRecord): string {
  const message = entry.model?.[0]
  return message?.role === 'user' ? textOf(message.content) : ''
}

/** The first line of an input entry's text, without Markdown marks. */
export function firstLine(entry: EntryRecord): string {
  const line = inputText(entry)
    .split('\n')
    .find((text) => text.trim())
  return line ? plainText(line) : ''
}

/** What the strip shows for a user message: its words, a skill's name and request, or an attachment count. */
export function pinText(message: Pick<UserMessage, 'content'>): string {
  const words = textOf(message.content)
  const { text, files } = splitAttachments(words)
  const skill = skillInput(text)
  const request = skill ? skill.request : text
  if (request.trim()) return skill ? `/skill:${skill.name} ${request}` : request
  if (skill) return `/skill:${skill.name}`
  const images =
    typeof message.content === 'string'
      ? 0
      : message.content.filter((block) => block.type === 'image').length
  const counts = [
    images > 0 ? plural(images, 'image') : '',
    files.length > 0 ? plural(files.length, 'file') : '',
  ]
  return counts.filter(Boolean).join(' · ')
}

/**
 * The input entry the strip shows: the last input of `conversation` whose row top reached `line`, the reading line at
 * the bottom of the pinned top stack, with a 1 px tolerance below it. An input with no row in the view or a row with no
 * height is skipped. A `pi.user` entry with no user message is not an input that someone wrote.
 */
export function reachedInput(
  entries: readonly EntryRecord[],
  conversation: number | undefined,
  line: number,
  row: (entryId: number) => RowBox | undefined,
): EntryRecord | undefined {
  for (const entry of entries.toReversed()) {
    if (entry.conversationId !== conversation || !isInput(entry)) continue
    if (entry.kind === 'pi.user' && entry.model?.[0]?.role !== 'user') continue
    const box = row(entry.id)
    if (!box || box.height <= 0) continue
    if (box.top <= line + 1) return entry
  }
  return undefined
}

/** The row of `entryId` in the transcript content, or undefined when it has none. */
function rowOf(content: Element | null, entryId: number): RowBox | undefined {
  const row = content?.querySelector(`[data-entry-id="${entryId}"]`)
  if (!row) return undefined
  const box = row.getBoundingClientRect()
  return { top: box.top, height: box.height }
}

/** The reading line: the bottom of the pinned top stack, in viewport pixels. */
function readingLine(pinned: RefObject<HTMLDivElement | null>): number {
  return pinned.current?.getBoundingClientRect().bottom ?? 0
}

/** The input entry whose row top reached the reading line, kept current on scroll and resize. */
function useReachedInput(
  pinned: RefObject<HTMLDivElement | null>,
): EntryRecord | undefined {
  const id = useConversation((conversation) => conversation.id)
  const entries = useTranscript()
  const { scrollRef, contentRef } = useStickToBottomContext()
  const subscribe = useCallback(
    (onChange: () => void) => {
      const scroll = scrollRef.current
      if (!scroll) return () => {}
      scroll.addEventListener('scroll', onChange, { passive: true })
      const resize = new ResizeObserver(onChange)
      resize.observe(scroll)
      if (contentRef.current) resize.observe(contentRef.current)
      if (pinned.current) resize.observe(pinned.current)
      return () => {
        scroll.removeEventListener('scroll', onChange)
        resize.disconnect()
      }
    },
    [scrollRef, contentRef, pinned],
  )
  const snapshot = () =>
    reachedInput(entries, id, readingLine(pinned), (entryId) =>
      rowOf(contentRef.current, entryId),
    )?.id
  const selected = useSyncExternalStore(subscribe, snapshot, snapshot)
  return selected === undefined ? undefined : entries.find((entry) => entry.id === selected)
}

/**
 * One row of the strip: icon, label, one line of text and the jump arrow, in the source's tint or the neutral row.
 */
function PinButton({
  label,
  text,
  marked = false,
  tint,
  onJump,
}: {
  label: ReactNode
  text: string
  /** A typed user message keeps `UserText`, so its mentions read as they do in the bubble. */
  marked?: boolean
  /** The source's tint, edge, label colour and icon; absent for the neutral row. */
  tint?: InputLine['tint']
  onJump: () => void
}) {
  return (
    <button
      aria-label="Jump to the input"
      className={cn(PIN_ROW, tint ? cn(tint.fill, tint.edge) : NEUTRAL)}
      data-ui="input-strip"
      onClick={onJump}
      title={text}
      type="button"
    >
      {tint?.icon}
      <span className={cn(PIN_LABEL, tint ? tint.tone : MUTED_LABEL)}>{label}</span>
      {marked ? (
        <UserText className={PIN_TEXT} text={text} />
      ) : (
        <span className={PIN_TEXT}>{text}</span>
      )}
      <ArrowUpIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground/75" />
    </button>
  )
}

/** The strip row of an input: the core renders a typed user input, and a provider its owner's line. */
function Pin({ entry, onJump }: { entry: EntryRecord; onJump: () => void }) {
  if (entry.kind === 'pi.user') {
    // `reachedInput` keeps only a `pi.user` entry whose first model message is the user's.
    const message = entry.model![0] as UserMessage
    return <PinButton label="You" marked onJump={onJump} text={pinText(message)} />
  }
  return (
    <AllProvided input={entry} point={InputSummary}>
      {(lines) => {
        const line = lines.find((value) => value !== undefined)
        return line ? (
          <PinButton label={line.label} onJump={onJump} text={line.text} tint={line.tint} />
        ) : (
          <PinButton label="system" onJump={onJump} text={firstLine(entry)} />
        )
      }}
    </AllProvided>
  )
}

/**
 * The input of the turn the reader reads, pinned at the top of the transcript below the pinned prompt card. It shows
 * the last input whose row top reached the reading line at the bottom of the pinned top stack. A click jumps to the
 * row, which lands at that line, so the strip keeps showing the same input.
 */
export function InputStrip({ pinned }: { pinned: RefObject<HTMLDivElement | null> }) {
  const entry = useReachedInput(pinned)
  if (!entry) return null
  const jump = () =>
    events.emit('ultimate:reveal-entry', { conversationId: entry.conversationId, entryId: entry.id })
  return (
    <div className="pointer-events-auto bg-background pb-1 first:pt-2 max-sm:first:pt-2.5">
      <Pin entry={entry} onJump={jump} />
    </div>
  )
}

/**
 * What the transcript pins over the top of its rows: the prompt card and other `transcript.top` contributions below
 * order 1, the input strip, then the contributions from order 1 on, such as the offscreen-question marks.
 */
export function TranscriptPins({ pinned }: { pinned: RefObject<HTMLDivElement | null> }) {
  return (
    <>
      <Slot name="transcript.top" below={1} />
      <InputStrip pinned={pinned} />
      <Slot name="transcript.top" from={1} />
    </>
  )
}
