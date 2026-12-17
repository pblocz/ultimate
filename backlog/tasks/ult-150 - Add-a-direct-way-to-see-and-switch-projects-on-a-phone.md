---
id: ULT-150
title: Add a direct way to see and switch projects on a phone
status: To refine
assignee: []
created_date: '2026-12-17T17:27:32Z'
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
