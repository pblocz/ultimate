---
id: ULT-194
title: Refactor the status line into owned parts
status: Done
assignee: []
created_date: '2026-12-23T16:56:30Z'
updated_date: '2026-12-23T20:13:14Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 With the built-in extensions, every contribution registers its agreed id in the agreed section with the expected `phone` flag, and the ordered ids from the slots follow the default table: `status-line.usage` in `statusline.left`; `pause.item`, `pause.play`, `automations.chip`, `mcp.chip`, `project-git.chip`, `push.bell`, `sounds.control`, `cloud.status`, `extensions.undecided`, `limits.chip`, `self.restart`, `setup.issues`, `status-line.connection`, `self.rebuild`, `self.build` in `statusline.right`. The order stays the same when the facets are listed in reverse discovery order, and with `project-git` absent `project-git.chip` is missing while the remaining order holds. Check: one fast test in `extensions/status-line/test/web/` composes the real facets, asserts each id, section and phone flag, and asserts the ordered ids in the normal, reversed and project-git-absent cases.
- [x] #2 Core `StatusLine` and `PhoneStatusLine` render the footer frame and the `statusline` slot with no section slots; the phone frame renders the Views children and the owner body; the owner renders the existing desktop left/right wrapper `div`s with their gap and overflow classes, and the phone middle group and More button as the footer's direct children with no extra wrapper. Check: one fast structural test in `extensions/status-line/test/web/` renders the core wrappers and owner bodies and asserts the element structure and wrapper class strings (no footer class or attribute assertion).
- [x] #3 `status-line` declares `tier = 'core'`; the extension graph marks it core and has no import or want edge from `status-line` to an optional extension; `workspaces` has the provider edge to the core-tier `status-line.cwd` point. Check: one fast test in `test/` reads the built-in extension graph/tier and asserts the core membership and the edge directions.
- [x] #4 A `status-line.layout` provider adds a new contribution id or overrides a built-in id's priority; later providers win an id; mapped contributions sort by priority and an unlisted id comes after them in its own `order`. Check: one fast test in `extensions/status-line/test/web/` with a provided map places a new id between two built-ins, moves an overridden id, lets a later provider win, and puts an unlisted contribution last.
- [x] #5 On a phone, the `phone: true` items render in the agreed order, the other items render in the More popover in the agreed order, the target sits before the section items, and the Views button and More control keep their current labels and placement around the owner body. Check: one fast test in `extensions/status-line/test/web/` renders the phone body and frame with mocked viewport and asserts the row, target, More content and frame children.
- [x] #6 The phone status-target primitive renders an element whose ref registers it with the composer target store. Check: one fast test in `test/` asserts the primitive's element ref is the target setter.
- [x] #7 The composer-status `Cwd` item renders `#id · folder` and its path/branch tooltip from a provided `status-line.cwd` value; with no provider or value it keeps the current shortened cwd and repository branch output. Check: one fast test in `extensions/status-line/test/web/` renders `Cwd` with a provider value and with no provider.
- [x] #8 The `workspaces` provider returns its workspace entry for the requested conversation id and `undefined` for any other id. Check: one fast test in `extensions/workspaces/test/` calls the provision with a conversations map and asserts both cases.
- [x] #9 `docs/extensions/slots.md` names the `statusline` slot, the two section slots, every default table id, the `status-line.layout` point and the mapped/unlisted rules; `docs/extensions/core-tier.md` adds `status-line` to Today's core tier, layer 4 alongside `subagents`, and lists both points; `docs/extensions/surfaces.md`, `docs/architecture/patterns.md`, `docs/architecture/core-and-extensions.md`, `extensions/status-line/README.md` and `extensions/workspaces/README.md` state the owner body/frame boundary, the pattern and the two points; no document claims core renders the left/right layout. Check: grep/read those files and confirm the named entries and the absent core-owned layout claim.
- [x] #10 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The sidebar was refactored so `sidebar` owns its column and sections and other extensions contribute named parts. The status line still has the old coupling. Core `web/src/app/primitives.tsx` owns `<StatusLine>` and `<PhoneStatusLine>`, the footer split, the hard-coded `statusline.left` and `statusline.right` slots, the phone cut-off and the `⋯` More popover. `web/src/sdk/types.ts` defines those slot names. `extensions/status-line` only contributes usage and `Connection`; it does not own the line.

Twelve extensions contribute items directly to the core slots with `order` and `phone`: `status-line`, `self`, `setup`, `limits`, `sounds`, `automations`, `mcp`, `push`, `cloud`, `extensions`, `pause` and `project-git`. `extensions/self` relies on discovery order before `status-line` to place `core changed · restart` left of `live · gen N`. ULT-191.3 needs a new restart-warning item in the same line, so this coupling must be removed first.

**Why:** the user's words: "Who owns the status line? It seems to me that this is back to the sidebar. So we already refactored the sidebar to remove this kind of dependencies, like hard-coded dependencies on the structure of the UI on extensions later. So it seems to me that this might be the same case and we just need to refactor the status line to make this work correctly." Success: `status-line` owns the line and its parts; contributors use named ids and one layout point; no extension depends on another extension's folder order or the core slot structure.

### Outcome

`status-line` is a core-tier extension that owns the status-line body: its left and right section slots, default layout table, `status-line.layout` point and phone grouping. Core keeps only the footer frame and the phone Views button. Every existing status-line contribution has a named id and keeps its current place, label and phone behavior. No visible change lands before ULT-191.3 adds the environment restart warning.

### Approach

**Core frame.** `StatusLine` renders the desktop footer frame with `data-ui="status-line"` and one new `statusline` slot, and still returns null on a phone. `PhoneStatusLine` renders the phone footer frame around the core Views button (its children) and the same `statusline` slot. Core keeps the footer classes, safe-area CSS, swipe row and `data-ui` attribute, and removes the left/right layout and More popover from `web/src/app/primitives.tsx`. `StatusLine` and `PhoneStatusLine` import no extension. Core exports a small SDK primitive for the phone status target (the element the composer status items portal into); the existing `useStatusTarget` composer path stays core.

**Owner body.** `status-line` adds `api.ts` with `export const tier = 'core'`, registers its column in the new `statusline` slot, and keeps its current usage and `Connection` parts. The column renders the desktop body (the `statusline.left` and `statusline.right` section slots) or the phone body (the core status-target primitive, the phone section items, then the More popover for non-phone items). The `statusline.left` and `statusline.right` slot names stay. `extensions/status-line/ui.tsx` exports the `status-line.layout` web point: input `null`, value `Record<contributionId, priority>`. The owner column holds the default table and merges provider maps in discovery order; a later provider wins an id. Mapped contributions come first by priority; an unlisted contribution comes after them in its own `order`, like `sidebar.layout`.

