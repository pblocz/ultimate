import { CheckIcon } from 'lucide-react'
import { useState } from 'react'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'
import { cn, formatKeys, useAction, useDialog } from '@/sdk'
import { shownAddress, target } from './links.ts'
import { openProject, projectSwatch } from './rail.tsx'
import { ListAction } from './refs.ts'
import type { RunningProject } from './refs.ts'

export const pickerDialog = 'projects.picker'

/** A failed read shows "Could not read the projects." in the picker itself. */
const quiet = () => {}

/** Where a key press in the picker opens the chosen project: Enter in this tab, ⌘/Ctrl+Enter in a new tab. */
export const openWith = (event: { key: string; metaKey: boolean; ctrlKey: boolean }) =>
  event.key !== 'Enter' ? undefined : event.metaKey || event.ctrlKey ? 'new-tab' : 'here'

/** cmdk's filter, on the project's name only: its value is its URL, which every project shares a prefix of. */
export const byName = (_value: string, search: string, keywords?: string[]) =>
  (keywords ?? []).join(' ').toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0

/** The parts of `window` that opening a project uses. */
export type Opener = {
  location: Pick<Location, 'protocol' | 'hostname' | 'assign'>
  open: (url: string, target: string, features: string) => unknown
}

/**
 * Open `project` in this tab, with the opening state, or in a new tab. Answers false for the project this page shows,
 * which has no link.
 */
export function go(project: RunningProject, how: 'here' | 'new-tab', page: Opener) {
  const link = target(project, page.location)
  if (!link) return false
  if (how === 'new-tab') page.open(link, '_blank', 'noopener')
  else {
    openProject(project.url)
    page.location.assign(link)
  }
  return true
}

/** The project that a key press opens in a new tab: ⌘/Ctrl+Enter on the selected entry; cmdk handles a plain Enter. */
export function newTabChoice(
  event: { key: string; metaKey: boolean; ctrlKey: boolean },
  selected: string,
  projects: readonly RunningProject[],
) {
  if (openWith(event) !== 'new-tab') return undefined
  return projects.find((project) => project.url === selected)
}

/** ⌘K → Go to project…: the running projects, filtered by name. */
export function Picker() {
  const [open, setOpen] = useDialog(pickerDialog)
  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogContent
        className="top-[16%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Go to project</DialogTitle>
        <DialogDescription className="sr-only">
          Search the running projects by name. Enter opens one in this tab, and{' '}
          {formatKeys('mod')[0]?.join('')}+Enter in a new tab.
        </DialogDescription>
        {open && <Choices close={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function Choices({ close }: { close: () => void }) {
  const list = useAction(ListAction, null, { onError: quiet })
  const projects = list.data ?? []
  const [selected, setSelected] = useState('')
  const choose = (project: RunningProject, how: 'here' | 'new-tab') => {
    if (go(project, how, window)) close()
  }
  return (
    <Command
      filter={byName}
      onKeyDown={(event) => {
        const project = newTabChoice(event, selected, projects)
        if (!project) return
        // cmdk would select on this Enter too, and open the project in this tab as well.
        event.preventDefault()
        choose(project, 'new-tab')
      }}
      onValueChange={setSelected}
      value={selected}
    >
      <CommandInput
        aria-label="Search projects"
        className="text-[13px]"
        placeholder="Go to project…"
      />
      <CommandList className="max-h-[55vh]">
        <CommandEmpty className="py-6 text-center text-[12px] text-muted-foreground">
          {list.data
            ? 'No project matches.'
            : list.error
              ? 'Could not read the projects.'
              : 'Loading…'}
        </CommandEmpty>
        {projects.map((project) => (
          <Choice key={project.url} onSelect={() => choose(project, 'here')} project={project} />
        ))}
      </CommandList>
      <div className="flex items-center gap-3 border-t border-border/70 px-3 py-1.5 text-[11px] text-muted-foreground pointer-coarse:hidden">
        <span>
          <Kbd>↵</Kbd> go
        </span>
        <span>
          <Kbd>{formatKeys('mod+enter')[0]?.join(' ')}</Kbd> new tab
        </span>
        <span>
          <Kbd>esc</Kbd> close
        </span>
      </div>
    </Command>
  )
}

function Choice({ project, onSelect }: { project: RunningProject; onSelect: () => void }) {
  const here = project.current
  const waiting = project.waiting ?? 0
  return (
    <CommandItem
      className="gap-2 py-1 text-[13px] data-[disabled=true]:opacity-100"
      disabled={here}
      keywords={[project.name]}
      onSelect={onSelect}
      value={project.url}
    >
      <CheckIcon className={cn('size-3.5 shrink-0', here ? 'text-brand' : 'opacity-0')} />
      <span
        aria-hidden
        className="h-3.5 w-1.5 shrink-0 rounded-[2px]"
        style={{ backgroundColor: projectSwatch(project.name) }}
      />
      <span className={cn('min-w-0 truncate', here ? 'text-brand' : 'text-foreground')}>
        {project.name}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-2 pl-3 font-mono text-[11px] text-muted-foreground tabular-nums">
        {waiting > 0 ? (
          <span className="text-amber-700 dark:text-amber-300">{waiting} for you</span>
        ) : (
          (project.busy ?? 0) > 0 && (
            <span className="size-1.5 animate-pulse-dot rounded-full bg-brand" />
          )
        )}
        {here ? 'this tab' : shownAddress(project)}
      </span>
    </CommandItem>
  )
}
