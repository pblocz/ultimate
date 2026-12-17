import { TimerIcon } from 'lucide-react'
import { MessageResponse } from '@/components/ai/message'
import { Tool, ToolContent, ToolDiagnostics, ToolHeader, ToolOutput } from '@/components/ai/tool'
import { Button } from '@/components/ui/button'
import { defineWebExtension, Fold, provide, useToolDuration, useUltimate } from '@/sdk'
import type { EntryRecord, ToolCallView } from '@/sdk'
import { plainText } from '@ultimate/ext/messages/ui.tsx'
import { InputSummary } from '@ultimate/ext/last-user/ui.tsx'
import type { InputLine } from '@ultimate/ext/last-user/ui.tsx'
import { Chip } from './chip.tsx'
import { AutomationsPanel } from './panel.tsx'
import {
  Dot,
  openAutomationsPanel,
  useAutomations,
  useOpenAutomation,
  wordsLine,
} from './parts.tsx'
import { AutomationsSection } from './sidebar.tsx'

/** Event data can be JSON. If it is not, show it as Markdown. */
function body(text: string) {
  const trimmed = text.trim()
  if (/^[[{]/.test(trimmed))
    try {
      return `\`\`\`json\n${JSON.stringify(JSON.parse(trimmed), null, 2)}\n\`\`\``
    } catch {
      // Non-JSON text uses the same Markdown rendering as other input.
    }
  return text
}

function AutomationEntry({ entry }: { entry: EntryRecord }) {
  const { id, name, text } = entry.data as { id: string; name: string; text: string }
  const open = useOpenAutomation()
  const label = (
    <>
      <span className="min-w-0 truncate text-foreground" title={name}>
        {name}
      </span>
      <span className="shrink-0 text-muted-foreground">{id}</span>
      <span className="shrink-0 text-success">fired</span>
    </>
  )
  return (
    <Fold
      card={entry.id}
      summary={
        <>
          <Dot look="watching" />
          <span className="flex min-w-0 items-center gap-1.5 text-foreground/80">{label}</span>
        </>
      }
    >
      <section
        className="min-w-0 rounded-md border border-l-2 border-border border-l-success/70 bg-muted/20"
        data-automation-entry="fired"
      >
        <header className="flex min-w-0 items-center gap-2 px-3 py-2 font-mono text-[11px]">
          <TimerIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="flex min-w-0 items-center gap-1.5">{label}</span>
          <button
            className="ml-auto shrink-0 cursor-pointer text-muted-foreground hover:text-foreground hover:underline"
            onClick={() => open(id)}
            title={`Show ${id} in Automations`}
            type="button"
          >
            open {id}
          </button>
        </header>
        {text && (
          <div className="min-w-0 border-t border-border/60 px-3 py-2.5 text-[13px] leading-relaxed">
            <MessageResponse>{body(text)}</MessageResponse>
          </div>
        )}
      </section>
    </Fold>
  )
}

const textOf = (value: unknown) => (typeof value === 'string' ? value : '')
const kindOf = (value: unknown) =>
  value && typeof value === 'object' && 'kind' in value ? textOf(value.kind) : ''

/** A tool call shows the record's provider words, or its spec kinds while the call has no result. */
export function AutomationCall({ call }: { call: ToolCallView }) {
  const duration = useToolDuration(call)
  const shell = useUltimate()
  const open = useOpenAutomation()
  const { data } = useAutomations(false)
  const operation = textOf(call.args.operation)
  const recordReply = ['create', 'update', 'pause', 'resume'].includes(operation)
    ? /^(A\d+) (.+?) — (.+) — (?:enabled|paused) · \d+ fires$/.exec(call.output)
    : null
  const id = textOf(call.args.id) || (recordReply?.[1] ?? '')
  const record = data?.find((item) => item.id === id)
  const name = textOf(call.args.name) || recordReply?.[2] || record?.name
  const words =
    recordReply?.[3] ||
    (record
      ? wordsLine(record.words)
      : [kindOf(call.args.trigger), kindOf(call.args.condition), kindOf(call.args.action)]
          .filter(Boolean)
          .join(' · '))
  return (
    <Tool defaultOpen={call.status === 'error'}>
      <div className="flex items-center">
        <ToolHeader
          className="min-w-0 flex-1"
          meta={
            <>
              {operation && <span>{operation === 'run' ? 'run now' : operation}</span>}
              {duration && <span>{duration}</span>}
            </>
          }
          name="automation"
          state={call.status}
          title={
            <>
              {name || id || operation || '…'}
              {name && id && <span className="ml-1.5 text-muted-foreground">{id}</span>}
            </>
          }
        />
        <Button
          className="mr-1 h-6 shrink-0 gap-1 px-1.5 font-mono text-[11px] text-muted-foreground hover:text-foreground"
          onClick={() => (id ? open(id) : openAutomationsPanel(shell))}
          size="sm"
          title={id ? `Show ${id} in Automations` : 'Show Automations'}
          variant="ghost"
        >
          <TimerIcon className="size-3" />
          {id || 'automations'}
        </Button>
      </div>
      {words && (
        <p className="truncate px-3 pb-2 text-[11px] text-muted-foreground" title={words}>
          {words}
        </p>
      )}
      <ToolContent>
        <ToolOutput isError={call.status === 'error'} output={call.output} />
        <ToolDiagnostics diagnostics={call.diagnostics} />
      </ToolContent>
    </Tool>
  )
}

/** The strip row of an automation's fire: its name in success, its dot, and fired with the fire text. */
function firedInput(entry: EntryRecord): InputLine | undefined {
  if (entry.kind !== 'automations.fired') return undefined
  const { name, text } = entry.data as { id: string; name: string; text: string }
  const words = plainText(text)
  return {
    label: name,
    text: words ? `fired: ${words}` : 'fired',
    fill: 'bg-success/[0.07]',
    edge: 'border-success/25',
    tone: 'text-success',
    icon: <Dot look="watching" />,
  }
}

export default defineWebExtension({
  provides: [provide(InputSummary, firedInput)],
  tools: { automation: AutomationCall },
  slots: {
    'statusline.right': [{ component: Chip, order: -2 }],
    'sidebar.main': [{ id: 'automations.section', component: AutomationsSection }],
  },
  entries: { 'automations.fired': AutomationEntry },
  panels: [
    {
      id: 'automations',
      title: 'Automations',
      icon: TimerIcon,
      component: AutomationsPanel,
      order: 2.5,
    },
  ],
  commands: [{ id: 'automations.open', title: 'Automations…', run: openAutomationsPanel }],
})
