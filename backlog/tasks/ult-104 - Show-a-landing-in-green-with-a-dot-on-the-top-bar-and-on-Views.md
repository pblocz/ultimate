---
id: ULT-104
title: Show a landing in green, with a dot on the top bar and on Views
status: To refine
assignee: []
created_date: '2026-12-12T23:20:50Z'
labels:
  - ui
dependencies: []
priority: medium
type: enhancement
ordinal: 130000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Improve how a landing is shown in the app: add a green dot above the yellow notification dot on the top bar on desktop, and on the Views button at the bottom on a phone. Make the lander's "landing" message green rather than purple. The aim is to match how a landing looks on a branch, where a landing is coded green.

The requester's words: "improve landing visualizing to add a green dot above the yellow notification dot on the top bar on desktop and on the views at the bottom. Make also the lander 'landing' message green rather than purple. This is to be aligned with how landing looks on branches, where landing is color coded to green."

Where these show today:
- The yellow mark is the waiting-question mark of `extensions/messages/waiting.tsx`, and the same count feeds the Views badge on a phone through `extensions/supercoordinator/shortcut.tsx` into `ViewsTrigger` in `web/src/app/views.tsx`.
- The purple is the fixed `ultimate` accent in `extensions/messages/accent.tsx`, which `extensions/messages/cards.tsx` gives every @ultimate sender. The lander writes its landing note as @ultimate.

Acceptance criteria come in refinement.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
