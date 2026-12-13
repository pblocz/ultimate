Draws fenced `mermaid` blocks in web Markdown as pictures.

A complete block draws as an SVG image from `mermaid` (`web.tsx`): the palette of the current theme, no background of
its own, the app's sans font. The drawing starts fitted to the block: it shrinks to the block's width and never widens
the message, and the block keeps its terminal panel frame.

## The two sizes

A drawing wider than the block shows a fit control in its top right corner; a drawing that already fits shows no fit
control, because shrinking it would only make its labels smaller. Clicking the fit control shows the drawing at its own
size, and the block scrolls sideways for that drawing only; clicking it again fits the drawing to the block. The control
stays while the drawing shows at its own size, even after the block grows wider than the drawing. The choice belongs to
one block in one page: a reload starts fitted again, and no setting holds it. The block measures itself, and the
drawing's own width is the `width` mermaid writes into the SVG. A diagram type that mermaid fits to the page says
`width="100%"` instead and states its size as an inline `max-width`; the block reads that as the drawing's own width, so
the own-size mode still shows it at that size. A drawing that states neither keeps no fit control.

## Opening the drawing

The button in the same corner opens the drawing in a new tab. It builds a small page of its own from the SVG, the
block's own colour as the background and the app's font stack, then opens that page from a blob URL: Chrome refuses a
top-level `data:` URL. Both come from the running page, because the drawing keeps no background and asks for
`var(--font-sans)`: without them the picture would show serif labels on white. The blob URL lives as long as the page
that made it.

The corner controls show while the block is hovered, and always at phone width and on a touch screen. A touch screen
gets larger controls, 32 px square with a 16 px icon, with a patch of the block's colour behind them, so both stay
readable over a drawing. The user chose 32 px over the 22 px of the approved mock (ULT-74). They never
show while a fence streams, in the `text` mode, or when a finished diagram could not be drawn.

The image arrives after the block first shows something, so the block shows the Unicode art of `lovely-mermaid` in the
meantime and replaces it when the drawing is ready. In the `text` mode it keeps the art: `lovely-mermaid` draws
flowcharts, sequence, state, class, ER, pie, mindmap, timeline and git diagrams as box-drawing text, which needs no
image and no extra download.

`mermaid` is imported on demand, so a page without a diagram downloads none of its code; the first diagram costs about
146 KB (92 KB for `mermaid.core` and 53 KB for the adapter), and a diagram type's own layout code arrives only when a
diagram of that type draws.

When a finished diagram cannot be drawn, a line under the block names the reason in the app's error colour: the art
stays when mermaid rejects a diagram that the art drew, and the highlighted source shows when neither can draw it. A
block that is still streaming shows the highlighted source and no line.

## The setting

`"diagrams": { "mermaid": "image" }` puts the setting in `~/.ultimate/settings.json` or a trusted project's
`<project>/.ultimate/settings.json`; the project value wins. `image` draws the picture and `text` draws the art, and
`image` applies when neither file names the key or the value is neither. The `diagrams` server facet (`server.ts`,
`reloadOnSettings = true`) exposes `config` (`ConfigAction`, `refs.ts`: no arguments → `{ mermaid }`), which the browser
refetches live whenever a settings file is saved.

## Scope

Only web Markdown draws a picture. A tool result is plain text, so a `mermaid` block there stays the source, and the
CLI has no images at all, which is what the `text` mode serves.
