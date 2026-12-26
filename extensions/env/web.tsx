import { LoaderCircleIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import {
  api,
  cn,
  defineWebExtension,
  errorMessage,
  provide,
  useAction,
  useSystem,
  useUltimate,
} from '@/sdk'
import { openSettings, SettingsSection } from '@ultimate/ext/settings/ui.tsx'
import type { Section } from '@ultimate/ext/settings/ui.tsx'
import { DeleteAction, ListAction, SetAction } from './refs.ts'
import type { EnvLayer, EnvLayers, EnvVariable } from './refs.ts'

/**
 * The env layer, read on mount, after a save or delete here, and when the project's setup decision changes (a
 * trusted project's group and rows appear). Failures show inline in the section, not as notices.
 */
function useEnvLayers() {
  const system = useSystem()
  return useAction(ListAction, null, {
    onError: () => {},
    on: system?.project.decision,
  })
}

const small = 'h-7 gap-1.5 px-2 font-mono text-[11px]'

const field =
  'h-7 min-w-0 flex-1 rounded-md border border-input bg-background px-2 font-mono text-[12px] outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

const area =
  'min-h-16 w-full min-w-0 resize-y rounded-md border border-input bg-background px-2 py-1.5 font-mono text-[12px] outline-none placeholder:text-muted-foreground/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40'

/** The form's key rule and message, the same rule `set` and `delete` enforce. */
const KEY_RULE = /^[A-Za-z_][A-Za-z0-9_]*$/
const KEY_MESSAGE = 'Start with a letter or _; use only A–Z, a–z, 0–9 and _'

/** The closed row's summary of the visible layer counts, or `none set` when both show no variables. */
export function envSummary(layers: EnvLayers) {
  const user = layers.user.length
  const project = layers.trusted ? layers.project.length : 0
  if (user === 0 && project === 0) return 'none set'
  const parts: string[] = []
  if (user > 0) parts.push(`${user} user`)
  if (project > 0) parts.push(`${project} project`)
  return parts.join(' · ')
}

function keys(
  event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  save: (() => void) | undefined,
  onDone: () => void,
) {
  if (event.nativeEvent.isComposing) return
  if (event.key === 'Enter' && save) {
    event.preventDefault()
    save()
  }
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    onDone()
  }
}

/** Add a key and value to one layer: the key is checked against the form rule and that layer's keys first. */
function AddForm({
  layer,
  taken,
  refetch,
  onDone,
}: {
  layer: EnvLayer
  taken: readonly string[]
  refetch: () => Promise<unknown>
  onDone: () => void
}) {
  const [key, setKey] = useState('')
  const [value, setValue] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (busy) return
    if (!KEY_RULE.test(key)) {
      setError(KEY_MESSAGE)
      return
    }
    if (taken.includes(key)) {
      setError(`${key} is already in this file; use Edit`)
      return
    }
    setBusy(true)
    setError(undefined)
    try {
      await api.action(SetAction, { layer, key, value })
      await refetch()
      onDone()
    } catch (failure) {
      setError(errorMessage(failure))
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <input
          aria-label="Key"
          autoComplete="off"
          className={field}
          disabled={busy}
          onChange={(event) => setKey(event.target.value)}
          onKeyDown={(event) => keys(event, () => void save(), onDone)}
          placeholder="NEW_KEY"
          spellCheck={false}
          value={key}
        />
        <input
          aria-label="Value"
          autoComplete="off"
          className={field}
          disabled={busy}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => keys(event, () => void save(), onDone)}
          placeholder="value"
          spellCheck={false}
          value={value}
        />
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          className={small}
          disabled={busy}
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

/** Edit one row's value, with its key fixed. */
function EditForm({
  layer,
  variableKey,
  current,
  refetch,
  onDone,
}: {
  layer: EnvLayer
  variableKey: string
  current: string
  refetch: () => Promise<unknown>
  onDone: () => void
}) {
  const [value, setValue] = useState(current)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const save = async () => {
    if (busy) return
    setBusy(true)
    setError(undefined)
    try {
      await api.action(SetAction, { layer, key: variableKey, value })
      await refetch()
      onDone()
    } catch (failure) {
      setError(errorMessage(failure))
      setBusy(false)
    }
  }
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      {current.includes('\n') ? (
        <textarea
          aria-label={`Value for ${variableKey}`}
          autoComplete="off"
          className={area}
          disabled={busy}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => keys(event, undefined, onDone)}
          spellCheck={false}
          value={value}
        />
      ) : (
        <input
          aria-label={`Value for ${variableKey}`}
          autoComplete="off"
          className={field}
          disabled={busy}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => keys(event, () => void save(), onDone)}
          spellCheck={false}
          value={value}
        />
      )}
      <div className="flex items-center gap-1.5">
        <Button
          className={small}
          disabled={busy}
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

