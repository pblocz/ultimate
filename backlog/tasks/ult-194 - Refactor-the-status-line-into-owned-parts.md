---
id: ULT-194
title: Refactor the status line into owned parts
status: To refine
assignee: []
created_date: '2026-12-23T16:56:30Z'
updated_date: '2026-12-23T17:08:09Z'
labels:
  - ui
milestone: m-4
dependencies: []
type: task
ordinal: 234000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User direction, #354460: "Who owns the status line? It seems to me that this is back to the sidebar. So we already refactored the sidebar to remove this kind of dependencies, like hard-coded dependencies on the structure of the UI on extensions later. So it seems to me that this might be the same case and we just need to refactor the status line to make this work correctly." The user agreed to a separate task in milestone m-4 that lands before ULT-191.3 "Restart warning in the status line".

How the status line is built today:
- Core `web/src/app/primitives.tsx` owns `<StatusLine>` and `<PhoneStatusLine>`, the footer layout, the hard-coded `statusline.left` and `statusline.right` slots, the phone cut-off and the `⋯` More popover. `web/src/sdk/types.ts` defines those slot names.
- `extensions/status-line` does not own the line. It only contributes usage items (`GlobalUsage`) and `Connection` (`live · gen N`) to those slots.
- Status-line contributors register directly into `statusline.left`/`statusline.right` with `order` and `phone`: `status-line`, `self`, `setup`, `limits`, `sounds`, `automations`, `mcp`, `push`, `cloud`, `extensions`, `pause` and `project-git`.
- `extensions/self` contributes its restart item to `statusline.right` and relies on discovery order before `status-line` so it appears left of the connection. This is a hidden dependency on another extension's folder order and on the core slot structure.

Expected direction, like the sidebar refactor ULT-80:
- An owner extension (`status-line`) owns the status-line column and its sections, registers in a status-line slot, holds the default layout table and exposes a layout point for adding or reordering named contributions.
- Contributors register their own parts by id instead of depending on discovery order over another extension's UI.
- Keep the current look, desktop and phone behavior, host Views control for phones, status target and More popover.
- The refactor lands with no visible change, before ULT-191.3 adds the environment restart warning.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #354460: The user chose that `status-line` becomes the core-tier owner of the status line (option 1a): add `export const tier = 'core'` to its `api.ts`, make it always enabled, and let it own the line and layout. It keeps its current usage and Connection parts. The core shell keeps the footer frame and phone Views button; this task must settle the boundary and contribution table before ULT-191.3 adds its environment item.

Refinement in progress, #354460: The user chose the ownership boundary (option 1a): core `StatusLine` / `PhoneStatusLine` keep the footer frame, safe-area classes and the phone Views button, and render the new `statusline` slot inside; `status-line` owns the desktop and phone body, sections, default layout, layout point, phone item split, More popover and status target. This is the same boundary as core `Sidebar()` and the `sidebar` extension column. `statusline.left` and `statusline.right` stay as the section slot names; `statusline` is the new slot for the owner column. Core also provides a small SDK primitive for the phone status target so the owner does not import shell internals; `App.tsx` keeps passing the Views control as children.

Draft 1 (unapproved), #354460: Ready task for ULT-194

### Problem

The sidebar was refactored so `sidebar` owns its column and sections and other extensions contribute named parts. The status line still has the old coupling. Core `web/src/app/primitives.tsx` owns `<StatusLine>` and `<PhoneStatusLine>`, the footer split, the hard-coded `statusline.left` and `statusline.right` slots, the phone cut-off and the `⋯` More popover. `web/src/sdk/types.ts` defines those slot names. `extensions/status-line` only contributes usage and `Connection`; it does not own the line.

Twelve extensions contribute items directly to the core slots with `order` and `phone`: `status-line`, `self`, `setup`, `limits`, `sounds`, `automations`, `mcp`, `push`, `cloud`, `extensions`, `pause` and `project-git`. `extensions/self` relies on discovery order before `status-line` to place `core changed · restart` left of `live · gen N`. ULT-191.3 needs a new restart-warning item in the same line, so this coupling must be removed first.

**Why:** the user's words: "Who owns the status line? It seems to me that this is back to the sidebar. So we already refactored the sidebar to remove this kind of dependencies, like hard-coded dependencies on the structure of the UI on extensions later. So it seems to me that this might be the same case and we just need to refactor the status line to make this work correctly." Success: `status-line` owns the line and its parts; contributors use named ids and one layout point; no extension depends on another extension's folder order or the core slot structure.

### Outcome

`status-line` is a core-tier extension that owns the status-line body: its left and right section slots, default layout table, `status-line.layout` point and phone grouping. Core keeps only the footer frame and the phone Views button. Every existing status-line contribution has a named id and keeps its current place, label and phone behavior. No visible change lands before ULT-191.3 adds the environment restart warning.

### Approach

**Core frame.** `StatusLine` renders the desktop `<footer data-ui="status-line">` frame and one new `statusline` slot, and still returns null on a phone. `PhoneStatusLine` renders the phone `<footer data-ui="status-line">` frame around the core Views button (its children) and the same `statusline` slot. Core keeps the footer classes, safe-area CSS, swipe row and `data-ui` attribute, and removes the left/right layout and `StatusMore` popover from `web/src/app/primitives.tsx`. `StatusLine` and `PhoneStatusLine` do not import an extension.

