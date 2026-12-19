---
id: ULT-179
title: Show an unread mark on the standing agent row
status: Done
assignee: []
created_date: '2026-12-19T17:31:47Z'
updated_date: '2026-12-19T19:53:31Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A standing row in the sidebar header (@ultimate and the other standing agents) whose conversation is not working or waiting, is off show, and has a latest answer newer than its seen record shows the solid amber corner dot on the agent tile with the `New answer` label, and its state word stays `idle`. Check: one fast test in `extensions/subagents/test/web/` over the shared standing row: with the conversation idle, off show, and an answer newer than the recorded seen time, the row shows the unseen presence; one fast test over the standing agents group renders a standing agent with that state and asserts the unseen presence and the `idle` word.
- [x] #2 The unseen presence draws a solid amber dot of the same size and place as the presence dot, with the `New answer` label for assistive technology. Check: one fast test in `extensions/conversations/test/web/`: the agent tile with the unseen presence has the amber corner dot at the presence dot's size and place, and the `New answer` label.
- [x] #3 The mark shows only for an unseen answer off show. A row on show, a row whose latest answer is already seen, a row with no seen record, a `working` row, and a `waits on you` row keep their present dot and word. Check: fast tests of the moved rule in `extensions/conversations/test/web/` for seen, on-show, busy, and never-seen cases, and fast tests in `extensions/subagents/test/web/`: a shown row, a seen row, and a never-seen row keep `idle`, a working row keeps `working`, and a `waits on you` row keeps `waiting` with no `New answer` label.
- [x] #4 Seen times keep their rules: while the shown top-level conversation is busy and the Agent surface is shown, its first seen time is seeded; once it is idle, its latest answer is recorded as seen; a child conversation and an answer already recorded write nothing; and the conversations web facet registers the recording overlay in the overlay slot. Check: one fast test in `extensions/conversations/test/web/` over the recording overlay: a busy shown top-level conversation with the Agent surface shown seeds the first seen time, an idle one records its latest answer, and a child or an already seen answer writes nothing; one fast test in `extensions/conversations/test/web/` that the conversations web facet registers the recording overlay in the `overlay` slot.
- [x] #5 The unseen mark of ordinary chat rows, pinned chats, and branch rows does not change, and neither do their state words or dots. Check: the existing fast tests for ordinary rows and branch rows, which assert the `New answer` mark, pass unchanged on the base revision and after the change; one fast test for a pinned row with an unseen answer asserts the amber dot and the `idle` word, and passes on the base revision and after the change.
- [x] #6 The built standing rows match the approved mock: a solid amber dot in the corner of the agent tile, the same size and place as the presence dot, with the state word `idle` unchanged. Check: a screenshot of the standing rows booted from the branch at desktop width and 390 px, in the dark and light theme, compared with `../assets/ULT-179/unseen-corner-dot.png`.
- [x] #7 The documentation records the new owner of the seen record and the unseen rule, and the mark on the standing rows. Check: read `docs/architecture/core-and-extensions.md`, `extensions/conversations/README.md`, `extensions/sidebar/README.md`, and `extensions/subagents/README.md`: the design document holds the approved sentence after the sentence that lists what `conversations` owns; `conversations` describes the seen record, its recording overlay, and the unseen rule; `sidebar` no longer claims to record seen times; and `subagents` describes the amber unseen corner dot on the standing rows.
- [x] #8 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The standing rows in the sidebar header (@ultimate and the other standing agents) show the agent tile with a corner presence dot, the name, and a second line with the state word and the age. When an agent answers the user and goes idle while the user is in another conversation, the dot returns to the muted idle dot and the word says `idle`. Nothing marks the reply as new, so the user does not know the row has something to read.

**Why:** "the standing agent shows either working or idle, but it doesn't have any sign or anything like that for when there is a message or a final reply I haven't read. Which makes it so I do not click it as much." Success: an idle standing row with a new answer shows a solid amber corner dot until the user opens the conversation.

### Outcome

An idle standing row with an unseen answer shows a solid amber dot in the corner of the agent tile instead of the muted idle dot, and its state word stays `idle`. Opening the conversation clears the mark.

### Approach

The sidebar already records the last answer the user has seen for each top-level conversation, and already decides when an answer is unseen. That code lives in `sidebar`, and `subagents` cannot import `sidebar` because `sidebar` imports `subagents`. Move the seen record, the rule that marks an answer unseen, the rule that seeds a busy conversation, and the recording overlay from `sidebar` to `conversations`. The overlay also takes the busy-time seed that the sidebar's chat list makes today, with the same rules: while the shown top-level conversation is busy and the Agent surface is shown, its first seen time is seeded; once it is idle, its latest answer is recorded as seen. `sidebar` and `subagents` already import `conversations`, so this adds no dependency between extensions and follows "The owner of the data owns the feature". The seen record keeps its stored UI state name.

