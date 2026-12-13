import { BrainIcon, CheckIcon, ChevronDownIcon, CpuIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Kbd } from '@/components/ui/kbd'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  api,
  cn,
  defineWebExtension,
  errorMessage,
  getConversation,
  getState,
  Provided,
  provide,
  useConversation,
  useDialog,
  useTranscript,
  useUltimate,
} from '@/sdk'
import type { EntryRecord } from '@/sdk'
import { openSettings, SettingsSection } from '@ultimate/ext/settings/ui.tsx'
import { LoginDialog } from './login.tsx'
import { familyTitle } from '@ultimate/lib/families.ts'
import { FamilyDot, familyOf, useFamilies } from './families.tsx'
import { ModelPicker } from './picker.tsx'
import { useLoginsSection } from './section.tsx'
import {
  ModelTargetPoint,
  nextThinking,
  openLogin,
  openPicker,
  setTarget,
  targetOf,
  thinkingDialog,
  useCurrentModel,
} from './state.tsx'
import type { ModelTarget, ThinkingLevel } from './state.tsx'
import { switchAt } from './switches.ts'
import type { Fallback } from './refs.ts'

const toolbarButton =
  'flex h-7 max-w-56 shrink-0 items-center gap-1.5 rounded-md px-2 font-mono text-[11.5px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground'

/** Hands the target another extension provides for conversation `id`'s controls to them, the picker and Shift+Tab. */
function TargetBridge({ id, target }: { id: number | undefined; target: ModelTarget | undefined }) {
  useEffect(() => setTarget(id, target))
  useEffect(() => () => setTarget(id, undefined), [id])
  return null
}

/** In the toolbar, beside the controls it retargets; it shows nothing. */
function TargetSync() {
  const id = useConversation((conversation) => conversation.id)
  return (
    <Provided input={id} point={ModelTargetPoint}>
      {(target) => <TargetBridge id={id} target={target} />}
    </Provided>
  )
}

function ModelButton() {
  const { ref, thinking, family: recorded, loading, override } = useCurrentModel()
  const family = familyOf(useFamilies(), ref, thinking, recorded)
  const actions = useUltimate()
  return (
    <button
      className={cn(toolbarButton, 'min-w-0 shrink', override && 'text-brand')}
      disabled={loading}
      aria-label={loading ? 'Loading model' : undefined}
      onClick={() => openPicker(actions)}
      title={
        loading
          ? 'Loading model'
          : override
            ? `${override.label}: pick a model family`
            : ref
              ? `${ref.modelId} · ${ref.provider} — pick a model`
              : 'Pick a model'
      }
      type="button"
    >
      {family && !loading ? (
        <FamilyDot color={family.color} className="mx-0.5" />
      ) : (
        <CpuIcon className="size-3.5 shrink-0" />
      )}
      <span
        className={cn(
          'truncate',
          loading ? undefined : ref ? 'text-foreground/85' : 'text-warning',
        )}
      >
        {loading
          ? 'model…'
          : family
            ? `${familyTitle(family.name)} (${ref!.provider}/${ref!.modelId})`
            : ref
              ? `${ref.provider}/${ref.modelId}`
              : 'no model'}
      </span>
      <ChevronDownIcon className="size-3 shrink-0 opacity-60 @max-md:hidden" />
    </button>
  )
}