/** Ask before removing a variable; focus starts on Cancel so a stray Enter keeps it. */
function ConfirmDelete({
  layer,
  variableKey,
  refetch,
  onDone,
}: {
  layer: EnvLayer
  variableKey: string
  refetch: () => Promise<unknown>
  onDone: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const remove = async () => {
    if (busy) return
    setBusy(true)
    setError(undefined)
    try {
      await api.action(DeleteAction, { layer, key: variableKey })
      await refetch()
      onDone()
    } catch (failure) {
      setError(errorMessage(failure))
      setBusy(false)
    }
  }
  return (
    <div className="mt-2 flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 flex-1 text-[12px] text-foreground/90">Delete this variable?</span>
        <Button
          aria-label={`Delete ${variableKey}`}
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
          autoFocus
          className={small}
          onClick={onDone}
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

type RowMode = 'edit' | 'delete'
type GroupOpen = { mode: 'add'; key?: undefined } | { mode: RowMode; key: string }

function Row({
  layer,
  variable,
  override,
  mode,
  refetch,
  onMode,
}: {
  layer: EnvLayer
  variable: EnvVariable
  override: boolean
  mode?: RowMode
  refetch: () => Promise<unknown>
  onMode: (mode: RowMode | undefined) => void
}) {
  return (
    <li aria-label={variable.key} className="px-3 py-2.5">
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-foreground">
          {variable.key}
        </span>
        {mode !== 'edit' && (
          <span
            className="min-w-0 max-w-[60%] truncate font-mono text-[11.5px] text-muted-foreground"
            title={variable.value}
          >
            {variable.value}
          </span>
        )}
      </div>
      {mode === 'edit' ? (
        <EditForm
          current={variable.value}
          layer={layer}
          onDone={() => onMode(undefined)}
          refetch={refetch}
          variableKey={variable.key}
        />
      ) : mode === 'delete' ? (
        <ConfirmDelete
          layer={layer}
          onDone={() => onMode(undefined)}
          refetch={refetch}
          variableKey={variable.key}
        />
      ) : (
        <div
          className={cn(
            'mt-1.5 gap-1.5',
            override
              ? 'flex flex-col items-start sm:flex-row sm:items-center sm:justify-between'
              : 'flex items-center',
          )}
        >
          {override && (
            <span className="text-[11px] text-muted-foreground">overrides the user value</span>
          )}
          <div className="flex items-center gap-1.5">
            <Button
              aria-label={`Edit ${variable.key}`}
              className={small}
              onClick={() => onMode('edit')}
              size="sm"
              type="button"
              variant="outline"
            >
              Edit
            </Button>
            <Button
              aria-label={`Delete ${variable.key}`}
              className={cn(small, 'text-muted-foreground hover:text-error')}
              onClick={() => onMode('delete')}
              size="sm"
              type="button"
              variant="ghost"
            >
              Delete
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}

function LayerGroup({
  layer,
  title,
  path,
  scope,
  variables,
  overrides,
  open,
  onOpen,
  refetch,
}: {
  layer: EnvLayer
  title: string
  path: string
  scope: string
  variables: readonly EnvVariable[]
  overrides?: ReadonlySet<string>
  open?: GroupOpen
  onOpen: (target?: GroupOpen) => void
  refetch: () => Promise<unknown>
}) {
  const adding = open?.mode === 'add'
  const taken = variables.map((variable) => variable.key)
  return (
    <section aria-label={title} className="rounded-md border border-border/70">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border/70 px-3 py-2">
        <span className="order-1 text-[12.5px] font-medium text-foreground/90">{title}</span>
        <span className="order-4 min-w-0 truncate font-mono text-[11px] text-muted-foreground sm:order-2">
          {path}
        </span>
        <span className="order-5 ml-auto shrink-0 font-mono text-[11px] text-muted-foreground sm:order-3">
          {scope}
        </span>
        <Button
          aria-label={`Add to ${title}`}
          aria-pressed={adding}
          className="order-2 ml-auto h-7 shrink-0 gap-1.5 px-2 font-mono text-[11px] sm:order-4 sm:ml-0"
          onClick={() => onOpen(adding ? undefined : { mode: 'add' })}
          size="sm"
          type="button"
          variant="outline"
        >
          <PlusIcon className="size-3.5" />
          Add
        </Button>
        <span aria-hidden className="order-3 h-0 w-full sm:hidden" />
      </div>
      {adding && (
        <div className="border-b border-border/70 px-3 py-2.5">
          <AddForm
            layer={layer}
            onDone={() => onOpen(undefined)}
            refetch={refetch}
            taken={taken}
          />
        </div>
      )}
      {variables.length > 0 && (
        <ul className="divide-y divide-border/70">
          {variables.map((variable) => {
            const mode = open?.key === variable.key ? open.mode : undefined
            return (
              <Row
                key={variable.key}
                layer={layer}
                mode={mode}
                onMode={(next) => onOpen(next ? { mode: next, key: variable.key } : undefined)}
                override={overrides?.has(variable.key) === true}
                refetch={refetch}
                variable={variable}
              />
            )
          })}
        </ul>
      )}
    </section>
  )
}

type OpenTarget = { layer: EnvLayer } & GroupOpen

/** The body: the note, the User and trusted Project groups, the forms and the untrusted project line. */
export function EnvBody() {
  const { data, error, refetch } = useEnvLayers()
  const ui = useUltimate()
  const [open, setOpen] = useState<OpenTarget>()
  const userKeys = data ? new Set(data.user.map((variable) => variable.key)) : undefined
  return (
    <div className="flex flex-col gap-3 px-3">
      <p className="text-[12px] leading-snug text-muted-foreground">
        Plain text in <span className="font-mono">~/.ultimate/env</span> and the trusted project's{' '}
        <span className="font-mono">.ultimate/env</span>, applied live to every command and automation.
        Use <span className="font-mono">{'${SECRET_NAME}'}</span> for a secret.
      </p>
      {error !== undefined && (
        <p className="font-mono text-[11px] leading-snug break-words text-error">
          {errorMessage(error)}
        </p>
      )}
      {data && (
        <>
          <LayerGroup
            layer="user"
            onOpen={(target) => setOpen(target ? { layer: 'user', ...target } : undefined)}
            open={open?.layer === 'user' ? open : undefined}
            path="~/.ultimate/env"
            refetch={refetch}
            scope="every project"
            title="User environment"
            variables={data.user}
          />
          {data.trusted ? (
            <LayerGroup
              layer="project"
              onOpen={(target) => setOpen(target ? { layer: 'project', ...target } : undefined)}
              open={open?.layer === 'project' ? open : undefined}
              overrides={userKeys}
              path={data.projectPath}
              refetch={refetch}
              scope="trusted"
              title="Project environment"
              variables={data.project}
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-border/70 px-3 py-2">
              <p className="min-w-0 flex-1 text-[12px] leading-snug text-muted-foreground">
                The project env file <span className="font-mono break-all">{data.projectPath}</span>{' '}
                applies when this project's setup is trusted.
              </p>
              <Button
                className={small}
                onClick={() => openSettings(ui, 'extensions')}
                size="sm"
                type="button"
                variant="outline"
              >
                Open Extensions
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/** The section: its title and visible layer counts, and the body that lists and edits the two env files. */
export function useEnvSection(): Section {
  const { data } = useEnvLayers()
  return {
    id: 'env',
    title: 'Environment variables',
    ...(data === undefined ? {} : { summary: envSummary(data) }),
    body: EnvBody,
  }
}

export default defineWebExtension({
  provides: [provide(SettingsSection, useEnvSection)],
})
