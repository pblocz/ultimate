---
id: ULT-194
title: Refactor the status line into owned parts
status: To refine
assignee: []
created_date: '2026-12-23T16:56:30Z'
updated_date: '2026-12-23T17:03:04Z'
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
<!-- SECTION:NOTES:END -->