`status-line` also declares `status-line.cwd`, a web point with input conversation id and value `{ path: string; branch: string; folder?: string } | undefined`. The composer-status `Cwd` item renders through it so `status-line` does not import the optional `workspaces` extension. `workspaces` fills the point with the shown conversation's workspace; without a provider, `Cwd` keeps its current plain cwd and branch rendering. `status-line` imports only the core-tier `conversations` extension (for `ContextDoc`), so it belongs to layer 4 alongside `subagents` above `conversations`; the optional `workspaces` extension imports the core-tier point in the allowed direction.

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

**Contributors.** Each of the twelve extensions (including `status-line` itself) updates its section registration to `{ id, component }` and the `phone` flag where it applies, and removes `order` where the default map positions it. The owner's contribution to `statusline` is the column itself; its usage and connection parts are ordinary named contributions to its own sections. The ordinary web fixture inventory includes `status-line`.

### Scope

**Size:** one branch across core web/sdk, `extensions/status-line`, the twelve status-line contributor extensions and `extensions/workspaces` for the `status-line.cwd` provider. It spans many modules but is one mechanical ownership refactor; a partial migration would leave the status line broken or need an old-slot compatibility shim. No valid cut: the core contract, owner column, contributors and Cwd provider switch together. Like ULT-80, it stays one task.

**Non-goals:**
- Do not change the look, order, labels, spacing, phone item split or More popover content.
- Do not add the ULT-191.3 environment warning or its item; that task follows this refactor.
- Do not change the visible Cwd, Tokens or Context composer-status items, the status-line rate sampling, `RatesAction` or `messageDetails`; Cwd only stops importing workspaces and reads the point.
- Do not change `phone` contribution semantics or add a user layout setting; the layout point is the extension contract.
- Do not move the phone Views navigation or composer status folding out of core.
- Do not add a new extension, fallback line or error handling when the owner is disabled; `status-line` is core-tier and always on.
- Do not make other extensions import `status-line` except the optional `workspaces` provider for `status-line.cwd`; contributors use section slots and the layout point.

**Files:**
- `web/src/app/primitives.tsx`: desktop and phone footer frames, the `statusline` slot and the status-target primitive; remove left/right layout and More.
- `web/src/sdk/types.ts`, `web/src/sdk/index.ts`: add the `statusline` slot name and export the status-target primitive; keep section slot names.
- `extensions/status-line/`: add `api.ts` core tier and `ui.tsx` with the `status-line.layout` and `status-line.cwd` points; owner body, default table, phone grouping and More; README and tests.
- `extensions/workspaces/`: provide `status-line.cwd` from the workspace map; README and tests.
- `extensions/automations/`, `extensions/cloud/`, `extensions/extensions/`, `extensions/limits/`, `extensions/mcp/`, `extensions/pause/`, `extensions/project-git/`, `extensions/push/`, `extensions/self/`, `extensions/setup/`, `extensions/sounds/`: named contributions, remove stale order and discovery-order comments.
- `docs/extensions/slots.md`: `statusline`, sections, default table, `status-line.layout`, unmapped contributions and phone More.
- `docs/extensions/core-tier.md`: add `status-line` to Today's core tier, layer 4 alongside `subagents`, and `status-line.layout`/`status-line.cwd` to the points list.
- `docs/extensions/surfaces.md`: `<StatusLine />` primitive and the core frame/owner boundary.
- `docs/architecture/patterns.md`: name the owner-sections/layout pattern and add its decision-guide row.
- `docs/architecture/core-and-extensions.md`: status-line ownership boundary and core-tier status.
- `extensions/status-line/README.md`, `extensions/workspaces/README.md`: owner contract, phone grouping, layout and Cwd points; workspaces provider.

**Related tasks:**
- ULT-191.3 Restart warning in the status line: depends on this task and adds the environment warning after the layout refactor; no warning lands here.

### Decisions

1. `status-line` becomes a core-tier extension, always on, owning the status-line body. [user]
2. Core keeps the footer frame, safe-area classes and phone Views button; `status-line` owns the inner desktop and phone body, sections, layout, phone split, More and target. [user]
3. The layout pattern is the sidebar's: named ids in section slots, a default layout table in the owner, and a `status-line.layout` point merged over it. [user]
4. Keep the current look and order, the `phone` flag, the section slots `statusline.left/right`, the Views button, swipe behavior, More popover and composer status folding. [user]
5. `status-line` core tier cannot import optional `workspaces`; `status-line.cwd` lets optional `workspaces` provide the shown conversation's workspace to `Cwd`. [user]

### Choices I made

- The new owner slot is `statusline`; section slot names stay `statusline.left` and `statusline.right`.
- `extensions/status-line/ui.tsx` declares both new points: `status-line.layout` (input null; value `Record<contributionId, priority>`) and `status-line.cwd` (input conversation id; value `{ path, branch, folder? } | undefined`).
- `status-line.cwd` is optional: without a provider, `Cwd` uses the same cwd and branch fallback it has when no workspace entry exists. The optional provider imports the core-tier point; `status-line` never imports `workspaces`.
- `status-line` keeps its current usage and `Connection` parts as its own named contributions; the rate action and sampling stay unchanged.
- Core exposes a small SDK primitive for the phone status target so the owner does not import core shell internals; the existing `useStatusTarget` composer path stays core.
- The default table priorities keep the current sorted order; the owner merges provider maps in discovery order and a later provider wins; mapped items come first, an unlisted id comes after mapped items in its own `order`.
- A contribution without a mapped id comes after mapped contributions even when its `order` is lower; this is the sidebar's rule and is stated in `docs/extensions/slots.md`.
- `status-line` sits in layer 4 of the core-tier document alongside `subagents`, above `conversations`; the optional `workspaces` provider edge points into it. Contributors still use only core web slots/types, not imports of `status-line`.
- The core footer keeps its `data-ui="status-line"` and CSS; the owner adds no extra wrapper on a phone so the existing `gap-2` layout and `gap-4` desktop gaps stay.
- `test/ordinary-web-fixture.ts` includes `status-line` so fixture pages still show the line.
- No user setting for ordering; `status-line.layout` is for extensions.
- The size-check signal is present (more than three modules), but the migration is one mechanical contract change with no valid cut, so it stays one task.
<!-- SECTION:PLAN:END -->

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

