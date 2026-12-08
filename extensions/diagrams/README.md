Draws fenced `mermaid` blocks in web Markdown as pictures.

A complete block draws as an SVG image from `mermaid` (`web.tsx`): the palette of the current theme, no background of
its own, the app's sans font, at the drawing's own width. A wide diagram scrolls inside the block and never widens the
message, and the block keeps its terminal panel frame.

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
