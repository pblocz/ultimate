import {
  ChevronRightIcon,
  CircleAlertIcon,
  EllipsisIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  SquareArrowOutUpRightIcon,
  TimerIcon,
  Trash2Icon,
} from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AnsiOutput } from '@/components/ai/ansi-output'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Switch } from '@/components/ui/switch'
import {
  api,
  cn,
  errorMessage,
  formatDuration,
  useAction,
  useConversations,
  useExtensionUiState,
  useNow,
  useStore,
  useTasks,
  useUiState,
  useUltimate,
  useViewport,
} from '@/sdk'
import { AutomationForm } from './form.tsx'
import {
  BusyDot,
  Dot,
  Heading,
  RunIcon,
  attention,
  clock,
  full,
  lastFire,
  lookOf,
  looks,
  refreshAutomations,
  runDetail,
  running,
  spent,
  stateLine,
  statusLabel,
  useAutomations,
  wordsLine,
  worstFirst,
} from './parts.tsx'
import { DeleteAction, OutputAction, PauseAction, ResumeAction, RunAction } from './refs.ts'
import { RunLabel } from './types.ts'
import type { Automation, AutomationListItem, Run } from './refs.ts'

/** Refresh between polls when a task or a conversation run changes. */
function useLive(overdue: boolean, now: number) {
  const graph = useTasks()
  const conversations = useConversations()
  const signature = [
    ...Object.values(graph?.tasks ?? {})
      .filter((task) => task.kind.startsWith('ultimate.automation'))
      .map(
        (task) =>
          `${task.id}:${task.state.status}:${'phase' in task.state ? task.state.phase : ''}:${task.conversations.join(',')}`,
      ),
    ...conversations
      .filter((conversation) => conversation.label === RunLabel)
      .map((conversation) => `#${conversation.id}:${conversation.busy}`),
  ].join(' ')
  const seen = useRef(signature)
  useEffect(() => {
    if (seen.current === signature) return undefined
    seen.current = signature
    const timer = setTimeout(() => void refreshAutomations(), 100)
    return () => clearTimeout(timer)
  }, [signature])
  const polled = useRef(0)
  useEffect(() => {
    if (!overdue || now - polled.current < 2000) return
    polled.current = now
    // oxlint-disable-next-line typescript/no-floating-promises -- refreshAutomations publishes errors in its state.
    void refreshAutomations()
  }, [overdue, now])
  useEffect(() => {
    const refresh = () => void refreshAutomations()
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])
}

const subscribe = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}

/** Poll faster only when the tab and the panel are visible. */
function useShown() {
  const visible = useSyncExternalStore(
    subscribe,
    () => document.visibilityState === 'visible',
    () => false,
  )
  const on = useViewport()
  const [docked] = useUiState<boolean>('shell.panelOpen', false)
  const overlaid = useStore((state) =>
    on === 'desktop' ? false : (state.ui.open?.[on]?.panels ?? false),
  )
  return visible && (on === 'desktop' ? docked : overlaid)
}

/** A run's output block: live and open while a script run works, folded with its recorded output when it ends. */
function RunOutput({
  automationId,
  run,
  script,
  working,
}: {
  automationId: string
  run: Run
  script: boolean
  working: boolean
}) {
  const [toggled, setToggled] = useState<boolean>()
  // A script run opens its output while it works; the end of the run folds it unless the user toggled it.
  const open = toggled ?? (script && working)
  const live = useAction(
    OutputAction,
    { id: automationId, run: run.id },
    { enabled: script && working && open, every: 1000 },
  )
  const output = script && working ? live.data : run.output
  if (!output) return null
  return (
    <details className="pl-4 text-[11px] text-muted-foreground" open={open}>
      <summary
        className="cursor-pointer py-0.5 hover:text-foreground"
        onClick={(event) => {
          event.preventDefault()
          setToggled(!open)
        }}
      >
        Output
      </summary>
      <pre className="max-h-48 overflow-auto rounded-md bg-terminal px-2 py-1.5 whitespace-pre-wrap wrap-break-word">
        <AnsiOutput output={output} />
        {script && working && (
          <span className="ml-px inline-block h-3.5 w-1.5 animate-pulse-dot bg-brand align-middle" />
        )}
      </pre>
    </details>
  )
}

