/**
 * The writes the board offers: a dialog that starts a task or a milestone, the dialog that starts a branch on a task,
 * and the confirm step that precedes a removal. Every write reaches the ledger through an action, so the extension
 * stays its only writer, and each write returns the commit subject the surface reports. Browser-safe.
 */
import {
  BrainIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleDotIcon,
  CpuIcon,
  LoaderCircleIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { api, cn, errorMessage, getState, useAction, useModels } from '@/sdk'
import {
  BranchDefaultsAction,
  BranchFoldersAction,
  StartBranchAction,
} from '@ultimate/ext/lineage/ui.tsx'
import type { BranchDefaults, BranchFolder } from '@ultimate/ext/lineage/ui.tsx'
import {
  FamilyDot,
  familyOf,
  modelIdOf,
  runsOn,
  thinkingOf,
  useFamilies,
} from '@ultimate/ext/models/ui.tsx'
import type { FamiliesView } from '@ultimate/ext/models/ui.tsx'
import { familyTitle } from '@ultimate/lib/families.ts'
import { AddMilestoneAction, CreateTaskAction, LocationAction } from './refs.ts'
import type { Milestone, TaskSummary, Workflow, WriteResult } from './refs.ts'

/** A text field and a native select look the same, as they do in the Automations form. */
const input =
  'h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 text-[13px] outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

/** A choice that opens a list wears the input frame, with the composer's mono text and a chevron at its end. */
const choice =
  'flex h-8 w-full min-w-0 items-center gap-1.5 rounded-md border border-input bg-transparent px-2.5 text-left font-mono text-[11.5px] transition-colors outline-none hover:bg-accent focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60'

/** One column that may shrink: a long milestone title or folder name must not widen the dialog. */
const dialogBody =
  'max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-y-auto p-0 sm:max-w-[26rem]'

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[12.5px] font-medium text-foreground/90" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  )
}

/** Runs one write: pending while it runs, and the failure stays where the write started. */
export function useWrite(onWrote: (result: WriteResult) => void) {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string>()
  const run = (write: () => Promise<WriteResult>) => {
    setPending(true)
    setFailure(undefined)
    write()
      .then(onWrote)
      .catch((error: unknown) => setFailure(errorMessage(error)))
      .finally(() => setPending(false))
  }
  return { pending, failure, run }
}

