---
id: ULT-150
title: Add a direct way to see and switch projects on a phone
status: Done
assignee: []
created_date: '2026-12-17T17:27:32Z'
updated_date: '2026-12-17T19:20:50Z'
labels:
  - ui
  - phone
dependencies: []
type: feature
ordinal: 183000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "we have changed our phone UI, but we have that views at the bottom. So I think it might be maybe an idea to add there like something similar to the rail, like maybe three dots, where you can see the status of the um of the different projects and then you have a button like that one for select project. and then you can select each one. I don't know, maybe something like that or another option, but let's create a task for adding a way, a more direct way to see the projects and chain projects in phone."

Problem. On a phone viewport (less than 768 px wide), Ultimate shows no projects rail. ULT-135 ("Port the upstream projects rail to React") kept the rail hidden on a phone and left out upstream's phone button in the title bar, as a non-goal: "Do not add the phone button or show the rail on a phone." On a phone today, the only way to see the other projects and change to one is the command palette entry "Go to project…".

What the user suggests. The phone UI has the Views control at the bottom. The user suggests a control there, for example a three-dot button that shows the state of the other projects and opens a project selector, or another option that gives a more direct way to see and switch projects on a phone.

Context from the upstream repository `HazAT/ultimate` (main): its README says the rail is "on desktop and tablet; nothing on a phone". On a phone, upstream adds a button in the title bar (`titlebar.right`, marked `phone: true`) that opens the "Go to project…" picker, with an amber dot while a project waits. This fork has no title bar on a phone.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The phone Views menu shows the surfaces as a two-column grid of 44 px tiles in the same order, with the shown surface marked. Check: one fast test in `test/web/` renders the Views menu content (the dropdown content mocked to render in place, as the picker test mocks its dialog) with three surfaces and asserts the two-column grid, the 44 px tile height, the surface order and `aria-current="page"` on the shown surface.
- [x] #2 The Views menu renders the `views.menu` slot in a column beside the Views grid; the slot mounts only while the menu is open, and its column takes no width while its item renders nothing. Check: one fast test in `test/web/` renders the menu with the dropdown content mocked to render only while open: with the menu open the slot's content sits in a column beside the grid; with a slot item that renders nothing the column carries the class that hides an empty column (`empty:hidden`); with the menu closed the slot item does not render.
- [x] #3 The Projects column shows one row per project while two or more projects run, in list order, with each project's sidebar colour swatch, name, port and live state: the current row in brand reading `this tab · :<port>`, a waiting row with the amber ring and `N for you · :<port>`, and a working row with the glow and its port. Check: one fast test in `extensions/projects/` renders the column with four projects and asserts the row order, swatch colours, current mark, waiting ring and count, working glow, and the port on every row.
- [x] #4 With zero or one project the Projects column renders nothing, so the Views grid stands alone. Check: one fast test in `extensions/projects/`: with zero or one project the column renders no markup; with two projects it renders both rows.
- [x] #5 A row for another project links to the project's target URL with the existing link rule, and a plain click sets the opening state; the current project's row has no link. Check: one fast test in `extensions/projects/` renders the column for a loopback page and for a page on a host name: rows for other projects have the target `href`, the current row has no anchor, and the row's plain-click handler sets the opening state.
- [x] #6 The "Go to project…" row opens the existing picker dialog. Check: one fast test in `extensions/projects/`: selecting that row opens the `projects.picker` dialog. Criterion 10 confirms the menu closes and the picker shows.
- [x] #7 The Projects column reads the list every 4 s while the menu is open and the page is visible, and stops while the page is hidden. Check: one fast test in `extensions/projects/` asserts the list read's poll options: `4_000` with `on: true` on a visible page and `undefined` with `on: false` on a hidden page.
- [x] #8 While the first read has no answer the Projects column renders nothing; a failed read with no answer reads `Could not read the projects.` in the column. Check: one fast test in `extensions/projects/` renders the column with no answer and a loading read (no markup), and with a failed read and no answer (that text).
- [x] #9 With twelve projects the rows scroll inside a region at most 176 px high (four rows), and the "Go to project…" row stays outside it and visible. Check: one fast test in `extensions/projects/` renders twelve projects and asserts the rows sit in a scroll container with a maximum height of 176 px and the Go row sits outside it.
- [x] #10 The wide Views menu matches the approved mocks at 390 px: 374 px wide and 241 px tall with three projects, 198 px wide and 205 px tall with one, bottom 52 px above the viewport bottom, tiles and rows 44 px high, the Views button and bottom row unchanged. Check: preview screenshots at 390 px with the list answer stubbed to three projects (current, one waiting, one working) and to one project, compared with `../assets/ULT-150/phone-projects-wide-mock.png` and `../assets/ULT-150/phone-projects-one-mock.png`; after tapping "Go to project…" the menu is closed and the picker is open.
- [x] #11 `docs/extensions/slots.md` lists `views.menu` and says that its item mounts only while the menu is open, takes no width while it renders nothing, and renders inside the menu content; `docs/extensions/surfaces.md` describes the phone Views menu as a two-column menu with the `views.menu` column; `extensions/projects/README.md` describes the phone Projects column, its rows and its polling while open. Check: read the three documents and confirm these statements.
- [x] #12 The desktop rail, the picker and the landing mark on the Views button keep their current behavior: the rail renders nothing on a phone, the picker opens and lists projects, and the ViewsMark draws the green dot. Check: fast regression tests that pass on the base revision and after the change: the rail's phone test, the picker tests, and the ViewsMark test.
- [x] #13 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

