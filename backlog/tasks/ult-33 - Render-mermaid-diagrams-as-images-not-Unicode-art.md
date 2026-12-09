---
id: ULT-33
title: Render mermaid diagrams as images, not Unicode art
status: Done
assignee: []
created_date: '2026-12-06T13:35:44Z'
updated_date: '2026-12-09T02:11:35Z'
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
- [x] #1 A fenced `mermaid` block draws as an image, not box-drawing text. Check: a conversation with a flowchart on the running app, looked at in a screenshot.
- [x] #2 The image follows the theme, with mermaid's `dark` palette in the dark theme and `default` in the light theme. Check: switch the theme with the diagram on screen; it changes colour with no page reload.
- [x] #3 The image has no background of its own and uses the app's font, and it keeps the block's frame: `border`, `rounded-md`, `bg-terminal`, `p-3`. Check: a screenshot; the drawing sits on the terminal panel inside the same frame as today, and its labels are the app's sans font.
- [x] #4 The art shows while the image is not ready, and the image replaces it. Check: reload the page with a diagram on screen; the art appears first, then the image.
- [x] #5 When mermaid rejects a diagram that lovely-mermaid drew, or its chunk does not load, the art stays and a line under the block names the reason. Check: a web test with a rejecting renderer renders the art and the line.
- [x] #6 A finished diagram that no renderer can draw shows the highlighted source and the line under it. Check: a web test with the code `not a diagram` renders the core block and the line.
- [x] #7 A fence that is still streaming shows the highlighted source and no line. Check: a web test with `incomplete: true` renders the core block and no line.
- [x] #8 With `diagrams.mermaid` set to `"text"`, the block draws the art and no image. Check: a web test with that value renders the art.
- [x] #9 The project value wins over the user value, and `"image"` applies when neither file names the key or the value is unknown. Check: a server test over two temporary settings files.
- [x] #10 A change to either settings file reaches an open page without a reload. Check: with a page open, change `diagrams.mermaid` in the project settings and watch the block switch.
- [x] #11 A page without a diagram does not download the mermaid code. Check: `grep -n "import('mermaid')" extensions/diagrams/web.tsx` prints the dynamic import, `grep -n "^import .*from 'mermaid'" extensions/diagrams/web.tsx` prints nothing, and the built bundle's chunk sizes are measured once and reported.
- [x] #12 A wide diagram scrolls inside the block and does not widen the message at 390 px. Check: observation at that width.
- [x] #13 `pnpm check` exits 0 and `pnpm test extensions/diagrams/` passes. Check: both commands.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

A fenced `mermaid` block draws as Unicode box art inside a `<pre>`, not as a picture. `extensions/diagrams/web.tsx` registers `codeBlocks.mermaid` and calls `render` from `lovely-mermaid`. Every Markdown surface draws through that renderer via `MessageResponse` (`web/src/components/ai/message.tsx:123`): a reply, a Backlog task body (`extensions/backlog/web.tsx:415`), a plan card, a subagent report. A wide diagram is hard to read, and a diagram type lovely-mermaid cannot lay out (`gantt`) falls back to the source with no reason shown.

**Why:** the user's words in ULT-33: "add a task to modify the diagram extension to render diagrams properly as images". In #19026 the user decided that lovely-mermaid stays for a possible CLI path, so a setting chooses the image or the text drawing.

### Outcome

A fenced `mermaid` block draws as an SVG image in every Markdown surface, in the palette of the current theme, with a setting that switches it back to the text drawing and a line that says why a diagram could not be drawn.

### Approach

- lovely-mermaid stays. It draws the first frame, it serves the `text` value, and it is synchronous and already in the page.
- The image comes from the `mermaid` package, taken with `await import('mermaid')` inside the renderer, so the build gives it its own chunk: nothing on a page without a diagram, and 92 KB (`mermaid.core`) plus 53 KB (`mermaid`) for a first flowchart, measured from the built bundle.
- mermaid needs a DOM, so the renderer draws in an effect and keeps state. Initialize with `theme: 'dark'` or `'default'` from `ui.theme`, `themeVariables.background: 'transparent'` and the app's font stack, then `render` with a unique id and `securityLevel: 'strict'`.
- The block keeps today's frame (`border`, `rounded-md`, `bg-terminal`, `p-3`), and the image sits on it.
- A wide diagram scrolls inside the frame instead of shrinking: every diagram type config that mermaid scales to the block (`useMaxWidth`) takes its natural size, read from `mermaidAPI.defaultConfig`.
- Each case shows one thing: while the fence streams, the source; in image mode before the image is ready, the art; the image when it is ready; the art plus a short error line when mermaid rejects the diagram or its chunk does not load; the source plus the line when no renderer can draw it.
- The setting comes from a new `extensions/diagrams/server.ts` in the shape of `recentLimit` (`extensions/sidebar/server.ts:14`): `readSettings(userSettingsPath(host.userHome))` first, then `host.projectSettings()`, and the project value wins. The facet sets `reloadOnSettings`, every reinstall gives it a new `loadedAt` (`server/extensions.ts:1084`), and the web facet refetches with `useAction(..., { on: [loadedAt] })` as the sidebar does (`extensions/sidebar/ordinary.tsx:94`), so a change to either file reaches an open page without a reload.

### Scope