Refinement review results, #354460 (Draft 1):
- Optional `workspaces` import blocked core tier (user gap): Resolved by the user's choice of a `status-line.cwd` web point in `extensions/status-line/ui.tsx`, input conversation id and value `{ path: string; branch: string; folder?: string } | undefined`, filled by `workspaces`. Cwd falls back to its plain cwd/branch when no provider exists. `status-line` imports only core-tier `conversations` (for `ContextDoc`), so its layer sits after `conversations`; `workspaces` depends on the core-tier point. Files and criterion 3 add `extensions/workspaces/`.
- Unlisted contributions sort last (minor): Accepted as the sidebar does; documented in `docs/extensions/slots.md` and criterion 4 / Choices. An unmapped contribution comes after mapped contributions in its own `order`.
- Ordinary fixture (minor): `test/ordinary-web-fixture.ts` includes `status-line` so fixture pages render the owner column; fixture changes need no Files entry.
- Criterion 1 conditional items (evidence): Criterion 1 now asserts every registered id/section and renders with seeded states for the conditional items before asserting DOM order.
- Criterion 2 boundary (evidence): Criterion 2 now covers only the frame, `data-ui`, Views children and `statusline` slot with a fake column. Target position moved to criterion 5; criterion 6 tests the target primitive's ref registration through the existing composer target store.
- Criterion 3 core tier (evidence): Kept `tier = 'core'` and the extension graph/no-optional-edge checks; generic enablement stays with the existing extension-enablement tests.
- Criterion 7 absence (evidence): Renumbered to criterion 8; names the absent id (`project-git.chip`) and the remaining order instead of "no error or fallback".
- Criterion 8 visual (evidence): Renumbered criterion 9; names the seeded visible items (usage/spend, Pause, Automations, Git, notify, limits, connection, voice/light no) and compares screenshots at 1440 px and 390 px; also requires no extra phone wrapper so `gap-2` spacing stays.
- Criterion 9 documents (evidence): Renumbered criterion 10; names the exact slot ids, points (`status-line.layout`, `status-line.cwd`), core-tier layer/list, architecture boundary, and patterns entry that the files must contain, with grep/read checks.
- Documentation gaps (user): `docs/architecture/patterns.md` is added to Files with a criterion for the named owner-sections/layout pattern and decision-guide row; `docs/extensions/core-tier.md` now names status-line in Today's core tier, the layer after conversations and both new points in the web-points list. `extensions/status-line/README.md` and `extensions/workspaces/README.md` are in Files for the owner contract and provider.
- Excess detail (minor): Removed `docs/extensions/sdk.md` from Files, the mermaid diagram, internal names (`StatusLineColumn`, `StatusLineLayout`, `useViewport`), and the comment/discovery-order clause from criterion 6. Kept the slot names, point names and point input/output as contracts.
- Documentation check: all lasting decisions name their documents in Files and criterion 10; the status-line second-owner pattern and provider become true with the implementation, so they land in this task. No documentation landed from this refinement branch. No post-landing check, e2e test or full server start is required; checks are fast tests, screenshot comparison and document reads.

Draft 2 (unapproved), #354460: Ready task for ULT-194

### Problem

The sidebar was refactored so `sidebar` owns its column and sections and other extensions contribute named parts. The status line still has the old coupling. Core `web/src/app/primitives.tsx` owns `<StatusLine>` and `<PhoneStatusLine>`, the footer split, the hard-coded `statusline.left` and `statusline.right` slots, the phone cut-off and the `⋯` More popover. `web/src/sdk/types.ts` defines those slot names. `extensions/status-line` only contributes usage and `Connection`; it does not own the line.

Twelve extensions contribute items directly to the core slots with `order` and `phone`: `status-line`, `self`, `setup`, `limits`, `sounds`, `automations`, `mcp`, `push`, `cloud`, `extensions`, `pause` and `project-git`. `extensions/self` relies on discovery order before `status-line` to place `core changed · restart` left of `live · gen N`. ULT-191.3 needs a new restart-warning item in the same line, so this coupling must be removed first.

**Why:** the user's words: "Who owns the status line? It seems to me that this is back to the sidebar. So we already refactored the sidebar to remove this kind of dependencies, like hard-coded dependencies on the structure of the UI on extensions later. So it seems to me that this might be the same case and we just need to refactor the status line to make this work correctly." Success: `status-line` owns the line and its parts; contributors use named ids and one layout point; no extension depends on another extension's folder order or the core slot structure.

### Outcome

`status-line` is a core-tier extension that owns the status-line body: its left and right section slots, default layout table, `status-line.layout` point and phone grouping. Core keeps only the footer frame and the phone Views button. Every existing status-line contribution has a named id and keeps its current place, label and phone behavior. No visible change lands before ULT-191.3 adds the environment restart warning.

### Approach

**Core frame.** `StatusLine` renders the desktop `<footer data-ui="status-line">` frame and one new `statusline` slot, and still returns null on a phone. `PhoneStatusLine` renders the phone `<footer data-ui="status-line">` frame around the core Views button (its children) and the same `statusline` slot. Core keeps the footer classes, safe-area CSS, swipe row and `data-ui` attribute, and removes the left/right layout and `StatusMore` popover from `web/src/app/primitives.tsx`. `StatusLine` and `PhoneStatusLine` import no extension. Core exports a small SDK primitive for the phone status target (the element the composer status items portal into); `useStatusTarget` stays core.

**Owner body.** `status-line` adds `api.ts` with `export const tier = 'core'`, registers its column in the new `statusline` slot, and keeps its current usage and `Connection` parts. The column renders the desktop body (the `statusline.left` and `statusline.right` section slots) or the phone body (the core status-target primitive, the phone section items, then the More popover for non-phone items). The `statusline.left` and `statusline.right` slot names stay. `extensions/status-line/ui.tsx` exports the `status-line.layout` web point: input `null`, value `Record<contributionId, priority>`. The owner column holds the default table and merges provider maps in discovery order; a later provider wins an id. Mapped contributions come first by priority; an unlisted contribution comes after them in its own `order`, like `sidebar.layout`.

`status-line` also declares `status-line.cwd`, a web point with input conversation id and value `{ path: string; branch: string; folder?: string } | undefined`. The composer-status `Cwd` item renders through it so `status-line` does not import the optional `workspaces` extension. `workspaces` fills the point with the shown conversation's workspace; without a provider, `Cwd` keeps its current plain cwd and branch rendering. `status-line` imports only the core-tier `conversations` extension (for `ContextDoc`), so its layer sits above `conversations`; the optional `workspaces` extension imports the core-tier point in the allowed direction.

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

**Contributors.** Each of the twelve extensions (including `status-line` itself) updates its section registration to `{ id, component }` and the `phone` flag where it applies, and removes `order` where the default map positions it. The owner's contribution to `statusline` is the column itself; its usage and connection parts are ordinary named contributions to its own sections. The ordinary web fixture inventory includes `status-line`.

### Scope