function RunRow({
  automationId,
  run,
  now,
  script,
}: {
  automationId: string
  run: Run
  now: number
  script: boolean
}) {
  const { conversationId, switchConversation } = useUltimate()
  const child = run.conversationId
  const working = run.outcome === 'running'
  const shown = child !== undefined && child === conversationId
  const took =
    run.finishedAt !== undefined && run.outcome !== 'skipped'
      ? ` · took ${formatDuration(run.finishedAt - run.firedAt)}`
      : ''
  const detail = working ? formatDuration(Math.max(0, now - run.firedAt)) : runDetail(run)
  const line = [statusLabel(run.outcome), detail].filter(Boolean).join(' · ')
  return (
    <li className={cn('min-w-0 rounded-sm pl-1.5', shown && 'bg-accent/70')} data-run={run.id}>
      <div className="flex min-h-6 min-w-0 items-center gap-1.5">
        <RunIcon outcome={run.outcome} />
        <span
          className="shrink-0 font-mono text-[11px] text-foreground/80 tabular-nums"
          title={`${full(run.firedAt)}\n${line}${took}`}
        >
          {clock(run.firedAt, now)}
        </span>
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-[12px] text-muted-foreground',
            working && 'text-brand',
            run.outcome === 'failed' && 'text-error/90',
          )}
          title={line}
        >
          {line}
        </span>
        {child !== undefined && (
          <Button
            className="h-5 shrink-0 gap-1 px-1.5 font-mono text-[11px] text-muted-foreground hover:text-foreground"
            onClick={() => switchConversation(child)}
            size="xs"
            title={`Show the run's conversation #${child}`}
            variant="ghost"
          >
            <SquareArrowOutUpRightIcon className="size-3" />
            open #{child}
          </Button>
        )}
      </div>
      <RunOutput automationId={automationId} run={run} script={script} working={working} />
    </li>
  )
}

const FIRST = 8

/** Past runs, newest first; the server keeps the last 50. */
function Runs({
  automationId,
  runs,
  now,
  script,
}: {
  automationId: string
  runs: Run[]
  now: number
  script: boolean
}) {
  const [all, setAll] = useState(false)
  if (runs.length === 0)
    return <p className="pb-2 pl-8 text-[12px] text-muted-foreground/80">No runs yet.</p>
  const newest = runs.toReversed()
  return (
    <div className="pr-3 pb-2 pl-6">
      <ol aria-label="Runs">
        {(all ? newest : newest.slice(0, FIRST)).map((run) => (
          <RunRow
            automationId={automationId}
            key={run.id}
            now={now}
            run={run}
            script={script}
          />
        ))}
      </ol>
      {newest.length > FIRST && (
        <button
          className="mt-0.5 ml-1.5 font-mono text-[11px] text-muted-foreground outline-none hover:text-foreground focus-visible:underline"
          onClick={() => setAll(!all)}
          type="button"
        >
          {all ? 'Show fewer' : `Show ${newest.length - FIRST} more`}
        </button>
      )}
    </div>
  )
}

/** Show action errors inline and refresh the shared list after each action. */
function useAct() {
  const [error, setError] = useState<string>()
  const act = async (work: () => Promise<unknown>) => {
    setError(undefined)
    try {
      await work()
    } catch (failure) {
      setError(errorMessage(failure).replace(/^automations\/\w+: /, ''))
    }
    await refreshAutomations()
  }
  return { error, act }
}

function ErrorLine({ error }: { error?: string }) {
  if (!error) return null
  return (
    <p
      className="flex items-start gap-1.5 px-3 pb-2 font-mono text-[11px] leading-snug text-error"
      role="alert"
    >
      <CircleAlertIcon className="mt-px size-3 shrink-0" />
      {error}
    </p>
  )
}

function Toggle({
  automation,
  now,
  act,
  missing,
}: {
  automation: Automation
  now: number
  act: (work: () => Promise<unknown>) => Promise<void>
  missing: boolean
}) {
  const [pending, setPending] = useState<boolean>()
  const passed = !automation.enabled && spent(automation, now)
  const checked = pending ?? automation.enabled
  const toggle = (enabled: boolean) => {
    setPending(enabled)
    // oxlint-disable-next-line typescript/no-floating-promises -- act displays action errors and refreshes the list.
    void act(() => api.action(enabled ? ResumeAction : PauseAction, { id: automation.id })).finally(
      () => setPending(undefined),
    )
  }
  return (
    <Switch
      aria-label={`Enable ${automation.name}`}
      busy={pending !== undefined}
      checked={checked}
      disabled={passed || (!checked && missing)}
      onCheckedChange={toggle}
      title={
        passed
          ? 'Its one time has passed. Edit the time first.'
          : checked
            ? 'Pause the automation'
            : 'Resume the automation'
      }
    />
  )
}