On a phone (less than 768 px wide), Ultimate shows no projects rail and has no title bar. The only way to see the other running projects or switch to one is the command palette entry "Go to project…" behind the palette button in the surface header. The phone's Views menu at the bottom lists only the surfaces.

**Why:** the user wants a more direct way on a phone to see the state of the running projects and switch to one from the Views control at the bottom. Success: the Views menu shows every running project with its live state at the bottom of the screen, and one tap switches to it.

### Outcome

On a phone, the Views menu uses the width beside the Views button: the surfaces as a two-column grid of tiles, and while two or more projects run, a Projects column with one row per project and a "Go to project…" row, so every project and its state is one tap away at the bottom.

### Approach

The phone Views menu in `web/src/app/views.tsx` becomes a wide panel anchored above the Views button. Its Views section is a two-column grid of 44 px tiles (icon and title), in the same order as today, with the shown surface marked as today. The core adds the `views.menu` slot (`web/src/sdk/types.ts` adds it to `SlotName`) as a column to the right of the grid. A column whose item renders nothing takes no width, so the menu stays narrow when nothing shows. The menu fits its content up to the phone width minus 16 px (374 px wide with the Projects column at 390 px). The "ULTIMATE" and project label header stays above both columns. The Projects rows scroll inside a column capped at 176 px (four 44 px rows) while the "Go to project…" row stays below them, so the menu stays within about 280 px with many projects.

The `projects` extension fills `views.menu` with a Projects column. It reads the existing `list` action every 4 s while the menu is open and the page is visible. The column renders only while two or more projects run. Each row shows the project's colour swatch (the sidebar rule), its name, its port, and its live state: an amber ring and `N for you` while it waits, a glow while it works, and the current project in brand with "this tab". A row for another project is a link to its target URL with the same link rule and opening state as the rail and picker (the global opening bar shows; Back clears it); the current row has no link. The "Go to project…" row opens the existing picker dialog.

Approved mocks: `../assets/ULT-150/phone-projects-wide-mock.png` (374 px wide, 241 px tall with three projects) and `../assets/ULT-150/phone-projects-one-mock.png` (198 px wide, 205 px tall with one project). Tiles and rows are 44 px high; the menu bottom sits 52 px above the viewport bottom.

### Scope

**Size:** one branch, `web/src/app/views.tsx` with the SDK slot type, and `extensions/projects/`.

**Non-goals:**
- Do not add a button or dot to the phone header or the Views button for other projects. The Views button keeps its current waiting count and landing mark. Project state shows only inside the open menu.
- Do not poll the project list while the Views menu is closed.
- Do not show the projects rail on a phone.
- Do not add a way to create, rename or stop a project.
- Do not change the picker dialog or its keyboard behavior.
- Do not change the desktop rail or the shared pin.

