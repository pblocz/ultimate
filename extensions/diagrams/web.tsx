import { render as artOf } from 'lovely-mermaid'
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { CodeBlockRenderer } from '@/sdk'
import { defineWebExtension, errorMessage, useAction, useStore, useSystem } from '@/sdk'
import { ConfigAction } from './refs.ts'
import type { DiagramsConfig } from './refs.ts'
import { DEFAULT_MERMAID } from './settings.ts'

type Theme = 'dark' | 'light'

/** The image of a drawing, or why mermaid did not draw it. */
type Drawing = { image: string } | { failure: string }

/** `mermaid` throws messages of several lines; one line fits under the block. */
const oneLine = (error: unknown) => errorMessage(error).replace(/\s+/g, ' ').trim()

/**
 * mermaid's config is global and one drawing at a time: the drawings queue, so a diagram of another theme cannot
 * interleave with this one's initialize and render.
 */
let queue: Promise<unknown> = Promise.resolve()
let drawn = 0
let loading: Promise<Loaded> | undefined

type Loaded = Awaited<ReturnType<typeof importMermaid>>

async function importMermaid() {
  const mermaid = (await import('mermaid')).default
  // Each diagram type's config carries `useMaxWidth: true`, which scales the drawing down to the block's width. Take
  // the natural size instead, so a wide diagram scrolls inside the block rather than shrinking to fit. mermaid keeps
  // that list only in these defaults (`mermaidAPI` is its internal surface), which also gives a diagram type mermaid
  // adds later the natural size without another change here.
  const defaults = mermaid.mermaidAPI.defaultConfig as unknown as Record<string, unknown>
  const natural = Object.fromEntries(
    Object.entries(defaults)
      .filter(([, value]) => (value as { useMaxWidth?: unknown } | null)?.useMaxWidth === true)
      .map(([name]) => [name, { useMaxWidth: false }]),
  )
  return { mermaid, natural }
}

function loadMermaid(): Promise<Loaded> {
  return (loading ??= importMermaid())
}

/** The mermaid config of one drawing: the theme's palette, no background, the app's font, natural widths. */
function mermaidConfig(
  { natural }: Loaded,
  theme: Theme,
  // mermaid is imported on demand, so its types come from the module the drawing loaded.
): Parameters<Loaded['mermaid']['initialize']>[0] {
  return {
    startOnLoad: false,
    securityLevel: 'strict',
    // Without this mermaid draws its own error picture into the page body after it rejects.
    suppressErrorRendering: true,
    fontFamily: 'var(--font-sans)',
    theme: theme === 'dark' ? 'dark' : 'default',
    themeVariables: { background: 'transparent', fontFamily: 'var(--font-sans)' },
    ...natural,
  }
}

/** Draw `code` as SVG in the palette of `theme`. */
async function drawImage(code: string, theme: Theme): Promise<string> {
  const task = queue.then(async () => {
    const loaded = await loadMermaid()
    loaded.mermaid.initialize(mermaidConfig(loaded, theme))
    // A fresh id per drawing: mermaid keeps the last drawing's elements under it.
    const { svg } = await loaded.mermaid.render(`ultimate-mermaid-${(drawn += 1)}`, code)
    return svg
  })
  queue = task.catch(() => {
    // The queue carries only the order of the drawings; drawImage's caller gets this task's failure.
  })
  return task
}

/** The image of `code`, or the reason mermaid did not draw it: its rejection, or a chunk that did not load. */
export async function drawingOf(code: string, theme: Theme): Promise<Drawing> {
  try {
    return { image: await drawImage(code, theme) }
  } catch (error) {
    return { failure: `Could not draw the diagram as an image: ${oneLine(error)}` }
  }
}

/** The frame of the block today, which the art and the image both sit on. */
const FRAME = 'w-full overflow-x-auto rounded-md border bg-terminal p-3'

const TEXT_FAILURE = 'Could not draw the diagram as text.'

export type MermaidBlockProps = {
  /** The Unicode art of the source, `undefined` when lovely-mermaid cannot draw it. */
  art: string | undefined
  /** The image, or why mermaid did not draw it; `undefined` until it is ready. */
  drawing?: Drawing
  /** The rendering so far: the highlighted source. */
  core: ReactNode
  /** The fence still streams. */
  incomplete: boolean
  mode: DiagramsConfig['mermaid']
}

const artBlock = (art: string) => (
  <pre className={`${FRAME} font-mono text-xs leading-tight`}>{art}</pre>
)

/** A failed drawing keeps what it shows and adds the line that says why, in the app's error colour. */
const withReason = (shown: ReactNode, reason: string) => (
  <>
    {shown}
    <p className="mt-2 line-clamp-2 text-xs break-words text-destructive" title={reason}>
      {reason}
    </p>
  </>
)

/**
 * What a fenced `mermaid` block shows: the source while it streams, the image when it is ready, the art while the
 * image loads or in place of the text drawing, and the line that names why a finished diagram did not draw.
 */
export function mermaidBlock({
  art,
  drawing,
  core,
  incomplete,
  mode,
}: MermaidBlockProps): ReactNode {
  if (incomplete) return core
  if (mode === 'text') return art === undefined ? withReason(core, TEXT_FAILURE) : artBlock(art)
  if (drawing && 'image' in drawing)
    return <div className={FRAME} dangerouslySetInnerHTML={{ __html: drawing.image }} />
  const shown = art === undefined ? core : artBlock(art)
  return drawing ? withReason(shown, drawing.failure) : shown
}

/** Draw the image of `code`: cleared for a new source or theme, then the image or the reason it did not arrive. */
function useImage(
  code: string,
  incomplete: boolean,
  mode: DiagramsConfig['mermaid'],
  theme: Theme,
): Drawing | undefined {
  const [drawing, setDrawing] = useState<Drawing>()
  useEffect(() => {
    if (incomplete || mode !== 'image') return undefined
    let live = true
    setDrawing(undefined)
    // A drawing arrives late: the cleanup keeps a slow drawing of another source or theme out of this block.
    drawingOf(code, theme).then(
      (ready) => {
        if (live) setDrawing(ready)
      },
      // drawingOf reports a failed drawing as its value, so this call does not reject.
      () => undefined,
    )
    return () => {
      live = false
    }
  }, [code, incomplete, mode, theme])
  return drawing
}

const Mermaid: CodeBlockRenderer = ({ code, incomplete, core }) => {
  const theme = useStore((state) => state.ui.theme)
  const loadedAt = useSystem()?.extensions.find((extension) => extension.name === 'diagrams')
    ?.server?.loadedAt
  const config = useAction(ConfigAction, null, { on: [loadedAt] })
  const mode = config.data?.mermaid ?? DEFAULT_MERMAID
  const art = useMemo(
    () => (incomplete ? undefined : (artOf(code)?.plain.join('\n') ?? undefined)),
    [code, incomplete],
  )
  const drawing = useImage(code, incomplete, mode, theme)
  return mermaidBlock({ art, drawing, core, incomplete, mode })
}

export default defineWebExtension({ codeBlocks: { mermaid: Mermaid } })
