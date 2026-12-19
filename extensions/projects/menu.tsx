import { ArrowLeftRightIcon } from 'lucide-react'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { cn, useAction, useUltimate } from '@/sdk'
import { shownAddress, target } from './links.ts'
import { pickerDialog } from './picker.tsx'
import { openOnPlainClick, projectSwatch, usePageVisible, waitingRing } from './rail.tsx'
import { ListAction } from './refs.ts'
import type { RunningProject } from './refs.ts'

const LIST_POLL_MS = 4_000

/** A failed poll keeps the last answer on screen, and the next poll asks again; a notice every 4 s would only be noise. */
const quiet = () => {}

const sectionLabel =
  'px-2 pt-1 pb-1.5 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase'

/** The Projects column of the phone's Views menu: one row per running project, then the picker row. */
export function ProjectsColumn() {
  const visible = usePageVisible()
  // Mounted only while the Views menu is open; it reads only while the tab is visible.
  const list = useAction(ListAction, null, {
    every: visible ? LIST_POLL_MS : undefined,
    on: visible,
    onError: quiet,
  })
  const { open } = useUltimate()
  const projects = list.data
  if (!projects) {
    if (!list.error) return null
    return (
      <div className="flex min-w-0 flex-col">
        <div className={sectionLabel}>Projects</div>
        <p className="px-2 py-1 text-[11px] text-muted-foreground">Could not read the projects.</p>
      </div>
    )
  }
  if (projects.length < 2) return null
  return (
    <div className="flex min-w-0 flex-col">
      <div className={sectionLabel}>Projects</div>
      <div
        className="flex max-h-44 flex-col overflow-y-auto overscroll-contain"
        data-projects-rows=""
      >
        {projects.map((project) => (
          <Row key={project.url} project={project} />
        ))}
      </div>
      <DropdownMenuItem
        className="mt-0.5 h-10 shrink-0 gap-2 rounded-sm border-t border-border px-2 py-0 text-[13px] font-medium focus:bg-accent"
        onSelect={() => open(pickerDialog)}
      >
        <ArrowLeftRightIcon className="size-4 shrink-0 text-muted-foreground" />
        Go to project…
      </DropdownMenuItem>
    </div>
  )
}

function Row({ project }: { project: RunningProject }) {
  const here = project.current
  const offline = project.offline === true
  const href = target(project, location)
  const waiting = project.waiting ?? 0
  // Waiting outranks working: the two never show together.
  const state = waiting > 0 ? 'waiting' : (project.busy ?? 0) > 0 ? 'working' : undefined
  const label = waiting > 0 ? `${waiting} for you` : here ? 'this tab' : undefined
  const className = cn(
    'h-11 shrink-0 gap-2 rounded-sm px-2 py-0 text-[13px]',
    here && 'text-brand focus:text-brand data-[disabled]:opacity-100',
  )
  const body = (
    <>
      <span
        className={cn(
          'relative shrink-0 rounded-[2px]',
          here
            ? 'h-5 w-2 rounded-[3px] outline-1 outline-offset-2 outline-foreground/45'
            : 'h-4 w-1.5',
          offline && 'border border-dashed border-muted-foreground/40 bg-transparent',
          state === 'waiting' && waitingRing,
        )}
        data-swatch
        style={{ backgroundColor: offline ? 'transparent' : projectSwatch(project.name) }}
      >
        {state === 'working' && (
          <span
            aria-hidden
            className="absolute -inset-0.5 animate-pulse rounded-md blur-[5px]"
            data-glow
            style={{ backgroundColor: projectSwatch(project.name) }}
          />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col leading-[1.2]">
        <span
          className={cn(
            'truncate text-[13px] font-medium',
            here ? 'text-brand' : 'text-foreground',
          )}
        >
          {project.name}
        </span>
        <span className="truncate font-mono text-[10px] text-muted-foreground">
          {label && (
            <>
              {waiting > 0 ? (
                <span className="text-amber-700 dark:text-amber-300">{label}</span>
              ) : (
                label
              )}
              {' · '}
            </>
          )}
          {shownAddress(project)}
        </span>
      </span>
    </>
  )
  if (!href)
    return (
      <DropdownMenuItem
        aria-current="page"
        className={className}
        data-project={project.name}
        data-state={state}
        disabled
      >
        {body}
      </DropdownMenuItem>
    )
  return (
    <DropdownMenuItem asChild className={className} data-project={project.name} data-state={state}>
      <a href={href} onClick={(event) => openOnPlainClick(event, project.url)}>
        {body}
      </a>
    </DropdownMenuItem>
  )
}
