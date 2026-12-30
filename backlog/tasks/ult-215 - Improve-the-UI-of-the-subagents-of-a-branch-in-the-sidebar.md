---
id: ULT-215
title: Improve the UI of the subagents of a branch in the sidebar
status: To refine
assignee: []
created_date: '2026-12-30T14:17:24Z'
updated_date: '2026-12-30T15:20:48Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
