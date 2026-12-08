---
id: ULT-33
title: Render mermaid diagrams as images, not Unicode art
status: To implement
assignee: []
created_date: '2026-12-06T13:35:44Z'
updated_date: '2026-12-08T21:29:13Z'
labels:
  - ui
dependencies: []
priority: medium
ordinal: 33000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "add a task to modfiy the diagram extension to render diagrams properly as images". Today extensions/diagrams/web.tsx renders a fenced mermaid block with `render` from `lovely-mermaid` into Unicode art inside a `<pre>` block, so a diagram looks like text. The task is to render the diagram as an image instead, for example SVG from the mermaid library, in the web Markdown renderer. Keep the fallbacks the extension has now: an incomplete block, or one the renderer cannot draw, shows the highlighted source. Check the theme: the image must follow the light and dark theme, and it must not grow the bundle more than necessary, which the current dependency choice was made for.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A fenced `mermaid` block draws as an image, not box-drawing text. Check: a conversation with a flowchart on the running app, looked at in a screenshot.
- [ ] #2 The image follows the theme, with mermaid's `dark` palette in the dark theme and `default` in the light theme. Check: switch the theme with the diagram on screen; it changes colour with no page reload.
- [ ] #3 The image has no background of its own and uses the app's font, and it keeps the block's frame: `border`, `rounded-md`, `bg-terminal`, `p-3`. Check: a screenshot; the drawing sits on the terminal panel inside the same frame as today, and its labels are the app's sans font.
- [ ] #4 The art shows while the image is not ready, and the image replaces it. Check: reload the page with a diagram on screen; the art appears first, then the image.
- [ ] #5 When mermaid rejects a diagram that lovely-mermaid drew, or its chunk does not load, the art stays and a line under the block names the reason. Check: a web test with a rejecting renderer renders the art and the line.
- [ ] #6 A finished diagram that no renderer can draw shows the highlighted source and the line under it. Check: a web test with the code `not a diagram` renders the core block and the line.
- [ ] #7 A fence that is still streaming shows the highlighted source and no line. Check: a web test with `incomplete: true` renders the core block and no line.
- [ ] #8 With `diagrams.mermaid` set to `"text"`, the block draws the art and no image. Check: a web test with that value renders the art.
- [ ] #9 The project value wins over the user value, and `"image"` applies when neither file names the key or the value is unknown. Check: a server test over two temporary settings files.
- [ ] #10 A change to either settings file reaches an open page without a reload. Check: with a page open, change `diagrams.mermaid` in the project settings and watch the block switch.
- [ ] #11 A page without a diagram does not download the mermaid code. Check: `grep -n "import('mermaid')" extensions/diagrams/web.tsx` prints the dynamic import, `grep -n "^import .*from 'mermaid'" extensions/diagrams/web.tsx` prints nothing, and the built bundle's chunk sizes are measured once and reported.
- [ ] #12 A wide diagram scrolls inside the block and does not widen the message at 390 px. Check: observation at that width.
- [ ] #13 `pnpm check` exits 0 and `pnpm test extensions/diagrams/` passes. Check: both commands.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

A fenced `mermaid` block draws as Unicode box art inside a `<pre>`, not as a picture. `extensions/diagrams/web.tsx` registers `codeBlocks.mermaid` and calls `render` from `lovely-mermaid`. Every Markdown surface draws through that renderer via `MessageResponse` (`web/src/components/ai/message.tsx:123`): a reply, a Backlog task body (`extensions/backlog/web.tsx:415`), a plan card, a subagent report. A wide diagram is hard to read, and a diagram type lovely-mermaid cannot lay out (`gantt`) falls back to the source with no reason shown.

**Why:** the user's words in ULT-33: "add a task to modify the diagram extension to render diagrams properly as images". In #19026 the user decided that lovely-mermaid stays for a possible CLI path, so a setting chooses the image or the text drawing.

### Outcome

A fenced `mermaid` block draws as an SVG image in every Markdown surface, in the palette of the current theme, with a setting that switches it back to the text drawing and a line that says why a diagram could not be drawn.

### Approach

- lovely-mermaid stays. It draws the first frame, it serves the `text` value, and it is synchronous and already in the page: 0.26 ms for a small flowchart, 1.81 ms for the 13-node ULT-34 one.
- The image comes from the `mermaid` package, taken with `await import('mermaid')` inside the renderer, so the build gives it its own chunk: about 660 KB for a first flowchart, and nothing on a page without a diagram. The whole diagrams facet chunk is 85 KB today.
- mermaid needs a DOM, so the renderer draws in an effect and keeps state. Initialize with `theme: 'dark'` or `'default'` from `ui.theme`, `themeVariables.background: 'transparent'` and the app's font stack, then `render` with a unique id and `securityLevel: 'strict'`.
- The block keeps today's frame (`border`, `rounded-md`, `bg-terminal`, `p-3`), and the image sits on it.
- Each case shows one thing: while the fence streams, the source; in image mode before the image is ready, the art; the image when it is ready; the art plus a short error line when mermaid rejects the diagram or its chunk does not load; the source plus the line when no renderer can draw it.
- The setting comes from a new `extensions/diagrams/server.ts` in the shape of `recentLimit` (`extensions/sidebar/server.ts:14`): `readSettings(userSettingsPath(host.userHome))` first, then `host.projectSettings()`, and the project value wins. The facet sets `reloadOnSettings`, every reinstall gives it a new `loadedAt` (`server/extensions.ts:1084`), and the web facet refetches with `useAction(..., { on: [loadedAt] })` as the sidebar does (`extensions/sidebar/ordinary.tsx:94`), so a change to either file reaches an open page without a reload.

