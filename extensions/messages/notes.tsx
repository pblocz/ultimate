/**
 * The note cards in transcripts: a note another conversation left (`lineage.note`), a conversation that finished
 * (`lineage.finished`), and the `agent_message {wake: false}` call that left one.
 */
import type { EntryRecord } from '@earendil-works/pi-durable'
import { CircleCheckIcon, StickyNoteIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { MessageResponse } from '@/components/ai/message'
import { useUltimate } from '@/sdk'
import type { ToolCallView } from '@/sdk'
import { ConversationRef } from '@ultimate/ext/conversations/ui.tsx'
import { MessageCall } from './cards.tsx'

/** A conversation that moved on: its title and last answer, as a quiet card. */
export function Finished({ entry }: { entry: EntryRecord }) {
  const { switchConversation } = useUltimate()
  const { from, title, text } = entry.data as { from: number; title?: string; text: string }
  return (
    <section
      className="min-w-0 rounded-md border border-l-2 border-border border-l-success/70 bg-muted/20"
      data-lineage-finished={from}
    >
      <header className="flex min-w-0 items-center gap-2 border-b border-border/60 px-3 py-2 font-mono text-[11px] text-muted-foreground">
        <CircleCheckIcon className="size-3.5 shrink-0 text-success" />
        <button
          className="flex min-w-0 cursor-pointer items-center gap-1.5 text-left text-foreground hover:underline"
          onClick={() => switchConversation(from)}
          title={`Open #${from}`}
          type="button"
        >
          <ConversationRef id={from} title={title} />
          <span className="shrink-0">finished</span>
        </button>
      </header>
      <div className="min-w-0 px-3 py-2.5 text-[13px] leading-relaxed">
        <MessageResponse>{text}</MessageResponse>
      </div>
    </section>
  )
}

/** A note between conversations, tinted yellow: as received (`Note from #N`) and as left (`Note → #N`). */
export function NoteCard({
  label,
  id,
  text,
  note,
}: {
  label: string
  id?: number | string
  text: string
  note: 'received' | 'left'
}) {
  const { switchConversation } = useUltimate()
  return (
    <section
      className="min-w-0 rounded-md border border-l-2 border-note/25 border-l-note/60 bg-note/6"
      data-lineage-note={note}
    >
      <header className="flex min-w-0 items-center gap-2 border-b border-note/15 px-3 py-2 font-mono text-[11px] text-foreground">
        <StickyNoteIcon className="size-3.5 shrink-0 text-note" />
        {label}
        {typeof id === 'number' ? (
          <button
            className="min-w-0 cursor-pointer hover:underline"
            onClick={() => switchConversation(id)}
            title={`Open #${id}`}
            type="button"
          >
            <ConversationRef id={id} />
          </button>
        ) : (
          id
        )}
      </header>
      <div className="min-w-0 px-3 py-2.5 text-[13px] leading-relaxed">
        <MessageResponse>{text}</MessageResponse>
      </div>
    </section>
  )
}

/** A note another conversation (or the lander, or a quiet finished note) left here. */
export function Note({ entry, core }: { entry: EntryRecord; core: ReactNode }) {
  const { from, text, source } = entry.data as {
    from?: number
    text: string
    source?: 'lander' | 'finished' | 'main'
  }
  if (source === 'lander') return core
  if (source === 'finished') return <Finished entry={entry} />
  // A note an older conversation received when it resumed: its text, without a card that names what it was.
  if (source === 'main')
    return (
      <p
        className="min-w-0 text-[12.5px] leading-relaxed break-words whitespace-pre-wrap text-muted-foreground"
        data-lineage-note="main"
      >
        {text}
      </p>
    )
  return <NoteCard id={from} label="Note from" note="received" text={text} />
}

/** The `agent_message {wake: false}` call as the yellow note it left; a failed call keeps the generic card. */
function NoteCall({ call, core }: { call: ToolCallView; core: ReactNode }) {
  if (call.status === 'error' || call.status === 'interrupted') return core
  const left = /^Left a note in #(\d+)\.$/.exec(call.output)
  const raw = left ? Number(left[1]) : call.args.to
  const id =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string' && /^#?\d+$/.test(raw)
        ? Number(raw.replace('#', ''))
        : typeof raw === 'string'
          ? raw
          : undefined
  return (
    <NoteCard
      id={id}
      label="Note →"
      note="left"
      text={typeof call.args.text === 'string' ? call.args.text : ''}
    />
  )
}

/** The `agent_message` call card: a note for `wake: false`, else the standard message card. */
export function AgentMessageCall({ call, core }: { call: ToolCallView; core: ReactNode }) {
  if (call.args.wake === false) return <NoteCall call={call} core={core} />
  return <MessageCall call={call} core={core} />
}
