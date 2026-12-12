---
id: ULT-104
title: Show a landing in green, with a dot on the top bar and on Views
status: To refine
assignee: []
created_date: '2026-12-12T23:20:50Z'
updated_date: '2026-12-12T23:37:03Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #159777.

Scope decision by the user: the green landing dot goes on the phone only, on the Views button at the bottom. The desktop dot is dropped for now. Reason: the desktop title bar has no notification dot today, so there is no yellow dot in that place to pair with (checked in the running app, `[data-ui=titlebar]` holds no dot). The user's words: "there is no dots, so let's ignore this for now for the desktop side. Let's consider this only for the mobile side, the green dots".

Second decision by the user: correct the lander's colours on desktop and on phone, not only on the phone. The lander's sidebar row says `landing` in `text-brand` (purple) while a submission lands (`extensions/coding-workflow/lander.tsx:88`), where a branch row says `landing` in `text-success` (green, `extensions/coding-workflow/root.tsx`).

Open: what the green dot means on the phone, a landing in progress or a landing since the user last looked. This changes whether the task adds a seen record.

Refinement in progress, #159777.

Decision by the user on the phone dot: it has two states. It blinks while a submission is landing, and it stays fixed when a landing has happened since the user last looked. The user's words: "let's do blinking while something is landing and fixed when something has landed since the last time you looked. So a combination of both cases". Blinking reuses the app's `animate-pulse-dot` (a 1.2 s opacity pulse), the same animation a working mark uses. The colour is `bg-success`, the green of a landed branch row. The dot sits at the top-right corner of the Views grid icon, above the amber question dot at its bottom-right corner.

The fixed state needs a stored "last looked" time, so the next question is which look clears it.
<!-- SECTION:NOTES:END -->
