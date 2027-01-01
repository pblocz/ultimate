import { ExternalLinkIcon, EyeIcon, EyeOffIcon, LoaderCircleIcon, PlusIcon } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  api,
  cn,
  defineWebExtension,
  errorMessage,
  events,
  formatAgo,
  provide,
  useAction,
  useEvent,
  useNow,
  useSystem,
  useUltimate,
} from '@/sdk'
import { openSettings, SettingsSection } from '@ultimate/ext/settings/ui.tsx'
import type { Section } from '@ultimate/ext/settings/ui.tsx'
import { DeleteAction, DisableAction, ListAction, RedactAction, SetAction } from './refs.ts'
import type { Secret } from './refs.ts'

/** One row of the `list` action: a declared or stored secret, never its value. */
/**
 * The row another facet asked for with `secrets:open { name }`, until the section opens it. Kept outside React: the
 * section body mounts only once the request has opened it.
 */
let requested: string | undefined
const listeners = new Set<() => void>()
function request(name: string | undefined) {
  requested = name
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * The list, read on mount, after a save or delete here, and when an extension is enabled, disabled or changes its
 * declared secrets. A hot reload of server code alone (`loadedAt`) is left out: it changes nothing the list shows,
 * and re-reading on it sent a burst of reads from every tab on each save.
 */
function useSecrets() {
  const system = useSystem()
  // Failures show inline in the section, not as notices: the status line reads the list on every page.
  const secrets = useAction(ListAction, null, {
    onError: () => {},
    on: system?.extensions.map((extension) => [
      extension.name,
      extension.enabled,
      extension.server?.secrets,
    ]),
  })
  useEvent('secrets:changed', () => void secrets.refetch())
  return secrets
}

/** The rule `set` enforces (`lib/secrets.ts` `validateName`), checked here so the form can say so before saving. */
const validName = /^[A-Z][A-Z0-9_]*$/

const dot = (tone: string) => <span className={cn('size-1.5 shrink-0 rounded-full', tone)} />
const small = 'h-7 gap-1.5 px-2 font-mono text-[11.5px]'

const field =
  'h-7 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-[12px] outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

/**
 * The value, typed or pasted, hidden unless shown. It lives only in this component and is cleared after a save. No
 * <form> and a one-time-code field, as in the models login: browsers must not offer to save a key as a password.
 * Without a `name` it adds a new secret and asks for the name first; `taken` are the names already listed.
 */
function ValueInput({
  name: fixed,
  replacing,
  taken = [],
  onDone,
}: {
  name?: string
  replacing: boolean
  taken?: readonly string[]
  onDone: () => void
}) {
  const [typed, setTyped] = useState('')
  const [value, setValue] = useState('')
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => {
    first.current?.focus({ preventScroll: true })
    first.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  const name = fixed ?? typed
  const nameError =
    fixed || !typed
      ? undefined
      : !validName.test(typed)
        ? 'Start with a letter; use only A–Z, 0–9 and _'
        : taken.includes(typed)
          ? `${typed} is already listed; use its Replace`
          : undefined
  const ready = !!value.trim() && !!name && !nameError && !busy
  const save = async () => {
    if (!ready) return
    setBusy(true)
    setError(undefined)
    try {
      await api.action(SetAction, { name, value: value.trim() })
      setValue('')
      events.emit('secrets:changed', { name })
      onDone()
    } catch (failure) {
      setError(errorMessage(failure))
      setBusy(false)
    }
  }
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      // oxlint-disable-next-line typescript/no-floating-promises -- save catches secret write failures and displays them with setError.
      void save()
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      onDone()
    }
  }
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      {!fixed && (
        <input
          aria-invalid={!!nameError}
          aria-label="Name of the new secret"
          autoComplete="off"
          className={cn(field, 'flex-none', nameError && 'border-error')}
          disabled={busy}
          onChange={(event) => setTyped(event.target.value.toUpperCase())}
          onKeyDown={keys}
          placeholder="MY_API_KEY"
          ref={first}
          spellCheck={false}
          value={typed}
        />
      )}
      {nameError && <p className="font-mono text-[11px] leading-snug text-error">{nameError}</p>}
      <div className="flex items-center gap-1.5">
        <input
          aria-label={fixed ? `${replacing ? 'New value' : 'Value'} for ${fixed}` : 'Value'}
          autoComplete="one-time-code"
          className={field}
          data-1p-ignore
          data-bwignore
          data-lpignore="true"
          disabled={busy}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={keys}
          placeholder={replacing ? 'Paste the new value' : 'Paste the value'}
          ref={fixed ? first : undefined}
          spellCheck={false}
          type={shown ? 'text' : 'password'}
          value={value}
        />
        <Button
          aria-label={shown ? 'Hide value' : 'Show value'}
          aria-pressed={shown}
          className="size-7 text-muted-foreground"
          onClick={() => setShown(!shown)}
          size="icon-sm"
          title={shown ? 'Hide value' : 'Show value'}
          type="button"
          variant="ghost"
        >
          {shown ? <EyeOffIcon className="size-3.5" /> : <EyeIcon className="size-3.5" />}
        </Button>
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          className={small}
          disabled={!ready}
          onClick={() => void save()}
          size="sm"
          type="button"
        >
          {busy && <LoaderCircleIcon className="size-3.5 animate-spin" />}
          Save
        </Button>
        <Button className={small} onClick={onDone} size="sm" type="button" variant="ghost">
          Cancel
        </Button>
      </div>
      {error && <p className="font-mono text-[11px] leading-snug text-error">{error}</p>}
    </div>
  )
}

