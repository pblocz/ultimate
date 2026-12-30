---
id: ULT-215
title: Improve the UI of the subagents of a branch in the sidebar
status: Done
assignee: []
created_date: '2026-12-30T14:17:24Z'
updated_date: '2026-12-30T15:54:33Z'
labels:
  - subagents
  - sidebar
  - ui
milestone: m-6
dependencies: []
ordinal: 268000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#391779): "Create a task to improve the UI on subagents of a branch", with a phone screenshot of the sidebar.

What the screenshot shows (phone, 2026-12-30 15:16): in the "In flight" section, the branch of ULT-210 ("Single-Case Default-Model Eval of Refine-Task Skill") lists its subagents expanded, one row each, 26 rows. Each row shows the label, the model and the state (done, failed or working). Many rows have the same label ("Refine cli-permissions", "Refine bash-card-crash" and others), and the model names are cut off. The list fills the screen and pushes the next branch down. Another branch in the same list shows its subagents collapsed as "Sub-agents · 5".

Related: ULT-79 "Visualize the subagents of a conversation, a branch and a branch note" (Done) added this view. ULT-213 "Throttle the number of subagents that run at the same time" and ULT-214 "Add a kill switch that stops a conversation and all its agents" come from the same run of 24 subagents.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 When a conversation has more subagents than the visible rows, only the working subagents and enough of the most recently active other subagents to show 3 rows in total appear as one-line rows; the rest are hidden behind the trigger `Sub-agents · N`, where N is the number of hidden rows. A fold appears only when it hides at least 2 rows, so 4 subagents or fewer always show all with no trigger. Every working subagent shows with no cap; only `working` counts as active (a paused, failed or idle row fills a visible slot by recency only); a working grandchild counts as a working row and shows at its depth even when its parent is hidden. Check: one fast web test in `extensions/subagents/` renders the branch subagent list for five conversations and asserts the shown `data-child-conversation` rows and the trigger: (a) 5 subagents, 1 working and 4 done at different times, shows the working row and the 2 most recent done rows, hides the 2 oldest, and reads `Sub-agents · 2`; (b) 6 subagents, a working child, a working grandchild whose parent is the oldest done child, and 3 other done children, shows the 2 working rows and the newest done row, hides the grandchild's parent and the 2 older done rows, shows the grandchild at depth 1 (`padding-left:32px`), and reads `Sub-agents · 3`; (c) 4 working and 2 done shows all 4 working rows, hides the 2 done rows, and reads `Sub-agents · 2`; (d) 4 working and 1 done shows all 5 rows and no `Sub-agents ·` trigger; (e) 4 subagents shows all 4 rows and no trigger. It fails on the base revision, where the list shows every descendant with no trigger.
- [x] #2 The trigger sits after the visible rows. Opening it shows the hidden one-line rows below the trigger, and records the conversation id in `ext.conversations.expanded`; a later render with that saved state keeps them shown. Closing removes the id and hides the rows again. `ext.conversations.subagentsHidden` is not used. Check: one fast web test in `extensions/subagents/` renders a conversation with 5 subagents (1 working and 4 done), asserts 3 rows show and the trigger reads `Sub-agents · 2`, and asserts the 2 hidden rows are absent; it opens the fold, asserts all 5 rows show, the trigger still reads `Sub-agents · 2`, and the conversation id is in `ext.conversations.expanded` while `ext.conversations.subagentsHidden` still holds its seeded value; it renders again with that state and asserts the 2 rows still show; it closes and asserts the 2 rows are gone and the id is removed. It fails on the base revision, where the branch list has no fold trigger.
- [x] #3 The composed sidebar renders the In flight branch row with this list: for two open branches, one with 5 subagents (1 working and 4 done) and one with 2 done subagents, the first render before any fold opens shows, inside the In flight section and after the first branch row (`data-in-flight="<branch id>"`), its working row and 2 most recent done rows as one-line rows, then the trigger `aria-label="Sub-agents of conversation <branch id>"` reading `Sub-agents · 2`; its 2 oldest done rows are absent. Opening the trigger shows them below it. The second open branch shows both child rows and no trigger. Check: one fast web test in the composed sidebar suite in `extensions/sidebar/` renders the sidebar slot directly and asserts these elements and their order. It fails on the base revision, where the first branch row shows all 5 child rows and no trigger.
- [x] #4 The look of the built sidebar matches the approved mock `../assets/ULT-215/subagents-mock.png`: under a branch with many subagents, the working and most recent one-line rows sit above the `Sub-agents · N` trigger, and the next branch follows on the same phone screen. Check: screenshots of the branch's built sidebar at desktop width and at 390 px width, with an open branch that has 5 subagents (1 working, 4 done) and a second branch after it, next to the approved mock; the three one-line rows, the `Sub-agents · 2` trigger and the next branch show as the mock shows them.
- [x] #5 `extensions/subagents/README.md` states the branch mode of the fold: working rows always show, the most recent other rows fill up to 3 visible rows, a fold appears only when it hides at least 2 rows, the trigger reads `Sub-agents · N` with N the hidden rows, and the open state is kept in `ext.conversations.expanded`. `extensions/lineage/README.md` states that In flight branch rows show this list with the fold. Check: read the "Sidebar and points" section of `extensions/subagents/README.md` and the "UI" section of `extensions/lineage/README.md`; both state these facts, and `rg "every subagent|every descendant" extensions/subagents/README.md extensions/lineage/README.md` matches only the pinned default-open mode's sentence.
- [x] #6 `extensions/sidebar/README.md` no longer says a pinned chat row shows its subagents open as an In flight branch row does, and still states the pinned fold's behavior (open on load, `Sub-agents · N` hides the rows, a second click shows them). `extensions/backlog/README.md` states that the landing-audit line shows while its audit runs with no setting hiding it, not that it always shows. Check: read the "Pinned chats" section of `extensions/sidebar/README.md` and the "The record on the task" section of `extensions/backlog/README.md`; the false sentences are gone and the remaining statements are true.
- [x] #7 The ordinary chat fold, the pinned chat fold and the one-line row look stay as they are: an ordinary chat row still shows a closed `Sub-agents · 1` fold that reveals its child card when opened; a pinned chat row still shows its one-line rows under `Sub-agents · N` that hides them when closed; the one-line row still shows the `└` glyph, its state mark and word, the `mx-2 flex h-6` line, and the depth padding 20 px at depth 0 and 32 px at depth 1. Check: the existing fast composed sidebar tests for the ordinary chat fold and the pinned chat fold assert these and pass unchanged, on the base revision and after the change; the existing fast one-line row test, retargeted to the new list, asserts the row's glyph, state mark, line classes and depth padding and passes after the change.
- [x] #8 The always-open In flight list `SubagentLines` is gone: the In flight branch row uses the new fold mode and nothing imports `SubagentLines`. Check: `rg SubagentLines extensions docs` returns nothing.
- [x] #9 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

