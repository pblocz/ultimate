---
id: ULT-150
title: Add a direct way to see and switch projects on a phone
status: To refine
assignee: []
created_date: '2026-12-17T17:27:32Z'
updated_date: '2026-12-17T18:17:45Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