**Owner body.** `status-line` adds `api.ts` with `export const tier = 'core'`, registers `StatusLineColumn` in the new `statusline` slot, and keeps its current `GlobalUsage` and `Connection` parts. It reads `useViewport()`:

- On desktop, the column renders the `statusline.left` and `statusline.right` section slots.
- On a phone, the column renders the middle group: the core status-target primitive (the element the composer portals into), the phone left and right section slots, then the More popover for non-phone items.

The `statusline.left` and `statusline.right` slot names stay. `status-line/ui.tsx` exports `StatusLineLayout`, a `status-line.layout` web point returning `Record<contributionId, priority>`. The `status-line` column holds the default table and merges provider maps in discovery order; a later provider wins an id. Mapped contributions come first by priority; an unlisted contribution comes after them in its own `order`, like `sidebar.layout`.

**Default layout.** The table preserves the current order and assigns every current contribution an id starting with its extension's folder name:

| Section | Id | Owner |
| --- | --- | --- |
| `statusline.left` | `status-line.usage` | `status-line`: token rates, running agents, spend |
| `statusline.right` | `pause.item` | `pause`: pause or rate-limit item |
| | `pause.play` | `pause`: Play while paused |
| | `automations.chip` | `automations` |
| | `mcp.chip` | `mcp` |
| | `project-git.chip` | `project-git` |
| | `push.bell` | `push` |
| | `sounds.control` | `sounds` |
| | `cloud.status` | `cloud` |
| | `extensions.undecided` | `extensions`: project setup reminder |
| | `limits.chip` | `limits` |
| | `self.restart` | `self`: restart-needed item |
| | `setup.issues` | `setup` |
| | `status-line.connection` | `status-line`: live state and generation |
| | `self.rebuild` | `self`: web bundle rebuild state |
| | `self.build` | `self`: build id |

The `phone: true` contributions stay on the phone row: `pause.item`, `pause.play`, `extensions.undecided`, `self.restart`, `self.rebuild`, `setup.issues` and `status-line.connection`. The rest go in the More popover as today. The `phone` flag keeps its meaning; only the owner renders and filters sections now.

**Contributors.** Each of the twelve extensions (including `status-line` itself) updates its section registration to `{ id, component }` and the `phone` flag where it applies, and removes `order` where the default map positions it. The comment in `self` about discovery order goes away. The owner's contribution to `statusline` is the column itself; its usage and connection parts are ordinary named contributions to its own sections.

```mermaid
flowchart TB
  frame["core StatusLine / PhoneStatusLine: footer frame + phone Views"] --> slot["statusline slot"]
  slot --> owner["status-line core-tier column"]
  owner --> left["statusline.left section (layout map)"]
  owner --> right["statusline.right section (layout map)"]
  owner --> phone["phone body: status target, phone sections, More for non-phone items"]
  left --> usage["status-line.usage"]
  right --> items["pause.*, automations.chip, mcp.chip, project-git.chip, push.bell, sounds.control, cloud.status, extensions.undecided, limits.chip, self.*, setup.issues, status-line.connection"]
```

### Scope

**Size:** one branch across core web/sdk, `extensions/status-line` and the twelve status-line contributor extensions. It spans many modules but is one mechanical ownership refactor; a partial migration would leave the status line broken or need an old-slot compatibility shim. No valid cut: the core contract, owner column and all contributors switch together. Like ULT-80, it stays one task.

**Non-goals:**
- Do not change the look, order, labels, spacing, phone item split or More popover content.
- Do not add the ULT-191.3 environment warning or its item; that task follows this refactor.
- Do not change the status-line rate sampling, composer status items (`Cwd`, `Tokens`, `Context`), `RatesAction` or `messageDetails`.
- Do not change `phone` contribution semantics or add a user layout setting; the layout point is the extension contract.
- Do not move the phone Views navigation or composer status folding out of core.
- Do not add a new extension, fallback line or error handling when the owner is disabled; `status-line` is core-tier and always on.
- Do not make other extensions import `status-line`; they register contributions through slots and read the point only if they override layout.

**Files:**
- `web/src/app/primitives.tsx`: desktop and phone footer frames, the `statusline` slot and the status-target primitive; remove left/right layout and More.
- `web/src/sdk/types.ts`, `web/src/sdk/index.ts`: add the `statusline` slot name and export the status-target primitive; keep section slot names.
- `extensions/status-line/`: add `api.ts` core tier and `ui.tsx` layout point; owner column, default table, phone grouping and More; README and tests.
- `extensions/automations/`, `extensions/cloud/`, `extensions/extensions/`, `extensions/limits/`, `extensions/mcp/`, `extensions/pause/`, `extensions/project-git/`, `extensions/push/`, `extensions/self/`, `extensions/setup/`, `extensions/sounds/`: named contributions, remove stale order and discovery-order comments.
- `docs/extensions/slots.md`, `docs/extensions/core-tier.md`, `docs/extensions/surfaces.md`, `docs/extensions/sdk.md`: owner, slot names, layout point, core tier and primitives.
- `docs/architecture/core-and-extensions.md`: status-line ownership boundary and core-tier status.