/** A dialog's footer: the write it runs, the way out, and why it failed. */
function Footer({
  pending,
  failure,
  label,
  cancel,
  submit,
  disabled,
  holdOpen,
}: {
  pending: boolean
  failure?: string
  label: string
  cancel: () => void
  submit: () => void
  disabled: boolean
  /** The write must finish first: Cancel stays disabled while it runs. */
  holdOpen?: boolean
}) {
  return (
    <footer className="space-y-3 border-t border-border/60 bg-muted/30 px-6 py-4">
      {failure && (
        <p className="text-[12px] leading-snug text-error" role="alert">
          {failure}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <Button
          disabled={holdOpen && pending}
          onClick={cancel}
          size="sm"
          type="button"
          variant="ghost"
        >
          Cancel
        </Button>
        <Button disabled={disabled || pending} onClick={submit} size="sm" type="button">
          {pending && <LoaderCircleIcon className="motion-safe:animate-spin" />}
          {label}
        </Button>
      </div>
    </footer>
  )
}

/** A dialog whose body renders only while it is open, so every opening starts from an empty form. */
function FormDialog({
  open,
  close,
  children,
}: {
  open: boolean
  close: () => void
  children: ReactNode
}) {
  return (
    <Dialog onOpenChange={(next) => !next && close()} open={open}>
      <DialogContent className={dialogBody} showCloseButton={false}>
        {open && children}
      </DialogContent>
    </Dialog>
  )
}

/** "New task": a title, a description, the type and status it starts in and an optional milestone. */
export function NewTaskDialog({
  open,
  close,
  statuses,
  types,
  milestones,
  onWrote,
}: {
  open: boolean
  close: () => void
  statuses: string[]
  types: string[]
  milestones: Milestone[]
  onWrote: (result: WriteResult) => void
}) {
  return (
    <FormDialog close={close} open={open}>
      <NewTaskForm
        close={close}
        milestones={milestones}
        onWrote={onWrote}
        statuses={statuses}
        types={types}
      />
    </FormDialog>
  )
}

function NewTaskForm({
  statuses,
  types,
  milestones,
  close,
  onWrote,
}: {
  statuses: string[]
  types: string[]
  milestones: Milestone[]
  close: () => void
  onWrote: (result: WriteResult) => void
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState(statuses[0] ?? '')
  const [milestone, setMilestone] = useState('')
  const { pending, failure, run } = useWrite((result) => {
    close()
    onWrote(result)
  })
  const create = () =>
    run(() =>
      api.action(CreateTaskAction, {
        title,
        ...(description.trim() ? { description } : {}),
        ...(type ? { type } : {}),
        ...(status ? { status } : {}),
        ...(milestone ? { milestone } : {}),
      }),
    )
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (title.trim()) create()
      }}
    >
      <div className="space-y-4 px-6 pt-6 pb-5">
        <div className="space-y-1">
          <DialogTitle className="text-base">New task</DialogTitle>
          <DialogDescription className="text-[13px] text-muted-foreground">
            It reaches the ledger at once, and the checkout that holds the ledger commits what the
            CLI wrote.
          </DialogDescription>
        </div>
        <Field htmlFor="backlog-new-task-title" label="Title">
          <input
            autoFocus
            className={input}
            id="backlog-new-task-title"
            onChange={(event) => setTitle(event.target.value)}
            placeholder="What the task has to do"
            value={title}
          />
        </Field>
        <Field htmlFor="backlog-new-task-description" label="Description (optional)">
          <textarea
            className={cn(input, 'h-auto min-h-16 resize-y py-2 leading-relaxed')}
            id="backlog-new-task-description"
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Why it exists, in the words of whoever asked for it"
            rows={3}
            value={description}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field htmlFor="backlog-new-task-type" label="Type">
            <select
              className={input}
              id="backlog-new-task-type"
              onChange={(event) => setType(event.target.value)}
              value={type}
            >
              <option value="">None</option>
              {types.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="backlog-new-task-status" label="Status">
            <select
              className={input}
              id="backlog-new-task-status"
              onChange={(event) => setStatus(event.target.value)}
              value={status}
            >
              {statuses.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field htmlFor="backlog-new-task-milestone" label="Milestone">
          <select
            className={input}
            id="backlog-new-task-milestone"
            onChange={(event) => setMilestone(event.target.value)}
            value={milestone}
          >
            <option value="">None</option>
            {milestones.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Footer
        cancel={close}
        disabled={!title.trim()}
        failure={failure}
        label="Create task"
        pending={pending}
        submit={create}
      />
    </form>
  )
}

/** "New milestone": a name, which the CLI keeps as the title and slugs into the ID. */
export function NewMilestoneDialog({
  open,
  close,
  onWrote,
}: {
  open: boolean
  close: () => void
  onWrote: (result: WriteResult) => void
}) {
  return (
    <FormDialog close={close} open={open}>
      <NewMilestoneForm close={close} onWrote={onWrote} />
    </FormDialog>
  )
}

function NewMilestoneForm({
  close,
  onWrote,
}: {
  close: () => void
  onWrote: (result: WriteResult) => void
}) {
  const [title, setTitle] = useState('')
  const { pending, failure, run } = useWrite((result) => {
    close()
    onWrote(result)
  })
  const create = () => run(() => api.action(AddMilestoneAction, { title }))
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (title.trim()) create()
      }}
    >
      <div className="space-y-4 px-6 pt-6 pb-5">
        <div className="space-y-1">
          <DialogTitle className="text-base">New milestone</DialogTitle>
          <DialogDescription className="text-[13px] text-muted-foreground">
            Tasks join a milestone from the New task dialog, or from the Backlog CLI.
          </DialogDescription>
        </div>
        <Field htmlFor="backlog-new-milestone-title" label="Name">
          <input
            autoFocus
            className={input}
            id="backlog-new-milestone-title"
            onChange={(event) => setTitle(event.target.value)}
            placeholder="What this set of tasks delivers"
            value={title}
          />
        </Field>
      </div>
      <Footer
        cancel={close}
        disabled={!title.trim()}
        failure={failure}
        label="Add milestone"
        pending={pending}
        submit={create}
      />
    </form>
  )
}

