---
id: ULT-179
title: Show an unread mark on the standing agent row
status: To refine
assignee: []
created_date: '2026-12-19T17:31:47Z'
updated_date: '2026-12-19T18:19:55Z'
labels:
  - ui
  - sidebar
milestone: m-6
dependencies: []
priority: medium
type: enhancement
ordinal: 216000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "the standing agent shows either working or idle, but it doesn't have any sign or anything like that for when there is a message or a final reply I haven't read. Which makes it so I do not click it as much."

The standing agent's row in the sidebar header (@ultimate, the other standing agents, and the lander rows) shows its state word and presence dot, which only cover working, waiting, and idle. When the agent answers the user and goes idle, the row shows "idle" with no mark that the reply is unread. The ordinary chat rows, pinned rows, and open branch rows already show an unseen answer dot.

The check the user asked for: the upstream repository has the same gap. Upstream's StandingRow (extensions/sidebar/sidebar.solid.tsx) draws only presence and the state word; only Row (rows.solid.tsx) and PhasedFlightRow (root.solid.tsx) use data.unseen. This is not a fork regression.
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
Refinement in progress, #328851.

Look of the unread mark: the user chose the corner presence dot on the agent tile to turn solid amber when the row is idle with an unseen answer (mock option A, "Corner dot turns amber"). The state word stays `idle`. Amber on this dot also means `waits on you`; the state word tells the two apart. The mark covers @ultimate, the other standing agents, and the lander rows.

Draft 1 (unapproved), #328851

### Problem

The standing rows in the sidebar header (@ultimate, the other standing agents, and the lander rows) show the agent tile with a corner presence dot, the name, and a second line with the state word and the age. When an agent answers the user and goes idle while the user is in another conversation, the dot returns to the muted idle dot and the word says `idle`. Nothing marks the reply as new, so the user does not know the row has something to read.

**Why:** "the standing agent shows either working or idle, but it doesn't have any sign or anything like that for when there is a message or a final reply I haven't read. Which makes it so I do not click it as much." Success: an idle standing row with a new answer shows a solid amber corner dot until the user opens the conversation.

### Outcome

An idle standing row with an unseen answer shows a solid amber dot in the corner of the agent tile instead of the muted idle dot, and its state word stays `idle`. Opening the conversation clears the mark.

### Approach

The sidebar already records the last answer the user has seen for each top-level conversation, and already decides when an answer is unseen. That code lives in `sidebar`, and `subagents` cannot import `sidebar` because `sidebar` imports `subagents`. Move the seen record, the overlay that records the shown conversation's answer once it is idle, and the rules that mark an answer unseen and seed a busy conversation from `sidebar` to `conversations`. The three row owners already import `conversations`, so this adds no dependency between extensions and follows "The owner of the data owns the feature". The seen record keeps its stored UI state name. The busy-time seeding stays where it is, so the moments at which seen times are recorded do not change.

The agent tile gets an unseen presence: a solid amber dot of the same size and place as the presence dot, labelled `New answer` on hover and for assistive technology as the unseen dot of the ordinary rows is. The @ultimate row, the standing agents group, and the lander rows pass it when the conversation is idle (not working, landing, paused, failed, or `waits on you`), off show, and its latest answer is newer than the seen record. A standing agent with no seen record (never shown) shows no mark, as chats and branches do. `waits on you`, working, and landing keep their present dot and word.

The approved look is mock option A, attached as `../assets/ULT-179/unseen-corner-dot.png`.

### Scope

**Size:** one branch, five extensions.

**Non-goals:**
- Do not add the mark to subagent rows, thread rows, or the Inbox row.
- Do not change the unseen mark or when seen times are recorded for chats, pinned chats, branches, or any other conversation.
- Do not add a word or a line for the unseen answer; the state word stays `idle`.
- Do not build one unread list (ULT-40 explores that).

**Files:**
- `extensions/conversations/`: the seen record, the unseen rule, the recording overlay, the unseen presence of the agent tile, README.
- `extensions/sidebar/`: read the moved seen record and rules from `conversations`, README.
- `extensions/subagents/`: the standing agents group shows the mark, README.
- `extensions/supercoordinator/`: the @ultimate row shows the mark, README.
- `extensions/workspaces/`: the lander rows show the mark, README.

**Related tasks:**
- ULT-40 Explore one place for everything unread: explores one place for unread messages. This task marks the standing rows and builds no list.
- ULT-81 Move the ordinary chat list into an extension of its own: moves the chat list out of `sidebar`. This task moves the seen rule to `conversations`, where that work then reads it.

### Decisions

1. Look of the unread mark: the presence dot in the tile's corner turns solid amber; the state word stays `idle`. Rejected: a new dot beside the state word, and the word `new reply`, because the user picked the corner dot. [user]
2. Rows that show the mark: @ultimate, the other standing agents, and the lander rows. [user]

### Choices I made