**Files:**
- `web/src/app/views.tsx`: the phone Views menu layout and the `views.menu` slot column.
- `web/src/sdk/types.ts`: add `views.menu` to the slot names.
- `extensions/projects/`: the Projects column component, its slot registration, README and tests.
- `docs/extensions/slots.md`: the `views.menu` slot row.
- `docs/extensions/surfaces.md`: the phone Views menu layout and the `views.menu` column.

**Related tasks:**
- ULT-135 (Done, "Port the upstream projects rail to React"): owns the project list, link rule, opening state and picker that this task reuses; its non-goal left out a phone switcher.

### Decisions

1. Shape: a wide two-column Views menu anchored above the bottom-left Views button; Views as a two-column grid of 44 px tiles on the left, a Projects column on the right, "Go to project…" below. [user]
2. The Views tile grid shows on every phone, with or without the Projects column. [user]
3. The Projects column shows only while two or more projects run. [user]
4. The Views button does not show another project's waiting state, and the extension does not poll while the menu is closed; the existing amber dot and count stay this project's questions. [user]

### Choices I made

- The core gets a new `views.menu` slot: slots are the existing way an extension fills a named shell place (`shell.rail`, `statusline.*`), and web points pass one value.
- The Projects column follows `list` order (`host.projects()`), as the rail and picker do, with no sorting.
- The current project's row is not a link and not selectable; it reads `this tab · :<port>` in brand, with the outlined swatch.
- Every row shows its port, including the current row, as the mock shows.
- Until the first read answers the Projects column renders nothing, so a single-project menu never widens; a failed read with no answer reads `Could not read the projects.` in the column (shared read keeps rows on a later failed poll).
- The rows scroll inside a region at most 176 px high (four 44 px rows); `Go to project…` stays below it.
- The menu takes the width of its content up to the phone width minus 16 px; an empty `views.menu` column takes no width.
- The row state rule is the rail's: waiting outranks working, and both never show together.
- A row opens the project in this tab as a link with the rail's target rule and opening state; the "Go to project…" row opens the existing picker dialog.
- The menu header keeps "ULTIMATE" and the current project's label above both columns.
- The menu content uses the shell's dropdown menu items, so keyboard behavior stays as today.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #282246. Shape decision of the user: the phone Views menu becomes a wide two-column menu. Views becomes a two-column grid of 44 px tiles on the left; the right column is Projects, one row per running project with its swatch, name, live state and port, and a "Go to project…" row below that opens the existing picker. The menu is about 380 px wide and 200 px tall, so it stays near the bottom (today it is 208 px wide and about 340 px tall). With fewer than two projects the menu keeps today's narrow look. User research request answered with sources: SaaSUI workspace switcher patterns (colour, name, marked current entry, search for many), NN/g Bottom Sheets (short contextual panels; middle of screen is easiest across grips), Material Design 3 bottom sheets (list or grid layouts), Apple HIG 44 px target, Slack mobile and Linear mobile. Mock: /home/node/refine/ULT-150/phone-projects-wide-mock.png (to attach after approval).

Refinement in progress, #282246. Ledger repair with the user's approval: two ULT-150 tasks and two ULT-149 tasks existed on ulti-agent-main. `backlog doctor --fix` renamed the closed duplicates (ULT-149 nightly mutation task to ULT-152, ULT-150 stop-agents task to ULT-153), and commit 6c80ce6fb committed the two renames. This task stays ULT-150. Four text mentions of the old ULT-150 in the moved stop-agents notes stay as written and are flagged for review.

Refinement in progress, #282246. Views button decision of the user: project state shows only inside the open Views menu. The Views button does not show a dot for another project that waits, and the projects extension does not poll the project list while the menu is closed. The existing amber dot and number on the Views button stay the current project's waiting questions.

Refinement in progress, #282246. One-project layout decision of the user: the Views menu uses the two-column Views tile grid on every phone, with or without the Projects column. The Projects column joins it only while two or more projects run. This replaces my earlier draft line that the menu keeps today's single-column look with fewer than two projects. Rejected: keeping today's one-column view list when fewer than two projects run, because the menu shape would change with the project count and the list is taller.