The agent tile gets an unseen presence: a solid amber dot of the same size and place as the presence dot, labelled `New answer` on hover and for assistive technology as the unseen dot of the ordinary rows is. The shared standing row computes it from the conversation it already gets and the seen record: when the row's presence would be the idle dot, the conversation is off show, and its latest answer is newer than the seen record, the dot is solid amber. The @ultimate row and the standing agents group both render this shared row, so both show the mark and `supercoordinator` does not change. The state word stays as it is. A standing agent with no seen record (never shown) shows no mark, as chats and branches do. Working and `waits on you` rows keep their present dot and word.

The approved look is the attached mock `../assets/ULT-179/unseen-corner-dot.png`.

The approved sentence in `docs/architecture/core-and-extensions.md` reads: "`conversations` also owns the record of the answers the user has seen in each top-level conversation and the rule that marks an unseen answer; the ordinary and pinned rows in `sidebar` and the standing rows in `subagents` read it. It lives there because the answer time belongs to the conversation, and `sidebar` imports `subagents`, so `subagents` cannot import `sidebar`."

### Scope

**Size:** one branch, three extensions and one design document.

**Non-goals:**
- Do not mark the lander rows. Lander conversations run no model and refuse every input, so they have no answer to be unseen; their row keeps its state, queue count, and `Landed` count.
- Do not add the mark to subagent rows, thread rows, or the Inbox row.
- Do not change the unseen mark or when seen times are recorded for chats, pinned chats, branches, or any other conversation.
- Do not add a word or a line for the unseen answer; the state word stays as it is.
- Do not build one unread list (ULT-40 explores that).

**Files:**
- `extensions/conversations/`: the seen record and its recording overlay, the unseen rule, the busy-seed rule, the unseen presence of the agent tile, README.
- `extensions/sidebar/`: read the seen record and the unseen rule from `conversations`, README.
- `extensions/subagents/`: the shared standing row shows the unseen mark, README.
- `docs/architecture/core-and-extensions.md`: the approved sentence for the ownership of the seen record and the unseen rule.

**Related tasks:**
- ULT-40 Explore one place for everything unread: explores one place for unread messages. This task marks the standing rows and builds no list.
- ULT-81 Move the ordinary chat list into an extension of its own: moves the chat list out of `sidebar`. This task moves the seen rule to `conversations`, where that work then reads it.

### Decisions

1. Look of the unread mark: the presence dot in the tile's corner turns solid amber; the state word stays `idle`. Rejected: a new dot beside the state word, and the word `new reply`, because the user picked the corner dot. [user]
2. Rows that show the mark: @ultimate and the other standing agents. The lander rows stay out because their conversations have no model answer. [user]
3. The change records the seen record's new owner in `docs/architecture/core-and-extensions.md`, with the approved sentence. [user]

### Choices I made

- The mark takes the idle dot's place. A working or `waits on you` row keeps its dot and word; a paused or failed row keeps its state word. Reason: the corner dot is the presence, and the word tells the state.
- A standing agent with no recorded seen time shows no mark. Reason: the same rule as chats and branches, so old replies do not light up when this lands.
- The mark says `New answer` on hover and to assistive technology. Reason: the agent tile is decorative, so the mark itself must carry the label.
- The unseen decision lives in the shared standing row, so `supercoordinator` needs no change. Reason: any standing row shows the mark through one path.
- Branch rows in `lineage` keep their own unseen rule. Reason: they already show the mark and are outside the request.
- The busy-time seed moves into the recording overlay. Reason: all writes to the seen record stay in one place with one fast test, and it keeps the current rules.
- The work spans three extensions and stays one task: the move has no behavior of its own and exists only for the mark, and the row change is one shared row. A cut would land an internal move with no visible result, or put the mark on part of the standing rows.
<!-- SECTION:PLAN:END -->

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

Draft 2 (unapproved), #328851

### Problem

The standing rows in the sidebar header (@ultimate and the other standing agents) show the agent tile with a corner presence dot, the name, and a second line with the state word and the age. When an agent answers the user and goes idle while the user is in another conversation, the dot returns to the muted idle dot and the word says `idle`. Nothing marks the reply as new, so the user does not know the row has something to read.

**Why:** "the standing agent shows either working or idle, but it doesn't have any sign or anything like that for when there is a message or a final reply I haven't read. Which makes it so I do not click it as much." Success: an idle standing row with a new answer shows a solid amber corner dot until the user opens the conversation.

### Outcome

An idle standing row with an unseen answer shows a solid amber dot in the corner of the agent tile instead of the muted idle dot, and its state word stays `idle`. Opening the conversation clears the mark.

### Approach

The sidebar already records the last answer the user has seen for each top-level conversation, and already decides when an answer is unseen. That code lives in `sidebar`, and `subagents` cannot import `sidebar` because `sidebar` imports `subagents`. Move the seen record, the rule that marks an answer unseen, the rule that seeds a busy conversation, and the recording overlay from `sidebar` to `conversations`. The overlay also takes the busy-time seed that the sidebar's chat list makes today, with the same rules: while the shown top-level conversation is busy and the Agent surface is shown, its first seen time is seeded; once it is idle, its latest answer is recorded as seen. `sidebar` and `subagents` already import `conversations`, so this adds no dependency between extensions and follows "The owner of the data owns the feature". The seen record keeps its stored UI state name.

