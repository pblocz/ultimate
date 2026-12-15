import { CircleCheckIcon, GitForkIcon, StickyNoteIcon, SunriseIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { MessageResponse } from '@/components/ai/message'
import { ComposerModes, defineWebExtension, provide, useUltimate } from '@/sdk'
import type { EntryRecord, ToolCallView } from '@/sdk'
import { ROOT_CONVERSATION_ID } from '@earendil-works/pi-durable'
import { ConversationRef } from '@ultimate/ext/conversations/ui.tsx'
import { ModelTargetPoint } from '@ultimate/ext/models/ui.tsx'
import { Unlisted } from '@ultimate/ext/sidebar/ui.tsx'
import { BranchFolderPicker, useBranchMode, useBranchTarget } from './branchmode.tsx'
import { Conversations, Seen } from './sidebar.tsx'
import { NotifyCall } from './calls.tsx'

/** The project's keeper conversation, which no sidebar list shows: the project bar stands for it. */
const keeperRows = new Set([ROOT_CONVERSATION_ID])

/** A branch started from this conversation: a quiet divider, never a model message. */
function Branched({ entry }: { entry: EntryRecord }) {
  const { switchConversation } = useUltimate()
  const { branch, intent } = entry.data as { branch: number; intent: string }
  return (
    <button
      className="flex w-full min-w-0 cursor-pointer items-center gap-3 font-mono text-[11px] text-muted-foreground/70 before:h-px before:flex-1 before:bg-border/70 after:h-px after:flex-1 after:bg-border/70 hover:text-foreground"
      data-lineage-branched={branch}
      onClick={() => switchConversation(branch)}
      title={`Open #${branch}`}
      type="button"
    >
      <span className="flex max-w-[70%] min-w-0 items-center gap-1.5">
        <GitForkIcon className="size-3 shrink-0" />
        <span className="shrink-0">Branched →</span>
        <ConversationRef id={branch} title={intent} />
      </span>
    </button>
  )
}

/** The wake-up after a manual compaction of @ultimate: a quiet divider, not a user bubble. */
function Woken() {
  return (
    <div
      className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground/70 before:h-px before:flex-1 before:bg-border/70 after:h-px after:flex-1 after:bg-border/70"
      data-lineage-woken
    >
      <span className="flex items-center gap-1.5">
        <SunriseIcon className="size-3 shrink-0" />
        woke after compaction
      </span>
    </div>
  )
}

/** A conversation this one asked `notify` about has finished: its title and last answer. */
function Finished({ entry }: { entry: EntryRecord }) {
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
function NoteCard({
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

/** A note another conversation (or the lander, or a quiet `notify`) left here. */
export function Note({ entry, core }: { entry: EntryRecord; core: React.ReactNode }) {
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

/** The `note` tool as the note it left; a failed call keeps the generic card with its error. */
function NoteCall({ call, core }: { call: ToolCallView; core: ReactNode }) {
  if (call.status === 'error' || call.status === 'interrupted') return core
  const left = /^Left a note in #(\d+)\.$/.exec(call.output)
  const to = left ? Number(left[1]) : call.args.to
  return (
    <NoteCard
      id={typeof to === 'number' ? to : typeof to === 'string' ? to : undefined}
      label="Note →"
      note="left"
      text={typeof call.args.text === 'string' ? call.args.text : ''}
    />
  )
}

export default defineWebExtension({
  slots: {
    'composer.toolbar': [{ component: BranchFolderPicker, order: -1 }],
    sidebar: [{ component: Conversations, order: 100 }],
    overlay: [Seen],
  },
  provides: [
    provide(ComposerModes, useBranchMode),
    provide(ModelTargetPoint, useBranchTarget),
    provide(Unlisted, () => keeperRows),
  ],
  tools: { note: NoteCall, notify: NotifyCall },
  entries: {
    'lineage.branched': Branched,
    'lineage.note': Note,
    'lineage.finished': Finished,
    'lineage.woken': Woken,
  },
})