/**
 * "Start branch": what a branch started on the open task runs on, before it starts. The session mounts at each
 * opening, so a folder, family or level chosen in an earlier opening never returns. The server reads the task's status
 * when the start runs, so the dialog names both kinds and chooses neither.
 */
export function StartBranchDialog({
  task,
  workflow,
  open,
  close,
  onStarted,
}: {
  task: TaskSummary | null
  /** The board's workflow statuses, which the dialog names; a start is offered only once the board has them. */
  workflow: Workflow | undefined
  open: boolean
  close: () => void
  onStarted: (id: number) => void
}) {
  if (!open || !task || !workflow) return null
  return (
    <StartBranchSession close={close} onStarted={onStarted} task={task} workflow={workflow} />
  )
}

/**
 * The folder a branch starts in unless the user picks another: the ledger's checkout when the folder list holds it,
 * else the project root, which is the list's first entry and the start's default.
 */
function preferredFolder(
  folders: BranchFolder[] | undefined,
  checkout: string | null | undefined,
): BranchFolder | undefined {
  if (!folders) return undefined
  return (checkout ? folders.find((folder) => folder.path === checkout) : undefined) ?? folders[0]
}

/** One row of the two lists below, as the composer's picker draws its rows. */
const listRow =
  'flex w-full items-center gap-2 rounded-sm px-2 py-1 text-left text-[12px] transition-colors hover:bg-accent'

/** The list the family trigger opens: the coordinator's own family, then every family that runs a model. */
function FamilyList({
  current,
  families,
  onChoose,
}: {
  /** The family the answer resolves to, which the list checks. */
  current: string | undefined
  families: FamiliesView | undefined
  onChoose: (family: string | undefined) => void
}) {
  // A family that runs no model says nothing about what a branch started on it would run.
  const named = (families?.families ?? []).filter((candidate) => runsOn(candidate))
  return (
    <>
      <div className="px-2 pt-1 pb-1.5 section-label">Model family</div>
      <button className={listRow} data-family="" onClick={() => onChoose(undefined)} type="button">
        <CircleDotIcon className="size-3.5 text-muted-foreground" />
        <span className="shrink-0 font-sans text-foreground">Coordinator default</span>
        <span className="ml-auto truncate pl-3 text-[11px] text-muted-foreground">
          clears the family and thinking chosen here
        </span>
      </button>
      {named.map((candidate) => (
        <button
          aria-pressed={current === candidate.name}
          className={listRow}
          data-family={candidate.name}
          key={candidate.name}
          onClick={() => onChoose(candidate.name)}
          type="button"
        >
          <CheckIcon className={cn('size-3.5', current === candidate.name ? 'text-brand' : 'opacity-0')} />
          <FamilyDot color={candidate.color} />
          <span className="shrink-0 font-sans text-foreground">{familyTitle(candidate.name)}</span>
          <span className="ml-auto truncate pl-3 text-[11px] text-muted-foreground">
            {[modelIdOf(runsOn(candidate)!), thinkingOf(candidate)].filter(Boolean).join(' · ')}
          </span>
        </button>
      ))}
    </>
  )
}

/** The list the thinking trigger opens: the levels the model the choices resolve to supports. */
function ThinkingList({
  current,
  levels,
  onChoose,
}: {
  current: string
  levels: string[]
  onChoose: (level: string) => void
}) {
  return (
    <>
      <div className="px-2 pt-1 pb-1.5 section-label">Thinking</div>
      {levels.map((candidate) => (
        <button
          aria-pressed={candidate === current}
          className={cn(listRow, candidate === current && 'text-brand')}
          data-level={candidate}
          key={candidate}
          onClick={() => onChoose(candidate)}
          type="button"
        >
          <CheckIcon className={cn('size-3.5', candidate !== current && 'opacity-0')} />
          {candidate}
        </button>
      ))}
    </>
  )
}