The agent tile gets an unseen presence: a solid amber dot of the same size and place as the presence dot, labelled `New answer` on hover and for assistive technology as the unseen dot of the ordinary rows is. The shared standing row computes it from the conversation it already gets and the seen record: when the row's presence would be the idle dot, the conversation is off show, and its latest answer is newer than the seen record, the dot is solid amber. The @ultimate row and the standing agents group both render this shared row, so both show the mark and `supercoordinator` does not change. The state word stays as it is. A standing agent with no seen record (never shown) shows no mark, as chats and branches do. Working and `waits on you` rows keep their present dot and word.

The approved look is mock option A, attached as `../assets/ULT-179/unseen-corner-dot.png`.

The approved sentence in `docs/architecture/core-and-extensions.md` reads: "`conversations` also owns the record of the answers the user has seen in each top-level conversation and the rule that marks an unseen answer; the ordinary and pinned rows in `sidebar` and the standing rows in `subagents` read it. It lives there because the answer time belongs to the conversation, and `sidebar` imports `subagents`, so `subagents` cannot import `sidebar`."

### Scope

**Size:** one branch, three extensions and one design document.

**Non-goals:**
- Do not mark the lander rows. Lander conversations run no model and refuse every input, so they have no answer to be unseen; their row keeps its state, queue count, and `Landed` count.
- Do not add the mark to subagent rows, thread rows, or the Inbox row.
- Do not change the unseen mark or when seen times are recorded for chats, pinned chats, branches, or any other conversation.
- Do not add a word or a line for the unseen answer; the state word stays as it is.
- Do not build one unread list (ULT-40 explores that).

**Files:**
- `extensions/conversations/`: the seen record and its recording overlay, the unseen rule, the busy-seed rule, the unseen presence of the agent tile, README.
- `extensions/sidebar/`: read the seen record and the unseen rule from `conversations`, README.
- `extensions/subagents/`: the shared standing row shows the unseen mark, README.
- `docs/architecture/core-and-extensions.md`: the approved sentence for the ownership of the seen record and the unseen rule.

**Related tasks:**
- ULT-40 Explore one place for everything unread: explores one place for unread messages. This task marks the standing rows and builds no list.
- ULT-81 Move the ordinary chat list into an extension of its own: moves the chat list out of `sidebar`. This task moves the seen rule to `conversations`, where that work then reads it.

### Decisions

1. Look of the unread mark: the presence dot in the tile's corner turns solid amber; the state word stays `idle`. Rejected: a new dot beside the state word, and the word `new reply`, because the user picked the corner dot. [user]
2. Rows that show the mark: @ultimate and the other standing agents. The lander rows stay out because their conversations have no model answer. [user]
3. The change records the seen record's new owner in `docs/architecture/core-and-extensions.md`, with the approved sentence. [user]

### Choices I made

- The mark takes the idle dot's place. A working or `waits on you` row keeps its dot and word; a paused or failed row keeps its state word. Reason: the corner dot is the presence, and the word tells the state.
- A standing agent with no recorded seen time shows no mark. Reason: the same rule as chats and branches, so old replies do not light up when this lands.
- The mark says `New answer` on hover and to assistive technology. Reason: the agent tile is decorative, so the mark itself must carry the label.
- The unseen decision lives in the shared standing row, so `supercoordinator` needs no change. Reason: any standing row shows the mark through one path.
- Branch rows in `lineage` keep their own unseen rule. Reason: they already show the mark and are outside the request.
- The busy-time seed moves into the recording overlay. Reason: all writes to the seen record stay in one place with one fast test, and it keeps the current rules.
- The work spans three extensions and stays one task: the move has no behavior of its own and exists only for the mark, and the row change is one shared row. A cut would land an internal move with no visible result, or put the mark on part of the standing rows.

### Acceptance criteria

