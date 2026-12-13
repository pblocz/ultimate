/** A background process in the transcript: its command, its state, its output, and its Kill button while it runs. */
import type { EntryRecord } from '@earendil-works/pi-durable'
import { ArrowUpRightIcon, ChevronRightIcon, XIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { AnsiOutput } from '@/components/ai/ansi-output'
import { Tool, ToolContent, ToolStatusIcon, ToolSection } from '@/components/ai/tool'
import type { ToolState } from '@/components/ai/tool'
import { CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  api,
  defineWebExtension,
  events,
  formatDuration,
  useAction,
  useConversation,
  useNow,
  useTranscript,
} from '@/sdk'
import type { ToolCallView } from '@/sdk'
import { CancelAction, KillAction, StatusAction } from './refs.ts'
import type { ProcessEnd, ProcessRecord } from './refs.ts'

type Details = Partial<ProcessRecord> & {
  output?: string
  waited?: 'cap' | 'cancel' | 'steer'
}

const text = (value: unknown) => (typeof value === 'string' ? value : '')
const detailsOf = (call: ToolCallView): Details => call.details ?? {}
const waiting = (call: ToolCallView) => text(call.args.operation) === 'wait'

/** How long a card has watched: from `startedAt` until `endedAt`, or now while the card still ticks. */
function useSpent(startedAt: number | undefined, endedAt: number | undefined, ticking: boolean) {
  const now = useNow(1000, ticking)
  if (startedAt === undefined) return undefined
  return formatDuration(Math.max(0, (endedAt ?? now) - startedAt))
}

/** Stop the process of a card: its group is signalled, and its record says `killed`. */
function Kill({ id }: { id: string }) {
  const [sent, setSent] = useState(false)
  const kill = () => {
    setSent(true)
    api.action(KillAction, { id }).catch((error: unknown) => {
      setSent(false)
      throw error
    })
  }
  return (
    <button
      aria-label="Kill this process"
      className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
      disabled={sent}
      onClick={kill}
      title="Kill this process and everything it started"
      type="button"
    >
      <XIcon className="size-3" />
    </button>
  )
}

/** Cancel a running wait: the call ends where it is and the process keeps running. */
function CancelWait({ callId }: { callId: string }) {
  const conversationId = useConversation((conversation) => conversation.id)
  const [sent, setSent] = useState(false)
  const cancel = () => {
    setSent(true)
    api.action(CancelAction, { callId }, { conversationId }).catch((error: unknown) => {
      setSent(false)
      throw error
    })
  }
  return (
    <button
      aria-label="Cancel this wait"
      className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
      disabled={sent}
      onClick={cancel}
      title="Cancel this wait; the process keeps running"
      type="button"
    >
      <XIcon className="size-3" />
    </button>
  )
}

/** The entry that holds the call `call` among the entries the page holds, or undefined when it is not there. */
export function findCall(entries: readonly EntryRecord[], call: string | undefined) {
  if (call === undefined) return undefined
  const entry = entries.find((item) =>
    (item.model ?? []).some(
      (message) =>
        Array.isArray(message.content) &&
        message.content.some((block) => block.type === 'toolCall' && block.id === call),
    ),
  )
  return entry?.id
}

/** The way back to the call that started the process, while that call is among the entries the page holds. */
function Reveal({ call }: { call?: string }) {
  const entries = useTranscript()
  const conversationId = useConversation((conversation) => conversation.id)
  const entryId = findCall(entries, call)
  if (entryId === undefined || call === undefined) return undefined
  const reveal = () =>
    events.emit('ultimate:reveal-entry', { conversationId, entryId, toolCallId: call })
  return (
    <button
      aria-label="Show the call that started this process"
      className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
      onClick={reveal}
      title="Show the call that started this process"
      type="button"
    >
      <ArrowUpRightIcon className="size-3" />
    </button>
  )
}

/**
 * A card's header, as `ToolHeader` draws it, with the link to the started call between the facts and the toggle, as the
 * approved cards show. The toggle is a control of its own, so the link is not a button inside a button.
 */
function CardHeader({
  open,
  state,
  title,
  meta,
  call,
  action,
}: {
  open: boolean
  state: ToolState
  title: ReactNode
  meta: ReactNode
  call?: string
  action?: ReactNode
}) {
  return (
    <div className="flex items-center pr-1.5">
      <CollapsibleTrigger className="flex h-8 min-w-0 flex-1 items-center gap-2 px-2.5 text-left transition-colors hover:bg-accent/40">
        <ToolStatusIcon state={state} />
        <span className="shrink-0 font-medium text-foreground">process</span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">{title}</span>
        <span className="flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
          {meta}
        </span>
      </CollapsibleTrigger>
      <Reveal call={call} />
      <CollapsibleTrigger
        aria-label={open ? 'Hide the output' : 'Show the output'}
        className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
      >
        <ChevronRightIcon className="size-3 text-muted-foreground/70 transition-transform group-data-[state=open]/tool:rotate-90" />
      </CollapsibleTrigger>
      {action}
    </div>
  )
}

/** The output of a process, with a caret while it still prints. */
function Output({ output, running }: { output: string; running: boolean }) {
  if (!output)
    return running ? undefined : (
      <ToolSection className="text-muted-foreground/70">no output</ToolSection>
    )
  return (
    <pre className="max-h-80 overflow-auto bg-terminal px-3 py-2 leading-[1.55] whitespace-pre-wrap text-foreground/85">
      <AnsiOutput output={output} />
      {running && (
        <span className="ml-px inline-block h-3.5 w-1.5 animate-pulse-dot bg-brand align-middle" />
      )}
    </pre>
  )
}

/**
 * What the server says about `id` each second while `polling`. A process that ended stops the asks, and the card keeps
 * the last value it got.
 */
function useLiveRecord(id: string | undefined, polling: boolean) {
  const [ended, setEnded] = useState(false)
  const live = useAction(
    StatusAction,
    { id: id ?? '' },
    { enabled: polling && id !== undefined && !ended, every: 1000 },
  )
  useEffect(() => {
    if (live.data !== undefined && live.data.state !== 'running') setEnded(true)
  }, [live.data])
  return live.data
}

/** A `run`, `status`, `output` or `kill` call: the process it works on, with the output the call read. */
function ProcessCall({ call }: { call: ToolCallView }) {
  const details = detailsOf(call)
  const id = details.id
  const operation = text(call.args.operation)
  // The call's result says the process was running; only then does the card ask again.
  const live = useLiveRecord(details.id, call.status === 'done' && details.state === 'running')
  const record: Details = live ?? details
  const alive = record.state === 'running'
  const spent = useSpent(record.startedAt, record.endedAt, alive)
  const [toggled, setToggled] = useState<boolean>()
  // Open while it runs and when it stopped, so its reason is seen; folded once it ended by itself.
  const open = toggled ?? (alive || record.state === 'stopped')
  const state: ToolState = alive
    ? 'running'
    : record.state === 'stopped'
      ? 'interrupted'
      : call.status
  return (
    <Tool onOpenChange={setToggled} open={open}>
      <CardHeader
        action={alive && id ? <Kill id={id} /> : undefined}
        meta={
          <>
            {id && <span className="text-muted-foreground/70">{id}</span>}
            {alive ? (
              spent && <span>{spent}</span>
            ) : record.state === 'done' ? (
              <>
                {spent && <span>{spent}</span>}
                <span>exit {record.exitCode}</span>
              </>
            ) : (
              <span className="text-warning">stopped</span>
            )}
          </>
        }
        open={open}
        state={state}
        // A run is named after its command; any other call names what it does to which process.
        title={
          operation === 'run' || operation === ''
            ? (record.command ?? text(call.args.command))
            : `${operation} ${id ?? ''}`.trim()
        }
      />
      <ToolContent>
        {record.state === 'stopped' && record.reason && (
          <div className="px-2.5 py-2 text-muted-foreground">{record.reason}</div>
        )}
        <Output output={record.output ?? ''} running={alive} />
      </ToolContent>
    </Tool>
  )
}

/** How a wait ended: at its cap, at a notice that ended it, or with the end of its process. */
function WaitMark({ record, blocked }: { record: Details; blocked: boolean }) {
  if (blocked) return undefined
  if (record.waited === 'cap') return <span className="text-warning">still running</span>
  if (record.waited === 'cancel') return <span className="text-warning">cancelled</span>
  if (record.waited === 'steer') return <span className="text-warning">interrupted</span>
  if (record.state === 'stopped') return <span className="text-warning">stopped</span>
  if (record.state !== 'done') return undefined
  return (
    <span className={record.exitCode === 0 ? undefined : 'text-error'}>exit {record.exitCode}</span>
  )
}

/** A `wait` call: the process it blocks on, named by its command, with how long it has waited. */
function WaitCall({ call }: { call: ToolCallView }) {
  const blocked = call.status === 'running'
  const details = detailsOf(call)
  // The call publishes the record when it starts, so the card shows the command and grows its output while it waits.
  const live = useLiveRecord(details.id, blocked)
  // Once the call returned, its own result is the record: a poll taken before the wait ended can be older than it.
  const record: Details = blocked && live ? { ...details, ...live } : details
  const id = record.id
  const spent = useSpent(call.startedAt, call.endedAt ?? record.endedAt, blocked)
  const [toggled, setToggled] = useState<boolean>()
  // Open while it waits, so the output is seen; folded once the call has returned.
  const open = toggled ?? blocked
  return (
    <Tool onOpenChange={setToggled} open={open}>
      <CardHeader
        action={blocked ? <CancelWait callId={call.id} /> : undefined}
        call={record.call}
        meta={
          <>
            <span>wait {id ?? text(call.args.id)}</span>
            {spent && <span>{spent}</span>}
            <WaitMark record={record} blocked={blocked} />
          </>
        }
        open={open}
        state={blocked ? 'running' : call.status}
        title={record.command ?? text(call.args.command)}
      />
      <ToolContent>
        <Output output={record.output ?? ''} running={blocked && record.state === 'running'} />
      </ToolContent>
    </Tool>
  )
}

/** The card the watching task leaves in the conversation: how the process ended, with the last lines it printed. */
function ProcessEndCard({ entry }: { entry: EntryRecord }) {
  const record = entry.data as ProcessEnd
  const stopped = record.state === 'stopped'
  const failed = !stopped && (record.exitCode ?? 0) !== 0
  const [toggled, setToggled] = useState<boolean>()
  // Open when the process failed or was stopped, so its end is seen; folded when it ended cleanly.
  const open = toggled ?? (stopped || failed)
  const spent =
    record.endedAt === undefined
      ? undefined
      : formatDuration(Math.max(0, record.endedAt - record.startedAt))
  return (
    <Tool onOpenChange={setToggled} open={open}>
      <CardHeader
        call={record.call}
        meta={
          <>
            <span className="text-muted-foreground/70">{record.id}</span>
            {spent && <span>{spent}</span>}
            {stopped ? (
              <span className="text-warning">stopped</span>
            ) : (
              <span className={failed ? 'text-error' : undefined}>exit {record.exitCode}</span>
            )}
          </>
        }
        open={open}
        state={stopped ? 'interrupted' : failed ? 'error' : 'done'}
        title={record.command}
      />
      <ToolContent>
        {stopped && record.reason && (
          <div className="px-2.5 py-2 text-muted-foreground">{record.reason}</div>
        )}
        <Output output={record.output} running={false} />
      </ToolContent>
    </Tool>
  )
}

/** A process call as a step line: the tool and what it works on. */
function ProcessLine({ call }: { call: ToolCallView }) {
  const details = detailsOf(call)
  const operation = text(call.args.operation)
  return (
    <>
      <span className="text-foreground/80">process</span>{' '}
      {operation === 'run' || operation === ''
        ? (details.command ?? text(call.args.command))
        : `${operation} ${details.id ?? ''}`.trim()}
    </>
  )
}

/** A `run`, `status`, `output`, `wait` or `kill` call. */
function Process(props: { call: ToolCallView }) {
  return waiting(props.call) ? <WaitCall {...props} /> : <ProcessCall {...props} />
}

export default defineWebExtension({
  tools: { process: Process },
  toolLines: { process: ProcessLine },
  entries: { 'processes.ended': ProcessEndCard },
})
