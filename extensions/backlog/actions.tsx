/**
 * The writes the board offers: a dialog that starts a task or a milestone, and the confirm step that precedes a
 * removal. Every write reaches the ledger through an action, so the extension stays its only writer, and each write
 * returns the commit subject the surface reports. Browser-safe.
 */
import { LoaderCircleIcon } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { api, cn, errorMessage } from '@/sdk'
import { AddMilestoneAction, CreateTaskAction } from './refs.ts'
import type { Milestone, WriteResult } from './refs.ts'

/** A text field and a native select look the same, as they do in the Automations form. */
const input =
  'h-8 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 text-[13px] outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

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
}: {
  pending: boolean
  failure?: string
  label: string
  cancel: () => void
  submit: () => void
  disabled: boolean
}) {
  return (
    <footer className="space-y-3 border-t border-border/60 bg-muted/30 px-6 py-4">
      {failure && (
        <p className="text-[12px] leading-snug text-error" role="alert">
          {failure}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <Button onClick={cancel} size="sm" type="button" variant="ghost">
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
      {/* One column that may shrink: a long milestone title must not widen the dialog. */}
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] gap-0 overflow-y-auto p-0 sm:max-w-[26rem]"
        showCloseButton={false}
      >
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
