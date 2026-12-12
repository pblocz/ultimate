---
id: ULT-105
title: Always render the card of a question the user answered
status: To refine
assignee: []
created_date: '2026-12-12T23:50:35Z'
updated_date: '2026-12-12T23:51:02Z'
labels:
  - ui
  - messages
  - questions
dependencies: []
type: bug
ordinal: 131000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Seen at the ask card about the green dot in #159777. I sent a reply from an ask card, and the card did not show correctly. In other locations it rendered correctly.

The card showed `1 …` and `2 …` and my note while the cooldown period ran, then once it was sent it disappeared.

The card should always render. It should show what has been asked and what has been replied, so I can refer back to it. It should not hide that information. It is the same as my own messages: they always show, they do not hide.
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
Live state to match, from four screenshots of card 1949 in #160789 (23:49 to 23:50):

- The open card offers Dismiss and Send note with the note "Yes." typed and no option chosen.
- After Send, and through the 3 s undo window, the card reads `Sending your answer · Undo`, then a line per question and the note: `1   skipped` and `note   Yes.`, above a countdown bar.
- When the window ends the answered card replaces it, and that drawing returns nothing, so the card and the note vanish.

The stored card must keep what that live state shows: each question by its number with `skipped` or its answer, and the note.
<!-- SECTION:NOTES:END -->