- Only an idle row shows the unseen dot. A working, landing, paused, failed, or `waits on you` row keeps its current dot and word. Reason: the request is for a reply that the agent left while idle, and the other states already have their own sign.
- A standing agent with no recorded seen time shows no mark. Reason: the same rule as chats and branches, so old replies do not light up when this lands.
- The mark says `New answer` on hover and to assistive technology. Reason: the agent tile is decorative, so the mark itself must carry the label.
- Branch rows in `lineage` keep their own unseen rule. Reason: they already show the mark and are outside the request.
- The work spans five extensions and stays one task: the move has no behavior of its own and exists only for the mark, and the three row changes are one rule on three rows of one header. A cut would land a helper move with no visible result, or put the mark on only part of the standing rows.

### Acceptance criteria

1. An idle @ultimate row whose latest answer is newer than its seen record, while another conversation is shown, shows the solid amber corner dot on the agent tile with the `New answer` label, and its state word stays `idle`. Check: one fast test in `extensions/supercoordinator/test/web/`: the row renders the unseen presence and the `idle` state word.
2. An idle row of the standing agents group whose latest answer is newer than its seen record, while another conversation is shown, shows the solid amber corner dot on the agent tile with the `New answer` label, and its state word stays `idle`. Check: one fast test in `extensions/subagents/test/web/`: the row renders the unseen presence and the `idle` state word.
3. An idle lander row whose latest answer is newer than its seen record, while another conversation is shown, shows the solid amber corner dot on the agent tile with the `New answer` label, and its state word stays `idle`. Check: one fast test in `extensions/workspaces/test/web/`: the row renders the unseen presence and the `idle` state word.
4. The unseen presence draws a solid amber dot of the same size and place as the presence dot, with the `New answer` label for assistive technology. Check: one fast test in `extensions/conversations/test/web/`: the agent tile with the unseen presence has the amber corner dot at the presence dot's size, with the `New answer` label.
5. The mark shows only for an unseen idle answer off show. A row on show, a row whose latest answer is already seen, a row with no seen record, and a working, landing, paused, failed, or `waits on you` row keep their current presence dot and state word. Check: fast tests of the moved rule in `extensions/conversations/test/web/` for seen, on-show, busy, and unseen-record cases, and one fast test in each of the three row owners of criteria 1 to 3 for shown, seen, working, and landing rows.
6. When the shown top-level conversation is idle, its latest answer is recorded as seen; while it is busy, its first seen time is seeded, so an answer that arrives after the user leaves is unseen; and the rule marks an answer newer than the recorded time on an off-show idle conversation. Check: the fast tests moved with the code from `extensions/sidebar/test/` to `extensions/conversations/test/` pass, covering the rule, the busy seed, and the recording overlay.
7. The unseen mark of ordinary chat rows, pinned chats, and branch rows does not change, and neither do their state words or dots. Check: the existing fast tests for ordinary rows and branch rows, which assert the `New answer` mark, and the pinned row tests pass unchanged on the base revision and after the change.
8. The built standing rows match the approved mock: a solid amber dot in the corner of the agent tile, the same size and place as the presence dot, with the state word `idle` unchanged. Check: a screenshot of the standing rows booted from the branch at desktop width and 390 px, in the dark and light theme, compared with `../assets/ULT-179/unseen-corner-dot.png`.
9. The documentation states the new owner of the seen record and the mark on the standing rows. Check: read `extensions/conversations/README.md`, `extensions/sidebar/README.md`, `extensions/subagents/README.md`, `extensions/supercoordinator/README.md`, and `extensions/workspaces/README.md`: `conversations` describes the seen record and the unseen rule, `sidebar` no longer claims it records seen times, and each row owner describes the amber corner dot for an unseen answer.
10. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

Refinement in progress, #328851.

Scope: the user left the lander rows out of ULT-179. Lander conversations run no model, refuse every input, and hold only `ultimate.lander` log entries, so they never get an answer time and the unseen rule cannot mark them. Their row already shows the queue count and `Landed N`. The mark covers @ultimate and the other standing agents.

Draft fix (agent, not a user decision): the unseen decision moves into the shared standing row (`StandingRow` in `extensions/subagents`), which both the @ultimate row and the standing agents group render; both pass it the whole conversation. `supercoordinator` then needs no change and leaves the Files list.

Refinement in progress, #328851. Resolved refinement-review findings (Draft 2):
- Evidence gap, criterion 6 (moved tests do not prove the overlay is registered or the busy seed stays connected): fixed. Draft 2 moves the busy-time seed into the recording overlay in `conversations` with the same rules, and requires a fast overlay test (busy seed, idle record, child and already-seen write nothing) and a facet test for the overlay slot.
- Evidence gap, criterion 5 (excluded states not tested): fixed. Draft 2 criterion 3 names the checks for shown, seen, never-seen, working, and `waits on you` rows. The rule is the idle dot's place; paused and failed rows keep their word and show the amber dot when the answer is unseen.
- Evidence gap, criterion 7 (pinned unseen untested): fixed. Draft 2 criterion 5 adds a fast test of a pinned row with an unseen answer and names its base-revision run.
- Documentation gap (ownership of the seen record and unseen rule): user decision. The user approved adding the sentence to `docs/architecture/core-and-extensions.md`; the document is in Files and Draft 2 criterion 7 checks it. Only the implementation makes it true.
- Gap, busy-time seeding location: fixed. The recording overlay takes over the busy seed from the sidebar chat list, keeping the Agent-surface condition.
- Too much: no findings.
<!-- SECTION:NOTES:END -->