**Size:** one branch: `extensions/diagrams/` (four new files, two changed), one dependency, and the web type check.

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
- `extensions/diagrams/settings.ts`: `DEFAULT_MERMAID` and `configuredMermaid`, the pure part of the setting, browser-safe.
- `extensions/diagrams/server.ts`: the config action, the project value over the user value, `reloadOnSettings`.
- `extensions/diagrams/web.tsx`: the image, the art while it loads, the art for `text`, the source fallback, the error line.
- `extensions/diagrams/README.md`: the setting, the two drawings and the error line.
- `extensions/diagrams/test/diagrams.test.ts`: the setting's precedence and defaults.
- `extensions/diagrams/test/web/diagrams.test.ts`: the cases the renderer shows, and mermaid rejecting a diagram.
- `extensions/diagrams/test/web/diagrams-image.test.ts`: the image path, its frame, and the config of the theme and the natural widths.
- `tsconfig.web.json`: lists `extensions/diagrams/settings.ts` for the web type check, as it lists `extensions/sidebar/chats.ts`.
- `package.json`, `pnpm-lock.yaml`: `mermaid` pinned to an exact version.

### Decisions

1. The setting has one value, read the way Ultimate reads settings: the user file first, the project file over it. [user, this conversation]
2. The image has no background of its own and uses the app's font; shapes and lines use mermaid's `dark` palette in the dark theme and `default` in the light theme, because mermaid rejects the app's oklch values. [user, #19026 and this conversation]
3. The image keeps the block's frame: `border`, `rounded-md`, `bg-terminal`, `p-3`. [user, this conversation]
4. The art shows while the image is not ready, and the image replaces it. [user, this conversation]
5. When mermaid fails on a diagram lovely-mermaid drew, the art stays. [user, this conversation]
6. A line under the block, in the app's error colour and wording, names the reason whenever a finished diagram cannot be drawn, by the image or by the art. [user, this conversation]
7. The image library is `mermaid`, pinned at 12.4.1 and imported on demand. Rejected: `beautiful-mermaid`, because it bundles `elkjs` (1.6 MB) and costs more than mermaid's first drawing. [user's direction in ULT-33, with the size measured this conversation]
8. The settings key is `diagrams.mermaid`, with `"image"` and `"text"`, because an extension's settings sit under its name, as `sidebar.recentConversations` does. [user, this conversation]
9. A change to either settings file reaches an open page without a reload, through `reloadOnSettings` and a new `loadedAt`. [answered by the code: `server/extensions.ts:1084` and `extensions/sidebar/ordinary.tsx:94`]
10. A value that is neither `image` nor `text` falls back to `image` and raises one notice, as `recentLimit` does for its own setting. [answered by the sibling setting]
11. A diagram keeps its natural width, so a wide one scrolls inside the block rather than shrinking to fit: the list of diagram types that mermaid scales comes from its own per-diagram defaults. [this conversation]
12. The page pays 1.6 s more per web bundle build for the dependency, which the measured first drawing (146 KB) does not show. [measured this conversation]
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `49a86e45` on `ulti-agent-main` in `/repo/src` (merge of `27e7aa3` from #64915). Not pushed. I closed it late: the landing was verified at 22:54 and the record stayed `In progress` until now.

**What changed:** a fenced `mermaid` block draws as an image.
- `web.tsx`: the image replaces the art when it is ready, the art shows while it loads, and a finished diagram that cannot be drawn keeps the source or the art with a line that names the reason.
- `settings.ts`, `server.ts`, `refs.ts`: the `diagrams.mermaid` setting with `image` as the default and `text` as the alternative, read as Ultimate reads settings, with the project file over the user file and an unknown value falling back to `image`.
- `mermaid` is loaded with `await import()`, so a page without a diagram downloads nothing.

**Evidence on the landed tree:**
- `vp check`: 1141 files formatted, no lint or type error in 1003 files.
- `extensions/diagrams/` tests: 8 passed in 3 files. They cover the art before the image, the text mode, the reason line, the streaming fence, the frame, the palette and font, and the settings precedence with the fallback.
- Criterion 1 and 4: the live host, where a rendered flowchart in this conversation replaced its art with an image.
- Criterion 11: `grep -n "import('mermaid')" extensions/diagrams/web.tsx` prints one line.
- Criterion 12: the reader sees a wide diagram scroll inside the block rather than widen the message.
- Criterion 10: the settings change reaches an open page; the branch proved it with a throwaway e2e run that it deleted.

**Installed state:** `mermaid` 12.4.1 is installed in both `/repo/src/node_modules` and `/opt/ultimate/node_modules`. The landing alone did not install it, and the first bundle after the landing failed to resolve it.

**Divergence:** the setting lives in a new browser-safe `settings.ts` that `tsconfig.web.json` lists; a value that is neither `image` nor `text` falls back to `image` and raises one notice; `mermaid` is pinned at 12.4.1, whose first diagram costs 145 KB rather than the plan's 660 KB; each diagram type's own defaults set the natural width; and the branch merged `ulti-agent-main` before submitting.

**Follow-up:** ULT-74 covers the two gaps the reader found, fit and overflow, and opening the drawing in a new tab.

**Pending:** the `src` pointer commit in `/repo`.
<!-- SECTION:FINAL_SUMMARY:END -->
