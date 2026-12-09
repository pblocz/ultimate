---
id: ULT-40
title: Explore one place for everything unread
status: To refine
assignee: []
created_date: '2026-12-06T15:02:50Z'
updated_date: '2026-12-09T23:57:53Z'
labels:
  - ui
  - messages
milestone: m-6
dependencies: []
priority: medium
type: spike
ordinal: 51000
complexity: 4
effort: 3
uncertainty: 4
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at 790d934d

Origin: #21187, "Other task to show in the In the tasks panel where it's showing the different actions, it should probably also have a section there for unread messages so I can in a single place see all the unread messages rather than having to look at the menu and find like what's left. Or maybe even in the inbox itself. Basically create a task to explore what options are there to have a better place to go as a one-stop location for unread messages." Created in 1fe528f83. Siblings: ULT-36 and ULT-38, created later in the same conversation (#21187, commits of their own).

Record: type spike; the task holds 5 acceptance criteria and no plan, so refinement updates the existing criteria; 3 open points in the task.

Estimate: complexity 4, effort 3, uncertainty 4; size: report.
- The report covers six owner folders: `extensions/inbox`, `extensions/todos`, `extensions/tasks`, `extensions/sidebar`, `extensions/messages` and `extensions/notices`. It writes no code, so effort is the reading and the write-up in one branch.
- Uncertainty is high because two decisions need the user (what counts as unread, which place wins) and one kind that the task lists, the notice, has no record to be unread from today.

Claims tested:
- "The Inbox surface lists the waiting questions.": holds. Evidence: `extensions/inbox/items.tsx:6` builds its items from `waiting` in `@ultimate/ext/questions/ui.tsx`, and `extensions/inbox/README.md:4` says its items "are exactly the messages `waiting` (questions) returns".
- "The sidebar has an `Inbox · N` row.": holds. Evidence: `extensions/inbox/web.tsx:475` `useInboxRow` draws `Inbox · N` (`:499`) through the `UnderUltimate` slot (`:526`), and `extensions/inbox/README.md:28` describes the row.
- "The to-dos panel keeps one `Inbox` row.": holds. Evidence: `extensions/todos/panel.tsx:84` renders `<InboxRow count={questions.length} />`, and `extensions/inbox/README.md:30` names it.
- "sections for Running, Messages, Landing, Scheduled and Background": holds. Evidence: `extensions/tasks/kinds.ts:15-19` lists the five group titles, one each.
- "Its Messages section shows deliveries in flight: delivering, waiting on a reply, delivered.": holds. Evidence: `extensions/tasks/README.md:4` lists "Delivering to", "Waiting on" (a reply-enabled message not yet answered), "Delivered to" and "Delivering the reply to".
- "It does not show what the person has not read.": holds. Evidence: `grep -rn "seen\|read" extensions/tasks/*.ts extensions/tasks/*.tsx` returns no unread state, only the comments `kinds.ts:24` and `web.tsx:380`.
- Title: claims more than the description shows. The title fixes the outcome ("one place", "everything unread"), while criterion 3 costs each candidate and criterion 4 only recommends one.

Paths checked: `extensions/inbox`, `extensions/todos`, `extensions/tasks`, `extensions/sidebar`, `extensions/messages`, `extensions/notices`.

Context:
- Today: the Inbox surface shows only the messages that still wait on a question. The Tasks tab groups live durable tasks in five groups and holds no read state. The sidebar marks a conversation whose answer is newer than the last look: `extensions/sidebar/chats.ts:49` `isUnseen` compares `answerAt` with `ext.conversations.seen`, `:62` `nextSeenAt` records the look, and `extensions/sidebar/ordinary.tsx:77` keeps the `seen` map. A seen-timestamp mechanism to reuse already exists, and the description does not name it.
- Today: notices are toasts that fade after 5 s and keep no record (`extensions/notices/README.md:1`), so "a notice" cannot be unread today without new storage.
- ULT-34 (To refine) names ULT-40 only as evidence inside a triage note. No work is left to this task.
- related: ULT-49, shares `extensions/messages` with a different outcome (report_user ends the turn).
- related: ULT-66, shares `extensions/messages` and the waiting-question subject, with a different outcome (unblock a waiting ask_user call).
- Milestone: none; no milestone fits. m-0 groups the backlog board, m-4 groups tools, m-5 the side chat, and none holds a task about where unread items show. The nearest by folder is ULT-66 in m-4, which shares only the folder.

Questions for the user:
- Does "unread" mean only the items that still wait on the user (questions and replies), or also an answer that arrived while the person was away, which the sidebar marks today? The facts do not settle it, because both a `waiting` list and a seen timestamp exist today.
- Does the exploration include notices? The facts show that a notice keeps no record, so including it adds storage to the recommendation.
- May the place that shows the unread items differ from the place that answers them (the Inbox)? Criterion 2 names both as candidates and the facts do not order them.

Not checked: no repro was run, because the task holds no cause claim. I did not read `extensions/messages/waiting.tsx` or `extensions/questions/ui.tsx`, so the rule that ends a question's `waiting` state is not verified. I did not check the push extension, which criterion 2 names as a "notification" candidate.
<!-- SECTION:NOTES:END -->
