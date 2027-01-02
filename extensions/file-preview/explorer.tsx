/**
 * The Files panel: a tree of one root folder, picked from the roots the server offers, whose folders load when they
 * open; a click on a file opens the preview dialog.
 */
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FileIcon,
  FolderIcon,
  FolderOpenIcon,
  RefreshCwIcon,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Shimmer } from '@/components/ai/shimmer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { errorMessage, shortenPath, useAction, useExtensionUiState, usePanels } from '@/sdk'
import { PreviewDialog } from './preview.tsx'
import { ListAction, RootsAction } from './refs.ts'
import type { Root } from './refs.ts'

/** What the panel keeps: the key of the picked root, and the absolute paths of the open folders. */
export type FilesState = { root: string; expanded: string[] }

const INITIAL: FilesState = { root: 'conversation', expanded: [] }

/** How often each shown folder reads again while the panel is open. */
const EVERY = 10_000

/** The left padding of a row at `depth`, in px: 10 for the first level, and 14 more for each level below. */
const indent = (depth: number) => 10 + depth * 14

/** The path of `name` in `folder`. */
const child = (folder: string, name: string) => (folder === '/' ? `/${name}` : `${folder}/${name}`)

const ROW =
  'flex h-7 w-full cursor-pointer items-center gap-1 pr-3 text-left font-mono text-[12px] outline-none hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset'

/** What every row of the tree needs from the panel. */
type Tree = {
  root: Root
  expanded: readonly string[]
  toggle: (path: string) => void
  open: boolean
  /** Changes on each press of the refresh control, so every shown folder reads again at once. */
  tick: number
}

/** A quiet line in the tree, under the folder it is about. */
function Note({ depth, children }: { depth: number; children: ReactNode }) {
  return (
    <p
      className="py-1 pr-3 font-mono text-[11px] text-muted-foreground"
      data-files-note
      style={{ paddingLeft: indent(depth) + 16 }}
    >
      {children}
    </p>
  )
}