/**
 * The family a branch would run as, with the composer's dot and label: its title, then the model behind it. Its list is
 * the composer's picker rows without a search field. `answer` is absent until the dialog's first read answers.
 */
function FamilyChoice({
  answer,
  onChange,
}: {
  answer: BranchDefaults | undefined
  /** The family the branch runs as, or undefined for the coordinator's own family and level. */
  onChange: (family: string | undefined) => void
}) {
  const families = useFamilies()
  const [open, setOpen] = useState(false)
  const model = answer?.model
  const family = familyOf(families, model, answer?.thinkingLevel, answer?.family)
  const choose = (name: string | undefined) => {
    onChange(name)
    setOpen(false)
  }
  const label =
    family && model
      ? `${familyTitle(family.name)} (${model.provider}/${model.modelId})`
      : model
        ? `${model.provider}/${model.modelId}`
        : 'no model'
  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <button
          aria-label="Model family"
          className={choice}
          disabled={!answer}
          title={!answer ? 'Loading model' : label}
          type="button"
        >
          {family && model ? (
            <FamilyDot className="mx-0.5" color={family.color} />
          ) : (
            <CpuIcon className="size-3.5 shrink-0" />
          )}
          <span
            className={cn(
              'flex min-w-0 items-baseline',
              !answer ? undefined : model ? 'text-foreground/85' : 'text-warning',
            )}
          >
            {!answer ? (
              'model…'
            ) : family && model ? (
              <>
                <span className="shrink-0">{familyTitle(family.name)}</span>
                <span className="truncate text-muted-foreground">
                  {` (${model.provider}/${model.modelId})`}
                </span>
              </>
            ) : model ? (
              <span className="truncate">{`${model.provider}/${model.modelId}`}</span>
            ) : (
              'no model'
            )}
          </span>
          <ChevronDownIcon className="ml-auto size-3 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popper-anchor-width)] p-1 font-mono">
        <FamilyList current={family?.name} families={families} onChoose={choose} />
      </PopoverContent>
    </Popover>
  )
}

/**
 * The level a branch would run at: the composer's brain, in the brand color unless the branch thinks not at all, and
 * the levels of the model the choices resolve to.
 */
function ThinkingChoice({
  disabled,
  level,
  levels,
  loading,
  onChange,
}: {
  /** A changed choice is being read: the held answer names the level of the family the user left. */
  disabled: boolean
  level: string
  levels: string[]
  loading: boolean
  onChange: (level: string) => void
}) {
  const [open, setOpen] = useState(false)
  const choose = (next: string) => {
    onChange(next)
    setOpen(false)
  }
  const thinking = !loading && level !== 'off'
  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <button
          aria-label="Thinking"
          className={choice}
          disabled={disabled}
          title={loading ? 'Loading thinking level' : 'Thinking level'}
          type="button"
        >
          <BrainIcon className={cn('size-3.5 shrink-0', thinking && 'text-brand')} />
          <span className={cn('truncate', thinking && 'text-foreground/85')}>
            {loading ? 'thinking…' : level}
          </span>
          <ChevronDownIcon className="ml-auto size-3 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popper-anchor-width)] p-1 font-mono">
        <ThinkingList current={level} levels={levels} onChoose={choose} />
      </PopoverContent>
    </Popover>
  )
}