**Size:** one branch across core web/sdk, `extensions/status-line`, the twelve status-line contributor extensions and `extensions/workspaces` for the `status-line.cwd` provider. It spans many modules but is one mechanical ownership refactor; a partial migration would leave the status line broken or need an old-slot compatibility shim. No valid cut: the core contract, owner column, contributors and Cwd provider switch together. Like ULT-80, it stays one task.

**Non-goals:**
- Do not change the look, order, labels, spacing, phone item split or More popover content.
- Do not add the ULT-191.3 environment warning or its item; that task follows this refactor.
- Do not change the status-line rate sampling, composer status items (`Cwd`, `Tokens`, `Context`), `RatesAction` or `messageDetails`.
- Do not change `phone` contribution semantics or add a user layout setting; the layout point is the extension contract.
- Do not move the phone Views navigation or composer status folding out of core.
- Do not add a new extension, fallback line or error handling when the owner is disabled; `status-line` is core-tier and always on.
- Do not make other extensions import `status-line` except the optional `workspaces` provider for `status-line.cwd`; contributors use section slots and the layout point.

**Files:**
- `web/src/app/primitives.tsx`: desktop and phone footer frames, the `statusline` slot and the status-target primitive; remove left/right layout and More.
- `web/src/sdk/types.ts`, `web/src/sdk/index.ts`: add the `statusline` slot name and export the status-target primitive; keep section slot names.
- `extensions/status-line/`: add `api.ts` core tier and `ui.tsx` with the `status-line.layout` and `status-line.cwd` points; owner body, default table, phone grouping and More; README and tests.
- `extensions/workspaces/`: provide `status-line.cwd` from the workspace map; README and tests.
- `extensions/automations/`, `extensions/cloud/`, `extensions/extensions/`, `extensions/limits/`, `extensions/mcp/`, `extensions/pause/`, `extensions/project-git/`, `extensions/push/`, `extensions/self/`, `extensions/setup/`, `extensions/sounds/`: named contributions, remove stale order and discovery-order comments.
- `docs/extensions/slots.md`: `statusline`, sections, default table, `status-line.layout`, unmapped contributions and phone More.
- `docs/extensions/core-tier.md`: add `status-line` to Today's core tier, the layer after `conversations`, and `status-line.layout`/`status-line.cwd` to the points list.
- `docs/extensions/surfaces.md`: `<StatusLine />` primitive and the core frame/owner boundary.
- `docs/architecture/patterns.md`: name the owner-sections/layout pattern and add its decision-guide row.
- `docs/architecture/core-and-extensions.md`: status-line ownership boundary and core-tier status.
- `extensions/status-line/README.md`, `extensions/workspaces/README.md`: owner contract, phone grouping, layout and Cwd points; workspaces provider.

**Related tasks:**
- ULT-191.3 Restart warning in the status line: depends on this task and adds the environment warning after the layout refactor; no warning lands here.

### Decisions

1. `status-line` becomes a core-tier extension, always on, owning the status-line body. [user]
2. Core keeps the footer frame, safe-area classes and phone Views button; `status-line` owns the inner desktop and phone body, sections, layout, phone split, More and target. [user]
3. The layout pattern is the sidebar's: named ids in section slots, a default layout table in the owner, and a `status-line.layout` point merged over it. [user]
4. Keep the current look and order, the `phone` flag, the section slots `statusline.left/right`, the Views button, swipe behavior, More popover and composer status folding. [user]
5. `status-line` core tier cannot import optional `workspaces`; `status-line.cwd` lets optional `workspaces` provide the shown conversation's workspace to `Cwd`. [user]

### Choices I made

- The new owner slot is `statusline`; section slot names stay `statusline.left` and `statusline.right`.
- `extensions/status-line/ui.tsx` declares both new points: `status-line.layout` (input null; value `Record<contributionId, priority>`) and `status-line.cwd` (input conversation id; value `{ path, branch, folder? } | undefined`).
- `status-line.cwd` is optional: without a provider, `Cwd` uses the same cwd and branch fallback it has when no workspace entry exists. The optional provider imports the core-tier point; `status-line` never imports `workspaces`.
- `status-line` keeps its current usage and `Connection` parts as its own named contributions; the rate action and sampling stay unchanged.
- Core exposes a small SDK primitive for the phone status target so the owner does not import core shell internals; the existing `useStatusTarget` composer path stays core.
- The default table priorities keep the current sorted order; the owner merges provider maps in discovery order and a later provider wins; mapped items come first, an unlisted id comes after mapped items in its own `order`.
- A contribution without a mapped id comes after mapped contributions even when its `order` is lower; this is the sidebar's rule and is stated in `docs/extensions/slots.md`.
- `status-line` is added to Today's core tier and the layer list after `conversations`; the optional `workspaces` provider edge points into it. Contributors still use only core web slots/types, not imports of `status-line`.
- The core footer keeps its `data-ui="status-line"` and CSS; the owner adds no extra wrapper on a phone so the existing `gap-2` layout and `gap-4` desktop gaps stay.
- `test/ordinary-web-fixture.ts` includes `status-line` so fixture pages still show the line.
- No user setting for ordering; `status-line.layout` is for extensions.
- The size-check signal is present (more than three modules), but the migration is one mechanical contract change with no valid cut, so it stays one task.

### Acceptance criteria