### Scope

**Size:** one branch: `extensions/diagrams/` (four new files, two changed) and one dependency.

**Non-goals:**
- Do not draw an image inside a tool result: a tool result is plain text (`web/src/components/ai/tool.tsx:144`), and a `mermaid` block there keeps the source.
- Do not add a settings UI: the value is edited in `~/.ultimate/settings.json` or `<project>/.ultimate/settings.json`.
- Do not add a per-browser or a per-conversation switch.
- Do not add an image export, zoom, pan or a full-screen viewer.
- Do not add an agent tool for diagrams: a fenced block stays the only trigger.
- Do not make a page without a diagram download the mermaid code.

**Unchanged:** the frame of the block, and the art the `text` value draws.

**Files:**
- `extensions/diagrams/refs.ts`: the config action and the shape of its value, browser-safe.
- `extensions/diagrams/server.ts`: the config action, the project value over the user value, `reloadOnSettings`.
- `extensions/diagrams/web.tsx`: the image, the art while it loads, the art for `text`, the source fallback, the error line.
- `extensions/diagrams/README.md`: the setting, the two drawings and the error line.
- `extensions/diagrams/test/diagrams.test.ts`: the setting's precedence and defaults.
- `extensions/diagrams/test/web/diagrams.test.ts`: the cases the renderer shows.
- `package.json`, `pnpm-lock.yaml`: `mermaid` pinned to an exact version.

### Decisions

1. The setting has one value, read the way Ultimate reads settings: the user file first, the project file over it. [user, this conversation]
2. The image has no background of its own and uses the app's font; shapes and lines use mermaid's `dark` palette in the dark theme and `default` in the light theme, because mermaid rejects the app's oklch values. [user, #19026 and this conversation]
3. The image keeps the block's frame: `border`, `rounded-md`, `bg-terminal`, `p-3`. [user, this conversation]
4. The art shows while the image is not ready, and the image replaces it. [user, this conversation]
5. When mermaid fails on a diagram lovely-mermaid drew, the art stays. [user, this conversation]
6. A line under the block, in the app's error colour and wording, names the reason whenever a finished diagram cannot be drawn, by the image or by the art. [user, this conversation]
7. The image library is `mermaid`, imported on demand. Rejected: `beautiful-mermaid`, because it bundles `elkjs` (1.6 MB) and costs more than mermaid's 660 KB first drawing. [user's direction in ULT-33, with the size measured this conversation]
8. The settings key is `diagrams.mermaid`, with `"image"` and `"text"`, because an extension's settings sit under its name, as `sidebar.recentConversations` does. [user, this conversation]
9. A change to either settings file reaches an open page without a reload, through `reloadOnSettings` and a new `loadedAt`. [answered by the code: `server/extensions.ts:1084` and `extensions/sidebar/ordinary.tsx:94`]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decided by the user in #19026, during the test of the refine-task skill (ULT-34.3). Not an approval of this task: it still needs its own refinement.
- Colours: mermaid's own palettes, `dark` in the dark theme and `default` in the light theme. The app's oklch() tokens are rejected by mermaid's colour library.
- The user on how a diagram should work: "The way I would assume it would work is that you have a tool that you give the diagram and it renders it. Or you put a markdown block and it automatically renders on the UI." Today it is the second: a fenced mermaid block in a message, drawn by the diagrams extension's code-block renderer in web.tsx.
- The user on lovely-mermaid: "Lovely mermaid diagrams is still useful, for example, if we implement a CLI path that wouldn't have images. So I think there should be like a global settings to define if it's one or not, and then being able to override per term." So keep lovely-mermaid, and add a setting that chooses the image or the text drawing. Open for the refinement: what "override per term" means (per terminal or client, per conversation, or per turn).

Approved by the user on 2026-12-08 in #61620.
Rejected: a separate task for the setting: the renderer and its switch belong together.
Rejected: a spike before the work: no unknown is left that the branch cannot prove itself.
Rejected: `beautiful-mermaid` as the image library: it bundles `elkjs` (1.6 MB), which is more than mermaid's 660 KB for a first drawing.
Considered and left out: a per-browser or per-conversation switch, a settings UI, an image export, a zoom viewer, an agent tool for diagrams, an image inside a tool result.
<!-- SECTION:NOTES:END -->
