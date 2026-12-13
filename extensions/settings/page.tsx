/**
 * The Settings page: one row per section, in the order a person sets things up, each row showing the section's body
 * while it is open. The page knows no extension: it draws the sections other extensions supply, and opens and scrolls
 * to the one a command asks for.
 */
import { ChevronRightIcon, SettingsIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { AllProvided, cn, Header, StatusLine, useUiState } from '@/sdk'
import { OPEN_KEY, SettingsSection, tookRequest, useSectionRequest } from './ui.tsx'
import type { Section } from './ui.tsx'

/** The order a person sets things up, which decides the rows' order whatever order the facets load in. */
const SCOPE = ['models', 'agents', 'extensions']

/** The sections in the page's order: the scope's own, then any other section by title. */
export function inOrder(sections: readonly Section[]): Section[] {
  const rank = (section: Section) => {
    const index = SCOPE.indexOf(section.id)
    return index === -1 ? SCOPE.length : index
  }
  return [...sections].toSorted((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title))
}

/** Whether a request still needs its row moved into view: the page has not scrolled to that request yet. */
export function needsScroll(scroll: number | undefined, scrolled: number | undefined) {
  return scroll !== undefined && scroll !== scrolled
}

function Title() {
  return (
    <span className="flex shrink-0 items-center gap-2 text-[13px] font-medium">
      <SettingsIcon className="size-4 text-muted-foreground" />
      Settings
    </span>
  )
}

/** One section's row: a chevron, its title, its summary at the right, and its body while it is open. */
function Row({
  section,
  open,
  scroll,
  onToggle,
}: {
  section: Section
  open: boolean
  /** Set when a command asked for this section: the row scrolls into view. */
  scroll?: number
  onToggle: (open: boolean) => void
}) {
  const node = useRef<HTMLButtonElement>(null)
  const scrolled = useRef<number>(undefined)
  const Body = section.body
  useEffect(() => {
    if (!needsScroll(scroll, scrolled.current)) return
    scrolled.current = scroll
    node.current?.scrollIntoView({ block: 'nearest' })
  })
  return (
    <section className="border-b border-border/60 first:border-t" data-section={section.id}>
      <button
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-2 px-3 py-3.5 text-left transition-colors outline-none hover:bg-accent/40 focus-visible:bg-accent/40"
        data-scroll={scroll}
        onClick={() => onToggle(!open)}
        ref={node}
        type="button"
      >
        <ChevronRightIcon
          className={cn(
            'size-3.5 shrink-0 text-muted-foreground/60 transition-transform',
            open && 'rotate-90',
          )}
        />
        <span className="min-w-0 py-0.5 text-sm font-medium text-foreground/90">
          {section.title}
        </span>
        {section.summary && (
          <span className="ml-auto shrink-0 pl-2 font-mono text-[12px] text-muted-foreground/70">
            {section.summary}
          </span>
        )}
      </button>
      {open && (
        <div className="pt-1.5 pb-4">
          <Body />
        </div>
      )}
    </section>
  )
}

/** The rows, and the durable open set they follow. */
function Sections({ sections }: { sections: readonly Section[] }) {
  const [stored, setOpen] = useUiState<string[]>(OPEN_KEY, [])
  const open = Array.isArray(stored) ? stored : []
  const request = useSectionRequest()
  // The page takes the request once its rows have scrolled to it, so a later visit opens nothing by itself.
  useEffect(() => {
    if (request.id !== undefined) tookRequest()
  })
  return (
    <>
      {inOrder(sections).map((section) => (
        <Row
          key={section.id}
          onToggle={(next) =>
            setOpen((names) =>
              next
                ? [...names.filter((name) => name !== section.id), section.id]
                : names.filter((name) => name !== section.id),
            )
          }
          open={open.includes(section.id)}
          scroll={request.id === section.id ? request.count : undefined}
          section={section}
        />
      ))}
    </>
  )
}

/** The page: the shell's header and status line, and the section rows in one centred column. */
export function SettingsPage() {
  return (
    <>
      <Header>
        <Title />
      </Header>
      <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-3 py-4">
          <AllProvided input={null} point={SettingsSection}>
            {(sections) => <Sections sections={sections} />}
          </AllProvided>
        </div>
      </main>
      <StatusLine />
    </>
  )
}