function ConfirmDelete({ name, onDone }: { name: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  // Focus starts on Cancel, so a stray Enter keeps the secret.
  const cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => cancel.current?.focus({ preventScroll: true }), [])
  const remove = async () => {
    setBusy(true)
    setError(undefined)
    try {
      await api.action(DeleteAction, { name })
      events.emit('secrets:changed', { name })
      onDone()
    } catch (failure) {
      setError(errorMessage(failure))
      setBusy(false)
    }
  }
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 flex-1 text-[12px] text-foreground/90">Delete this secret?</span>
        <Button
          className={small}
          disabled={busy}
          onClick={() => void remove()}
          size="sm"
          type="button"
          variant="destructive"
        >
          {busy && <LoaderCircleIcon className="size-3.5 animate-spin" />}
          Delete
        </Button>
        <Button
          className={small}
          onClick={onDone}
          ref={cancel}
          size="sm"
          type="button"
          variant="ghost"
        >
          Cancel
        </Button>
      </div>
      {error && <p className="font-mono text-[11px] leading-snug text-error">{error}</p>}
    </div>
  )
}

/** A per-secret switch (Enabled, Redact value): saves at once through `save` and shows a failure inline in the row. */
function RowSwitch({
  name,
  label,
  checked,
  save,
  onChanged,
}: {
  name: string
  label: string
  checked: boolean
  save: (on: boolean) => Promise<unknown>
  onChanged: () => Promise<unknown>
}) {
  const [pending, setPending] = useState<boolean>()
  const [error, setError] = useState<string>()
  const toggle = async (on: boolean) => {
    setPending(on)
    setError(undefined)
    try {
      await save(on)
      events.emit('secrets:changed', { name })
      // Refresh the list before the pending value clears, so the switch does not fall back to the old one.
      await onChanged()
    } catch (failure) {
      setPending(undefined)
      setError(errorMessage(failure))
      return
    }
    setPending(undefined)
  }
  return (
    <div className="flex min-w-0 flex-col items-end gap-1">
      <label className="flex shrink-0 cursor-pointer items-center gap-2 font-mono text-[11px] text-muted-foreground">
        {label}
        <Switch
          aria-label={label}
          busy={pending !== undefined}
          checked={pending ?? checked}
          onCheckedChange={(on) => void toggle(on)}
        />
      </label>
      {error && <p className="text-right font-mono text-[11px] leading-snug text-error">{error}</p>}
    </div>
  )
}