function StartBranchSession({
  task,
  workflow,
  close,
  onStarted,
}: {
  task: TaskSummary
  workflow: Workflow
  close: () => void
  onStarted: (id: number) => void
}) {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string>()
  const [chosen, setChosen] = useState<string>()
  const [extra, setExtra] = useState('')
  // The family and level the user chose; absent ones are the coordinator's, as the composer's Branch mode sends them.
  const [family, setFamily] = useState<string>()
  const [level, setLevel] = useState<string>()
  // A start that runs cannot be dismissed or sent twice: the branch may exist already, so the dialog stays to say so.
  const running = useRef(false)
  // Each read reports its failure where the dialog shows it, never as a notice over the board.
  const inline = () => {}
  // The folders are read again when the window takes the focus, as the composer's picker does.
  const folders = useAction(BranchFoldersAction, null, { focus: true, onError: inline })
  const location = useAction(LocationAction, null, { onError: inline })
  // The composer's own read: the chosen family and level give its reasons for a branch started now.
  const defaults = useAction(
    BranchDefaultsAction,
    { ...(family ? { family } : {}), ...(level ? { thinkingLevel: level } : {}) },
    { onError: inline },
  )
  const models = useModels()
  const list = folders.error ? undefined : folders.data
  const reading = folders.loading || location.loading
  const selected =
    (chosen ? list?.find((folder) => folder.path === chosen) : undefined) ??
    preferredFolder(list, location.data?.checkout)
  // The choices stay as the last answer showed them while a changed choice is read, so the controls stay under the
  // pointer and keep the focus the change gave them; Start waits for that read in `blocked`.
  const held = useRef<BranchDefaults | undefined>(undefined)
  if (defaults.data) held.current = defaults.data
  const answer = defaults.data ?? held.current
  const reference = answer?.model
  const model = models?.models.find(
    (candidate) =>
      candidate.provider === reference?.provider && candidate.id === reference?.modelId,
  )
  // The level the answer holds is the one the branch runs at: a family brings its own, and a chosen level comes back.
  const thinking = answer?.thinkingLevel ?? 'off'
  // The composer's own check, so the Board never starts what the composer would refuse.
  const blocked = reading
    ? 'Reading the folders…'
    : defaults.loading
      ? 'Reading the coordinator’s settings…'
      : defaults.error
        ? errorMessage(defaults.error)
        : defaults.data?.error
          ? defaults.data.error
          : !reference
            ? 'No model for the branch: pick a model family'
            : models && !model?.available
              ? `${reference.provider}/${reference.modelId} is not available. Log in to ${reference.provider}.`
              : undefined
  const start = () => {
    // The ref is the guard the dismissal and a second click share: a start that runs sends nothing more.
    if (running.current || blocked) return
    running.current = true
    setPending(true)
    setFailure(undefined)
    // Going to another surface while the branch starts keeps the user there.
    const surface = getState().ui.surface?.id
    // No `path` is the project root, and no `starter` lets the branch-starter point name one, as the composer does not.
    const path = selected && selected.path !== list?.[0]?.path ? selected.path : undefined
    // The extra instructions follow the start sentence as a second paragraph; a blank field adds nothing.
    const instructions = extra.trim()
    const text = instructions
      ? `Start work on ledger task ${task.id}.\n\n${instructions}`
      : `Start work on ledger task ${task.id}.`
    api
      .action(StartBranchAction, {
        text,
        settings: { task: task.id },
        ...(family ? { family } : {}),
        ...(level ? { thinkingLevel: level } : {}),
        ...(path ? { path } : {}),
      })
      .then(({ id }) => {
        close()
        if (getState().ui.surface?.id === surface) onStarted(id)
      })
      .catch((error: unknown) => setFailure(errorMessage(error)))
      .finally(() => {
        running.current = false
        setPending(false)
      })
  }
  return (
    <Dialog onOpenChange={(next) => !next && !running.current && close()} open>
      <DialogContent className={dialogBody} showCloseButton={false}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            start()
          }}
        >
      <div className="space-y-4 px-6 pt-6 pb-5">
        <div className="space-y-1">
          <DialogTitle className="text-base">Start branch</DialogTitle>
          <DialogDescription className="text-[13px] text-muted-foreground">
            The status the ledger holds decides which branch starts.
          </DialogDescription>
        </div>
        <div className="rounded-md border border-border/70 bg-card/40 px-2.5 py-2">
          <p className="font-mono text-[11px] text-muted-foreground">{task.id}</p>
          <p className="text-[13px] leading-snug font-medium wrap-anywhere">{task.title}</p>
        </div>
        <dl className="space-y-1.5 text-[12px] leading-snug">
          <div className="flex gap-2">
            <dt className="shrink-0 font-mono text-[11px] text-muted-foreground">
              {workflow.refine}
            </dt>
            <dd className="min-w-0">
              Starts a refinement branch: it refines the task and writes no code.
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="shrink-0 font-mono text-[11px] text-muted-foreground">
              {workflow.implement}
            </dt>
            <dd className="min-w-0">
              Starts an implementation branch: it does the approved task and moves it to{' '}
              {workflow.inProgress}.
            </dd>
          </div>
        </dl>
        <Field htmlFor="backlog-start-branch-folder" label="Folder">
          {/* The dialog's own chevron, so the folder and the two controls below it open the same way. */}
          <div className="relative">
            <select
              className={cn(input, 'appearance-none pr-7')}
              disabled={reading}
              id="backlog-start-branch-folder"
              onChange={(event) => setChosen(event.target.value)}
              value={selected?.path ?? ''}
            >
              {(list ?? [{ path: '', name: 'Project root' }]).map((folder) => (
                <option key={folder.path} value={folder.path}>
                  {folder.name}
                </option>
              ))}
            </select>
            {/* 11px is the two controls' own 1px border plus their 2.5 padding, so all three chevrons line up. */}
            <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-[11px] size-3 -translate-y-1/2 text-muted-foreground" />
          </div>
        </Field>
        <div className="flex flex-col gap-1.5">
          <span
            className="text-[12.5px] font-medium text-foreground/90"
            id="backlog-start-branch-model"
          >
            Model
          </span>
          <div
            aria-labelledby="backlog-start-branch-model"
            className="flex flex-col gap-2"
            role="group"
          >
            <FamilyChoice
              answer={answer}
              onChange={(next) => {
                // Another family brings its own level, which the answer reports once it is read.
                setFamily(next)
                setLevel(undefined)
              }}
            />
            {(!answer || model?.reasoning) && (
              <ThinkingChoice
                // A held answer carries the level of the family the user has already left: take no level from it.
                disabled={defaults.loading}
                level={thinking}
                levels={model?.thinkingLevels ?? []}
                loading={!answer}
                onChange={setLevel}
              />
            )}
          </div>
        </div>
        <Field htmlFor="backlog-start-branch-extra" label="Extra instructions (optional)">
          <textarea
            className={cn(input, 'h-auto min-h-16 resize-y py-2 leading-relaxed')}
            id="backlog-start-branch-extra"
            onChange={(event) => setExtra(event.target.value)}
            placeholder="Anything the branch should know before it starts"
            rows={3}
            value={extra}
          />
        </Field>
        {folders.error && (
          <p className="text-[12px] leading-snug text-error" role="alert">
            {errorMessage(folders.error)} The branch starts at the project root.
          </p>
        )}
        {blocked && <p className="text-[12px] leading-snug text-muted-foreground">{blocked}</p>}
      </div>
      <Footer
        cancel={close}
        disabled={!!blocked}
        failure={failure}
        holdOpen
        label="Start"
        pending={pending}
        submit={start}
      />
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * The confirm step of a removal, placed where the removal starts: below the header of the task's detail view, and on
 * the milestone's own row. It says what leaves and what stays, and only its own button runs the write.
 */
export function Confirm({
  label,
  question,
  confirm,
  busy,
  pending,
  failure,
  onConfirm,
  onCancel,
}: {
  label: string
  question: ReactNode
  confirm: string
  busy: string
  pending: boolean
  failure?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <div
      aria-label={label}
      className="flex flex-col gap-1.5 rounded-md border border-error/40 bg-error/6 px-2.5 py-2"
      role="group"
    >
      <p className="text-[12px] leading-snug text-foreground/90">{question}</p>
      <div className="flex justify-end gap-1.5">
        <Button
          autoFocus
          className="h-6 text-[11.5px]"
          onClick={onCancel}
          size="xs"
          type="button"
          variant="ghost"
        >
          Cancel
        </Button>
        <Button
          className="h-6 text-[11.5px] text-error hover:bg-error/10 hover:text-error"
          disabled={pending}
          onClick={onConfirm}
          size="xs"
          type="button"
          variant="outline"
        >
          {pending ? busy : confirm}
        </Button>
      </div>
      {failure && (
        <p className="text-[11.5px] leading-snug text-error" role="alert">
          {failure}
        </p>
      )}
    </div>
  )
}
