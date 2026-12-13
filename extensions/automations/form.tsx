import { XIcon } from 'lucide-react'
import { useId, useReducer, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { api, cn, errorMessage, useAction, useNow } from '@/sdk'
import { shortDate, until } from './parts.tsx'
import { CreateAction, DescribeAction, KindsAction, UpdateAction } from './refs.ts'
import type { Automation, Field, KindsSummary, KindSummary, Spec } from './refs.ts'

const input =
  'h-8 w-full rounded-md border border-input bg-transparent px-2.5 text-[13px] text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring'
const label = 'text-[12px] text-foreground/90'
const help = 'text-[11px] leading-relaxed text-muted-foreground'
const chip = 'h-6 gap-1 rounded-full px-2.5 text-[11px] font-normal'

type Draft = { name: string; trigger: Spec; condition: Spec | null; action: Spec }
type Value = Spec[string]
const update = (draft: Draft, patch: Partial<Draft>): Draft => ({ ...draft, ...patch })
const asText = (value: Value | undefined) =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : ''
const commas = (text: string) =>
  text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

function Optional() {
  return <span className="text-[11px] text-muted-foreground"> · optional</span>
}

function FieldHelp({ children, id }: { children: ReactNode; id?: string }) {
  return children ? (
    <p className={help} id={id}>
      {children}
    </p>
  ) : null
}

function ListField({ id, field, value, set }: ControlProps) {
  const values = Array.isArray(value) ? value.map(String) : commas(asText(value))
  const [text, setText] = useState<string>()
  const commit = () => {
    const added = commas(text ?? '')
    if (added.length) set([...new Set([...values, ...added])])
    setText(undefined)
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {values.map((item) => (
        <Button
          aria-label={`Remove ${item}`}
          className={chip}
          key={item}
          onClick={() => set(values.filter((other) => other !== item))}
          size="xs"
          type="button"
          variant="outline"
        >
          {item}
          <XIcon className="size-3 text-muted-foreground" />
        </Button>
      ))}
      {text === undefined ? (
        <Button
          aria-describedby={field.help ? `${id}-help` : undefined}
          aria-label={`Add ${field.label.toLowerCase()}`}
          className={chip}
          id={id}
          onClick={() => setText('')}
          size="xs"
          type="button"
          variant="outline"
        >
          + Add
        </Button>
      ) : (
        <input
          aria-describedby={field.help ? `${id}-help` : undefined}
          autoFocus
          className={input}
          id={id}
          onBlur={commit}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            commit()
          }}
          placeholder={field.placeholder}
          value={text}
        />
      )}
    </div>
  )
}

type ControlProps = {
  id: string
  field: Field
  value: Value | undefined
  set: (value: Value) => void
}

/** Existing filters can have several pairs. Keep the type of each value until the user edits it. */
function WhereField({ id, field, value, set }: ControlProps) {
  const [pairs, setPairs] = useState<[string, Value][]>(() =>
    value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length
      ? Object.entries(value)
      : [['', '']],
  )
  const edit = (index: number, pair: [string, Value]) => {
    const next = pairs.map((previous, i) => (i === index ? pair : previous))
    setPairs(next)
    set(
      Object.fromEntries(
        next.filter(([key]) => key.trim()).map(([key, entry]) => [key.trim(), entry]),
      ),
    )
  }
  return (
    <div className="grid gap-1.5">
      {pairs.map(([key, entry], index) => (
        // oxlint-disable-next-line react/no-array-index-key -- The rows stay in place as the user edits their keys.
        <div className="grid grid-cols-[2fr_1fr] gap-2" key={index}>
          <input
            aria-describedby={field.help ? `${id}-help` : undefined}
            aria-label={`${field.label} key ${index + 1}`}
            className={input}
            id={index === 0 ? id : undefined}
            onChange={(event) => edit(index, [event.target.value, entry])}
            placeholder={field.placeholder ?? 'Key'}
            value={key}
          />
          <input
            aria-describedby={field.help ? `${id}-help` : undefined}
            aria-label={`${field.label} value ${index + 1}`}
            className={input}
            onChange={(event) => edit(index, [key, event.target.value])}
            placeholder="Value"
            value={typeof entry === 'boolean' ? String(entry) : asText(entry)}
          />
        </div>
      ))}
    </div>
  )
}