1. With the built-in extensions, every contribution registers its agreed id in the agreed section: `status-line.usage` in `statusline.left`; `pause.item`, `pause.play`, `automations.chip`, `mcp.chip`, `project-git.chip`, `push.bell`, `sounds.control`, `cloud.status`, `extensions.undecided`, `limits.chip`, `self.restart`, `setup.issues`, `status-line.connection`, `self.rebuild`, `self.build` in `statusline.right`; with seeded states that make the conditional items (paused, rebuilding, restart needed, undecided) render, the owner column draws them in the default table order. Check: one fast test in `extensions/status-line/test/web/` composes the real facets, asserts each slot/id, and asserts the DOM order with those states seeded.
2. Core `StatusLine` and `PhoneStatusLine` render the footer frame (`data-ui="status-line"`) and the `statusline` slot without rendering section slots; the phone frame renders the Views children and the owner body, and the owner body renders the status target in its phone layout. Check: one fast test in `test/` renders the wrappers with a fake column and asserts the footer class/attribute, the Views children, and the `statusline` slot.
3. `status-line` declares `tier = 'core'`; the extension graph marks it core and has no import or want edge from `status-line` to an optional extension; `workspaces` has the provider edge to the core-tier `status-line.cwd` point. Check: one fast test in `test/` reads the built-in extension graph/tier and asserts the core membership and the edge directions.
4. A `status-line.layout` provider adds a new contribution id or overrides a built-in id's priority; later providers win an id; mapped contributions sort by priority and an unlisted id comes after them in its own `order`. Check: one fast test in `extensions/status-line/test/web/` with a provided map places a new id between two built-ins, moves an overridden id, lets a later provider win, and puts an unlisted contribution last.
5. On a phone, the `phone: true` items render in the row in the agreed order, the other items render in the More popover in the agreed order, the target sits before the section items, and the Views button and `More status` control keep their current labels and placement around the owner body. Check: one fast test in `extensions/status-line/test/web/` renders the phone body and frame with mocked viewport and asserts the row, target, More content and frame children.
6. The phone status-target primitive registers its element through the existing composer target store, so `composer.status` items still portal into the phone status line. Check: one fast test in `test/` asserts the primitive's ref registration calls `setStatusTarget` and `useStatusTarget` returns that element.
7. Reversing facet discovery order still places `self.restart` before `status-line.connection` by the default map, and a `status-line.layout` override moves `self.restart`. Check: one fast test in `extensions/status-line/test/web/` renders the facets in reverse order and with the override.
8. With `project-git` absent, `project-git.chip` is absent, the remaining ids keep the default order and the owner column still renders the line. Check: one fast test in `extensions/status-line/test/web/` composes the real facets except `project-git` and asserts the remaining ids/order.
9. The status line looks the same as before at desktop width and on a phone, and the owner adds no extra phone wrapper: the same footer, order, spacing, More popover and labels with seeded usage/spend, Pause, Automations, Git, notify, limits, connection and build items. Check: compare branch and base screenshots at 1440 px and 390 px with those items seeded; only dynamic values differ.
10. `docs/extensions/slots.md` names the `statusline` slot, the two section slots, every default table id, the `status-line.layout` point and the mapped/unlisted rules; `docs/extensions/core-tier.md` adds `status-line` to Today's core tier and the layer after `conversations` and lists both points; `docs/extensions/surfaces.md`, `docs/architecture/patterns.md`, `docs/architecture/core-and-extensions.md`, `extensions/status-line/README.md` and `extensions/workspaces/README.md` state the owner body/frame boundary, the pattern and the two points; no document claims core renders the left/right layout. Check: grep/read those files and confirm the named entries and absent core-owned layout claim.
11. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

Correction to the review-results wording above: criterion 9's seeded items are usage/spend, Pause, Automations, Git, notify, limits, connection and build. The stray words "voice/light no" were an editing error and are not part of the task.

Refinement review results, #354460 (Draft 2):
- `status-line.cwd` had no check: Fixed with two criteria. `Cwd` shows `#id · folder` and the path/branch tooltip from the point provider, and falls back to `shortenPath` and the repo branch without a provider/value; `workspaces` provides the entry for the given conversation id and `undefined` otherwise. Both tests are fast (in `extensions/status-line/test/web/` and `extensions/workspaces/test/`).
- Screenshot criterion could not prove "no visible change": Fixed. Removed it as an acceptance criterion. Criteria 2 and 5 now assert the exact desktop/phone wrapper structure, direct children (Views, middle group, More) and gap/overflow class strings from the existing markup, with no extra phone wrapper. A screenshot pass may be an extra implementation check, not the proof.
- Criterion 1 over-seeded: Fixed. It now composes the real facets and asserts each id, section, `phone` flag and the ordered ids from `slotItems`, with no conditional-state seeding. Reverse facet order and an absent project-git contributor folded into the same composition check.
- Criterion 6 mechanism: Fixed. It checks that the status-target primitive renders an element whose ref is the target setter; its phone placement is in criterion 5.
- Non-goal contradiction: Fixed. The non-goal now says no visible change to Cwd/Tokens/Context; Cwd's data source is decoupled only.
- Layer position ambiguous: Fixed. `status-line` is in layer 4 alongside `subagents`, both depending on conversations layer 3; criterion 10 names layer 4.
- Unlisted-last behavior: answered; no change; kept in Choices and docs criterion.
- Excess detail: Fixed. Criterion 2 drops footer class/attribute assertions and keeps the structural wrapper checks; the extra self/absent criteria folded into criterion 1 (layout override remains criterion 4); no separate criteria for those extra cases.
- Documentation gap: none. No post-landing, e2e, full server start or new user decision is required. No docs landed from this refinement branch.

Draft 3 (unapproved), #354460: Ready task for ULT-194

### Problem

The sidebar was refactored so `sidebar` owns its column and sections and other extensions contribute named parts. The status line still has the old coupling. Core `web/src/app/primitives.tsx` owns `<StatusLine>` and `<PhoneStatusLine>`, the footer split, the hard-coded `statusline.left` and `statusline.right` slots, the phone cut-off and the `⋯` More popover. `web/src/sdk/types.ts` defines those slot names. `extensions/status-line` only contributes usage and `Connection`; it does not own the line.

Twelve extensions contribute items directly to the core slots with `order` and `phone`: `status-line`, `self`, `setup`, `limits`, `sounds`, `automations`, `mcp`, `push`, `cloud`, `extensions`, `pause` and `project-git`. `extensions/self` relies on discovery order before `status-line` to place `core changed · restart` left of `live · gen N`. ULT-191.3 needs a new restart-warning item in the same line, so this coupling must be removed first.

**Why:** the user's words: "Who owns the status line? It seems to me that this is back to the sidebar. So we already refactored the sidebar to remove this kind of dependencies, like hard-coded dependencies on the structure of the UI on extensions later. So it seems to me that this might be the same case and we just need to refactor the status line to make this work correctly." Success: `status-line` owns the line and its parts; contributors use named ids and one layout point; no extension depends on another extension's folder order or the core slot structure.

### Outcome

`status-line` is a core-tier extension that owns the status-line body: its left and right section slots, default layout table, `status-line.layout` point and phone grouping. Core keeps only the footer frame and the phone Views button. Every existing status-line contribution has a named id and keeps its current place, label and phone behavior. No visible change lands before ULT-191.3 adds the environment restart warning.

### Approach

**Core frame.** `StatusLine` renders the desktop footer frame with `data-ui="status-line"` and one new `statusline` slot, and still returns null on a phone. `PhoneStatusLine` renders the phone footer frame around the core Views button (its children) and the same `statusline` slot. Core keeps the footer classes, safe-area CSS, swipe row and `data-ui` attribute, and removes the left/right layout and More popover from `web/src/app/primitives.tsx`. `StatusLine` and `PhoneStatusLine` import no extension. Core exports a small SDK primitive for the phone status target (the element the composer status items portal into); the existing `useStatusTarget` composer path stays core.

