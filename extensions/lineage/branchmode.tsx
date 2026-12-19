/**
 * The Branch mode of a standing agent's composer: Enter starts a coordinator branch with the draft as the user's first
 * input and opens it, without the agent's turn. The folder, model, and thinking choices apply to this draft only.
 */
import { ChevronDownIcon, FolderIcon, GitBranchPlusIcon, TriangleAlertIcon } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  api,
  cn,
  getState,
  useAction,
  useComposerMode,
  useConversation,
  useDocOf,
  useModels,
  useUltimate,
} from '@/sdk'
import type { ComposerMode } from '@/sdk'
import type { ModelTarget } from '@ultimate/ext/models/ui.tsx'
import type { Definition } from '@ultimate/ext/subagents/refs.ts'
import { DefinitionsAction, ProfileDoc, StandingDoc } from '@ultimate/ext/subagents/ui.tsx'
import { BranchDefaultsAction, BranchFoldersAction, StartBranchAction } from './ui.tsx'
import type { BranchChoices } from './ui.tsx'

export const branchMode = 'lineage.branch'

/** The choices for the next branch of each conversation's composer; this tab's own. */
type DraftChoices = BranchChoices & { path?: string }
const chosen = new Map<number, DraftChoices>()
const listeners = new Set<() => void>()
const none: DraftChoices = {}
function choose(conversation: number, settings: DraftChoices) {
  if (Object.values(settings).some((value) => value !== undefined))
    chosen.set(conversation, settings)
  else chosen.delete(conversation)
  for (const listener of listeners) listener()
}
function useChosen(conversation: number | undefined) {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    () => (conversation === undefined ? none : (chosen.get(conversation) ?? none)),
  )
}

/** What a branch started now would run on, read while Branch is chosen. */
function useDefaults({ family, thinkingLevel }: DraftChoices, on: boolean) {
  return useAction(BranchDefaultsAction, { family, thinkingLevel }, { enabled: on })
}

function useFolderChoice(conversation: number | undefined, refresh: boolean) {
  const settings = useChosen(conversation)
  const { data, error } = useAction(BranchFoldersAction, null, {
    enabled: refresh,
    on: refresh,
    focus: true,
    onError: () => {}, // The picker shows the error instead of a notice.
  })
  const folders = error ? undefined : data
  const selected = folders?.slice(1).find((folder) => folder.path === settings.path)
  return { settings, folders, error, selected }
}

/**
 * Whether `definition` gives its agent the `branch` tool: it names the tool in `tools`, in `deferredTools` or in an
 * overlay's `addTools`, and does not list it in `denyTools`.
 */
export function hasBranchTool(
  definition: Pick<Definition, 'tools' | 'deferredTools' | 'addTools' | 'denyTools'> | undefined,
) {
  return (
    definition !== undefined &&
    !definition.denyTools?.includes('branch') &&
    (definition.tools?.includes('branch') === true ||
      definition.deferredTools?.includes('branch') === true ||
      definition.addTools?.includes('branch') === true)
  )
}

/**
 * Whether the composer of `conversation` belongs to a standing agent whose definition has the `branch` tool. The
 * definitions read runs only for a standing agent, and no Branch mode is offered until it answers.
 */
function useHasBranchTool(conversation: number | undefined): conversation is number {
  const standing = useDocOf(1, StandingDoc)
  const agents: readonly (number | undefined)[] = Object.values(standing ?? {})
  const isStanding = agents.includes(conversation)
  const profile = useDocOf(isStanding ? conversation : undefined, ProfileDoc)
  const { data } = useAction(DefinitionsAction, null, {
    enabled: isStanding,
    onError: () => {}, // A failed read hides Branch mode; the composer shows no notice for it.
  })
  const definition = data?.definitions.find((item) => item.name === profile?.definition)
  return isStanding && hasBranchTool(definition)
}