Refinement in progress, #282246. Refinement review (refinement-review subagent) of draft 1: findings resolved as draft fixes unless noted.

- Criterion 10 had no measurable values, no one-project state, no way to obtain three projects, and asked for light theme. Fixed: created phone-projects-one-mock.png; measured both mocks in the browser (374 x 241 px with three projects, 198 x 205 px with one, bottom 52 px above the viewport bottom, 44 px tiles and rows); criterion 10 names those values, a stubbed list answer with three projects (current, one waiting, one working), and both mock images. Dark comparison only; light uses existing tokens.
- No check proved that the menu is not polling while closed. Fixed: criterion 2 checks that the slot item does not render while the menu is closed; criterion 7 checks the poll while open and visible.
- Radix portal renders nothing in static markup and static markup cannot show hidden width. Fixed: criteria 1 and 2 name the dropdown mock and the exported menu content, assert the empty-hidden class on the column, and criterion 10 observes real widths.
- Criterion 5 mixed the anchor link and go navigation; current row behavior had no check. Fixed: criterion 5 uses the rail anchor rule (target href, plain click sets opening state); the current row is a non-selectable item with no link, in Choices.
- Criterion 6 could not observe the menu closing. Fixed: criterion 6 asserts opening projects.picker; criterion 10 preview confirms the menu closes and the picker shows.
- Criterion 12 claimed the Views waiting count with no listed test. Fixed: criterion 12 covers the rail phone test, picker tests and ViewsMark test; the Views button look is in criterion 10 and the non-goal.
- Criterion 11 named no text. Fixed: criterion 11 names the views.menu row facts, the surface paragraph and the README section.
- Criterion 9 had no height bound. Fixed: 176 px (four 44 px rows) in criterion 9; the menu stays within about 280 px with many projects.
- Documentation gap: slot or core point. No change: docs/extensions/slots.md documents slots as components mounted in named shell places, and core slots such as shell.rail and statusline.* are filled by extensions; web points pass one value. Existing slot pattern; no patterns.md change.
- Documentation gap: slot contract and documents made false. Fixed: criterion 11 includes mounting only while open, no width while empty, menu content items, surfaces.md and README changes; all are in the Files list.
- Loading versus fewer than two projects. Fixed as a draft choice (not a user decision): the Projects column renders nothing until the first read answers, and an error with no answer shows "Could not read the projects."; criterion 8.
- Port on the current row. Fixed: every row shows its port ("this tab · :4748").
- Menu header. Fixed: Approach keeps the ULTIMATE and project label header above both columns.
- Files list named tests; duplicated sizes; extra clause in criterion 8. Fixed: Files lists extensions/projects/ only; sizes live in Approach and criterion 10 only; the extra clause was removed.

Approved by the user on 2026-12-17 in #282246.
Rejected: keeping today's narrow one-column Views menu and adding a Projects section inside it: the user chose the wide two-column menu that uses the width beside the Views button and stays near the bottom.
Rejected: a menu of project dots only, with the names left to the picker: the user chose rows with swatch, name, live state and port, plus the Go to project… row.
Rejected: keeping today's one-column view list when fewer than two projects run: the user chose the Views tile grid on every phone, for one consistent compact menu.
Rejected: an amber dot on the Views button for another waiting project, and a count of all projects' waiting questions on the button: the user chose project state only inside the open Views menu, with no polling while the menu is closed.