**Owner body.** `status-line` adds `api.ts` with `export const tier = 'core'`, registers its column in the new `statusline` slot, and keeps its current usage and `Connection` parts. The column renders the desktop body (the `statusline.left` and `statusline.right` section slots) or the phone body (the core status-target primitive, the phone section items, then the More popover for non-phone items). The `statusline.left` and `statusline.right` slot names stay. `extensions/status-line/ui.tsx` exports the `status-line.layout` web point: input `null`, value `Record<contributionId, priority>`. The owner column holds the default table and merges provider maps in discovery order; a later provider wins an id. Mapped contributions come first by priority; an unlisted contribution comes after them in its own `order`, like `sidebar.layout`.

`status-line` also declares `status-line.cwd`, a web point with input conversation id and value `{ path: string; branch: string; folder?: string } | undefined`. The composer-status `Cwd` item renders through it so `status-line` does not import the optional `workspaces` extension. `workspaces` fills the point with the shown conversation's workspace; without a provider, `Cwd` keeps its current plain cwd and branch rendering. `status-line` imports only the core-tier `conversations` extension (for `ContextDoc`), so it belongs to layer 4 alongside `subagents` above `conversations`; the optional `workspaces` extension imports the core-tier point in the allowed direction.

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

**Contributors.** Each of the twelve extensions (including `status-line` itself) updates its section registration to `{ id, component }` and the `phone` flag where it applies, and removes `order` where the default map positions it. The owner's contribution to `statusline` is the column itself; its usage and connection parts are ordinary named contributions to its own sections. The ordinary web fixture inventory includes `status-line`.

### Scope

**Size:** one branch across core web/sdk, `extensions/status-line`, the twelve status-line contributor extensions and `extensions/workspaces` for the `status-line.cwd` provider. It spans many modules but is one mechanical ownership refactor; a partial migration would leave the status line broken or need an old-slot compatibility shim. No valid cut: the core contract, owner column, contributors and Cwd provider switch together. Like ULT-80, it stays one task.

**Non-goals:**
- Do not change the look, order, labels, spacing, phone item split or More popover content.
- Do not add the ULT-191.3 environment warning or its item; that task follows this refactor.
- Do not change the visible Cwd, Tokens or Context composer-status items, the status-line rate sampling, `RatesAction` or `messageDetails`; Cwd only stops importing workspaces and reads the point.
- Do not change `phone` contribution semantics or add a user layout setting; the layout point is the extension contract.
- Do not move the phone Views navigation or composer status folding out of core.
- Do not add a new extension, fallback line or error handling when the owner is disabled; `status-line` is core-tier and always on.
- Do not make other extensions import `status-line` except the optional `workspaces` provider for `status-line.cwd`; contributors use section slots and the layout point.

**Files:**
- `web/src/app/primitives.tsx`: desktop and phone footer frames, the `statusline` slot and the status-target primitive; remove left/right layout and More.
- `web/src/sdk/types.ts`, `web/src/sdk/index.ts`: add the `statusline` slot name and export the status-target primitive; keep section slot names.
- `extensions/status-line/`: add `api.ts` core tier and `ui.tsx` with the `status-line.layout` and `status-line.cwd` points; owner body, default table, phone grouping and More; README and tests.
- `extensions/workspaces/`: provide `status-line.cwd` from the workspace map; README and tests.
- `extensions/automations/`, `extensions/cloud/`, `extensions/extensions/`, `extensions/limits/`, `extensions/mcp/`, `extensions/pause/`, `extensions/project-git/`, `extensions/push/`, `extensions/self/`, `extensions/setup/`, `extensions/sounds/`: named contributions, remove stale order and discovery-order comments.
- `docs/extensions/slots.md`: `statusline`, sections, default table, `status-line.layout`, unmapped contributions and phone More.
- `docs/extensions/core-tier.md`: add `status-line` to Today's core tier, layer 4 alongside `subagents`, and `status-line.layout`/`status-line.cwd` to the points list.
- `docs/extensions/surfaces.md`: `<StatusLine />` primitive and the core frame/owner boundary.
- `docs/architecture/patterns.md`: name the owner-sections/layout pattern and add its decision-guide row.
- `docs/architecture/core-and-extensions.md`: status-line ownership boundary and core-tier status.
- `extensions/status-line/README.md`, `extensions/workspaces/README.md`: owner contract, phone grouping, layout and Cwd points; workspaces provider.

**Related tasks:**
- ULT-191.3 Restart warning in the status line: depends on this task and adds the environment warning after the layout refactor; no warning lands here.

### Decisions

1. `status-line` becomes a core-tier extension, always on, owning the status-line body. [user]
2. Core keeps the footer frame, safe-area classes and phone Views button; `status-line` owns the inner desktop and phone body, sections, layout, phone split, More and target. [user]
3. The layout pattern is the sidebar's: named ids in section slots, a default layout table in the owner, and a `status-line.layout` point merged over it. [user]
4. Keep the current look and order, the `phone` flag, the section slots `statusline.left/right`, the Views button, swipe behavior, More popover and composer status folding. [user]
5. `status-line` core tier cannot import optional `workspaces`; `status-line.cwd` lets optional `workspaces` provide the shown conversation's workspace to `Cwd`. [user]

### Choices I made

- The new owner slot is `statusline`; section slot names stay `statusline.left` and `statusline.right`.
- `extensions/status-line/ui.tsx` declares both new points: `status-line.layout` (input null; value `Record<contributionId, priority>`) and `status-line.cwd` (input conversation id; value `{ path, branch, folder? } | undefined`).
- `status-line.cwd` is optional: without a provider, `Cwd` uses the same cwd and branch fallback it has when no workspace entry exists. The optional provider imports the core-tier point; `status-line` never imports `workspaces`.
- `status-line` keeps its current usage and `Connection` parts as its own named contributions; the rate action and sampling stay unchanged.
- Core exposes a small SDK primitive for the phone status target so the owner does not import core shell internals; the existing `useStatusTarget` composer path stays core.
- The default table priorities keep the current sorted order; the owner merges provider maps in discovery order and a later provider wins; mapped items come first, an unlisted id comes after mapped items in its own `order`.
- A contribution without a mapped id comes after mapped contributions even when its `order` is lower; this is the sidebar's rule and is stated in `docs/extensions/slots.md`.
- `status-line` sits in layer 4 of the core-tier document alongside `subagents`, above `conversations`; the optional `workspaces` provider edge points into it. Contributors still use only core web slots/types, not imports of `status-line`.
- The core footer keeps its `data-ui="status-line"` and CSS; the owner adds no extra wrapper on a phone so the existing `gap-2` layout and `gap-4` desktop gaps stay.
- `test/ordinary-web-fixture.ts` includes `status-line` so fixture pages still show the line.
- No user setting for ordering; `status-line.layout` is for extensions.
- The size-check signal is present (more than three modules), but the migration is one mechanical contract change with no valid cut, so it stays one task.

### Acceptance criteria

