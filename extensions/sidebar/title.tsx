/** The sidebar title row: the project's swatch, name and path, and the title actions slot. */
import { shortenPath, Slot, useSystem } from '@/sdk'

/** A project's swatch colour: one hue from its folder name, from the cool half of the wheel. */
function projectSwatch(name: string) {
  let hash = 0
  for (const character of name) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) % 360
  return `hsl(${190 + (hash % 90)} 55% 58%)`
}

/** The project row: swatch, name, path from home, and the `sidebar.title.actions` slot. */
export function ProjectTitle() {
  const system = useSystem()
  const root = system?.project.root
  const home = system?.machine?.home
  return (
    <div
      aria-label="Project"
      className="mx-2 mt-1 mb-[3px] flex min-w-0 items-center gap-2.5 border-b border-border/70 pb-2"
      role="group"
    >
      <span
        aria-hidden
        className="h-8 w-[3px] shrink-0 rounded-full"
        data-project-swatch
        style={{ backgroundColor: projectSwatch(system?.project.name ?? '') }}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13px] leading-5 font-semibold text-foreground">
          {system?.project.name}
        </span>
        <span
          className="truncate font-mono text-[10px] leading-4 text-muted-foreground"
          title={root}
        >
          {root && shortenPath(root, { home })}
        </span>
      </span>
      <Slot name="sidebar.title.actions" />
    </div>
  )
}