In the sidebar's In flight section, each open branch row lists every subagent of the branch as a one-line row, always open. A branch that ran many subagents, such as the 26 in the screenshot (`subagents-list-phone.webp`), fills most of the side panel on a phone and pushes the next branch down.

**Why:** the user's answer (#404207, message 3998): "a single branch takes most of the side panel". The branch must stay compact when it has many subagents.

### Outcome

An In flight branch with a few subagents shows them as today: one-line rows under the branch row. With more subagents, it shows its active (working) subagents and the most recent of the others as one-line rows, and folds the rest behind a `Sub-agents · N` trigger. A click opens the hidden rows below the trigger, and a second click folds them again; the choice stays saved like the other folds. The branch row, its work line, its state, and the pinned chat and ordinary chat folds stay as they are.

The approved mock `../assets/ULT-215/subagents-mock.png` shows the three states: the closed fold under a branch with 26 subagents, the same branch with the fold open, and the phone width.

### Approach

`subagents` owns the subagent rows and the fold; `lineage` only places the list under an In flight branch row, through the import it already has. The existing one-line row, the fold trigger and the durable UI state key `ext.conversations.expanded` are reused. A new mode of the fold shows the active and recent rows, with the trigger for the rest. The ordinary chat fold, the pinned chat fold and the Earlier and Concluded branch folds keep their current modes. The always-open `SubagentLines` is removed, so there is one subagent list path.

```mermaid
---
title: Component view, subagents of an In flight branch
---
flowchart LR
  lineage["lineage: In flight branch row (changed)"]
  subagents["subagents: subagent list and fold (changed)"]
  conversations["conversations: conversation state and UI state (unchanged)"]
  lineage -->|subagent list| subagents
  subagents -->|conversation state, ext.conversations.expanded| conversations
```

Legend: **changed** marks a module this task changes. **Unchanged** marks a module this task keeps as is. Each arrow points from the module that uses a contract to the module that provides it.

### Scope

**Size:** one branch, two code modules (`extensions/subagents`, `extensions/lineage`). The two modules are one behavior: `subagents` selects the visible rows and draws the fold, and `lineage` draws it in the In flight row. No valid cut exists: a split would leave the branch row either always open or empty. `lineage` already imports `subagents`, so there is no new dependency edge. `extensions/sidebar` and `extensions/backlog` change only one README sentence each, and the composed sidebar test sits in `extensions/sidebar/test/`.

**Non-goals:**
- Do not change the ordinary chat row's closed child-card fold, the pinned chat row's open fold with its hide trigger, or the Earlier, Concluded, @ultimate and standing-agent folds.
- Do not change the one-line row's look, text, truncation, states or depth indentation.
- Do not change the branch row's state, work line, menu, title, age or `conversations.under-row` rows.
- Do not change how many subagents run at the same time (ULT-213 owns it) or add a stop control (ULT-214 owns it).
- Do not hide working subagents, and do not cap them.
- Do not change the In flight list order or which branches it lists.

**Files:**
- `extensions/subagents/` (source, README, tests): the branch subagent list and its fold: the visible-row selection, the trigger, the durable open state; the README states the mode.
- `extensions/lineage/` (source, README, tests): the In flight branch row renders the new list instead of the always-open lines; the README states it.
- `extensions/sidebar/README.md`: the pinned-chat sentence that compares a pinned row to an In flight row becomes false and changes.
- `extensions/backlog/README.md`: the landing-audit sentence "The line always shows" is narrowed to while its audit runs.

**Related tasks:**
- ULT-79 Visualize the subagents of a conversation, a branch and a branch note (Done): added the subagent fold and the one-line rows that this task reuses.
- ULT-213 Throttle the number of subagents that run at the same time, and ULT-214 Add a kill switch that stops a conversation and all its agents: change behavior, not this display; either may land first.
- ULT-81 Move the ordinary chat list into an extension of its own: moves ordinary chat rows, which this task does not change.

### Decisions

1. The problem is the space that one branch's subagent list takes in the side panel. [user, message 3998]
2. With a few subagents the list stays as today; with more than a few, the active and the most recent subagents stay visible and the rest fold. [user, message 4002]

### Choices I made

