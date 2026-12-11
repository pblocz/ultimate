import { render as artOf } from 'lovely-mermaid'
import { ExpandIcon, SquareArrowOutUpRightIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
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

/** The same frame with the drawing fitted to the block: it shrinks, so nothing scrolls sideways. */
const FITTED = '[&>svg]:h-auto [&>svg]:max-w-full'

/** The same frame with the drawing at the width it asks for, which a diagram fitted to the page does not state. */
const SIZED = '[&>svg]:w-[var(--diagram-width)]'

const TEXT_FAILURE = 'Could not draw the diagram as text.'

/** The width `clientWidth` can lose when it rounds to whole pixels. */
const SLACK = 1

/**
 * The width a drawing asks for, in CSS pixels: its `width`, or the cap mermaid writes for the diagram types that it
 * fits to the page (`width="100%"` with an inline `max-width`).
 */
function naturalOf(svg: SVGSVGElement): number | undefined {
  const width = svg.getAttribute('width') ?? ''
  const natural = Number.parseFloat(width.endsWith('%') ? svg.style.maxWidth : width)
  return Number.isFinite(natural) ? natural : undefined
}

/** How a drawing sits in the block: the width it asks for, and whether that is more than the block offers. */
type Fit = { natural?: number; wide: boolean }

/** The fit of the drawing inside `box`: see `naturalOf`; the block's content box is its client box less its padding. */
function fitOf(box: HTMLElement): Fit {
  // The block's own drawing is its only direct SVG child: an icon an architecture diagram embeds is a nested one.
  const svg = box.querySelector<SVGSVGElement>(':scope > svg')
  const natural = svg ? naturalOf(svg) : undefined
  if (natural === undefined) return { wide: false }
  const style = getComputedStyle(box)
  const room =
    box.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight)
  return { natural, wide: natural > room + SLACK }
}

/** The fit of the drawing, measured again when the block or the drawing changes. */
function useFit(box: RefObject<HTMLDivElement | null>, image: string): Fit {
  const [natural, setNatural] = useState<number>()
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const element = box.current
    if (!element) return undefined
    const measure = () => {
      const fit = fitOf(element)
      setNatural(fit.natural)
      setWide(fit.wide)
    }
    measure()
    // The block changes width with the panel, the window, and a message opened on a phone.
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [box, image])
  return { natural, wide }
}

/**
 * The app's own `@font-face` rules, with each `url()` resolved against the sheet that writes it: a page of its own
 * loads the font the drawing asks for, and a blob URL leaves a relative URL nothing to resolve against.
 */