1. With the built-in extensions, every contribution registers its agreed id in the agreed section with the expected `phone` flag, and the ordered ids from the slots follow the default table: `status-line.usage` in `statusline.left`; `pause.item`, `pause.play`, `automations.chip`, `mcp.chip`, `project-git.chip`, `push.bell`, `sounds.control`, `cloud.status`, `extensions.undecided`, `limits.chip`, `self.restart`, `setup.issues`, `status-line.connection`, `self.rebuild`, `self.build` in `statusline.right`. The order stays the same when the facets are listed in reverse discovery order, and with `project-git` absent `project-git.chip` is missing while the remaining order holds. Check: one fast test in `extensions/status-line/test/web/` composes the real facets, asserts each id, section and phone flag, and asserts the ordered ids in the normal, reversed and project-git-absent cases.
2. Core `StatusLine` and `PhoneStatusLine` render the footer frame and the `statusline` slot with no section slots; the phone frame renders the Views children and the owner body; the owner renders the existing desktop left/right wrapper `div`s with their gap and overflow classes, and the phone middle group and More button as the footer's direct children with no extra wrapper. Check: one fast structural test in `test/` and `extensions/status-line/test/web/` renders the wrappers and owner bodies with a fake column or slot, and asserts the element order and wrapper class strings.
3. `status-line` declares `tier = 'core'`; the extension graph marks it core and has no import or want edge from `status-line` to an optional extension; `workspaces` has the provider edge to the core-tier `status-line.cwd` point. Check: one fast test in `test/` reads the built-in extension graph/tier and asserts the core membership and the edge directions.
4. A `status-line.layout` provider adds a new contribution id or overrides a built-in id's priority; later providers win an id; mapped contributions sort by priority and an unlisted id comes after them in its own `order`. Check: one fast test in `extensions/status-line/test/web/` with a provided map places a new id between two built-ins, moves an overridden id, lets a later provider win, and puts an unlisted contribution last.
5. On a phone, the `phone: true` items render in the agreed order, the other items render in the More popover in the agreed order, the target sits before the section items, and the Views button and More control keep their current labels and placement around the owner body. Check: one fast test in `extensions/status-line/test/web/` renders the phone body and frame with mocked viewport and asserts the row, target, More content and frame children.
6. The phone status-target primitive renders an element whose ref registers it with the composer target store. Check: one fast test in `test/` asserts the primitive's element ref is the target setter.
7. The composer-status `Cwd` item renders `#id · folder` and its path/branch tooltip from a provided `status-line.cwd` value; with no provider or value it keeps the current shortened cwd and repository branch output. Check: one fast test in `extensions/status-line/test/web/` renders `Cwd` with a provider value and with no provider.
8. The `workspaces` provider returns its workspace entry for the requested conversation id and `undefined` for any other id. Check: one fast test in `extensions/workspaces/test/` calls the provision with a conversations map and asserts both cases.
9. `docs/extensions/slots.md` names the `statusline` slot, the two section slots, every default table id, the `status-line.layout` point and the mapped/unlisted rules; `docs/extensions/core-tier.md` adds `status-line` to Today's core tier, layer 4 alongside `subagents`, and lists both points; `docs/extensions/surfaces.md`, `docs/architecture/patterns.md`, `docs/architecture/core-and-extensions.md`, `extensions/status-line/README.md` and `extensions/workspaces/README.md` state the owner body/frame boundary, the pattern and the two points; no document claims core renders the left/right layout. Check: grep/read those files and confirm the named entries and the absent core-owned layout claim.
10. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

Final criteria check: criterion 2's check is one fast structural test in `extensions/status-line/test/web/` that renders the core wrappers and owner bodies and asserts the element order and wrapper classes; it is one test, not two folders. No other criterion mixes evidence kinds or needs a post-landing check.

Approved by the user on 2026-12-23 in #354460. Approved plan: Draft 3 (unapproved), #354460. Milestone m-4; dependencies none; ULT-191.3 depends on this task.
Rejected: keeping `status-line` optional as owner: disabling it would remove the whole line including other extensions' items; the user chose core-tier owner. Rejected: adding a new core-tier owner extension: the user chose `status-line` itself. Rejected: owner rendering the whole footer: the user chose core keeping the footer frame, safe-area classes and phone Views button while the owner renders the body. Rejected: keeping the optional `workspaces` import or moving workspace data into core: the user chose the `status-line.cwd` point filled by `workspaces`. Rejected: fixed-term screenshot comparison as proof: structure and class strings are asserted by fast tests; screenshots are optional extra checks. Rejected: seeding conditional states in the composed id/order test: the test asserts ids, sections, phone flags and ordered ids; reverse facet order and absent `project-git` are cases in the same suite.
Refinement review Draft 1 outcome: fixed the optional-import core-tier blocker via `status-line.cwd`; fixed the unlisted-contribution docs/choice; fixed the ordinary web fixture inventory; made the composed test assert ids/sections/order rather than conditional rendering; limited the core-wrapper test to frame/slot/Views; kept core-tier graph/tier checks; named the absent contributor and visible seeds; tightened docs checks; added `docs/architecture/patterns.md` and `docs/extensions/core-tier.md` layer/point updates; removed `docs/extensions/sdk.md`, internal names, the mermaid diagram and excess detail. Draft 2 outcome: added `Cwd` and `workspaces` provider tests; replaced screenshot proof with structural/class assertions and optional extra screenshots; removed conditional-state seeding from criterion 1; simplified the target-ref test; fixed the Cwd non-goal; fixed the layer to layer 4 alongside `subagents`; folded reverse-order and absent-contributor into criterion 1 and removed extra criteria for the same composed suite. The unlisted-last effect on outside extensions was reviewed and kept as the sidebar rule, documented in `docs/extensions/slots.md`. No post-landing check, e2e test, full server start or new user decision is required. No documentation landed from this refinement branch; all lasting documents are in Files with criteria.

Implementation #363176, commit 5286959f2954bdca0ecc112753860aac65537e15 (base e4f4473f68ac4b3b26f3cacce48da12a3827d2b7).

Summary: status-line is core tier and owns the status line body in the new `statusline` slot: desktop left/right wrappers around `statusline.left`/`statusline.right`, phone middle group with `StatusTarget` + phone sections + More popover, default layout table, `status-line.layout`, and `status-line.cwd`. Core keeps only the footer frames, phone Views and `StatusTarget`. All 12 contributors use named ids and phone flags; workspaces provides `status-line.cwd`; docs updated; ordinary fixture includes status-line.

Drift from approved plan: None. Test-only files outside the folder list are tests that serve the task; `extensions/status-line/column.tsx` is inside the approved `extensions/status-line/` folder.