function Control({ id, field, value, set }: ControlProps) {
  const props = {
    id,
    name: field.name,
    'aria-describedby': field.help ? `${id}-help` : undefined,
    className: input,
    value: asText(value),
  }
  switch (field.control) {
    case 'list':
      return <ListField field={field} id={id} set={set} value={value} />
    case 'where':
      return <WhereField field={field} id={id} set={set} value={value} />
    case 'textarea':
      return (
        <textarea
          {...props}
          className={cn(input, 'h-auto min-h-14 resize-y py-1.5')}
          onChange={(event) => set(event.target.value)}
          placeholder={field.placeholder}
          required={field.required}
          rows={2}
        />
      )
    case 'select':
      return (
        <select {...props} onChange={(event) => set(event.target.value)} required={field.required}>
          <option value="">{field.placeholder ?? 'Select one'}</option>
          {props.value && !field.options?.some(({ value: option }) => option === props.value) && (
            <option value={props.value}>{props.value}</option>
          )}
          {field.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )
    default:
      return (
        <input
          {...props}
          onChange={(event) =>
            set(
              field.control === 'number' && event.target.value
                ? event.target.valueAsNumber
                : event.target.value,
            )
          }
          placeholder={field.placeholder}
          required={field.required}
          step={field.control === 'number' ? 'any' : undefined}
          type={field.control}
        />
      )
  }
}

function Argument({
  field,
  value,
  set,
  inline,
}: {
  field: Field
  value: Value | undefined
  set: (value: Value) => void
  inline?: boolean
}) {
  const id = useId()
  return (
    <div className={cn('grid min-w-0 gap-1.5', inline && 'min-w-24 flex-1')}>
      <div className={cn('gap-2', inline ? 'flex items-center' : 'grid')}>
        <label
          className={cn(label, inline && 'shrink-0 text-[11px] text-muted-foreground')}
          htmlFor={id}
        >
          {field.label}
          {!inline &&
            !field.required &&
            (field.control === 'list' ||
              field.control === 'where' ||
              field.control === 'textarea') && <Optional />}
        </label>
        <Control field={field} id={id} set={set} value={value} />
      </div>
      <FieldHelp id={`${id}-help`}>{field.help}</FieldHelp>
    </div>
  )
}

function fieldRows(fields: Field[]) {
  const rows: Field[][] = []
  for (const field of fields) {
    const last = rows.at(-1)
    if (field.inline && last) last.push(field)
    else rows.push([field])
  }
  return rows
}

function ArgumentRow({
  row,
  spec,
  set,
  compact,
}: {
  row: Field[]
  spec: Spec
  set: (spec: Spec) => void
  compact?: boolean
}) {
  return (
    <div
      className={cn(
        row.length > 1 && 'grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-2',
        compact && 'flex min-w-52 flex-1 flex-wrap gap-2',
      )}
    >
      {row.map((field) => (
        <Argument
          field={field}
          inline={compact}
          key={field.name}
          set={(value) => {
            const next = { ...spec, [field.name]: value }
            if (value === '' || (Array.isArray(value) && !value.length)) delete next[field.name]
            set(next)
          }}
          value={spec[field.name]}
        />
      ))}
    </div>
  )
}

function KindGroup({
  title,
  options,
  spec,
  set,
  children,
}: {
  title: string
  options: KindSummary[]
  spec: Spec
  set: (spec: Spec) => void
  children?: ReactNode
}) {
  const selected = options.find(({ kind }) => kind === spec.kind)
  const [presetRevision, setPresetRevision] = useState(0)
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className={cn(label, 'mb-2')}>{title}</legend>
      <div className="flex flex-wrap gap-0.5 rounded-md border border-border/70 p-0.5">
        {options.map(({ kind, label: name }) => (
          <Button
            aria-pressed={kind === spec.kind}
            className="h-auto min-h-7 flex-1 justify-start px-2 py-1 text-left text-[12px] font-normal whitespace-normal text-muted-foreground aria-pressed:bg-accent aria-pressed:text-foreground"
            key={kind}
            onClick={() => {
              if (kind !== spec.kind) set({ kind })
            }}
            size="sm"
            type="button"
            variant="ghost"
          >
            {name}
          </Button>
        ))}
      </div>
      <FieldHelp>
        {selected?.help ??
          (spec.kind ? `Kind not registered: ${spec.kind}` : 'No kinds are registered.')}
      </FieldHelp>
      {!!selected?.presets?.length && (
        <div className="flex flex-wrap gap-1.5">
          {selected.presets.map((preset) => (
            <Button
              className={chip}
              key={preset.label}
              onClick={() => {
                set({ ...preset.args, kind: selected.kind })
                setPresetRevision((revision) => revision + 1)
              }}
              size="xs"
              type="button"
              variant="outline"
            >
              {preset.label}
            </Button>
          ))}
        </div>
      )}
      <div className="grid gap-2" key={`${spec.kind}:${presetRevision}`}>
        {fieldRows(selected?.fields ?? []).map((row) => (
          <ArgumentRow key={row[0].name} row={row} set={set} spec={spec} />
        ))}
      </div>
      {children}
    </fieldset>
  )
}