function AutomationRow({
  automation,
  now,
  expanded,
  onExpand,
  onEdit,
  onDeleted,
}: {
  automation: AutomationListItem
  now: number
  expanded: boolean
  onExpand: (expanded: boolean) => void
  onEdit: (opener: HTMLElement | null) => void
  onDeleted: () => void
}) {
  const [busy, setBusy] = useState<'run' | 'delete'>()
  const [confirming, setConfirming] = useState(false)
  const { error, act } = useAct()
  const menu = useRef<HTMLButtonElement>(null)
  const afterMenu = useRef<() => void>(undefined)
  const look = lookOf(automation, now)
  const missing = Boolean(automation.missing)
  const working = Boolean(running(automation))
  const runNow = () => {
    setBusy('run')
    onExpand(true)
    // oxlint-disable-next-line typescript/no-floating-promises -- act displays action errors and refreshes the list.
    void act(() => api.action(RunAction, { id: automation.id })).finally(() => setBusy(undefined))
  }
  const remove = () => {
    setBusy('delete')
    // oxlint-disable-next-line typescript/no-floating-promises -- act displays action errors and refreshes the list.
    void act(async () => {
      await api.action(DeleteAction, { id: automation.id })
      onDeleted()
    }).finally(() => setBusy(undefined))
  }
  const words = wordsLine(automation.words)
  const line = stateLine(automation, now)
  const last = lastFire(automation)
  return (
    <li
      aria-label={automation.name}
      className="border-b border-border/50 last:border-b-0"
      data-automation={automation.id}
      data-look={look}
    >
      <div className="flex items-start gap-3 px-3 pt-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={cn(
                'truncate text-[13px]',
                automation.enabled ? 'text-foreground' : 'text-foreground/70',
              )}
              title={automation.name}
            >
              {automation.name}
            </span>
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground/70">
              {automation.id}
            </span>
          </div>
          <p
            className="line-clamp-2 pl-4 text-[11px] leading-4 text-muted-foreground"
            title={words}
          >
            {words}
          </p>
        </div>
        <span className="mt-0.5">
          <Toggle act={act} automation={automation} missing={missing} now={now} />
        </span>
      </div>
      <p
        className="flex min-w-0 items-center gap-1.5 pt-0.5 pr-3 pl-7 font-mono text-[11px] text-muted-foreground"
        title={line}
      >
        <Dot look={look} />
        <span className={cn('shrink-0', looks[look].text)}>{looks[look].word}</span>
        {line && (
          <>
            <span className="text-muted-foreground/60">·</span>
            <span className="truncate">{line}</span>
          </>
        )}
      </p>
      <div className="flex items-center gap-1 px-3 pt-1 pb-2 pl-5">
        <Button
          aria-expanded={expanded}
          className="h-6 shrink-0 gap-1 px-1.5 font-mono text-[11px] text-muted-foreground hover:text-foreground"
          onClick={() => onExpand(!expanded)}
          size="xs"
          title={
            automation.fires
              ? `${automation.fires} ${automation.fires === 1 ? 'fire' : 'fires'} so far; show the last ${automation.runs.length} runs`
              : `Show the last ${automation.runs.length} runs`
          }
          variant="ghost"
        >
          <ChevronRightIcon
            className={cn('size-3 transition-transform', expanded && 'rotate-90')}
          />
          {automation.runs.length} {automation.runs.length === 1 ? 'run' : 'runs'}
          {working && <BusyDot />}
        </Button>
        {last && (
          <span
            className="min-w-0 truncate font-mono text-[11px] text-muted-foreground/80"
            title={last}
          >
            {last}
          </span>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {!missing && (
            <Button
              className="h-6 gap-1 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
              disabled={busy !== undefined || working}
              onClick={runNow}
              size="xs"
              title={
                working
                  ? 'A run is still working'
                  : 'Start a run now without a change to the trigger'
              }
              variant="outline"
            >
              <PlayIcon className="size-3" />
              {busy === 'run' ? 'Starting…' : 'Run now'}
            </Button>
          )}
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                aria-label={`More for ${automation.name}`}
                className="size-6 text-muted-foreground hover:text-foreground data-[state=open]:bg-accent"
                ref={menu}
                size="icon-xs"
                variant="outline"
              >
                <EllipsisIcon className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-40"
              onCloseAutoFocus={(event) => {
                const next = afterMenu.current
                afterMenu.current = undefined
                if (!next) return
                event.preventDefault()
                next()
              }}
            >
              <DropdownMenuItem
                className="text-[12.5px]"
                onSelect={() => (afterMenu.current = () => onEdit(menu.current))}
              >
                <PencilIcon />
                Edit…
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-[12.5px]"
                onSelect={() => (afterMenu.current = () => setConfirming(true))}
                variant="destructive"
              >
                <Trash2Icon />
                Delete…
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {confirming && (
        <div
          aria-label={`Delete ${automation.name}`}
          className="mx-3 mb-2 flex flex-col gap-1.5 rounded-md border border-error/40 bg-error/6 px-2.5 py-2"
          role="group"
        >
          <p className="text-[12px] leading-snug text-foreground/90">
            Delete <span className="font-medium">{automation.name}</span>? Future runs stop. Its run
            folders and conversations stay.
          </p>
          <div className="flex justify-end gap-1.5">
            <Button
              autoFocus
              className="h-6 text-[11.5px]"
              onClick={() => {
                setConfirming(false)
                menu.current?.focus()
              }}
              size="xs"
              variant="ghost"
            >
              Cancel
            </Button>
            <Button
              className="h-6 text-[11.5px] text-error hover:bg-error/10 hover:text-error"
              disabled={busy === 'delete'}
              onClick={remove}
              size="xs"
              variant="outline"
            >
              {busy === 'delete' ? 'Deleting…' : 'Delete'}
            </Button>
          </div>
        </div>
      )}
      <ErrorLine error={error} />
      {expanded && (
        <Runs
          automationId={automation.id}
          now={now}
          runs={automation.runs}
          script={automation.action.kind === 'script'}
        />
      )}
    </li>
  )
}

