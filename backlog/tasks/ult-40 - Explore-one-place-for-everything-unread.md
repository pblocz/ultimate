---
id: ULT-40
title: Explore one place for everything unread
status: To refine
assignee: []
created_date: '2026-12-06T15:02:50Z'
updated_date: '2026-12-06T16:29:37Z'
labels:
  - ui
  - messages
dependencies: []
priority: medium
type: spike
ordinal: 51000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "in the In the tasks panel where it's showing the different actions, it should probably also have a section there for unread messages so I can in a single place see all the unread messages rather than having to look at the menu and find like what's left. Or maybe even in the inbox itself. Basically create a task to explore what options are there to have a better place to go as a one-stop location for unread messages."

Today the person finds unread work in several places. The Inbox surface lists the waiting questions. The sidebar has an `Inbox · N` row. The to-dos panel keeps one `Inbox` row. The Tasks tab in the right panel has sections for Running, Messages, Landing, Scheduled and Background. Its Messages section shows deliveries in flight: delivering, waiting on a reply, delivered. It does not show what the person has not read.

The exploration answers three questions:

1. What counts as unread: a waiting question, an agent message to the person, a branch report that arrived while the person was away, a notice.
2. Where each kind shows today, and what the menu makes the person hunt for.
3. Which single place shows them all, with its layout, its rule for when an item stops being unread, and what it reuses.

The result is a recommendation that the user approves before any code. This task writes no code.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 It lists every kind of unread item, and where each kind shows today.
- [ ] #2 It names each candidate place: a section in the Tasks tab, the Inbox surface, the sidebar, the to-dos panel, a notification.
- [ ] #3 For each candidate, it states what it costs, what it reuses and what it breaks.
- [ ] #4 It recommends one place, with its layout and the rule for when an item stops being unread.
- [ ] #5 The user approves the recommendation, and the task records it.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
