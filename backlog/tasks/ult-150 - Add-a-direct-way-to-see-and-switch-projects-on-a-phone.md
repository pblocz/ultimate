---
id: ULT-150
title: Add a direct way to see and switch projects on a phone
status: To refine
assignee: []
created_date: '2026-12-17T17:27:32Z'
updated_date: '2026-12-17T18:08:05Z'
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
<!-- SECTION:NOTES:END -->