/** The folder for this draft, beside the model controls. */
export function BranchFolderPicker() {
  const conversation = useConversation((view) => view.id)
  const allowed = useHasBranchTool(conversation)
  const mode = useComposerMode(conversation)
  const on = allowed && mode === branchMode
  const { settings, folders, error, selected } = useFolderChoice(conversation, on)
  if (!on || (!error && (!folders || folders.length < 2))) return null
  const label = error?.message ?? selected?.name ?? folders?.[0]?.name
  const Icon = error ? TriangleAlertIcon : FolderIcon
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={`Branch folder: ${label}`}
          className={cn(
            'flex h-7 max-w-36 shrink-0 items-center gap-1.5 rounded-md px-2 font-mono text-[11.5px] text-muted-foreground hover:bg-accent hover:text-foreground data-[state=open]:bg-accent',
            error && 'text-error',
          )}
          title={label}
          type="button"
        >
          <Icon className="size-3.5 shrink-0" />
          <span className="truncate">{label}</span>
          <ChevronDownIcon className="size-3 shrink-0 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-[min(24rem,90vw)] font-mono" side="top">
        {error ? (
          <DropdownMenuLabel className="text-error break-words">{error.message}</DropdownMenuLabel>
        ) : (
          <DropdownMenuRadioGroup
            value={selected?.path ?? folders?.[0]?.path}
            onValueChange={(path) =>
              choose(conversation, {
                ...settings,
                path: path === folders?.[0]?.path ? undefined : path,
              })
            }
          >
            {folders?.map((folder) => (
              <DropdownMenuRadioItem
                key={folder.path}
                value={folder.path}
                className="text-xs break-all"
              >
                {folder.name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Branch, in the composer of a standing agent whose definition has the `branch` tool. */
export function useBranchMode({
  conversation,
  dock,
}: {
  conversation: number | undefined
  dock: boolean
}): ComposerMode | undefined {
  const allowed = useHasBranchTool(conversation)
  const on = useComposerMode(conversation) === branchMode
  // The toolbar owns the folder read. Send uses the same snapshot as the picker.
  const { settings, selected } = useFolderChoice(conversation, false)
  const defaults = useDefaults(settings, on)
  const models = useModels()
  const { switchConversation } = useUltimate()
  if (!allowed || dock) return undefined
  const ref = defaults.data?.model
  const model = models?.models.find(
    (candidate) => candidate.provider === ref?.provider && candidate.id === ref.modelId,
  )
  const blocked = !on
    ? undefined
    : defaults.data?.error
      ? defaults.data.error
      : !defaults.data
        ? 'Reading the coordinator’s settings…'
        : !ref
          ? 'No model for the branch: pick a model family'
          : models && !model?.available
            ? `${ref.provider}/${ref.modelId} is not available. Log in to ${ref.provider}.`
            : undefined
  return {
    id: branchMode,
    label: 'Branch',
    icon: GitBranchPlusIcon,
    order: 20,
    placeholder: 'Describe the work: a new branch starts with it…',
    hint: 'starts a branch',
    ownModel: true,
    ...(blocked ? { blocked } : {}),
    send: async (text, images) => {
      const { id } = await api.action(
        StartBranchAction,
        {
          text,
          starter: conversation,
          family: settings.family,
          thinkingLevel: settings.thinkingLevel,
          ...(selected ? { path: selected.path } : {}),
        },
        { conversationId: conversation, ...(images.length ? { images } : {}) },
      )
      choose(conversation, {})
      // Open it unless the user went to another conversation while it started.
      const state = getState()
      if ((state.view?.conversation.id ?? state.requested) === conversation) switchConversation(id)
    },
  }
}

/** While Branch is chosen, the composer's model and thinking controls show and change the branch's. */
export function useBranchTarget(conversation: number | undefined): ModelTarget | undefined {
  const on = useComposerMode(conversation) === branchMode
  const settings = useChosen(conversation)
  const defaults = useDefaults(settings, on)
  if (!on || conversation === undefined) return undefined
  const data = defaults.data
  return {
    label: 'the new branch',
    defaultLabel: 'Coordinator default',
    ...(data?.model ? { ref: data.model } : {}),
    ...(data?.thinkingLevel ? { thinking: data.thinkingLevel as ModelTarget['thinking'] } : {}),
    family: data?.family ?? null,
    loading: !data,
    // Another family brings its own thinking level, which the user can change again.
    chooseFamily: (family) =>
      choose(conversation, { path: settings.path, family: family ?? undefined }),
    chooseThinking: (thinkingLevel) => choose(conversation, { ...settings, thinkingLevel }),
  }
}