function fontFaces(): string {
  const faces: string[] = []
  for (const sheet of document.styleSheets)
    for (const rule of rulesOf(sheet))
      if (rule instanceof CSSFontFaceRule)
        faces.push(
          rule.cssText.replace(/url\((["']?)([^"')]+)\1\)/g, (whole, _quote, url: string) =>
            url.startsWith('data:')
              ? whole
              : `url("${new URL(url, sheet.href ?? document.baseURI).href}")`,
          ),
        )
  return faces.join('\n')
}

/** The rules of `sheet`; a sheet from another origin keeps its rules to itself. */
function rulesOf(sheet: CSSStyleSheet): CSSRule[] {
  try {
    return [...sheet.cssRules]
  } catch {
    // Reading a cross-origin sheet throws in the browser, and such a sheet holds no face of the app's own.
    return []
  }
}

/**
 * The page the open button shows: the drawing on the block's own colour, in the app's font. Both come from the running
 * page, because the drawing keeps no background and asks for `var(--font-sans)`: outside the app that gives serif
 * labels on white. The policy leaves the drawing no script to run.
 */
export function pageOf(image: string, background: string, font: string, faces = ''): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; base-uri 'none'">
<title>Diagram</title>
<style>
  ${faces}
  :root { --font-sans: ${font}; }
  html, body { margin: 0; background: ${background}; }
  body {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    padding: 24px;
  }
  body > svg { height: auto; max-width: 100%; }
</style>
</head>
<body>${image}</body>
</html>`
}

/** Show `image` in a new tab: a page of its own, on the block's colour, in the app's font. */
function openInNewTab(box: HTMLDivElement | null, image: string): void {
  const background = box ? getComputedStyle(box).backgroundColor : 'transparent'
  const font = getComputedStyle(document.documentElement).getPropertyValue('--font-sans').trim()
  const page = pageOf(
    image,
    background,
    font || 'ui-sans-serif, system-ui, sans-serif',
    fontFaces(),
  )
  // Chrome refuses a top-level `data:` URL, so the page travels as a blob. That URL lives as long as this page does.
  const url = URL.createObjectURL(new Blob([page], { type: 'text/html' }))
  window.open(url, '_blank', 'noopener')
}

/** The corner controls show while the drawing is hovered, and always on a narrow block or a touch screen. */
const CONTROLS =
  'absolute top-1.5 right-1.5 flex items-center text-muted-foreground opacity-0 transition-opacity group-hover/diagram:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100 max-sm:opacity-100 pointer-coarse:bg-terminal/80 pointer-coarse:rounded-md'

/** One corner control: an icon, and the action it takes as its label. A finger gets a larger target than a pointer. */
const control = (label: string, onClick: () => void, icon: ReactNode) => (
  <button
    aria-label={label}
    className="cursor-pointer rounded-sm p-1 transition-colors hover:text-foreground [&_svg]:size-3.5 pointer-coarse:p-2 pointer-coarse:[&_svg]:size-4"
    onClick={onClick}
    title={label}
    type="button"
  >
    {icon}
  </button>
)

export type PictureProps = {
  /** The drawing, as mermaid wrote it. */
  image: string
  /** The width the drawing asks for, in CSS pixels; `undefined` when it asks for none. */
  natural?: number
  /** The drawing is wider than the block, so it can be fitted to it. */
  wide: boolean
  /** The drawing is fitted to the block; otherwise it keeps its own size and the block scrolls. */
  fitted: boolean
  /** The block frame, which holds the drawing when it arrives. */
  frame?: RefObject<HTMLDivElement | null>
  onToggle: () => void
  onOpen: () => void
}

/**
 * A drawing in the block frame, with the corner controls over it: the fit control for a drawing wider than the block,
 * which stays while the drawing shows at its own size, and the button that opens the drawing in a new tab.
 */
export const pictureBlock = ({
  image,
  natural,
  wide,
  fitted,
  frame,
  onToggle,
  onOpen,
}: PictureProps): ReactNode => {
  // A diagram type that mermaid fits to the page needs its own width stated, which its `width` does not carry.
  const own = !fitted && natural !== undefined
  const className = fitted ? `${FRAME} ${FITTED}` : own ? `${FRAME} ${SIZED}` : FRAME
  return (
    <div className="group/diagram relative">
      <div
        className={className}
        dangerouslySetInnerHTML={{ __html: image }}
        ref={frame}
        style={own ? ({ '--diagram-width': `${natural}px` } as CSSProperties) : undefined}
      />
      <div className={CONTROLS}>
        {(wide || !fitted) &&
          control(
            fitted ? 'Show the diagram at its own size' : 'Fit the diagram to the block',
            onToggle,
            <ExpandIcon />,
          )}
        {control('Open the diagram in a new tab', onOpen, <SquareArrowOutUpRightIcon />)}
      </div>
    </div>
  )
}

/** A drawing the reader can fit to the block or leave at its own size, and open in a new tab. */
function Picture({ image }: { image: string }) {
  const [fitted, setFitted] = useState(true)
  const box = useRef<HTMLDivElement>(null)
  const { natural, wide } = useFit(box, image)
  return pictureBlock({
    image,
    natural,
    wide,
    fitted,
    frame: box,
    onToggle: () => setFitted((current) => !current),
    onOpen: () => openInNewTab(box.current, image),
  })
}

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
  if (drawing && 'image' in drawing) return <Picture image={drawing.image} />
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