type Mode = { name: string; mode: 'edit' | 'delete' }

function Row({
  secret,
  now,
  mode,
  onMode,
  onChanged,
}: {
  secret: Secret
  now: number
  mode?: Mode['mode']
  onMode: (mode: Mode['mode'] | undefined) => void
  onChanged: () => Promise<unknown>
}) {
  const needed = secret.declaredBy.length > 0
  const disabled = secret.set && secret.disabled === true
  // When the form or the confirmation closes, focus returns to the row instead of the page.
  const primary = useRef<HTMLButtonElement>(null)
  const was = useRef(mode)
  useEffect(() => {
    if (was.current && !mode && document.activeElement === document.body)
      primary.current?.focus({ preventScroll: true })
    was.current = mode
  }, [mode])
  return (
    <li aria-label={secret.name} className="px-3 py-2.5">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'min-w-0 flex-1 truncate font-mono text-[12.5px]',
            disabled ? 'text-muted-foreground' : 'text-foreground',
          )}
        >
          {secret.name}
        </span>
        {disabled && (
          <>
            <span className="shrink-0 font-mono text-[11px] text-warning">disabled</span>
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground/60">·</span>
          </>
        )}
        {secret.set && secret.redacted === false && (
          <>
            <span className="shrink-0 font-mono text-[11px] text-warning">not redacted</span>
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground/60">·</span>
          </>
        )}
        {secret.set ? (
          <span
            className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-muted-foreground"
            title={secret.updatedAt && new Date(secret.updatedAt).toLocaleString()}
          >
            {dot(disabled ? 'bg-muted-foreground/60' : 'bg-success')}
            {secret.updatedAt
              ? `set · ${formatAgo(Date.parse(secret.updatedAt), now, { ago: true })}`
              : 'set'}
          </span>
        ) : secret.via ? (
          <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
            {dot('bg-success')}
            via {secret.via}
          </span>
        ) : (
          <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-warning">
            {dot('bg-warning')}
            missing
          </span>
        )}
      </div>
      {secret.description && (
        <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">
          {secret.description}
        </p>
      )}
      <div className="mt-1 flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground/75">
          {needed ? `needed by ${secret.declaredBy.join(', ')}` : 'no enabled extension needs it'}
        </span>
        {secret.url && (
          <a
            className="inline-flex shrink-0 items-center gap-1 text-[12px] text-brand outline-none hover:underline focus-visible:underline"
            href={secret.url}
            rel="noreferrer"
            target="_blank"
          >
            Get a key
            <ExternalLinkIcon className="size-3" />
          </a>
        )}
      </div>
      {mode === 'edit' ? (
        <ValueInput name={secret.name} onDone={() => onMode(undefined)} replacing={secret.set} />
      ) : mode === 'delete' ? (
        <ConfirmDelete name={secret.name} onDone={() => onMode(undefined)} />
      ) : (
        <div className="mt-2 flex items-center gap-1.5">
          <Button
            className={small}
            onClick={() => onMode('edit')}
            ref={primary}
            size="sm"
            type="button"
            variant="outline"
          >
            {secret.set ? 'Replace' : 'Add'}
          </Button>
          {secret.set && (
            <Button
              className={cn(small, 'text-muted-foreground hover:text-error')}
              onClick={() => onMode('delete')}
              size="sm"
              type="button"
              variant="ghost"
            >
              Delete
            </Button>
          )}
          {secret.set && (
            <div className="ml-auto flex flex-wrap items-start justify-end gap-x-4 gap-y-1">
              <RowSwitch
                checked={!disabled}
                label="Enabled"
                name={secret.name}
                onChanged={onChanged}
                save={(on) => api.action(DisableAction, { name: secret.name, disabled: !on })}
              />
              <RowSwitch
                checked={secret.redacted !== false}
                label="Redact value"
                name={secret.name}
                onChanged={onChanged}
                save={(on) => api.action(RedactAction, { name: secret.name, redacted: on })}
              />
            </div>
          )}
        </div>
      )}
    </li>
  )
}