Acceptance evidence:
1. `extensions/status-line/test/web/composed.test.ts` "registers every status-line contribution with its id, section and phone flag, and keeps the default order": asserts all 16 ids in their sections, phone flags, and order normal, reversed and without project-git; pass.
2. Same file, "renders the core frames around the owner desktop and phone bodies with no extra wrapper": fake statusline column sees only `statusline` slot; desktop left/right wrapper classes and phone Views/middle/More direct children asserted (footer classes/attributes stripped, not asserted); pass.
3. `test/deps.test.ts` "keeps status-line core tier with no optional dependency, and workspaces providing its cwd point": graph core true, no optional edge from status-line, workspaces -> status-line import edge, no cycles; pass. `node scripts/deps.ts` reports `status-line* → conversations`, `workspaces → ... status-line ...`, 55 extensions, 110 edges, no cycles.
4. `composed.test.ts` "uses the status-line.layout point to add, override and leave unlisted contributions at the end": new id between built-ins, override moved, later provider wins, unlisted last; pass.
5. `composed.test.ts` "renders the phone row, target, More content and frame children in the agreed order": phone row items, target first, More content non-phone order, Views then middle then More direct children; pass.
6. `test/web/primitives.test.ts` "registers the phone status target element with the composer target store": element ref is `setStatusTarget`; pass.
7. `extensions/status-line/test/web/cwd.test.ts` "renders the provided workspace as #id · folder and keeps the cwd and branch fallback without a provider": provided folder/path/branch tooltip, no-folder case, no provider/value shortened cwd + branch + dirty/clean cases, distinct cwd; pass.
8. `extensions/workspaces/test/web/facet.test.ts` "provides the workspace of a conversation for status-line.cwd and undefined for another": index map returns entry for 12, undefined for 13 and empty index; pass.
9. Reviewed docs by grep/read: `docs/extensions/slots.md` has `statusline`, `statusline.left`, `statusline.right`, all 16 table ids, `status-line.layout`, mapped/unlisted rules and `status-line.cwd`; `docs/extensions/core-tier.md` lists status-line in Today's core tier, layer 4 with subagents, and both points; `docs/extensions/surfaces.md`, `docs/architecture/patterns.md` (new "Owner column with section slots" pattern + decision row), `docs/architecture/core-and-extensions.md`, `extensions/status-line/README.md` and `extensions/workspaces/README.md` state the frame/owner boundary, pattern and points; no doc claims core renders left/right layout.
10. Code review: pending before submit; append Review section.

Checks run:
- `pnpm exec vp check` on changed source/test files: pass (no warnings, lint or type errors).
- `pnpm exec vitest run` focused suites: extensions/status-line (web + server), workspaces facet, contributor web suites, extensions enablement/discovery/folders, test/deps, test/web/primitives, registry/points: 196 tests passed; post-mutation added assertions: 11 tests passed.
- Mutation: `pnpm test:mutation:ranges e4f4473... HEAD`; `pnpm test:mutation --mutate <ranges> --testFiles <composed,cwd,primitives,workspaces facet,automations facet,extensions statusline,pause autoplay,sounds popover + contributor web suites>`: 69 Killed, 48 Ignored, 0 Survived, 0 NoCoverage (report `reports/mutation.json`). Ignored static mutants on changed lines: contributor slot tables (cloud, limits, mcp, project-git, push, self, setup, status-line web.tsx) and status-line/column.tsx DEFAULT_LAYOUT, asserted by `extensions/status-line/test/web/composed.test.ts`; status-line/api.ts core tier line ignored by contract-text, asserted by `test/deps.test.ts`.

Review, #364022, range e4f4473f68ac4b3b26f3cacce48da12a3827d2b7..5286959f2954bdca0ecc112753860aac65537e15: APPROVED
- [P3] Duplicated Slot/AllProvided/Provided mock factories in extensions/status-line/test/web/composed.test.ts: no change: non-blocking test maintainability; behavior and mutation coverage are complete.
- [P3] Desktop wrappers not asserted as direct children of the footer in the structural test: no change: the test asserts the wrapper class strings and order; the phone structure test asserts direct children with no extra wrapper; non-blocking.
- [P3] Long line and awkward pattern wording in the added docs/extensions/surfaces.md paragraph: no change: facts are correct and complete; non-blocking.
Decisions: none
Acceptance criterion 10 now met: review covers the submitted tip 5286959f2954bdca0ecc112753860aac65537e15; no P0-P2 findings.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-23T20:07:53Z

---

Landing audit #364157 checked 5286959: passed.
- Criterion 1: met. The implementation record shows composed.test.ts passed. The test asserts each id, section, phone flag and the ordered ids for the normal, reversed and project-git-absent cases.
- Criterion 2: met. composed.test.ts asserts that a fake column sees only the statusline slot, and it checks the desktop left/right wrapper classes and the phone direct children with no extra wrapper. The record shows the test passed.
- Criterion 3: met. test/deps.test.ts asserts status-line is core, has no optional dependency and is not imported with workspaces... wait, it asserts workspaces has the import edge to status-line. The record shows it passed and node scripts/deps.ts reports no cycles.
- Criterion 4: met. composed.test.ts places a new id between built-ins, moves an overridden id, lets a later provider win and puts an unlisted contribution last. The record shows it passed.
- Criterion 5: met. composed.test.ts asserts the phone row order, the target before the section items, the More content order and the Views, middle and More frame children. The record shows it passed.
- Criterion 6: met. test/web/primitives.test.ts asserts the StatusTarget element ref is setStatusTarget. The record shows it passed.
- Criterion 7: met. cwd.test.ts asserts the provided folder, path and branch tooltip, and the shortened cwd and branch fallback without a provider or value. The record shows it passed.
- Criterion 8: met. extensions/workspaces/test/web/facet.test.ts asserts the provider returns the entry for the requested conversation id and undefined for another id and for an empty map. The record shows it passed.
- Criterion 9: met. The updated documents name the statusline and section slots, all default table ids, the layout and cwd points, the layer 4 position, the pattern and the boundary. No document states that core renders the left/right layout.
- Criterion 10: met. Review #364022 covers range e4f4473..5286959f and ends at the submitted tip. It has only P3 findings, each with a no change reason.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as bdcb4717f4065e406532b7228c3bc0c6b924336d on ulti-agent-main (#24069), 2 commits.

The branch refactors the status line so the core-tier status-line extension owns the body through the new statusline slot. Core keeps the footer frames, the phone Views button and the StatusTarget primitive. The twelve contributors use named ids and phone flags, workspaces provides status-line.cwd, and the documents record the pattern and points. The implementation record shows passing fast tests, lint and mutation checks for each criterion, and review #364022 covers the submitted tip with no blocking findings.
<!-- SECTION:FINAL_SUMMARY:END -->