1. A standing row in the sidebar header (@ultimate and the other standing agents) whose conversation is not working or waiting, is off show, and has a latest answer newer than its seen record shows the solid amber corner dot on the agent tile with the `New answer` label, and its state word stays `idle`. Check: one fast test in `extensions/subagents/test/web/` over the shared standing row: with the conversation idle, off show, and an answer newer than the recorded seen time, the row shows the unseen presence; one fast test over the standing agents group renders a standing agent with that state and asserts the unseen presence and the `idle` word.
2. The unseen presence draws a solid amber dot of the same size and place as the presence dot, with the `New answer` label for assistive technology. Check: one fast test in `extensions/conversations/test/web/`: the agent tile with the unseen presence has the amber corner dot at the presence dot's size and place, and the `New answer` label.
3. The mark shows only for an unseen answer off show. A row on show, a row whose latest answer is already seen, a row with no seen record, a `working` row, and a `waits on you` row keep their present dot and word. Check: fast tests of the moved rule in `extensions/conversations/test/web/` for seen, on-show, busy, and never-seen cases, and fast tests in `extensions/subagents/test/web/`: a shown row, a seen row, and a never-seen row keep `idle`, a working row keeps `working`, and a `waits on you` row keeps `waiting` with no `New answer` label.
4. Seen times keep their rules: while the shown top-level conversation is busy and the Agent surface is shown, its first seen time is seeded; once it is idle, its latest answer is recorded as seen; a child conversation and an answer already recorded write nothing; and the conversations web facet registers the recording overlay in the overlay slot. Check: one fast test in `extensions/conversations/test/web/` over the recording overlay: a busy shown top-level conversation with the Agent surface shown seeds the first seen time, an idle one records its latest answer, and a child or an already seen answer writes nothing; one fast test in `extensions/conversations/test/web/` that the conversations web facet registers the recording overlay in the `overlay` slot.
5. The unseen mark of ordinary chat rows, pinned chats, and branch rows does not change, and neither do their state words or dots. Check: the existing fast tests for ordinary rows and branch rows, which assert the `New answer` mark, pass unchanged on the base revision and after the change; one fast test for a pinned row with an unseen answer asserts the amber dot and the `idle` word, and passes on the base revision and after the change.
6. The built standing rows match the approved mock: a solid amber dot in the corner of the agent tile, the same size and place as the presence dot, with the state word `idle` unchanged. Check: a screenshot of the standing rows booted from the branch at desktop width and 390 px, in the dark and light theme, compared with `../assets/ULT-179/unseen-corner-dot.png`.
7. The documentation records the new owner of the seen record and the unseen rule, and the mark on the standing rows. Check: read `docs/architecture/core-and-extensions.md`, `extensions/conversations/README.md`, `extensions/sidebar/README.md`, and `extensions/subagents/README.md`: the design document holds the approved sentence after the sentence that lists what `conversations` owns; `conversations` describes the seen record, its recording overlay, and the unseen rule; `sidebar` no longer claims to record seen times; and `subagents` describes the amber unseen corner dot on the standing rows.
8. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Findings on Draft 1 and their results:

