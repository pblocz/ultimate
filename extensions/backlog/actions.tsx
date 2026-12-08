/**
 * The writes the board offers: a dialog that starts a task or a milestone, the dialog that starts a branch on a task,
 * and the confirm step that precedes a removal. Every write reaches the ledger through an action, so the extension
 * stays its only writer, and each write returns the commit subject the surface reports. Browser-safe.
 */
import { LoaderCircleIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { api, cn, errorMessage, getState, useAction, useModels } from '@/sdk'
import {
  BranchDefaultsAction,
  BranchFoldersAction,
  StartBranchAction,
} from '@ultimate/ext/coding-workflow/ui.tsx'
import type { BranchDefaults, BranchFolder } from '@ultimate/ext/coding-workflow/ui.tsx'
import { runsOn, useFamilies } from '@ultimate/ext/models/ui.tsx'
import { familyTitle } from '@ultimate/lib/families.ts'
import { AddMilestoneAction, CreateTaskAction, LocationAction } from './refs.ts'
import type { Milestone, TaskSummary, Workflow, WriteResult } from './refs.ts'

/** A text field and a native select look the same, as they do in the Automations form. */
const input =
  'h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 text-[13px] outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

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

/** "New task": a title, a description, the status it starts in and an optional milestone. */
export function NewTaskDialog({
  open,
  close,
  statuses,
  milestones,
  onWrote,
}: {
  open: boolean
  close: () => void
  statuses: string[]
  milestones: Milestone[]
  onWrote: (result: WriteResult) => void
}) {
  return (
    <FormDialog close={close} open={open}>
      <NewTaskForm close={close} milestones={milestones} onWrote={onWrote} statuses={statuses} />
    </FormDialog>
  )
}

function NewTaskForm({
  statuses,
  milestones,
  close,
  onWrote,
}: {
  statuses: string[]
  milestones: Milestone[]
  close: () => void
  onWrote: (result: WriteResult) => void
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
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
  const families = useFamilies()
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
  // The line names what the answer here resolves to: a held answer is out of date for the family just chosen.
  const shown = defaults.data?.model
  // Every family that runs a model can start a branch; one that runs none says nothing about what would start.
  const named = (families?.families ?? []).filter((candidate) => runsOn(candidate)).map((c) => c.name)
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
    api
      .action(StartBranchAction, {
        text: `Start work on ledger task ${task.id}.`,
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
          <select
            className={input}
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
        </Field>
        <div className={cn('grid gap-2', model?.reasoning ? 'grid-cols-2' : 'grid-cols-1')}>
          <Field htmlFor="backlog-start-branch-family" label="Model family">
            <select
              className={input}
              id="backlog-start-branch-family"
              onChange={(event) => {
                // Another family brings its own level, which the answer reports once it is read.
                setFamily(event.target.value || undefined)
                setLevel(undefined)
              }}
              value={family ?? ''}
            >
              <option value="">Coordinator default</option>
              {named.map((name) => (
                <option key={name} value={name}>
                  {familyTitle(name)}
                </option>
              ))}
            </select>
          </Field>
          {model?.reasoning && (
            <Field htmlFor="backlog-start-branch-thinking" label="Thinking">
              <select
                className={input}
                // A held answer carries the level of the family the user has already left: take no level from it.
                disabled={defaults.loading}
                id="backlog-start-branch-thinking"
                onChange={(event) => setLevel(event.target.value)}
                value={thinking}
              >
                {model.thinkingLevels.map((choice) => (
                  <option key={choice} value={choice}>
                    {choice}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        {shown && (
          <p className="text-[12px] leading-snug text-muted-foreground">
            Runs on {shown.provider}/{shown.modelId} at thinking {thinking}.
          </p>
        )}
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