function ThinkingButton() {
  const { id, model, thinking, loading, override } = useCurrentModel()
  const [open, setOpen] = useDialog(thinkingDialog(id))
  const [error, setError] = useState<string>()
  if (loading)
    return (
      <button
        className={toolbarButton}
        disabled
        aria-label="Loading thinking level"
        title="Loading thinking level"
        type="button"
      >
        <BrainIcon className="size-3.5 shrink-0" />
        <span>thinking…</span>
        <ChevronDownIcon className="size-3 shrink-0 opacity-60 @max-md:hidden" />
      </button>
    )
  if (!model?.reasoning) return null
  const levels = model.thinkingLevels
  const current = thinking ?? 'off'
  const choose = (level: ThinkingLevel) => {
    setError(undefined)
    if (override) {
      override.chooseThinking(level)
      setOpen(false)
      return
    }
    api.configure({ thinkingLevel: level }, id).then(
      () => setOpen(false),
      (failure: unknown) => setError(errorMessage(failure)),
    )
  }
  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <button
          className={toolbarButton}
          title={`${override ? `${override.label}: thinking` : 'Thinking'} level (Shift+Tab cycles)`}
          type="button"
        >
          <BrainIcon className={cn('size-3.5 shrink-0', current !== 'off' && 'text-brand')} />
          <span className={current !== 'off' ? 'text-foreground/85' : undefined}>{current}</span>
          <ChevronDownIcon className="size-3 shrink-0 opacity-60 @max-md:hidden" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-48 p-1 font-mono" side="top">
        <div className="px-2 pt-1 pb-1.5 section-label">Thinking</div>
        {levels.map((level) => (
          <button
            className={cn(
              'flex h-7 w-full items-center gap-2 rounded-sm px-2 text-left text-[12px] transition-colors hover:bg-accent',
              level === current && 'text-brand',
            )}
            key={level}
            onClick={() => choose(level)}
            type="button"
          >
            <CheckIcon className={cn('size-3.5', level !== current && 'opacity-0')} />
            {level}
          </button>
        ))}
        <div className="mt-1 flex items-center gap-1.5 border-t border-border/70 px-2 pt-1.5 pb-1 text-[11px] text-muted-foreground">
          {error ? (
            <span className="text-error">{error}</span>
          ) : (
            <>
              <Kbd>⇧ Tab</Kbd> cycles
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** A response that ran on another model or thinking level than the one before it, marked above it. */
function Switched({ entry, core }: { entry: EntryRecord; core: ReactNode }) {
  const change = switchAt(useTranscript(), entry)
  if (!change) return core
  const Icon = change.model ? CpuIcon : BrainIcon
  return (
    <div className="flex flex-col gap-3">
      <div
        className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground/70 before:h-px before:flex-1 before:bg-border/70 after:h-px after:flex-1 after:bg-border/70"
        data-models-switch
        title="The model and thinking level from this response on"
      >
        <span className="flex max-w-[80%] min-w-0 items-center gap-1.5">
          <Icon className="size-3 shrink-0" />
          <span className="truncate">
            {[
              change.model && `${change.model.from} → ${change.model.to}`,
              change.thinking && `thinking ${change.thinking.from} → ${change.thinking.to}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
      </div>
      {core}
    </div>
  )
}

const switchedTo: Record<Exclude<Fallback['reason'], 'none'>, string> = {
  same: 'the same model through another login',
  pin: 'the model its agent definition pins',
  default: 'the default model',
}

/**
 * A conversation whose model had no login here switched to another as its next run started, or, with no subscription
 * login to replace it, kept its model and waits for the user.
 */
function FellBack({ entry }: { entry: EntryRecord }) {
  const { from, to, reason } = entry.data as Fallback
  const actions = useUltimate()
  const provider = from.split('/')[0]
  return (
    <section
      className="min-w-0 rounded-md border border-border border-l-2 border-l-warning/60 bg-muted/20"
      data-models-fallback
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-border/60 px-3 py-2 font-mono text-[11px] text-muted-foreground">
        <CpuIcon className="size-3.5 text-warning" />
        <span>{to ? 'model switched' : 'needs you · login missing'}</span>
      </header>
      <div className="space-y-2 px-3 py-3 text-[13px] leading-relaxed">
        <p className="font-mono text-[12px]">
          {to ? (
            <>
              <span className="text-muted-foreground line-through">{from}</span>
              {' → '}
              <span className="text-foreground">{to}</span>
            </>
          ) : (
            <span className="text-foreground">{from}</span>
          )}
        </p>
        <p className="text-muted-foreground">
          {reason !== 'none'
            ? `${provider} has no login here, so this conversation now runs on ${switchedTo[reason]}.`
            : `${provider} has no login here, and no subscription login can take over, so this conversation keeps its model and its requests fail until you log in to ${provider}.`}{' '}
          <button
            className="cursor-pointer text-foreground hover:underline"
            onClick={() => openPicker(actions)}
            type="button"
          >
            Pick another
          </button>{' '}
          or{' '}
          <button
            className="cursor-pointer text-foreground hover:underline"
            onClick={() => openLogin(actions)}
            type="button"
          >
            log in
          </button>
          .
        </p>
      </div>
    </section>
  )
}

export default defineWebExtension({
  entries: { 'pi.assistant': Switched, 'models.fallback': FellBack },
  provides: [provide(SettingsSection, useLoginsSection)],
  slots: {
    'composer.toolbar': [ModelButton, ThinkingButton, TargetSync],
    overlay: [ModelPicker, LoginDialog],
  },
  commands: [
    {
      id: 'model.families',
      title: 'Model families…',
      run: (context) => openSettings(context, 'agents'),
    },
    {
      id: 'model.pick',
      title: 'Pick a model',
      run: (context) => {
        if (!getConversation(context.conversationId).loading) openPicker(context)
      },
    },
    {
      id: 'model.thinking',
      title: 'Set the thinking level',
      run: (context) => context.open(thinkingDialog(context.conversationId)),
    },
    {
      id: 'model.thinking.cycle',
      title: 'Cycle the thinking level',
      keys: 'shift+tab',
      whileTyping: true,
      // Shift+Tab in a thread's composer cycles the thread's level, not its source's.
      run: async (context) => {
        const { agent, loading } = getConversation(context.conversationId)
        if (loading) return undefined
        // A composer targeting another's settings, such as a branch about to start, cycles those.
        const override = targetOf(context.conversationId)
        const ref = override ? override.ref : agent.model
        const thinking = override ? override.thinking : agent.thinkingLevel
        const model = getState().models?.models.find(
          (candidate) => candidate.provider === ref?.provider && candidate.id === ref.modelId,
        )
        if (!model?.reasoning) return undefined
        if (override) return override.chooseThinking(nextThinking(thinking, model))
        return api.configure(
          { thinkingLevel: nextThinking(thinking, model) },
          context.conversationId,
        )
      },
    },
    {
      id: 'auth.login',
      title: 'Log in to a provider',
      run: (context) => openLogin(context),
    },
  ],
})