/** A file's row: a click opens its preview, named relative to the root, and the row takes the focus again after. */
function FileRow({
  path,
  name,
  depth,
  root,
}: {
  path: string
  name: string
  depth: number
  root: string
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  return (
    <li>
      <button
        className={ROW}
        data-files-entry={path}
        data-files-kind="file"
        onClick={() => setOpen(true)}
        ref={button}
        style={{ paddingLeft: indent(depth) }}
        title={`Preview ${path}`}
        type="button"
      >
        <span className="size-3 shrink-0" />
        <FileIcon className="size-3.5 shrink-0 text-muted-foreground/70" />
        <span className="min-w-0 flex-1 truncate text-foreground/90">{name}</span>
      </button>
      {open && (
        <PreviewDialog
          onClose={() => setOpen(false)}
          opener={button}
          path={path}
          shown={shortenPath(path, { cwd: root })}
        />
      )}
    </li>
  )
}

/** A folder's row, and its entries below it while it is open. */
function FolderRow({
  path,
  name,
  depth,
  tree,
}: {
  path: string
  name: string
  depth: number
  tree: Tree
}) {
  const expanded = tree.expanded.includes(path)
  const Chevron = expanded ? ChevronDownIcon : ChevronRightIcon
  const Icon = expanded ? FolderOpenIcon : FolderIcon
  return (
    <li>
      <button
        aria-expanded={expanded}
        className={ROW}
        data-files-entry={path}
        data-files-kind="folder"
        onClick={() => tree.toggle(path)}
        style={{ paddingLeft: indent(depth) }}
        title={path}
        type="button"
      >
        <Chevron className="size-3 shrink-0 text-muted-foreground/70" />
        <Icon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-foreground">{name}</span>
      </button>
      {expanded && <Entries depth={depth + 1} path={path} tree={tree} />}
    </li>
  )
}

/**
 * The entries of one folder, read again every 10 seconds while the panel is open and at once on a refresh: a row each,
 * then a line that names the total of a capped folder; or the line that says it cannot be read.
 */
function Entries({ path, depth, tree }: { path: string; depth: number; tree: Tree }) {
  const read = useAction(
    ListAction,
    { path },
    { every: EVERY, enabled: tree.open, on: tree.tick, onError: () => {} },
  )
  if (read.error)
    return <Note depth={depth}>{`Cannot read this folder · ${errorMessage(read.error)}`}</Note>
  const list = read.data
  if (!list)
    return depth === 0 ? (
      <div className="px-3 py-2 text-[12px]">
        <Shimmer>reading the folder…</Shimmer>
      </div>
    ) : null
  if (list.state === 'unreadable') return <Note depth={depth}>Cannot read this folder</Note>
  return (
    <>
      <ul>
        {list.entries.map((entry) =>
          entry.kind === 'folder' ? (
            <FolderRow
              depth={depth}
              key={entry.name}
              name={entry.name}
              path={child(path, entry.name)}
              tree={tree}
            />
          ) : (
            <FileRow
              depth={depth}
              key={entry.name}
              name={entry.name}
              path={child(path, entry.name)}
              root={tree.root.path}
            />
          ),
        )}
      </ul>
      {list.total > list.entries.length && (
        <Note depth={depth}>{`Showing ${list.entries.length} of ${list.total} entries`}</Note>
      )}
    </>
  )
}

/** The picker of the root: its label and shortened path, and a menu of every root. */
function RootPicker({
  roots,
  current,
  pick,
}: {
  roots: readonly Root[]
  current: Root
  pick: (key: string) => void
}) {
  const home = roots.find((root) => root.kind === 'home')?.path
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={`Root: ${current.label}`}
          className="flex min-w-0 flex-1 cursor-pointer items-baseline gap-1.5 rounded-sm text-left outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring data-[state=open]:bg-accent"
          data-files-root
          type="button"
        >
          <span className="max-w-[45%] shrink-0 truncate text-[12px] text-foreground/90">
            {current.label}
          </span>
          <span
            className="min-w-0 truncate font-mono text-[10px] text-muted-foreground/70"
            title={current.path}
          >
            {shortenPath(current.path, { home })}
          </span>
          <ChevronDownIcon className="size-2.5 shrink-0 self-center text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="font-mono">
        <DropdownMenuRadioGroup onValueChange={pick} value={current.key}>
          {roots.map((root) => (
            <DropdownMenuRadioItem className="text-xs" key={root.key} value={root.key}>
              <span className="shrink-0">{root.label}</span>
              <span className="min-w-0 truncate text-[10px] text-muted-foreground/70">
                {shortenPath(root.path, { home })}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * The panel: the root picker and the refresh control, then the tree of the picked root. The picked root is kept as
 * its key, so `This conversation` follows the shown conversation, and a root the answer lacks shows the first one. It
 * reads nothing while the panel is closed, also on a phone, where the overlay keeps it mounted.
 */
export function FilesPanel() {
  const [stored, setStored] = useExtensionUiState<FilesState>('files', INITIAL)
  const { open } = usePanels()
  const [tick, setTick] = useState(0)
  const roots = useAction(RootsAction, null, { enabled: open, on: tick, onError: () => {} })
  const offered = roots.data?.roots ?? []
  const current = offered.find((root) => root.key === stored.root) ?? offered[0]
  const tree: Tree | undefined = current && {
    root: current,
    expanded: stored.expanded,
    open,
    tick,
    toggle: (path) =>
      setStored((previous) => ({
        ...previous,
        expanded: previous.expanded.includes(path)
          ? previous.expanded.filter((one) => one !== path)
          : [...previous.expanded, path],
      })),
  }
  return (
    <div className="pb-2" data-files-panel>
      <div className="flex items-center gap-2 border-b border-border/60 py-1.5 pr-2 pl-3">
        {current ? (
          <RootPicker
            current={current}
            pick={(key) => setStored((previous) => ({ ...previous, root: key }))}
            roots={offered}
          />
        ) : (
          <span className="min-w-0 flex-1" />
        )}
        <button
          aria-label="Refresh the files"
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
          onClick={() => setTick(tick + 1)}
          title="Refresh the files"
          type="button"
        >
          <RefreshCwIcon className="size-3.5" />
        </button>
      </div>
      {roots.error && <Note depth={0}>{errorMessage(roots.error)}</Note>}
      {tree ? (
        <div className="py-1">
          <Entries depth={0} path={tree.root.path} tree={tree} />
        </div>
      ) : (
        !roots.error && (
          <div className="px-3 py-2 text-[12px]">
            <Shimmer>reading the folders…</Shimmer>
          </div>
        )
      )}
    </div>
  )
}