- Evidence gap, criterion 3 (lander rows): lander entries carry no assistant answer, so the rule cannot mark a lander row. Result: user decision. The lander rows are out of scope; the criterion is removed and the reason is in Non-goals.
- Gap, what event makes a lander row unread: same as the finding above. Result: user decision. The lander rows stay as they are; no new event is defined.
- Evidence gap, criterion 6 (the moved tests pass before and after; they do not prove the overlay is registered or the busy seed stays connected): Result: fixed. Draft 2 moves the busy seed into the recording overlay and criterion 4 checks the busy seed, the idle record, and the overlay registration in the web facet.
- Evidence gap, criterion 5 (paused, failed, and waiting rows not checked): Result: fixed. Draft 2 criterion 3 checks shown, seen, never-seen, working, and `waits on you` rows. The rule is the idle dot's place, so paused and failed rows keep their word and show the amber dot when the answer is unseen.
- Evidence gap, criterion 7 (the pinned unseen mark has no test): Result: fixed. Draft 2 criterion 5 adds a fast test of a pinned row with an unseen answer, run on the base revision and after the change.
- Documentation gap (the seen record's ownership moves, and the design document does not record it): Result: user decision. The user approved the sentence added to `docs/architecture/core-and-extensions.md`; Files and criterion 7 hold it.
- Gap, where the busy seed runs after the move: Result: fixed. Draft 2 Approach gives the busy seed to the recording overlay and keeps the Agent-surface condition.
- Too much: no findings.

Reviewer counts on Draft 1: answered 0, minor 4, the user 3, too much 0. The independent review ran before Draft 2; the scope and criteria changed after it, and the changes answer its findings.

Approved by the user on 2026-12-19 in #328851. Draft 2 (unapproved), #328851. Status: `To implement`.

Rejected: a new dot beside the state word, because the user picked the corner presence dot for the unread mark.
Rejected: the word `new reply` in place of `idle`, because the user picked the corner presence dot.
Rejected: marking the lander rows for a new landing, because lander conversations run no model and refuse input, and the row already shows its queue count and `Landed` count.

Refinement review outcome (independent review on Draft 1, resolved in Draft 2):
- Evidence gap, criterion 3 (lander rows have no assistant answer): user decision. The lander rows are left out; the criterion is removed and Non-goals states why.
- Gap, what event makes a lander row unread: user decision. The lander rows stay as they are; no new event is defined.
- Evidence gap, criterion 6 (the moved tests do not prove the overlay registration or the busy seed): fixed. The busy seed moves to the recording overlay, and criterion 4 checks the busy seed, the idle record, and the overlay registration in the web facet.
- Evidence gap, criterion 5 (paused, failed, and waiting rows not checked): fixed. Criterion 3 checks shown, seen, never-seen, working, and `waits on you` rows; the rule is the idle dot's place, so paused and failed rows keep their word and show the amber dot when the answer is unseen.
- Evidence gap, criterion 7 (pinned unseen mark untested): fixed. Criterion 5 adds a fast test of a pinned row with an unseen answer, run on the base revision and after the change.
- Documentation gap (the seen record's ownership moves): user decision. The user approved the sentence added to `docs/architecture/core-and-extensions.md`; Files and criterion 7 hold it.
- Gap, where the busy seed runs after the move: fixed. The recording overlay takes it over with the Agent-surface condition.
- Too much: no findings.

The approved mock is attached as `../assets/ULT-179/unseen-corner-dot.png`.

Implementation, commit 17eac2870 (base b68f105f3), #332950.

Changed: `extensions/conversations/seen.tsx` (new: `useSeenRecord`, `isUnseen`, `nextSeenAt`, `Seen` overlay, stored key `ext.conversations.seen`), `extensions/conversations/ui.tsx` exports, `extensions/conversations/web.tsx` overlay slot, `extensions/conversations/marks.tsx` (`Presence` `unseen`, amber corner dot, `New answer` label/tooltip, decorative tile hidden only for the glyph), `extensions/sidebar/ordinary.tsx` / `pinned.tsx` / `web.tsx` / `chats.ts` (read seen record and rule from `conversations`; remove sidebar `Seen` overlay and moved rules; deleted `seen.tsx` and its test), `extensions/subagents/rows.tsx` (`StandingRow` computes unseen from the conversation, shown state and seen record), READMEs and `docs/architecture/core-and-extensions.md`.

Acceptance criteria, evidence at 17eac2870:
1. Pass: `extensions/subagents/test/web/rows.test.ts` "marks an idle off-show standing row with an unseen answer as the unseen presence" (conversation 4 idle, answerAt 500, seen 4:100, shown false -> `data-presence="unseen"`, `aria-label="New answer"`) and `extensions/subagents/test/web/standing.test.ts` "marks an off-show idle standing agent with an unseen answer while keeping the idle word" (standing agent 3 -> unseen presence, `aria-label="New answer"`, `>idle<`).
2. Pass: `extensions/conversations/test/web/marks.test.ts` "draws the unseen presence as an amber dot in the presence dot’s place, labelled New answer" (same position/size classes as idle presence, `bg-amber-400`, `aria-label="New answer"`, `role="img"`, tile not aria-hidden and glyph aria-hidden) and "draws each presence dot with its colour and keeps the unseen dot’s size on small tiles".
3. Pass: `extensions/conversations/test/web/seen.test.ts` "marks an idle off-show conversation with an answer newer than the seen record as unseen" (never-seen false, seen 0/answer 500 true, busy false, shown false, seen 500 false) and "follows the live run instead of a lagging chat summary when marking new answers"; `extensions/subagents/test/web/rows.test.ts` "keeps the present presence of a shown, seen, never-seen, working or waiting standing row" (shown, seen, never-seen idle; working; waiting; none has `New answer`).
4. Pass: `extensions/conversations/test/web/seen.test.ts` "seeds the first seen time while the shown top-level conversation is busy on the Agent surface" (busy seeds 0 when unrecorded; busy follow-up leaves recorded untouched; busy beside another surface writes nothing), "records the shown top-level conversation’s latest answer once it is idle" (records 500; updater returns earlier record unchanged when already seen; idle beside Memory still records, preserving the old rule), "writes nothing for a child conversation, an already seen answer or no shown id"; `extensions/conversations/test/web/facet.test.ts` "contributes conversations.summary to sidebar.main, registers the Seen overlay and no removed sidebar point" asserts the overlay slot is `[summary dialog, Seen]`.
5. Pass on base b68f105f3 and after change: `pnpm test --run extensions/sidebar/test/web/pinned.test.ts extensions/sidebar/test/web/ordinary-row.test.ts extensions/lineage/test/web/branch-row.test.ts extensions/lineage/test/web/tree.test.ts` (4 files, 28 tests) passed including the new pinned case "keeps an idle pinned chat’s word and turns its dot amber for an unseen answer" (`data-status="waiting"`, `bg-amber-400`, `>idle<`); the same files passed in the after-change run (193 tests across 46 files). `extensions/sidebar/test/web/composed.test.ts` also asserts the sidebar overlay is `[OpenLatest]` and renders the real pinned/ordinary rows.
6. Preview at desktop 1280x720 and phone 390x844, dark and light: ULTIMATE and Triage standing rows each show the solid amber corner dot at the bottom-right of the 24 px agent tile, 8 px, same place/size as the presence dot, with the state word `idle`; DOM check on the ULTIMATE row returned `presence: unseen`, `aria-label: New answer`, `role: img`, dot class `absolute -right-0.5 -bottom-0.5 rounded-full ring-2 ring-sidebar size-2 bg-amber-400`, tile 24x24 and dot 8x8 at x=34..42/y=117..125 beside tile x=16..40/y=99..123; hover showed tooltip `New answer`; console 0 errors/0 warnings. Screenshots: `/tmp/playwright-cli/c332950-dark-desktop.png`, `c332950-light-desktop.png`, `c332950-dark-phone.png`, `c332950-light-phone.png`. (Preview code was the branch at 4c6b4e32c; 17eac2870 changes only the overlay surface guard, not the rows or mark.)
7. Pass: read `docs/architecture/core-and-extensions.md` (approved sentence now follows the sentence listing what `conversations` owns), `extensions/conversations/README.md` (new "Seen answers" section: stored record, recording overlay, busy seed, unseen rule), `extensions/sidebar/README.md` (reads record/rule from `conversations`, no longer claims to track/record seen times), `extensions/subagents/README.md` (amber unseen corner dot and rules on standing rows).
8. Pending code review.

Checks: `pnpm test --run extensions/conversations/test/web extensions/sidebar/test extensions/subagents/test/web extensions/supercoordinator/test/web extensions/workspaces/test/web extensions/lineage/test/web` 46 files, 193 passed; `pnpm exec vp check --no-fmt extensions/conversations extensions/sidebar extensions/subagents extensions/conversations/test/web/seen.test.ts` 102 files, no warnings/lint/type errors. Mutation on changed ranges: 103 killed, 0 timeout, 0 no coverage, 1 survived (equivalent `seen.tsx:22:10`, applied by hand and 6 seen tests passed), 3 ignored static (documented in commit message).

Drift: none from the approved plan. The recording overlay preserves the old rules exactly: idle top-level answer records on every surface; busy seeding runs only on the Agent surface; child and already-seen answers write nothing.

Review fixes and final verification, commit 2b8a0b3cf (base b68f105f3), #332950.

Code review outcomes (reviewer #334334, range b68f105f3..2b8a0b3cf):
Review, #334334, range b68f105f33c90e9018542c4aa32404cea104a00a..17eac2870a20f7d00efe7b3ca0857b7696094c12: NEEDS CHANGES
- [P2] Seen times can change for ordinary chats, extensions/conversations/seen.tsx:47-49: fixed in 2b8a0b3cf (overlay uses both summary and live chat busy state).
- [P2] Standing-row tests do not check the required state words, extensions/subagents/test/web/rows.test.ts:252-283: fixed in 2b8a0b3cf (rows.test renders StandingState and asserts idle, working and waits on you).
- [P2] Base run does not prove the overlay behavior changed, extensions/conversations/test/web/seen.test.ts:99-151: fixed in 2b8a0b3cf (equivalent base overlay test ran: idle passed, busy-seed failed the assertion "expected [] to have a length of 1"; changed tests pass).
Decisions: none

Review follow-up, #334334, range 17eac2870a20f7d00efe7b3ca0857b7696094c12..3e5609a83e56a9eccb65a9358d80f962c29ef279: NEEDS CHANGES
- [P2] Opposite busy-state disagreement changes seen times, extensions/conversations/seen.tsx:76-81: fixed in 2b8a0b3cf (busy requires summary busy and live chat busy on the Agent surface; tests cover both disagreements).
- [P2] Source file outside approved areas, lib/message-state.ts:110-123: fixed in 2b8a0b3cf (lib/message-state.ts and sidebar/chats.ts restored; final diff has no file outside the approved areas).
Decisions: none

Review follow-up, #334334, range 3e5609a83e56a9eccb65a9358d80f962c29ef279..bdd7743a932868f9fe848e2c7a105a13238af05d: NEEDS CHANGES
- [P2] Answer recorded beside another surface, extensions/conversations/seen.tsx:84-86: fixed in 2b8a0b3cf (live chat state used only when the Agent surface is shown; memory test added).
- [P2] Old seen rules remain in sidebar/chats.ts:72-95: fixed in 2b8a0b3cf (removed unused isUnseen and nextSeenAt from sidebar/chats.ts).
Decisions: none

Review follow-up, #334334, range bdd7743a932868f9fe848e2c7a105a13238af05d..2b8a0b3cfd5cfe156c9d7e553ad15a08bb2a31ce: APPROVED. Whole range covered b68f105f33c90e9018542c4aa32404cea104a00a..2b8a0b3cfd5cfe156c9d7e553ad15a08bb2a31ce. Earlier findings fixed; no new decisions, findings or files outside approved areas.

Final acceptance evidence at 2b8a0b3cf:
1. `extensions/subagents/test/web/rows.test.ts` "marks an idle off-show standing row with an unseen answer as the unseen presence" and `standing.test.ts` "marks an off-show idle standing agent with an unseen answer while keeping the idle word" pass.
2. `extensions/conversations/test/web/marks.test.ts` "draws the unseen presence as an amber dot in the presence dot’s place, labelled New answer" and "draws each presence dot with its colour and keeps the unseen dot’s size on small tiles" pass.
3. `extensions/conversations/test/web/seen.test.ts` "marks an idle off-show conversation with an answer newer than the seen record as unseen" and "follows the live run instead of a lagging chat summary when marking new answers" pass; `extensions/subagents/test/web/rows.test.ts` "keeps the present presence and word of a shown, seen, never-seen, working or waiting standing row" now asserts the dots and the `idle`, `working`, and `waits on you` words with no `New answer` label.
4. `extensions/conversations/test/web/seen.test.ts`: "seeds the first seen time while the shown top-level conversation is busy on the Agent surface" (working, queued, foreground task, park, background task and beside another surface cases), "records the shown top-level conversation’s latest answer once it is idle", "records the answer when the live chat state is idle even though the summary still says busy", "records the answer when the summary is idle even though a foreground task is busy", "writes nothing for a child conversation, an already seen answer or no shown id", plus `facet.test.ts` "contributes conversations.summary to sidebar.main, registers the Seen overlay and no removed sidebar point" all pass. `extensions/sidebar/chats.ts` has no isUnseen or nextSeenAt definitions (only imports them from conversations in sidebar rows).
5. Base b68f105f3 and after change: pinned/ordinary-row/branch-row/tree tests passed (28 tests base; 46 files / 195 tests after change), including the pinned unseen test.
6. Preview screenshots and DOM checks are in the earlier note for the branch build; visuals unchanged in final tip (mark and row code untouched by the overlay fixes). Final check files: `/tmp/playwright-cli/c332950-dark-desktop.png`, `c332950-light-desktop.png`, `c332950-dark-phone.png`, `c332950-light-phone.png`.
7. Docs read and still accurate: core-and-extensions.md approved sentence after the conversations ownership sentence; conversations README Seen answers; sidebar README reads seen record/rule from conversations; subagents README describes amber unseen corner dot on standing rows.
8. Review APPROVED above covers the submitted tip; no P0-P2 finding remains open.

Final checks: `pnpm test --run extensions/conversations/test/web extensions/sidebar/test extensions/subagents/test/web extensions/supercoordinator/test/web extensions/workspaces/test/web extensions/lineage/test/web` 46 files / 195 passed; `pnpm exec vp check --no-fmt extensions/conversations extensions/sidebar extensions/subagents` 101 files, no warnings/lint/type errors. Final mutation on the changed line ranges (commit message of 2b8a0b3cf): 149 killed, 0 timeout, 0 no coverage, 1 survived (equivalent `seen.tsx:36:10`, applied by hand and 8 seen tests passed), 4 ignored static, 0 errors.

Drift from approved plan: none in files or scope; the live busy/ordinary chat check now lives in `extensions/conversations/seen.tsx` (a small 6-line helper), with no file outside the approved areas.

Final-tip preview at 2b8a0b3cf (#332950): a scratch server booted from the branch worktree with a scripted model showed ULTIMATE and Triage standing rows; both reached the unseen mark in the real flow (open each row, send a prompt, switch away before the delayed reply). DOM at 1280x720: ULTIMATE row innerText `U / ULTIMATE / @ultimate / idle / now`, presence `unseen`, aria-label `New answer`, role `img`, dot class `absolute -right-0.5 -bottom-0.5 rounded-full ring-2 ring-sidebar size-2 bg-amber-400`; console 0 errors / 0 warnings. Screenshots overwritten at `/tmp/playwright-cli/c332950-dark-desktop.png`, `c332950-light-desktop.png` (1280x720), `c332950-dark-phone.png`, `c332950-light-phone.png` (390x844, sidebar drawer open); both themes show the solid amber corner dot on both standing rows with the `idle` word. Compared with `backlog/assets/ULT-179/unseen-corner-dot.png` (approved corner dot mock).

Criterion 6 visual evidence at final tip 2b8a0b3cf, compared with the approved mock.

Approved mock:

![Approved mock: solid amber corner dot on the agent tile with the idle word unchanged](../assets/ULT-179/unseen-corner-dot.png)

Built standing rows at final tip 2b8a0b3cf (scratch server booted from the branch worktree; both ULTIMATE and Triage rows show the solid amber 8 px corner dot at the bottom-right of the 24 px agent tile, the same size and place as the presence dot, and keep the `idle` word; console 0 errors, 0 warnings; DOM reports presence `unseen`, aria-label `New answer`, role `img`, dot class `absolute -right-0.5 -bottom-0.5 rounded-full ring-2 ring-sidebar size-2 bg-amber-400`):

Desktop 1280x720, dark theme:

![Built standing rows at 1280x720, dark theme: ULTIMATE and Triage idle with solid amber corner dot](../assets/ULT-179/unseen-dark-desktop.png)

Desktop 1280x720, light theme:

![Built standing rows at 1280x720, light theme: ULTIMATE and Triage idle with solid amber corner dot](../assets/ULT-179/unseen-light-desktop.png)

Phone 390x844, dark theme (sidebar drawer open):

![Built standing rows at 390x844, dark theme: ULTIMATE and Triage idle with solid amber corner dot](../assets/ULT-179/unseen-dark-phone.png)

Phone 390x844, light theme (sidebar drawer open):

![Built standing rows at 390x844, light theme: ULTIMATE and Triage idle with solid amber corner dot](../assets/ULT-179/unseen-light-phone.png)

Review follow-up, #334334, range 2b8a0b3cfd5cfe156c9d7e553ad15a08bb2a31ce..e1dd742add2f03cea97b68f7eb85c09f10fb98ce: APPROVED. Whole range covered b68f105f33c90e9018542c4aa32404cea104a00a..e1dd742add2f03cea97b68f7eb85c09f10fb98ce. This tip is the round-4 approved code formatted with vp fmt on the six files reported by the lander's check; the only diff is formatting (no behavior change). Earlier findings remain fixed; no new findings, decisions or files outside approved areas. Final checks at e1dd742ad: 46 files / 195 tests passed, `pnpm exec vp check --no-fmt extensions/conversations extensions/sidebar extensions/subagents` 101 files clean, mutation 149 killed / 0 timeout / 0 no coverage / 1 equivalent survivor (`seen.tsx:28:10`, applied by hand, 8 seen tests passed) / 4 ignored static.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T19:45:31Z

---

Landing audit #334998 checked 2b8a0b3: blocked.
- Criterion 1: met. `extensions/subagents/test/web/rows.test.ts` and `standing.test.ts` assert `data-presence="unseen"`, the `New answer` label and the `idle` word for an off-show idle row with an unseen answer; the commit message reports them passing at the tip.
- Criterion 2: met. `extensions/conversations/test/web/marks.test.ts` asserts the amber dot with the same position and size classes as the idle presence dot, the `New answer` label, `role="img"`, and the small-tile size.
- Criterion 3: met. `seen.test.ts` covers never-seen, seen, busy and shown cases; `rows.test.ts` asserts shown, seen, never-seen, working and `waits on you` rows keep their presence and their `idle`, `working` and `waits on you` words with no `New answer` label.
- Criterion 4: met. `seen.test.ts` covers the busy seed on the Agent surface, the idle answer record, and the child and already-seen cases; `facet.test.ts` asserts the `overlay` slot holds `Seen`. The commit message reports the passing run.
- Criterion 5: met. The commit message and notes record the pinned, ordinary-row, branch-row and tree tests passing on the base revision and after the change, including the new pinned unseen-answer test that asserts the amber dot and the `idle` word.
- Criterion 6: unmet. The notes give the preview screenshots only as `/tmp/playwright-cli/` paths and hold no screenshot as a Markdown image link; `backlog/assets/ULT-179/` holds only the approved mock. No evidence source shows the built rows beside the mock.
- Criterion 7: met. The diff puts the approved sentence after the sentence that lists what `conversations` owns, adds the Seen answers section to the `conversations` README, removes the seen-time claim from the `sidebar` README, and describes the amber corner dot on standing rows in the `subagents` README.
- Criterion 8: met. The Review follow-up #334334, range `bdd7743a9..2b8a0b3cf`, is APPROVED and ends at the submitted tip; every P0 to P2 finding says `fixed in 2b8a0b3cf`, which is in range from the target to the tip.

---

author: landing-audit
created: 2026-12-19T19:48:21Z

---

Landing audit #334998 checked e1dd742: passed.
- Criterion 1: met. My verdict for 2b8a0b3cf: `extensions/subagents/test/web/rows.test.ts` and `standing.test.ts` assert `data-presence="unseen"`, the `New answer` label and the `idle` word; the commit message reports them passing. The diff `2b8a0b3..e1dd742ad` only joins wrapped lines, so the test assertions and the row code are the same.
- Criterion 2: met. My verdict for 2b8a0b3cf: `extensions/conversations/test/web/marks.test.ts` asserts the amber dot at the presence dot's size and place, the `New answer` label, `role="img"`, and the small-tile size. The formatting diff rewraps one call in that test and changes no assertion.
- Criterion 3: met. My verdict for 2b8a0b3cf: `seen.test.ts` covers never-seen, seen, busy and shown cases, and `rows.test.ts` asserts shown, seen, never-seen, working and `waits on you` rows keep their presence and words with no `New answer` label. The formatting diff rewraps only.
- Criterion 4: met. My verdict for 2b8a0b3cf: `seen.test.ts` covers the busy seed on the Agent surface, the idle record, and the child and already-seen cases; `facet.test.ts` asserts the `overlay` slot holds `Seen`. The formatting diff changes only line wrapping in `seen.test.ts` and `seen.tsx`.
- Criterion 5: met. My verdict for 2b8a0b3cf: the commit message and notes record the pinned, ordinary-row, branch-row and tree tests passing on the base revision and after the change. The formatting diff changes neither those tests nor the mark code.
- Criterion 6: met. The notes hold the approved mock and the four built screenshots as Markdown image links; the files exist in `backlog/assets/ULT-179/`. I opened them: ULTIMATE and Triage show the solid amber corner dot with the `idle` word at 1280 px and 390 px in both themes. The only change since those screenshots is formatting.
- Criterion 7: met. My verdict for 2b8a0b3cf: the diff holds the approved sentence, the Seen answers section in the `conversations` README, the corrected `sidebar` README and the amber dot in the `subagents` README. The formatting commit changes no document.
- Criterion 8: met. The Review follow-up #334334, range `2b8a0b3cf..e1dd742ad`, is APPROVED and covers the whole range from the base to the tip; every P0 to P2 finding says `fixed in 2b8a0b3cf`, in range from the target to the tip.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 2f5febc0e4ebbb201694bb14a3e692baa374ab7f on ulti-agent-main (#24069), 2 commits.

The change moves the seen record, the unseen rule, the busy-time seed and the Seen recording overlay to `conversations`, and the shared standing row shows an idle off-show conversation's unseen answer as a solid amber corner dot with the `New answer` label while the state word stays `idle`. The fast tests prove criteria 1 to 5, the four documents prove criterion 7, the notes hold the built-row screenshots beside the approved mock for criterion 6, and the recorded review covers the formatted tip for criterion 8. The submitted tip differs from the reviewed code only in formatting.
<!-- SECTION:FINAL_SUMMARY:END -->