/** The body: the storage note and Add a secret, the rows, the add form and a delete confirmation. */
export function SecretsBody() {
  const { data, error, loading, refetch } = useSecrets()
  const now = useNow(30000)
  // One form at a time: a row's, or the new-secret form's.
  const [open, setOpen] = useState<Mode | 'add'>()
  // A row another facet asked for opens for editing once the list holds it.
  const target = useSyncExternalStore(subscribe, () => requested)
  const pending = target && data && !loading ? { name: target, mode: 'edit' as const } : undefined
  useEffect(() => {
    if (!target || !data || loading) return
    request(undefined)
    if (data.some((secret) => secret.name === target)) setOpen({ name: target, mode: 'edit' })
  }, [target, data, loading])
  const row = pending ?? open
  return (
    <div>
      <div className="flex items-center gap-2 px-3 pb-2">
        <p className="min-w-0 flex-1 text-[12px] leading-snug text-muted-foreground">
          Plain text in <span className="font-mono">~/.ultimate/secrets.json</span>, readable only
          by your user, shared by every project.
        </p>
        {data && (
          <Button
            aria-pressed={open === 'add'}
            className="h-7 shrink-0 gap-1.5 px-2 font-mono text-[11px]"
            onClick={() => setOpen(open === 'add' ? undefined : 'add')}
            size="sm"
            type="button"
            variant="outline"
          >
            <PlusIcon className="size-3.5" />
            Add a secret
          </Button>
        )}
      </div>
      {data && open === 'add' && (
        <div className="px-3 pb-2.5">
          <ValueInput
            onDone={() => setOpen(undefined)}
            replacing={false}
            taken={data.map((secret) => secret.name)}
          />
        </div>
      )}
      {error && (
        <p className="mx-3 mt-2.5 font-mono text-[11px] leading-snug break-words text-error">
          {errorMessage(error)}
        </p>
      )}
      {data && data.length === 0 && (
        <p className="mx-3 mt-2.5 text-[12.5px] text-muted-foreground">
          No enabled extension needs a secret.
        </p>
      )}
      {data && data.length > 0 && (
        <ul className="divide-y divide-border/70 border-y border-border/70">
          {data.map((secret) => (
            <Row
              key={secret.name}
              mode={typeof row === 'object' && row.name === secret.name ? row.mode : undefined}
              now={now}
              onChanged={refetch}
              onMode={(mode) => setOpen(mode ? { name: secret.name, mode } : undefined)}
              secret={secret}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

/** What the section is: its title, how many secrets are set and missing, and the body that lists them. */
export function useSecretsSection(): Section {
  const { data } = useSecrets()
  const missing = data?.filter((secret) => !secret.set && !secret.via).length ?? 0
  const summary =
    data === undefined
      ? undefined
      : data.length === 0
        ? 'none needed'
        : `${data.length - missing} set · ${missing} missing`
  return {
    id: 'secrets',
    title: 'Secrets',
    ...(summary === undefined ? {} : { summary }),
    body: SecretsBody,
  }
}

/** Other facets open the section at a row with `events.emit('secrets:open', { name })`. */
function Opener() {
  const ui = useUltimate()
  useEvent('secrets:open', (data) => {
    const name = (data as { name?: unknown } | undefined)?.name
    request(typeof name === 'string' ? name : undefined)
    openSettings(ui, 'secrets')
  })
  return null
}

export default defineWebExtension({
  provides: [provide(SettingsSection, useSecretsSection)],
  slots: { overlay: [Opener] },
  commands: [
    {
      id: 'secrets.open',
      title: 'Secrets…',
      run: (context) => openSettings(context, 'secrets'),
    },
  ],
})
