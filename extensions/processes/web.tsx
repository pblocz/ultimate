/** A background process in the transcript: its command, its state, its output, and a Kill button while it runs. */
import { XIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AnsiOutput } from '@/components/ai/ansi-output'
import { Tool, ToolContent, ToolHeader, ToolSection } from '@/components/ai/tool'
import type { ToolState } from '@/components/ai/tool'
import { api, defineWebExtension, formatDuration, useAction, useNow } from '@/sdk'
import type { ToolCallView } from '@/sdk'
import { KillAction, StatusAction } from './refs.ts'
import type { ProcessRecord } from './refs.ts'

type Details = Partial<ProcessRecord> & { output?: string }

const text = (value: unknown) => (typeof value === 'string' ? value : '')
const detailsOf = (call: ToolCallView): Details => call.details ?? {}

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

/**
 * The record as it stands: the call's own result, and while the process runs, what the server says each second. A
 * process that ended stops the asks, and the card keeps the last record.
 */
function useRecord(call: ToolCallView) {
  const details = detailsOf(call)
  const id = details.id
  // The call's result says the process was running; only then does the card ask again.
  const starting = call.status === 'done' && details.state === 'running'
  const [ended, setEnded] = useState(false)
  const live = useAction(
    StatusAction,
    { id: id ?? '' },
    { enabled: starting && id !== undefined && !ended, every: 1000 },
  )
  useEffect(() => {
    if (live.data !== undefined && live.data.state !== 'running') setEnded(true)
  }, [live.data])
  return { id, record: live.data ?? details }
}

function Process({ call }: { call: ToolCallView }) {
  const { id, record } = useRecord(call)
  const operation = text(call.args.operation)
  const running = record.state === 'running'
  const now = useNow(1000, running)
  const spent =
    record.startedAt === undefined
      ? undefined
      : formatDuration(Math.max(0, (record.endedAt ?? now) - record.startedAt))
  const [toggled, setToggled] = useState<boolean>()
  // Open while it runs and when it stopped, so its reason is seen; folded once it ended by itself.
  const open = toggled ?? (running || record.state === 'stopped')
  const output = record.output ?? ''
  const state: ToolState = running
    ? 'running'
    : record.state === 'stopped'
      ? 'interrupted'
      : call.status
  return (
    <Tool onOpenChange={setToggled} open={open}>
      <ToolHeader
        action={running && id ? <Kill id={id} /> : undefined}
        meta={
          <>
            {id && <span className="text-muted-foreground/70">{id}</span>}
            {running ? (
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
        name="process"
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
        {output ? (
          <pre className="max-h-80 overflow-auto bg-terminal px-3 py-2 leading-[1.55] whitespace-pre-wrap text-foreground/85">
            <AnsiOutput output={output} />
            {running && (
              <span className="ml-px inline-block h-3.5 w-1.5 animate-pulse-dot bg-brand align-middle" />
            )}
          </pre>
        ) : (
          !running && <ToolSection className="text-muted-foreground/70">no output</ToolSection>
        )}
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

export default defineWebExtension({
  tools: { process: Process },
  toolLines: { process: ProcessLine },
})