/** The Agent panel lists all automations, worst first. */
export function AutomationsPanel() {
  const shown = useShown()
  const { data, error } = useAutomations(shown ? 2000 : 15_000)
  const [expanded, setExpanded] = useExtensionUiState<string[]>('expanded', [])
  const [form, setForm] = useState<{ open: boolean; key: number; automation?: Automation }>({
    open: false,
    key: 0,
  })
  const newButton = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const list = data ?? []
  const soon =
    shown ||
    list.some(
      (automation) =>
        running(automation) ||
        (automation.nextAt !== undefined && automation.nextAt - Date.now() < 120_000),
    )
  const now = useNow(soon ? 1000 : 15_000)
  useLive(
    list.some(
      (automation) =>
        automation.enabled && automation.nextAt !== undefined && now - automation.nextAt > 1500,
    ),
    now,
  )
  const automations = worstFirst(list, now)
  const create = (from: HTMLElement | null) => {
    opener.current = from
    setForm((previous) => ({ open: true, key: previous.key + 1 }))
  }
  const failing = automations.filter((automation) => attention(lookOf(automation, now))).length
  const resting = automations.filter(
    (automation) => looks[lookOf(automation, now)].rank >= looks.paused.rank,
  ).length
  return (
    <div className="pb-4">
      <div className="flex items-center gap-2 px-3 pt-2 pb-1.5">
        <Heading
          className="min-w-0 flex-1"
          meta={
            automations.length > 0 && (
              <>
                {failing > 0 && <span className="text-error">{failing} need attention · </span>}
                {automations.length}
                {resting > 0 && !failing && ` · ${resting} paused or done`}
              </>
            )
          }
        >
          Automations
        </Heading>
        {automations.length > 0 && (
          <Button
            className="-mr-1.5 h-6 gap-1 px-1.5 text-[11.5px] text-muted-foreground hover:text-foreground"
            onClick={(event) => create(event.currentTarget)}
            ref={newButton}
            size="xs"
            variant="ghost"
          >
            <PlusIcon className="size-3.5" />
            New
          </Button>
        )}
      </div>
      {!data && error ? (
        <ErrorLine error={errorMessage(error).replace(/^automations\/list: /, '')} />
      ) : !data ? (
        <p className="px-3 py-2 font-mono text-[11.5px] text-muted-foreground">loading…</p>
      ) : automations.length === 0 ? (
        <div className="flex flex-col items-center px-6 pt-8 pb-6 text-center">
          <TimerIcon className="size-5 text-muted-foreground/60" />
          <p className="mt-2.5 text-[12.5px] leading-relaxed text-muted-foreground">
            Run an action on a schedule or when an event happens.
          </p>
          <Button
            className="mt-3.5 h-7 gap-1.5 text-[12px]"
            onClick={(event) => create(event.currentTarget)}
            ref={newButton}
            size="sm"
            variant="outline"
          >
            <PlusIcon className="size-3.5" />
            New automation
          </Button>
        </div>
      ) : (
        <ul aria-label="Automations" className="border-t border-border/50">
          {automations.map((automation) => (
            <AutomationRow
              automation={automation}
              expanded={expanded.includes(automation.id)}
              key={automation.id}
              now={now}
              onDeleted={() => {
                setExpanded((previous) => previous.filter((id) => id !== automation.id))
                requestAnimationFrame(() => newButton.current?.focus())
              }}
              onEdit={(from) => {
                opener.current = from
                setForm((previous) => ({ open: true, key: previous.key + 1, automation }))
              }}
              onExpand={(open) =>
                setExpanded((previous) =>
                  open
                    ? [...new Set([...previous, automation.id])]
                    : previous.filter((id) => id !== automation.id),
                )
              }
            />
          ))}
        </ul>
      )}
      <AutomationForm
        automation={form.automation}
        key={form.key}
        onClosed={() => {
          const target = opener.current?.isConnected ? opener.current : newButton.current
          target?.focus()
        }}
        onOpenChange={(open) => setForm((previous) => ({ ...previous, open }))}
        onSaved={() => void refreshAutomations()}
        open={form.open}
      />
    </div>
  )
}