- Three one-line rows are the target when the list folds, counting the working rows; every working subagent stays visible with no cap, and the most recent of the others fill the free slots. A fold appears only when it hides at least 2 rows, so 4 subagents or fewer always show all. Reason: the trigger takes the space of one row, so a fold that hides one row saves nothing; the user's "a few" sets the boundary, and the space saves from 5 subagents on.
- "Most recent" means the latest input or answer time, descending; a missing time counts as 0 and a tie goes to the higher id (as `byInput` does). Only `working` counts as active; a paused, failed or idle subagent fills a visible slot only by recency. Reason: it uses the times and states the conversation already has.
- The trigger comes after the visible rows and reads `Sub-agents · N`, where N is the number of hidden rows; opening shows the hidden rows below it. Reason: it matches the existing trigger look and the existing rule that N counts the rows a fold hides (the pinned chat's default-open fold).
- The open choice is stored in `ext.conversations.expanded` under the branch's conversation id. This reuses the closed-fold key, so a branch whose fold was opened in In flight starts with its Earlier child-card fold open when it concludes. Reason: both mean show all the branch's subagents; a new key duplicates the meaning.
- The task stays in milestone m-6 "Conversation improvements" and has no dependency. Reason: a sidebar conversation row change; the related tasks change behavior and do not block it.
- The task lands without a separate preview round: it changes behavior with its own selection and fold logic. A fast test proves the rows, and criterion 4 compares screenshots of the built sidebar with the approved mock.
- No document lands from this refinement branch: the four READMEs describe the changed behavior, so they change with the code.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
The user's screenshot: ![Sidebar on a phone: a branch with 26 expanded subagent rows](../assets/ULT-215/subagents-list-phone.webp)

Refinement in progress, #404207. User decision (message 3998): the problem is the space that one branch's subagent list takes in the side panel. The answer names the screenshot: a single branch fills most of the panel and pushes the next branch down. The requested outcome is that an In flight branch stays compact when it has many subagents. In the code today, the In flight branch row renders `SubagentLines` (`extensions/lineage/sidebar.tsx`), which lists every descendant, always open.

Refinement in progress, #404207. User decision (message 4002): the In flight branch's subagents use the active-and-recent form with a fold for the rest. With a few subagents the list stays as it is; with more than a few, the active and the most recent subagents stay visible and the rest fold. The user's note: "With a few subagents works, so we want to show only the fold on more than a few subagents and keep the most recent / active subagents visibel". The rejected options: the existing closed fold with child cards and no visible lines (option a), and a closed fold whose open list is the one-line rows with all subagents hidden at start (option b).

Draft 1 (unapproved), #404207

### Problem

In the sidebar's In flight section, each open branch row lists every subagent of the branch as a one-line row, always open. A branch that ran many subagents, such as the 26 in the screenshot (`subagents-list-phone.webp`), fills most of the side panel on a phone and pushes the next branch down.

**Why:** the user's words and answer (#404207, message 3998): "a single branch takes most of the side panel". The branch must stay compact when it has many subagents.

### Outcome

An In flight branch with a few subagents shows them as today: one-line rows under the branch row. With more than a few, the branch shows its active (working) subagents and the most recent of the others as one-line rows, and folds the rest behind a `Sub-agents · N` trigger. A click opens the hidden rows below the trigger, and a second click folds them again; the choice stays saved like the other folds. The branch row, its work line, its state, and the pinned chat and ordinary chat folds stay as they are.

The mock `../assets/ULT-215/subagents-mock.png` (not approved) shows the three states: the closed fold under a branch with 26 subagents, the same branch with the fold open, and the phone width.

### Approach

`subagents` owns the subagent rows and the fold; `lineage` only places the list under an In flight branch row, through the import it already has. The existing one-line row, the fold trigger and the durable UI state key `ext.conversations.expanded` are reused. A new mode of the fold shows the active and recent rows, with the trigger for the rest. The ordinary chat fold, the pinned chat fold and the Earlier and Concluded branch folds keep their current modes. The always-open `SubagentLines` is removed, so there is one subagent list path.

```mermaid
---
title: Component view, subagents of an In flight branch
---
flowchart LR
  lineage["lineage: In flight branch row (changed)"]
  subagents["subagents: subagent list and fold (changed)"]
  conversations["conversations: conversation state and UI state (unchanged)"]
  lineage -->|subagent list| subagents
  subagents -->|conversation state, ext.conversations.expanded| conversations
```

Legend: **changed** marks a module this task changes. **Unchanged** marks a module this task keeps as is. Each arrow points from the module that uses a contract to the module that provides it.

### Scope

**Size:** one branch, two modules (`extensions/subagents`, `extensions/lineage`). The two modules are one behavior: `subagents` selects the visible rows and draws the fold, and `lineage` draws it in the In flight row. No valid cut exists: a split would leave the branch row either always open or empty. `lineage` already imports `subagents`, so there is no new dependency edge.

**Non-goals:**
- Do not change the ordinary chat row's closed child-card fold, the pinned chat row's open fold with its hide trigger, or the Earlier, Concluded, @ultimate and standing-agent folds.
- Do not change the one-line row's look, text, truncation, states or depth indentation.
- Do not change the branch row's state, work line, menu, title, age or `conversations.under-row` rows.
- Do not change how many subagents run at the same time (ULT-213 owns it) or add a stop control (ULT-214 owns it).
- Do not hide working subagents, and do not cap them.
- Do not change the In flight list order or which branches it lists.

**Files:**
- `extensions/subagents/` (source, README, tests): the branch subagent list and its fold: the visible-row selection, the trigger, the durable open state; the README states the mode.
- `extensions/lineage/` (source, README, tests): the In flight branch row renders the new list instead of the always-open lines; the README states it.

**Related tasks:**
- ULT-79 Visualize the subagents of a conversation, a branch and a branch note (Done): added the subagent fold and the one-line rows that this task reuses.
- ULT-213 Throttle the number of subagents that run at the same time, and ULT-214 Add a kill switch that stops a conversation and all its agents: change behavior, not this display; either may land first.
- ULT-81 Move the ordinary chat list into an extension of its own: moves ordinary chat rows, which this task does not change.

### Decisions

1. The problem is the space that one branch's subagent list takes in the side panel. [user, message 3998]
2. With a few subagents the list stays as today; with more than a few, the active and the most recent subagents stay visible and the rest fold. [user, message 4002]

### Choices I made

- Three one-line rows stay visible when the list folds, counting the active rows; with 3 or fewer subagents all show and there is no trigger. Reason: three short rows fit a phone sidebar, and the user's "a few" sets the boundary.
- Every working subagent stays visible with no cap; the most recent of the others fill the remaining visible slots. Reason: the user asked for active and recent subagents visible, and active work must not hide.
- "Most recent" means the latest input or answer time of the subagent; the visible rows keep their current order. Reason: it uses the time the conversation already has.
- The trigger comes after the visible rows and reads `Sub-agents · N`, where N is the number of hidden rows; opening shows the hidden rows below it. Reason: it matches the existing trigger look and the existing rule that N counts the rows a fold hides (the pinned chat's default-open fold).
- The open choice is stored in `ext.conversations.expanded` under the branch's conversation id. Reason: reuses the existing closed-fold state key; no new key.
- The task stays in milestone m-6 "Conversation improvements" and has no dependency. Reason: a sidebar conversation row change; the related tasks change behavior and do not block it.
- No document lands from this refinement branch: both READMEs describe the changed behavior, so they change with the code.

### Acceptance criteria

1. When a conversation has more than 3 subagents, only the working subagents and enough of the most recently active other subagents to show 3 rows in total appear as one-line rows; the rest are hidden behind the trigger `Sub-agents · N`, where N is the number of hidden rows. With 3 or fewer subagents, all rows show and there is no trigger; with 4 or more working subagents, all working rows show and there is no trigger. A working grandchild counts as a working row. Check: one fast web test in `extensions/subagents/` renders the branch subagent list for three conversations: one with 5 subagents (1 working and 4 done at different times) asserts the working row, a working grandchild at its depth, and the 2 most recent done rows show, the 2 oldest done rows are absent, and the trigger reads `Sub-agents · 2`; one with 3 subagents asserts all 3 rows show and no `Sub-agents ·` trigger; one with 4 working subagents asserts all 4 show and no trigger. It fails on the base revision, where the list shows every descendant with no trigger.

2. The trigger sits after the visible rows. Opening it shows the hidden one-line rows below the trigger, and records the conversation id in `ext.conversations.expanded`; a later render with that saved state keeps them shown. Closing removes the id and hides the rows again. Check: one fast web test in `extensions/subagents/` renders a conversation with 5 subagents (1 working and 4 done), asserts 3 rows show and `Sub-agents · 2`, asserts the 2 hidden rows are absent, opens the fold, asserts all 5 rows show and the conversation id is in `ext.conversations.expanded`, renders again with that state and asserts the 2 rows still show, then closes and asserts the 2 rows are gone and the id is removed. It fails on the base revision, where the branch list has no fold trigger.

3. The composed sidebar renders the In flight branch row with this list. For a branch with 5 subagents (1 working and 4 done), the first render before any fold opens shows, inside the In flight section and after the branch row (`data-in-flight="<branch id>"`), the working row and the 2 most recent done rows as one-line rows, then the trigger `aria-label="Sub-agents of conversation <branch id>"` reading `Sub-agents · 2`; the 2 oldest done rows are absent. Opening the trigger shows them below it. A second branch with 2 done subagents shows both rows and no trigger. Check: one fast web test in the composed sidebar suite in `extensions/sidebar/` renders the sidebar slot directly and asserts these elements and their order. It fails on the base revision, where the branch row shows all 5 child rows and no trigger.

4. The two READMEs state the new behavior. Check: read the "Sidebar and points" section of `extensions/subagents/README.md`; it states that the branch mode shows the active rows and the most recently active rows up to 3 in total, folds the rest behind `Sub-agents · N` where N is the hidden rows, and keeps the open state in `ext.conversations.expanded`. Read the "UI" section of `extensions/lineage/README.md`; it states that In flight branch rows show this subagent list with the fold. Neither says the branch shows every subagent line always.

5. The ordinary chat row's closed fold and the pinned chat row's open one-line fold with its hide trigger stay unchanged: an ordinary chat row still shows a closed `Sub-agents · 1` fold that reveals its child card when opened, and a pinned chat row still shows its one-line rows under `Sub-agents · N`, which hides them when closed. Check: the existing fast composed sidebar tests for the ordinary chat fold and the pinned chat fold assert these and pass unchanged, on the base revision and after the change.

6. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Pending.

Refinement in progress, #404207. Refinement review of Draft 1 (independent, refinement-review) returned 1 blocker, 4 findings for the user and 8 minor findings. No finding adds scope and no criterion needs a post-landing check. Results, recorded in Draft 2:
- Blocker: criterion 1's fixture contradicted its own rule (a working grandchild inside the 5-subagent fixture) and the "4 or more working has no trigger" sentence was false. Draft fix: criterion 1 uses separate fixtures and the rule that a fold appears only when it hides at least 2 rows; fixtures cover 5 subagents, 6 subagents with a working grandchild whose parent is hidden, 4 working + 2 done, 4 working + 1 done, and 4 subagents.
- State key (user): reuse `ext.conversations.expanded` and accept that a branch whose fold was opened in In flight starts with its Earlier child-card fold open when it concludes. Reason: both mean show all subagents of the branch; a new key duplicates the meaning. Draft 2 states the carry-over in Choices; criterion 2 asserts `ext.conversations.subagentsHidden` stays unchanged.
- Look proof (user): add a screenshot criterion. Draft 2 criterion 4 compares desktop-width and 390 px screenshots of the built sidebar with the approved mock. The task lands without a separate preview round because it changes behavior with its own selection and fold logic.
- `extensions/sidebar/README.md` "as an In flight branch row does" becomes false: Draft fix; the file is in Files and criterion 6 checks it.
- `extensions/backlog/README.md` "The line always shows" is narrowed to while its audit runs: Draft fix; the file is in Files and criterion 6 checks it.
- One-line row look and `SubagentLines` removal: Draft fix; criterion 7 retargets the existing one-line row test to the new list, and criterion 8 requires `rg SubagentLines extensions docs` to return nothing.
- Minor findings settled in Draft 2: criterion 3 proves placement and wiring only, with two open branches; criterion 2 asserts `Sub-agents · 2` while the fold is open too; most recent is `max(inputAt, answerAt)` descending, missing time 0, ties to the higher id; only `working` is active (paused, failed and idle rows fold by recency); a hidden parent can leave a visible grandchild at its own depth; a fold appears only when it hides at least 2 rows, so the space saves from 5 subagents on; criteria 5 and 6 add the `rg "every subagent|every descendant"` check for the docs.

Draft 2 (unapproved), #404207

### Problem

In the sidebar's In flight section, each open branch row lists every subagent of the branch as a one-line row, always open. A branch that ran many subagents, such as the 26 in the screenshot (`subagents-list-phone.webp`), fills most of the side panel on a phone and pushes the next branch down.

**Why:** the user's answer (#404207, message 3998): "a single branch takes most of the side panel". The branch must stay compact when it has many subagents.

### Outcome

An In flight branch with a few subagents shows them as today: one-line rows under the branch row. With more subagents, it shows its active (working) subagents and the most recent of the others as one-line rows, and folds the rest behind a `Sub-agents · N` trigger. A click opens the hidden rows below the trigger, and a second click folds them again; the choice stays saved like the other folds. The branch row, its work line, its state, and the pinned chat and ordinary chat folds stay as they are.

The approved mock `../assets/ULT-215/subagents-mock.png` shows the three states: the closed fold under a branch with 26 subagents, the same branch with the fold open, and the phone width.

### Approach

`subagents` owns the subagent rows and the fold; `lineage` only places the list under an In flight branch row, through the import it already has. The existing one-line row, the fold trigger and the durable UI state key `ext.conversations.expanded` are reused. A new mode of the fold shows the active and recent rows, with the trigger for the rest. The ordinary chat fold, the pinned chat fold and the Earlier and Concluded branch folds keep their current modes. The always-open `SubagentLines` is removed, so there is one subagent list path.

```mermaid
---
title: Component view, subagents of an In flight branch
---
flowchart LR
  lineage["lineage: In flight branch row (changed)"]
  subagents["subagents: subagent list and fold (changed)"]
  conversations["conversations: conversation state and UI state (unchanged)"]
  lineage -->|subagent list| subagents
  subagents -->|conversation state, ext.conversations.expanded| conversations
```

Legend: **changed** marks a module this task changes. **Unchanged** marks a module this task keeps as is. Each arrow points from the module that uses a contract to the module that provides it.

### Scope

**Size:** one branch, two code modules (`extensions/subagents`, `extensions/lineage`). The two modules are one behavior: `subagents` selects the visible rows and draws the fold, and `lineage` draws it in the In flight row. No valid cut exists: a split would leave the branch row either always open or empty. `lineage` already imports `subagents`, so there is no new dependency edge. `extensions/sidebar` and `extensions/backlog` change only one README sentence each, and the composed sidebar test sits in `extensions/sidebar/test/`.

**Non-goals:**
- Do not change the ordinary chat row's closed child-card fold, the pinned chat row's open fold with its hide trigger, or the Earlier, Concluded, @ultimate and standing-agent folds.
- Do not change the one-line row's look, text, truncation, states or depth indentation.
- Do not change the branch row's state, work line, menu, title, age or `conversations.under-row` rows.
- Do not change how many subagents run at the same time (ULT-213 owns it) or add a stop control (ULT-214 owns it).
- Do not hide working subagents, and do not cap them.
- Do not change the In flight list order or which branches it lists.

**Files:**
- `extensions/subagents/` (source, README, tests): the branch subagent list and its fold: the visible-row selection, the trigger, the durable open state; the README states the mode.
- `extensions/lineage/` (source, README, tests): the In flight branch row renders the new list instead of the always-open lines; the README states it.
- `extensions/sidebar/README.md`: the pinned-chat sentence that compares a pinned row to an In flight row becomes false and changes.
- `extensions/backlog/README.md`: the landing-audit sentence "The line always shows" is narrowed to while its audit runs.

**Related tasks:**
- ULT-79 Visualize the subagents of a conversation, a branch and a branch note (Done): added the subagent fold and the one-line rows that this task reuses.
- ULT-213 Throttle the number of subagents that run at the same time, and ULT-214 Add a kill switch that stops a conversation and all its agents: change behavior, not this display; either may land first.
- ULT-81 Move the ordinary chat list into an extension of its own: moves ordinary chat rows, which this task does not change.

### Decisions

1. The problem is the space that one branch's subagent list takes in the side panel. [user, message 3998]
2. With a few subagents the list stays as today; with more than a few, the active and the most recent subagents stay visible and the rest fold. [user, message 4002]

### Choices I made

- Three one-line rows are the target when the list folds, counting the working rows; every working subagent stays visible with no cap, and the most recent of the others fill the free slots. A fold appears only when it hides at least 2 rows, so 4 subagents or fewer always show all. Reason: the trigger takes the space of one row, so a fold that hides one row saves nothing; the user's "a few" sets the boundary, and the space saves from 5 subagents on.
- "Most recent" means the latest input or answer time, descending; a missing time counts as 0 and a tie goes to the higher id (as `byInput` does). Only `working` counts as active; a paused, failed or idle subagent fills a visible slot only by recency. Reason: it uses the times and states the conversation already has.
- The trigger comes after the visible rows and reads `Sub-agents · N`, where N is the number of hidden rows; opening shows the hidden rows below it. Reason: it matches the existing trigger look and the existing rule that N counts the rows a fold hides (the pinned chat's default-open fold).
- The open choice is stored in `ext.conversations.expanded` under the branch's conversation id. This reuses the closed-fold key, so a branch whose fold was opened in In flight starts with its Earlier child-card fold open when it concludes. Reason: both mean show all the branch's subagents; a new key duplicates the meaning.
- The task stays in milestone m-6 "Conversation improvements" and has no dependency. Reason: a sidebar conversation row change; the related tasks change behavior and do not block it.
- The task lands without a separate preview round: it changes behavior with its own selection and fold logic. A fast test proves the rows, and criterion 4 compares screenshots of the built sidebar with the approved mock.
- No document lands from this refinement branch: the four READMEs describe the changed behavior, so they change with the code.

### Acceptance criteria

1. When a conversation has more subagents than the visible rows, only the working subagents and enough of the most recently active other subagents to show 3 rows in total appear as one-line rows; the rest are hidden behind the trigger `Sub-agents · N`, where N is the number of hidden rows. A fold appears only when it hides at least 2 rows, so 4 subagents or fewer always show all with no trigger. Every working subagent shows with no cap; only `working` counts as active (a paused, failed or idle row fills a visible slot by recency only); a working grandchild counts as a working row and shows at its depth even when its parent is hidden. Check: one fast web test in `extensions/subagents/` renders the branch subagent list for five conversations and asserts the shown `data-child-conversation` rows and the trigger: (a) 5 subagents, 1 working and 4 done at different times, shows the working row and the 2 most recent done rows, hides the 2 oldest, and reads `Sub-agents · 2`; (b) 6 subagents, a working child, a working grandchild whose parent is the oldest done child, and 3 other done children, shows the 2 working rows and the newest done row, hides the grandchild's parent and the 2 older done rows, shows the grandchild at depth 1 (`padding-left:32px`), and reads `Sub-agents · 3`; (c) 4 working and 2 done shows all 4 working rows, hides the 2 done rows, and reads `Sub-agents · 2`; (d) 4 working and 1 done shows all 5 rows and no `Sub-agents ·` trigger; (e) 4 subagents shows all 4 rows and no trigger. It fails on the base revision, where the list shows every descendant with no trigger.
2. The trigger sits after the visible rows. Opening it shows the hidden one-line rows below the trigger, and records the conversation id in `ext.conversations.expanded`; a later render with that saved state keeps them shown. Closing removes the id and hides the rows again. `ext.conversations.subagentsHidden` is not used. Check: one fast web test in `extensions/subagents/` renders a conversation with 5 subagents (1 working and 4 done), asserts 3 rows show and the trigger reads `Sub-agents · 2`, and asserts the 2 hidden rows are absent; it opens the fold, asserts all 5 rows show, the trigger still reads `Sub-agents · 2`, and the conversation id is in `ext.conversations.expanded` while `ext.conversations.subagentsHidden` still holds its seeded value; it renders again with that state and asserts the 2 rows still show; it closes and asserts the 2 rows are gone and the id is removed. It fails on the base revision, where the branch list has no fold trigger.
3. The composed sidebar renders the In flight branch row with this list: for two open branches, one with 5 subagents (1 working and 4 done) and one with 2 done subagents, the first render before any fold opens shows, inside the In flight section and after the first branch row (`data-in-flight="<branch id>"`), its working row and 2 most recent done rows as one-line rows, then the trigger `aria-label="Sub-agents of conversation <branch id>"` reading `Sub-agents · 2`; its 2 oldest done rows are absent. Opening the trigger shows them below it. The second open branch shows both child rows and no trigger. Check: one fast web test in the composed sidebar suite in `extensions/sidebar/` renders the sidebar slot directly and asserts these elements and their order. It fails on the base revision, where the first branch row shows all 5 child rows and no trigger.
4. The look of the built sidebar matches the approved mock `../assets/ULT-215/subagents-mock.png`: under a branch with many subagents, the working and most recent one-line rows sit above the `Sub-agents · N` trigger, and the next branch follows on the same phone screen. Check: screenshots of the branch's built sidebar at desktop width and at 390 px width, with an open branch that has 5 subagents (1 working, 4 done) and a second branch after it, next to the approved mock; the three one-line rows, the `Sub-agents · 2` trigger and the next branch show as the mock shows them.
5. `extensions/subagents/README.md` states the branch mode of the fold: working rows always show, the most recent other rows fill up to 3 visible rows, a fold appears only when it hides at least 2 rows, the trigger reads `Sub-agents · N` with N the hidden rows, and the open state is kept in `ext.conversations.expanded`. `extensions/lineage/README.md` states that In flight branch rows show this list with the fold. Check: read the "Sidebar and points" section of `extensions/subagents/README.md` and the "UI" section of `extensions/lineage/README.md`; both state these facts, and `rg "every subagent|every descendant" extensions/subagents/README.md extensions/lineage/README.md` matches only the pinned default-open mode's sentence.
6. `extensions/sidebar/README.md` no longer says a pinned chat row shows its subagents open as an In flight branch row does, and still states the pinned fold's behavior (open on load, `Sub-agents · N` hides the rows, a second click shows them). `extensions/backlog/README.md` states that the landing-audit line shows while its audit runs with no setting hiding it, not that it always shows. Check: read the "Pinned chats" section of `extensions/sidebar/README.md` and the "The record on the task" section of `extensions/backlog/README.md`; the false sentences are gone and the remaining statements are true.
7. The ordinary chat fold, the pinned chat fold and the one-line row look stay as they are: an ordinary chat row still shows a closed `Sub-agents · 1` fold that reveals its child card when opened; a pinned chat row still shows its one-line rows under `Sub-agents · N` that hides them when closed; the one-line row still shows the `└` glyph, its state mark and word, the `mx-2 flex h-6` line, and the depth padding 20 px at depth 0 and 32 px at depth 1. Check: the existing fast composed sidebar tests for the ordinary chat fold and the pinned chat fold assert these and pass unchanged, on the base revision and after the change; the existing fast one-line row test, retargeted to the new list, asserts the row's glyph, state mark, line classes and depth padding and passes after the change.
8. The always-open In flight list `SubagentLines` is gone: the In flight branch row uses the new fold mode and nothing imports `SubagentLines`. Check: `rg SubagentLines extensions docs` returns nothing.
9. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review (`refinement-review`) of Draft 1 returned 1 blocker, 4 findings for the user and 8 minor findings; no finding added scope and no criterion needs a post-landing check. Findings and results:

- Blocker: criterion 1's fixture contradicted its own rule (a working grandchild inside the 5-subagent fixture), and its "4 or more working has no trigger" sentence was false. Fixed: criterion 1 now uses five separate fixtures and the rule that a fold appears only when it hides at least 2 rows.
- State key (finding for the user): reused `ext.conversations.expanded` and accepted that a branch fold opened in In flight starts with its Earlier child-card fold open when the branch concludes; reason: both mean show all the branch's subagents, and a new key duplicates the meaning. Stated in Choices; criterion 2 asserts `ext.conversations.subagentsHidden` stays unchanged.
- Look proof (finding for the user): Fixed; criterion 4 compares desktop-width and 390 px screenshots of the built sidebar with the approved mock. The task lands without a separate preview round because it changes behavior with its own selection and fold logic.
- `extensions/sidebar/README.md` says a pinned row shows its subagents open "as an In flight branch row does", which becomes false: Fixed; the file is in Files and criterion 6 checks it.
- `extensions/backlog/README.md` says the landing-audit line "always shows": narrowed to while its audit runs (a working row always shows; a finished audit line can fold). Fixed; the file is in Files and criterion 6 checks it.
- The one-line row look and the removal of `SubagentLines` had no check: Fixed; criterion 7 retargets the existing one-line row test to the new list and asserts the row's glyph, classes and depth padding; criterion 8 requires `rg SubagentLines extensions docs` to return nothing.
- Criterion 3 was larger than needed and needed a second open branch: Fixed; criterion 3 proves placement and wiring with two open branches.
- The open state's count and the trigger's N were unstated: Fixed; criterion 2 asserts `Sub-agents · 2` while the fold is open too.
- Recency ties and missing times were unstated: Fixed in Choices (`max(inputAt, answerAt)` descending, missing time 0, ties to the higher id).
- "Active" was undefined: Fixed; only `working` is active, and paused, failed and idle rows fold by recency (criterion 1).
- A hidden parent could leave a visible grandchild: Fixed; criterion 1 fixture (b) asserts the grandchild at depth 1 with its parent absent.
- A fold that hides one row saved no space: Fixed; a fold appears only when it hides at least 2 rows (Choices), so the space saves from 5 subagents on.
- The documentation check could be a search: Fixed; criterion 5 adds `rg "every subagent|every descendant"` and expects only the pinned default-open sentence.

The three review questions, answered by the review and confirmed here:
- Would each check tell the approved behavior apart from its absence? Yes: criteria 1, 2 and 3 fail on the base revision, where every descendant always shows with no trigger; criterion 4 observes the look; criteria 5 and 6 are document reads; criterion 7 holds behavior that passes on the base revision and after the change; criterion 8 is a search.
- Can the branch obtain the evidence before submission? Yes: fast web tests without a server, document reads, a search, and two screenshots of the built sidebar (a worktree server or a composed-sidebar render with the app stylesheet). No post-landing check.
- Is each test a fast test at the smallest boundary? Yes: criteria 1 and 2 at the subagents list boundary, criterion 3 at the composed sidebar, criterion 7 in the existing composed and row tests.

Final criteria check: 9 criteria, one requirement each; criteria 1, 2 and 3 are fast tests that fail before and pass after; criterion 4 is a screenshot observation; criteria 5 and 6 are document observations; criterion 7 is a regression check (the composed folds pass on the base revision and after; the retargeted row test asserts the base values after the change); criterion 8 is a search; criterion 9 is the standard review criterion. No criterion mixes evidence types or includes a post-landing check.

Documentation check: the documents this change makes false are `extensions/sidebar/README.md` (pinned row "as an In flight branch row does") and `extensions/backlog/README.md` ("The line always shows"), beside `extensions/subagents/README.md` and `extensions/lineage/README.md`. All are in Files and criteria 5 and 6; only the implementation makes them true, so no document lands from this refinement branch. `docs/architecture/core-and-extensions.md` still names `subagents` as the fold owner and `lineage` as the In flight owner; no design decision changes and no settings key changes. No follow-up task.

Approved by the user on 2026-12-30 in #404207, from the approval card with option "Approve and request implementation" and draft label Draft 2 (unapproved), #404207. Approved visual: `subagents-mock.png`. The approved plan and criteria are the task fields, not this note.

Rejected: the existing closed fold with child cards and no visible lines (option a of the second question): the user chose to keep the active and most recent subagents visible and fold the rest.
Rejected: a closed fold whose open list is the one-line rows with all subagents hidden at start (option b): the user wanted the working and most recent subagents visible.
Rejected: a separate preview round: the task changes behavior with its own selection and fold logic; criterion 4 compares screenshots with the approved mock.
Rejected: a new UI state key for the branch fold's open choice: the plan reuses `ext.conversations.expanded` and accepts the Earlier-fold carry-over.
Rejected: a fold that hides only one row: a fold appears only when it hides at least 2 rows.

Refinement review for Draft 2 (independent, `refinement-review`; Draft 1 reviewed, findings resolved in Draft 2): one blocker fixed (criterion 1's fixture contradicted its rule; criterion 1 now has five consistent fixtures and the rule that a fold appears only when it hides at least 2 rows); four user findings resolved (state key reuse stated in Choices and checked in criterion 2; screenshot criterion 4 added; `extensions/sidebar/README.md` and `extensions/backlog/README.md` added to Files and checked in criterion 6); eight minor findings fixed in criteria 1, 2, 3, 5, 7 and 8 and in Choices. No blocker remains and no criterion needs a post-landing check. Full draft and review report remain in the Draft 2 note.

Implementation evidence at tip f4c295c1b (base fbc881ece):

- Criterion 1 (visible rows and fold threshold): `extensions/subagents/test/web/fold.test.ts` > "shows working rows and the newest other rows up to 3, folding 2 or more hidden rows" covers fixtures (a)-(e). At base fbc881ece it failed: fixture (a) rendered [] instead of [2,3,4] (and no trigger); at tip it passes all five: (a) [2,3,4] + `Sub-agents · 2`, (b) [11,13,14] + `Sub-agents · 3` with grandchild depth 1 `padding-left:32px` and hidden parent 12, (c) [21,22,23,24] + `Sub-agents · 2`, (d) [31,32,33,34,35] no trigger, (e) [41,42,43,44] no trigger. The same file's "uses the latest input or answer time and breaks a recency tie by the higher id" covers max(inputAt, answerAt) and the higher-id tie; it failed at base ([] instead of [51,52,54]) and passes at tip. "starts a branch fold closed with an empty expanded-state default" also failed at base ([] instead of [61,62,63]) and passes at tip (opens to [60]).
- Criterion 2 (trigger after rows, open state in expanded): `extensions/subagents/test/web/fold.test.ts` > "folds after the visible branch rows and keeps the open choice in the expanded state" failed at base ([] instead of [2,3,4]) and passes at tip. With 5 subagents (1 working, 4 done) it asserts [2,3,4] and `Sub-agents · 2` with 5/6 absent, opens to [2,3,4,5,6] while the trigger still reads `Sub-agents · 2`, sets `ext.conversations.expanded` to [9,1] while leaving seeded `ext.conversations.subagentsHidden` at [9], renders again with 5/6 present, then closes to [2,3,4] with expanded [9] and hidden [9]. The full run command is recorded in the commit message.
- Criterion 3 (composed sidebar order and wiring): `extensions/sidebar/test/web/composed.test.ts` > "shows an In flight branch row with its visible subagent rows, fold trigger and next branch" failed at base (`trigger` was -1 after child 703; base showed all five rows with no trigger) and passes at tip. For two open branches it asserts branch 70's rows 701,702,703 then its trigger `aria-label="Sub-agents of conversation 70"` reading `Sub-agents · 2`, 704/705 absent, branch 71 followed by rows 711,712 and no trigger; opening the trigger sets `ext.conversations.expanded` to [70] and renders 704 then 705 below it.
- Criterion 4 (look vs approved mock `../assets/ULT-215/subagents-mock.png`): screenshots of the built composed sidebar at 1280x800 and 390x844, made from the branch components with the app stylesheet and no console errors: ![Built sidebar desktop](../assets/ULT-215/built-sidebar-desktop.png) ![Built sidebar phone](../assets/ULT-215/built-sidebar-phone.png). The fixture is an open branch with 5 subagents (1 working, 4 done) and a second open branch after it. At both widths the three one-line rows (working `Refine git-status-chip`, done `Refine bash-card-crash`, done `Refine direct-file-serving`) sit above the `Sub-agents · 2` trigger, the trigger sits above the next branch, and the next branch is visible on the same 390x844 phone screen as in the mock. Screenshot files are attached as `built-sidebar-desktop.png` and `built-sidebar-phone.png`.
- Criterion 5 (docs): `extensions/subagents/README.md` "Sidebar and points" now states branch mode shows all working subagents, fills the remaining visible rows up to 3 with the most recent other subagents, shows a fold only when it hides at least 2 rows, reads `Sub-agents · N` with N hidden rows, sits after the visible rows, opens hidden rows below it, and keeps the open state in `ext.conversations.expanded`; `extensions/lineage/README.md` "UI" states In flight branch rows show that subagent list and fold. `rg -n "every subagent|every descendant" extensions/subagents/README.md extensions/lineage/README.md` returns only `extensions/subagents/README.md:213` (the default-open mode sentence).
- Criterion 6 (corrected README facts): `extensions/sidebar/README.md` "Pinned chats" no longer says a pinned row shows its subagents open as an In flight row does, and states its fold starts open on page load, `Sub-agents · N` hides the rows, and a second click shows them. `extensions/backlog/README.md` "The record on the task" states "The line shows while its audit runs: no setting hides it (ULT-71)".
- Criterion 7 (existing folds and row look): the existing `extensions/sidebar/test/web/composed.test.ts` ordinary-chat fold test and pinned-chat fold test pass unchanged at base fbc881ece and at tip f4c295c1b; the default-open fold test in `extensions/subagents/test/web/fold.test.ts` and the other existing tests also pass unchanged. The existing one-line row test in `extensions/subagents/test/web/rows.test.ts` is retargeted to `SubagentFold` with `branch` and asserts the `└` glyph, state mark and word, `mx-2 flex h-6` classes, model/activity/title, and depth padding 20 px and 32 px; it passes at tip.
- Criterion 8 (removed SubagentLines): `rg -n "SubagentLines" extensions docs` returns no matches.
- Criterion 9 (review): pending review section below.

Checks at tip: `pnpm test --run extensions/subagents/test/web extensions/sidebar/test/web extensions/lineage/test/web` -> 20 files, 117 tests passed. `pnpm exec vp check --no-fmt` and `pnpm exec vp fmt --check` on the changed TS/TSX files passed. Mutation after `pnpm test:mutation:ranges fbc881ece HEAD` with `--force` on the changed ranges and six covering test files: 70 recorded mutants, 67 Killed, 3 Ignored static, 0 Survived, 0 NoCoverage, 0 Timeout, 0 errors; ignored static tests are named in the commit message. Scope: no drift; `extensions/sidebar/pinned.tsx` has no diff from base, and the only sidebar files are its README and the composed test.

Review, #408236, range fbc881ecebfeeec393c1d1172adb811dc0d77138..f4c295c1b6ea85253be8568c0523abf2a5ed14d2: NEEDS CHANGES
- [P2] Criterion 9 Review section missing, backlog task ULT-215 notes: fixed in the task notes by this section; the reviewer confirmed the code, tests and docs meet criteria 1-8 and the only blocker was this recorded-process gap.
- [P3] SubagentLine no longer reads the conversation-1 log; rows.tsx:542, rows.tsx:545: no change; the helper passes the empty log for kind 'subagent' where conversationState never reads the log, and the report records this as the N1 divergence. It also removes one per-row log subscription.
- [P3] Uncommitted vite.config.ts working-tree change, vite.config.ts: reported by reviewer: no change; this branch worktree has no diff or untracked change for vite.config.ts (`git diff -- vite.config.ts` and `git diff fbc881ece HEAD -- vite.config.ts` are empty). Nothing outside the 12 task files is touched.
- [P3] Visible rows keep tree order, rows.tsx:111: no change; the task did not require recency reordering and Draft 1's choice recorded that visible rows keep their current order.
Decisions: none. Scope: all 12 changed files are inside the task's Files areas (subagents, lineage, sidebar README plus composed test, backlog README); no unapproved decisions.

Review follow-up, #408236, range fbc881ecebfeeec393c1d1172adb811dc0d77138..f4c295c1b6ea85253be8568c0523abf2a5ed14d2: APPROVED
- B1 fixed in task notes: the Review section above covers the same submitted tip, and the re-review confirmed no blocking findings; no P0-P2 finding remains.
- The reviewer noted the earlier stale line "Criterion 9 (review): pending review section below" and asked for the final verdict line. The Review section and this follow-up cover criterion 9; the code, tests and tip f4c295c1b6ea85253be8568c0523abf2a5ed14d2 are unchanged since the first review.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-30T15:46:36Z

---

Landing audit #408381 checked f4c295c: passed.
- Criterion 1: met. The new `fold.test.ts` test renders fixtures (a) to (e) and asserts the shown rows, depths and triggers. The commit message records that it failed on base fbc881ece and passes at the tip.
- Criterion 2: met. The new `fold.test.ts` test asserts the 3 closed rows, `Sub-agents · 2`, the open rows below the trigger, the id in `ext.conversations.expanded`, the unchanged `subagentsHidden`, the second render and the close. The commit message records the base failure and the tip pass.
- Criterion 3: met. The new `composed.test.ts` test renders the sidebar slot for branches 70 and 71 and asserts the row order, the trigger label and text, the absent rows, and the open rows below the trigger. The commit message records the base failure and the tip pass.
- Criterion 4: met. The task notes hold image links to `built-sidebar-desktop.png` and `built-sidebar-phone.png` in `assets/ULT-215/`. The images show the three one-line rows above the `Sub-agents · 2` trigger, with the next branch visible on the phone screenshot.
- Criterion 5: met. The README diff states the branch mode facts in `extensions/subagents/README.md` and the list with its fold in `extensions/lineage/README.md`. The search matches only the default-open sentence at `extensions/subagents/README.md:213`.
- Criterion 6: met. `extensions/sidebar/README.md` no longer compares the pinned fold with In flight and still states the pinned fold behavior. `extensions/backlog/README.md` now says the line shows while its audit runs, with no setting hiding it.
- Criterion 7: met. The diff of `composed.test.ts` only adds a new test, so the ordinary-chat and pinned-chat fold tests are unchanged. `rows.test.ts` retargets the one-line row test to `SubagentFold` with `branch` and keeps the glyph, state, class and padding assertions. The commit message records the base and tip runs.
- Criterion 8: met. `rg SubagentLines extensions docs` returns no match, and `extensions/lineage/sidebar.tsx` renders `SubagentFold` with `branch`.
- Criterion 9: met. The `Review, #408236` section covers `fbc881ece..f4c295c1b`, the submitted tip. Its P2 finding has a fixed result in the task notes, the P3 findings need no result, and the `Review follow-up, #408236` over the same range is APPROVED.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 5d401529e4a2433d7922457178799bae249420dc on ulti-agent-main (#24069), 2 commits.

The In flight branch row now uses a branch mode of the subagents fold: working rows and the most recent other rows show up to 3 one-line rows, and a `Sub-agents · N` trigger folds the rest with its open state in `ext.conversations.expanded`. SubagentLines is removed, and four READMEs state the new mode and the corrected sidebar and backlog facts. Fast tests prove criteria 1, 2, 3 and 7 and failed on the base revision before the change; the task notes hold the desktop and phone screenshots for criterion 4; the docs and the removal check match criteria 5, 6 and 8; and the review record covers the tip with no open P0 to P2 finding. The screenshot comparison rests on the notes and the images, not on a rerun of the tests in this audit.
<!-- SECTION:FINAL_SUMMARY:END -->