Refinement review (refinement-review subagent) of draft 1, shown with the approved draft:
- Criterion 10 had no measurable values, no one-project state, no way to obtain three projects, and asked for light theme too: Fixed. Created phone-projects-one-mock.png; measured both mocks (374 x 241 with three projects, 198 x 205 with one, bottom 52 px above the viewport bottom, 44 px tiles and rows); criterion 10 names those values, the stubbed list answer and both mocks. Dark comparison only.
- No check proved no polling while the menu is closed: Fixed. Criterion 2 checks the slot item does not render while closed; criterion 7 checks polling while open and visible.
- Radix portal renders nothing in static markup and static markup cannot show hidden width: Fixed. Criteria 1 and 2 name the dropdown mock, the menu content test and the empty-hidden class; criterion 10 observes real widths.
- Criterion 5 mixed the anchor link and go navigation; current row had no check: Fixed. Criterion 5 uses the rail anchor rule; the current row is non-selectable with no link, in Choices.
- Criterion 6 could not observe the menu closing: Fixed. Criterion 6 asserts opening projects.picker; criterion 10 confirms the menu closes and the picker shows.
- Criterion 12 claimed the Views waiting count with no listed test: Fixed. Criterion 12 covers the rail phone test, picker tests and ViewsMark test; the Views button look stays in criterion 10 and the non-goal.
- Criterion 11 named no text: Fixed. Criterion 11 names the slot row facts, the surface paragraph and the README section.
- Criterion 9 had no height bound: Fixed. 176 px (four rows) in criterion 9 and about 280 px menu height in Approach.
- Slot or core point: No change. docs/extensions/slots.md documents slots as components mounted in named shell places, and core slots such as shell.rail and statusline.* are filled by extensions; web points pass one value. Existing slot pattern; no patterns.md change.
- Slot contract and documents made false: Fixed. Criterion 11 includes mounting only while open, no width while empty, menu content items, and surfaces.md and README changes; all in the Files list.
- Loading versus fewer than two projects: Fixed as a draft choice (not a user decision). The column renders nothing until the first read answers; an error with no answer shows the error text; criterion 8.
- Port on the current row: Fixed. Every row shows its port (this tab · :4748).
- Menu header: Fixed. Approach keeps the header above both columns.
- Files list named tests, duplicated sizes, extra clause in criterion 8: Fixed. Files lists extensions/projects/ only; sizes live in Approach and criterion 10 only; the extra clause was removed.

Implementation in #283892, commit 3d4dfd272.

Changes: `web/src/app/views.tsx` makes the phone Views menu a wide two-column panel: header above both columns, Views as a two-column grid of 44 px tiles (`w-[188px]`, gap 2 px), and the `views.menu` slot in a 172 px column with `border-l` and `empty:hidden`, clamped by `max-w-[calc(100vw-16px)]` with `w-fit`, `sideOffset={8}`, `leading-[1.5]` and `w-0 min-w-full` on the header so a long project label never widens the menu. `web/src/sdk/types.ts` adds `views.menu`. `extensions/projects/menu.tsx` adds `ProjectsColumn` (registered as `'views.menu'` in `web.tsx`) with the 4 s poll while visible, error text, rows with swatch/name/port/state, links with `openOnPlainClick`, current non-link row, 176 px scroll region (`max-h-44`), and Go to project… opening `projects.picker`. `rail.tsx` exports `waitingRing` and `usePageVisible` for reuse. Docs updated: `docs/extensions/slots.md`, `docs/extensions/surfaces.md`, `extensions/projects/README.md`.