function Condition({
  options,
  spec,
  set,
}: {
  options: KindSummary[]
  spec: Spec | null
  set: (spec: Spec | null) => void
}) {
  const id = useId()
  const selected = options.find(({ kind }) => kind === spec?.kind)
  const [first, ...rest] = fieldRows(selected?.fields ?? [])
  const compact = first && first.length > 1
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className={cn(label, 'mb-2')}>
        <label htmlFor={id}>
          Condition
          <Optional />
        </label>
      </legend>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={cn(input, 'w-36')}
          id={id}
          name="condition"
          onChange={(event) => set(event.target.value ? { kind: event.target.value } : null)}
          value={spec?.kind ?? ''}
        >
          <option value="">None</option>
          {spec && !selected && <option value={spec.kind}>{spec.kind}</option>}
          {options.map(({ kind, label: name }) => (
            <option key={kind} value={kind}>
              {name}
            </option>
          ))}
        </select>
        {spec && first && compact && (
          <ArgumentRow compact key={spec.kind} row={first} set={set} spec={spec} />
        )}
        {!spec && <FieldHelp>no other condition</FieldHelp>}
      </div>
      {spec && <FieldHelp>{selected?.help ?? `Kind not registered: ${spec.kind}`}</FieldHelp>}
      {spec &&
        (compact ? rest : first ? [first, ...rest] : rest).map((row) => (
          <ArgumentRow key={`${spec.kind}:${row[0].name}`} row={row} set={set} spec={spec} />
        ))}
    </fieldset>
  )
}

function Preview({ trigger }: { trigger: Spec }) {
  const now = useNow(15_000)
  const { data } = useAction(DescribeAction, { trigger }, { onError: () => {} })
  if (!data) return null
  const next = data.next[0]
  return (
    <div aria-live="polite" className="grid gap-0.5">
      <FieldHelp>{data.description}</FieldHelp>
      {next !== undefined && (
        <FieldHelp>
          Next: {shortDate(next)} · {until(next, now)}
        </FieldHelp>
      )}
    </div>
  )
}

type FormProps = {
  automation?: Automation
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
  onClosed: () => void
}

function DraftForm({
  kinds,
  automation,
  onSaved,
  onOpenChange,
}: Omit<FormProps, 'open' | 'onClosed'> & { kinds: KindsSummary }) {
  const [draft, set] = useReducer(update, {
    name: automation?.name ?? '',
    trigger: automation?.trigger ?? { kind: kinds.triggers[0]?.kind ?? '' },
    condition: automation?.condition ?? null,
    action: automation?.action ?? { kind: kinds.actions[0]?.kind ?? '' },
  })
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()
  const nameId = useId()
  const triggerKind = kinds.triggers.find(({ kind }) => kind === draft.trigger.kind)
  const actionKind = kinds.actions.find(({ kind }) => kind === draft.action.kind)
  const conditionKind = kinds.conditions.find(({ kind }) => kind === draft.condition?.kind)
  const ready = Boolean(
    draft.name.trim() && triggerKind && actionKind && (!draft.condition || conditionKind),
  )
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true)
    setError(undefined)
    try {
      const args = { ...draft, name: draft.name.trim() }
      if (automation) await api.action(UpdateAction, { ...args, id: automation.id })
      else await api.action(CreateAction, args)
      onSaved()
      onOpenChange(false)
    } catch (failure) {
      setError(errorMessage(failure).replace(/^automations\/\w+: /, ''))
    } finally {
      setPending(false)
    }
  }
  return (
    // oxlint-disable-next-line typescript/no-misused-promises -- save handles action failures in the dialog.
    <form className="grid gap-4" onSubmit={save}>
      <div className="grid gap-1.5">
        <label className={label} htmlFor={nameId}>
          Name
        </label>
        <input
          autoFocus
          className={input}
          id={nameId}
          name="name"
          onChange={(event) => set({ name: event.target.value })}
          required
          value={draft.name}
        />
      </div>
      <KindGroup
        options={kinds.triggers}
        set={(trigger) => set({ trigger })}
        spec={draft.trigger}
        title="Trigger"
      >
        {triggerKind?.hasNext &&
          (triggerKind.fields.length === 0 || Object.keys(draft.trigger).length > 1) && (
            <Preview trigger={draft.trigger} />
          )}
      </KindGroup>
      <Condition
        options={kinds.conditions}
        set={(condition) => set({ condition })}
        spec={draft.condition}
      />
      <KindGroup
        options={kinds.actions}
        set={(action) => set({ action })}
        spec={draft.action}
        title="Action"
      />
      {error && (
        <p className="text-[12px] text-error" role="alert">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-1">
        <Button
          disabled={pending}
          onClick={() => onOpenChange(false)}
          size="sm"
          type="button"
          variant="outline"
        >
          Cancel
        </Button>
        <Button disabled={!ready || pending} size="sm" type="submit">
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  )
}

export function AutomationForm({ automation, open, onOpenChange, onSaved, onClosed }: FormProps) {
  const { data, error } = useAction(KindsAction, null, { enabled: open, onError: () => {} })
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[470px]"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onClosed()
        }}
        showCloseButton={false}
      >
        <div className="grid gap-2">
          <DialogTitle className="text-sm font-medium">
            {automation ? 'Edit automation' : 'New automation'}
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            Run an action on a schedule or when an event happens.
          </DialogDescription>
        </div>
        {open &&
          (data ? (
            <DraftForm
              automation={automation}
              kinds={data}
              onOpenChange={onOpenChange}
              onSaved={onSaved}
            />
          ) : (
            <p className={cn('text-[12px]', error ? 'text-error' : 'text-muted-foreground')}>
              {error ? errorMessage(error) : 'Loading registered kinds…'}
            </p>
          ))}
      </DialogContent>
    </Dialog>
  )
}
