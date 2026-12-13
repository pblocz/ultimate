import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { CheckIcon, CircleIcon } from 'lucide-react'
import {
  api,
  errorMessage,
  useCommands,
  useConversation,
  useModels,
  useStore,
  useUltimate,
} from '@/sdk'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  refreshFamilies,
  runsOn,
  SetDefaultAction,
  useFamilies,
  usePicks,
} from '@ultimate/ext/models/ui.tsx'
import { DEFAULT_FAMILY, RECOMMENDED_MODELS } from '@ultimate/lib/families.ts'
import { FirstRunDoneAction } from './refs.ts'

/** Only the prerequisites remain modal: a login and a model, which no conversation starts without. */
export function FirstRun({
  open,
  onDone,
  onClosed,
}: {
  open: boolean
  onDone: (skipped: boolean) => void | Promise<void>
  onClosed: () => void
}) {
  const models = useModels()
  const { id: conversationId, agent } = useConversation()
  const commands = useCommands()
  const ui = useUltimate()
  const families = useFamilies()
  const named = (name: string | undefined) =>
    models?.models.find((m) => `${m.provider}/${m.id}` === name)
  const own = agent.model && `${agent.model.provider}/${agent.model.modelId}`
  // The picker's picks as the dialog opened: one since is the user's choice here.
  const picks = usePicks()
  const [opened, setOpened] = useState<number>()
  if (open && opened === undefined) setOpened(picks)
  if (!open && opened !== undefined) setOpened(undefined)
  const picked = opened !== undefined && opened !== picks
  const fallback = families?.families.find((family) => family.name === DEFAULT_FAMILY)
  // While no default model is configured, the recommended one with a login here, else the first with one.
  const suggested =
    fallback && !runsOn(fallback)
      ? (RECOMMENDED_MODELS.map(named).find((m) => m?.available) ??
        models?.models.find((m) => m.available))
      : undefined
  /** What Continue saves as the default: the user's pick here, else the suggestion; nothing over a configured one. */
  const chosen = picked ? named(own) : suggested
  const model = chosen ?? named(own)
  const connected = models?.providers.some((p) => p.status.configured)
  const opus = models?.models.find(
    (m) => m.provider === 'claude-code' && m.id === 'claude-opus-5-5',
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const primary = useRef<HTMLButtonElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const next = !connected ? 'auth.login' : !model?.available ? 'model.pick' : 'continue'
  const covered = useStore((state) => Object.values(state.ui.dialogs).some(Boolean))
  const was = useRef({ covered, next })
  useEffect(() => {
    const before = was.current
    was.current = { covered, next }
    if (!open || covered) return undefined
    const active = document.activeElement
    const here = !active || active === document.body || body.current?.contains(active)
    if (!before.covered && (before.next === next || !here)) return undefined
    const timer = setTimeout(() => primary.current?.focus())
    return () => clearTimeout(timer)
  }, [covered, next, open])
  const finish = async (skipped: boolean) => {
    if (busy) return
    setBusy(true)
    try {
      if (!skipped && chosen) {
        await api.action(
          SetDefaultAction,
          { model: `${chosen.provider}/${chosen.id}` },
          { conversationId },
        )
        await refreshFamilies()
      }
      await onDone(skipped)
      await api.action(FirstRunDoneAction)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy(false)
    }
  }
  const action = (id: string, label: string) =>
    commands.some((c) => c.id === id) && (
      <RunCommand id={id} label={label} focus={next === id ? primary : undefined} />
    )
  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        // oxlint-disable-next-line typescript/no-floating-promises -- finish catches completion failures and displays them with setError.
        if (!isOpen) void finish(true)
      }}
    >
      <DialogContent
        className="gap-5 sm:max-w-xl"
        ref={body}
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          primary.current?.focus()
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault()
          onClosed()
        }}
      >
        <header>
          <span className="font-mono text-xs tracking-[0.3em] text-brand">ULTIMATE</span>
          <DialogTitle className="mt-5 text-[22px]">Get ready</DialogTitle>
          <DialogDescription className="mt-2">
            Two steps and Ultimate can start working in this folder.
          </DialogDescription>
        </header>
        <ul
          aria-live="polite"
          className="divide-y divide-border rounded-lg border border-border bg-card"
        >
          <li className="flex items-center gap-3 p-4">
            {connected ? (
              <CheckIcon className="size-4 text-success" />
            ) : (
              <CircleIcon className="size-4 text-muted-foreground" />
            )}
            <span className="flex-1 text-sm">Connect a model provider</span>
            {action('auth.login', connected ? 'Manage' : 'Connect')}
          </li>
          <li className="flex items-center gap-3 p-4">
            {model?.available ? (
              <CheckIcon className="size-4 text-success" />
            ) : (
              <CircleIcon className="size-4 text-muted-foreground" />
            )}
            <span className="min-w-0 flex-1 text-sm">
              Choose a model
              <span className="mt-1 block truncate font-mono text-xs text-muted-foreground">
                {model?.id ?? 'No model chosen yet'}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                {model && model.contextWindow < 1_000_000
                  ? `${Math.round(model.contextWindow / 1000)}k context. @ultimate works best with 1M+.`
                  : '1M+ context recommended for @ultimate.'}
              </span>
              {chosen && (
                <span className="mt-1 block text-xs text-muted-foreground">
                  @ultimate, new conversations and branches start on it, thinking high.
                </span>
              )}
              {(model?.provider !== 'claude-code' || model.id !== 'claude-opus-5-5') && (
                <span className="mt-1 block text-xs text-muted-foreground">
                  Recommended: Opus 5.5 through Claude Code.
                  {!opus?.available && commands.some((c) => c.id === 'claude-code.panel') && (
                    <>
                      {' '}
                      <button
                        type="button"
                        className="underline underline-offset-2 hover:text-foreground"
                        onClick={() => ui.runCommand('claude-code.panel')}
                      >
                        Set up Claude Code
                      </button>
                    </>
                  )}
                </span>
              )}
            </span>
            {action('model.pick', model?.available ? 'Change' : 'Choose')}
          </li>
        </ul>
        {error && <p className="text-xs text-error">{error}</p>}
        <footer className="flex justify-end border-t border-border pt-3">
          <Button
            size="sm"
            ref={next === 'continue' ? primary : undefined}
            // What Continue saves depends on the configured default: it waits for the families.
            disabled={busy || !connected || !model?.available || !families}
            onClick={() => void finish(false)}
          >
            Continue
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}

function RunCommand({
  id,
  label,
  focus,
}: {
  id: string
  label: string
  focus?: RefObject<HTMLButtonElement | null>
}) {
  const ui = useUltimate()
  return (
    <Button size="sm" variant="outline" ref={focus} onClick={() => ui.runCommand(id)}>
      {label}
    </Button>
  )
}