Evidence:
1. `test/web/views.test.ts` > "shows the surfaces as a two-column grid of 44 px tiles in order, marking the shown one": asserts `grid-cols-2`, three surface order, `h-11` on each tile, active classes and `aria-current=page` on shown, icon classes, and `showSurface` call. Pass after change; fails on base (no grid, no aria-current layout).
2. `test/web/views.test.ts` > "renders the views.menu slot in an empty-hidden column beside the grid only while open": slot content after grid inside `empty:hidden` column; null item leaves `empty:hidden` column empty; closed menu renders no slot item or grid. Pass after change; fails on base (no grid/slot).
3. `extensions/projects/test/web/menu.test.ts` > "shows one row per project ...": four projects in list order, sidebar colour swatch, row and swatch classes, current brand/aria-current/this tab, waiting ring and amber count, working glow with its colour, ports on every row, section label class. Pass after change; base cannot load `menu.tsx`.
4. Same file > "renders nothing with zero or one project, and both rows with two": pass after change.
5. Same file > "links other projects with the target rule and leaves the current one unlinked": loopback and host-name hrefs, current row has no anchor, plain click sets `opening()`. Pass after change.
6. Same file > "opens the picker from the Go to project row": selecting the row opens `projects.picker`. Pass after change.
7. Same file > "reads the list every 4 s only while the page is visible": `every: 4_000`, `on: true` visible; `every: undefined`, `on: false` hidden. Pass after change.
8. Same file > "renders nothing until the first answer, and the failure text when the first read fails": loading/no answer gives empty markup; failed first read gives `Could not read the projects.`. Pass after change.
9. Same file > "scrolls the rows at most 176 px high and keeps the Go row outside": 12 rows in `max-h-44 overflow-y-auto` container, Go row outside. Pass after change.
10. Preview at http://127.0.0.1:4899 in calibrated Chromium, 390 x 844, dark theme, project named workspace, `projects.list` response routed with 3 projects (workspace current, ulti-agent waiting, website working) and 1 project. Wide: x=8, y=551, 374 x 241, bottom 52 px above viewport; tiles 44 px, rows 44 px, Go row 40 px; one project: 198 x 205, bottom 52 px. Matches `phone-projects-wide-mock.png` and `phone-projects-one-mock.png`. Tapping Go to project… closed the menu (`[role=menu]` gone) and opened the picker dialog (`Go to project`, search input placeholder `Go to project…`). Console errors: 0. Screenshots saved outside the checkout: `/tmp/playwright-cli/c283892-wide-final.png`, `/tmp/playwright-cli/c283892-one-final.png`.
11. Documents read and updated: `docs/extensions/slots.md` (row + mounts only while open, no width while empty, inside menu content), `docs/extensions/surfaces.md` (two-column phone menu with `views.menu` column), `extensions/projects/README.md` (phone column rows, scroll cap, links, picker row, 4 s poll while open and visible, loading/error).
12. Regression: `pnpm test --run extensions/projects/test/web/rail.test.ts extensions/projects/test/web/picker.test.ts test/web/views-mark.test.ts` passes on base 203bd9cd6 and after the change (3 files, 23 tests).
13. Code review pending.

Checks: `pnpm exec vp lint` and `pnpm exec vp check --no-fmt` on the changed files pass; `pnpm test --run extensions/projects/ test/web/views.test.ts test/web/views-mark.test.ts` passes (7 files, 43 tests). Base revision failing run: new views tests fail (no grid/aria-current, no grid/slot), menu tests cannot load `projects/menu.tsx`. Mutation on changed line ranges (menu.tsx:1-138, rail.tsx:13-13 and 79-79, web.tsx:2-2 and 9-9, views.tsx:18-18,152-158,169-198, types.ts:29-29) with views, menu, rail, picker tests: 90 killed, 0 survived, 0 no coverage, 1 ignored static mutant (menu.tsx:16 StringLiteral) covered by the section label assertion in menu.test.ts "shows one row per project".

Review, #284838, range 203bd9cd6783fa9eb38cddab44a705b506eff027..3d4dfd272b9754394700800a6cfad9234a913660: APPROVED
- [P3] Current row with waiting questions reads `N for you · :port` instead of `this tab · :port`, extensions/projects/menu.tsx:68: no change: the row state rule matches the rail and picker (waiting outranks the current marker), and the brand name and swatch still mark the current row.
- [P3] Fast tests assert cosmetic Tailwind classes, test/web/views.test.ts and extensions/projects/test/web/menu.test.ts: no change: those assertions kill the string-literal and conditional mutants on the changed lines (90 killed, 0 survived).
- [P3] The views.menu slot passes no `errors` target, web/src/app/views.tsx:196: no change: an extension error shows inside the column, as other slots do; no extension adds another error stack target here.
Decisions: none

Criterion 10 evidence files (saved in the ledger assets and linked here):
- Wide menu at 390 x 844, list stubbed to three projects (current, waiting, working): ![wide preview](../assets/ULT-150/phone-projects-wide-preview.png). Measured 374 x 241 px, x=8, bottom 52 px above the viewport bottom; tiles 44 px, rows 44 px, Go row 40 px; header `ULTIMATE workspace` above both columns; matches `../assets/ULT-150/phone-projects-wide-mock.png` for the two-column layout, project rows, states, tappable sizes and bottom placement.
- One project at 390 x 844, list stubbed to one project: ![one preview](../assets/ULT-150/phone-projects-one-preview.png). Measured 198 x 205 px, x=8, bottom 52 px above the viewport bottom; the Projects column is hidden and the two-column Views tile grid stands alone; matches `../assets/ULT-150/phone-projects-one-mock.png`.
- The Views button and bottom row are unchanged in both screenshots: the same 44 px bottom row, the same Views grid icon at the left, and the same status items; the menu sits 52 px above the viewport bottom (44 px row plus 8 px offset).
- Tapping `Go to project…` closed the menu (`[role=menu]` absent) and opened the picker dialog (`Go to project`, search input placeholder `Go to project…`); console errors: 0.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T19:14:23Z