**Related tasks:**
- ULT-191.3 Restart warning in the status line: depends on this task and adds `self`/environment behavior after the layout refactor; no warning lands here.

### Decisions

1. `status-line` becomes a core-tier extension, always on, owning the status-line body. [user]
2. Core keeps the footer frame, safe-area classes and phone Views button; `status-line` owns the inner desktop and phone body, sections, layout, phone split, More and target. [user]
3. The layout pattern is the sidebar's: named ids in section slots, a default layout table in the owner, and a `status-line.layout` point merged over it. [user]
4. Keep the current look and order, the `phone` flag, the section slots `statusline.left/right`, the Views button, swipe behavior, More popover and composer status folding. [user]

### Choices I made

- The new owner slot is `statusline`; section slot names stay `statusline.left` and `statusline.right`.
- `status-line` keeps its current `GlobalUsage` and `Connection` parts as its own named contributions; the `status-line` server action and sampling stay unchanged.
- `StatusLineColumn` uses `useViewport()` to render the desktop body or the phone body from one owner component.
- The owner renders the phone More popover itself with the non-phone contributions; core simply keeps the Views button as children before the slot.
- Core exports a small SDK primitive for the phone status target so the owner does not import `web/src/app` internals; the existing `useStatusTarget` composer path stays core.
- The default table priorities keep the current sorted order; providers can add or override ids; unlisted contributions come after mapped ones in their own `order`.
- The layout point is named `status-line.layout` (matching the `status-line` extension folder) and is exported from `extensions/status-line/ui.tsx`.
- The `status-line` extension's `api.ts` only declares the core tier; no service or new server contract is added.
- No user setting for ordering; `status-line.layout` is for extensions, following the sidebar.
- The size-check signal is present (more than three modules), but the migration is one mechanical contract change with no valid cut, so it stays one task.

### Acceptance criteria

1. With the built-in extensions, the real web facets register the agreed ids in the agreed sections and the owner column renders the default layout in the current order: `status-line.usage` left; `pause.item`, `pause.play`, `automations.chip`, `mcp.chip`, `project-git.chip`, `push.bell`, `sounds.control`, `cloud.status`, `extensions.undecided`, `limits.chip`, `self.restart`, `setup.issues`, `status-line.connection`, `self.rebuild`, `self.build` right. Check: one fast test in `extensions/status-line/test/web/` composes the real facets, asserts each id and section, and asserts the DOM order.
2. Core `StatusLine` and `PhoneStatusLine` render the footer frame and the `statusline` slot without rendering section slots; the phone frame renders the Views children before the owner body, and the owner renders the core status target in its phone body. Check: one fast test in `test/` renders the wrappers with a fake status-line column and asserts the frame, `data-ui`, Views, `statusline` slot and target position.
3. `status-line` declares `tier = 'core'`; the extension graph marks it core, it stays enabled when settings disable it, and it imports no optional extension. Check: one fast test in `test/` reads the built-in extension graph/tier and asserts the core membership and that no optional edge enters `status-line`.
4. A `status-line.layout` provider adds a new contribution id or overrides a built-in id's priority; later providers win an id, and an unlisted contribution comes after the mapped contributions in its own `order`. Check: one fast test in `extensions/status-line/test/web/` with a provided map places a new id between two built-ins, moves an overridden id and puts an unlisted contribution last.
5. On a phone, the `phone: true` items render in the row in the agreed order, the other items render in the More popover in the agreed order, and the Views button and `More status` control keep their current labels and placement around the owner body. Check: one fast test in `extensions/status-line/test/web/` renders the phone body and asserts the row, the More content and the frame children.
6. `self` uses `self.restart`, `self.rebuild` and `self.build` with no comment or code relying on discovery order; reversing the facet order still places the items by the default map, and an override moves `self.restart`. Check: one fast test in `extensions/status-line/test/web/` renders the facets in reverse order and with a layout override.
7. With an optional contributor absent, its id is absent, the other items keep their order and the owner still renders the line; with `lineage`/other unrelated extensions missing, no status-line error or fallback appears. Check: one fast test in `extensions/status-line/test/web/` composes the facets without one optional contributor.
8. The status line looks the same as before at desktop width and on a phone: same footer, item order, spacing, More popover and labels with the same seeded items. Check: compare screenshots of the branch and base at 1440 px and 390 px with the same seeded status-line items; only dynamic values differ.
9. `docs/extensions/slots.md`, `docs/extensions/core-tier.md`, `docs/extensions/surfaces.md`, `docs/extensions/sdk.md` and `docs/architecture/core-and-extensions.md` describe the `statusline` owner slot, the two section slots, the default layout and `status-line.layout` point, the phone body and View frame boundary, the core-tier status and the new status-target primitive; no core-owned left/right layout claim remains. Check: read the files and confirm each fact.
10. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- SECTION:NOTES:END -->