---

Landing audit #284944 checked 3d4dfd2: blocked.
- Criterion 1: met. test/web/views.test.ts renders the Views menu content with the dropdown mocked in place and asserts `grid-cols-2`, the surface order agent, inbox, backlog, `h-11` on each tile and `aria-current=page` on the shown surface. The commit message and task notes record that it passes and fails on base.
- Criterion 2: met. test/web/views.test.ts asserts that the slot content sits in the `empty:hidden` column after the grid, that a slot item rendering null leaves the `empty:hidden` column empty, and that the closed menu renders no slot item. views.tsx places both in one flex row.
- Criterion 3: met. extensions/projects/test/web/menu.test.ts asserts the four rows in list order, the sidebar colour swatch on each row, the current row in brand with `this tab · :4747`, the waiting row with the warning ring and `1 for you · :4748`, the working row with `data-glow`, and the port on every row.
- Criterion 4: met. The same test file asserts empty markup for zero and one project and both rows for two projects.
- Criterion 5: met. The same test file asserts the loopback and host-name target hrefs for other projects, no anchor or href on the current row, and that a plain click sets `opening()`.
- Criterion 6: met. The same test file selects the Go to project… row and asserts that it opens `projects.picker`.
- Criterion 7: met. The same test file asserts the list read options `every: 4_000, on: true` on a visible page and `every: undefined, on: false` on a hidden page.
- Criterion 8: met. The same test file asserts empty markup for a loading read with no answer and `Could not read the projects.` for a failed first read.
- Criterion 9: met. The same test file renders twelve projects and asserts the rows sit in a `max-h-44 overflow-y-auto` container and that the Go to project… row sits outside it.
- Criterion 10: unmet. The task notes state measured sizes and a match with the mocks, but the screenshots are at /tmp/playwright-cli/ outside the checkout and no screenshot or preview approval is held in the notes. The comparison with the two mocks and the unchanged Views button and bottom row are not proven.
- Criterion 11: met. The diff of docs/extensions/slots.md lists `views.menu`, says it renders inside the menu content, mounts only while the menu is open and takes no width while it renders nothing; docs/extensions/surfaces.md describes the two-column phone menu with the `views.menu` column; extensions/projects/README.md describes the phone column, its rows, scroll cap, links, picker row and 4 s poll while open and visible.
- Criterion 12: met. The task notes record that `pnpm test --run extensions/projects/test/web/rail.test.ts extensions/projects/test/web/picker.test.ts test/web/views-mark.test.ts` passes on base 203bd9cd6 and after the change (3 files, 23 tests).
- Criterion 13: met. The Review section `Review, #284838, range 203bd9cd6783fa9eb38cddab44a705b506eff027..3d4dfd272b9754394700800a6cfad9234a913660` ends at the submitted tip and holds three P3 findings, each with `no change: <reason>`. No P0 to P2 finding is open.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 22f4d31ccb9a83b981d59718457be011afebb1ea on ulti-agent-main (#24069), 2 commits.

The phone Views menu now opens as a wide two-column panel: a two-column grid of 44 px surface tiles and a `views.menu` slot column, which the projects extension fills with a Projects column (one row per running project, a Go to project… row, 4 s polling while open and visible, 176 px scroll region). Fast tests prove criteria 1 to 9 and the docs cover criterion 11; the rail, picker and ViewsMark regression tests pass on base and after the change. The task notes now hold the two preview screenshots at 390 px, and they match the approved mocks for the three-project and one-project layouts with the Views button and bottom row unchanged. The recorded code review covers the tip with only P3 findings.
<!-- SECTION:FINAL_SUMMARY:END -->
