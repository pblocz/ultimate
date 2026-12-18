---
id: ULT-161
title: Make a refinement approval quick to check at a glance
status: Done
assignee: []
created_date: '2026-12-18T01:48:17Z'
updated_date: '2026-12-18T12:17:29Z'
labels:
  - ledger
  - skills
milestone: m-0
dependencies: []
type: enhancement
ordinal: 195000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I have noticed that the refinement now is super verbose when you need to review it, which I mean might be fine for the task itself since we want all the details but it makes it super hard to check like what's happening, is all correct, are all decisions correct? In the end there is just a couple of points that I want to check and is is the problem statement correct, is the approach that we that has been decided correct, which decisions have been made and which files and tests are going to be made for this. I mean common problems have been over applying end-to-end tests when fast tests should be prioritized for a lot of these tests or deciding to move things into a different layer when it should be or have a coupling that shouldn't be there. So all these things are things that I normally want to check, but yeah. I could do with just a small check at like a small TLDR or a small check."

## Problem

The approval message of a refinement shows the whole draft and the Refinement review report. The user cannot quickly check the problem statement, the approach, the decisions, the files and the tests. The user also wants to see at a glance the common problems: an e2e test where a fast test can prove the criterion, a behavior moved into a different layer, and a coupling that should not exist.

## Investigation

- Step 7 of the `refine-task` skill tells the branch to show the whole draft from the template, with its visuals and the Refinement review report, before the approval card.
- The approval message for ULT-155 (Discover extensions in subfolders), conversation #287886, had 15,028 characters: 12 acceptance criteria with their checks, 3 decisions, 5 lines in Choices I made, 8 file entries, and 11 findings in the review report.
- Earlier approval messages, from ULT-17, ULT-95.3 and ULT-95.16, had 4,000 to 10,500 characters.
- The `refine-task` template says the user reads Problem, Approach and Scope in two minutes. The detailed check of each criterion stays in the task for the implementer.
- The `refinement-review` agent checks that a check is the smallest boundary that can prove the criterion: an e2e test is acceptable only next to a fast test of the same logic, with a reason. The agent does not report a layer move or a new dependency edge between modules as its own finding.

Source conversation: #296055.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The branch saves the complete unapproved draft and refinement review before the summary or card. Check: inspect the skill and ledger instructions for the required draft note, including the plan, criteria, and visual references when applicable. If the note is absent after a failed write, the instructions withhold the summary and card.
- [x] #2 The conversation shows a fuller summary immediately above a short approval card. Check: inspect the approval step for a complete problem statement, a useful overview of the approach, important decisions, file areas, and scope limits. It directs the branch to keep detailed criteria and review findings in Notes.
- [x] #3 The summary makes changes to layer ownership and dependencies visible. Check: inspect the instructions for what stays with its owner, the current and proposed owner for any move, and the direction and reason for each new dependency. If there are no changes of those kinds, the summary says so.
- [x] #4 The summary distinguishes fast tests from end-to-end tests. Check: inspect the summary instructions for what the fast tests prove and for the purpose and justification of each end-to-end test, with the fast coverage that accompanies it. The summary states if no end-to-end test is planned.
- [x] #5 When a visual helps the user review the problem, approach, or scope, the summary presents it near the text it explains. Check: inspect the summary step for its reference to the existing visual guide, its rule for displaying or pointing to the useful visual, and its guidance for links to supporting material.
- [x] #6 The approval card stays short and identifies what the user can approve. Check: inspect the approval step for the task ID, intended result, exact draft label and Notes location, and the same four approval choices.
- [x] #7 Each card refers to the latest draft it asks the user to approve. Check: inspect the Change and approval instructions. They require a new version before a new ask and name the chosen version in the approval record. Draft notes do not change the task's approved plan, criteria, or status.
- [x] #8 The refinement reviewer checks for misplaced ownership and unjustified or prohibited dependencies. Check: inspect the agent instructions for both checks against the project's design documents, with design conflicts in the existing category for the user's decision.
- [x] #9 The README explains how to review and identify a draft. Check: inspect it for the order and location of the full draft, summary, and card, why Notes keeps the draft before approval, how the record distinguishes drafts from approved scope, how the summary uses helpful visuals, and what the refinement reviewer checks.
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

The current approval message shows the full refinement draft and review before the approval card. The user needs the full detail to be available, but cannot quickly check the problem, approach, decisions, files, and tests in a long message. It is hard to spot a behavior moved to the wrong layer, an unnecessary dependency, or an end-to-end test that a fast test can replace.

### Outcome

Before approval, the task holds the full draft and review in Notes. The conversation shows a fuller summary, then a short approval card.

### Approach

Use the Backlog skill and the existing approval card. First save the full draft with an unapproved heading that identifies the version. Then post the summary. Give the full problem and a useful overview of the approach, decisions that affect the result, file scope, layer ownership, new dependencies, and tests. Use the level of detail in sample B for ULT-155 in conversation #296970. Keep the full criteria and review findings in Notes. Use enough detail to check the proposal without a fixed word count.

Use the existing visual guide. Put a useful diagram or mock next to the part of the summary it explains. If an image cannot appear inline, identify it there and use the existing way to deliver or link to it. Link to longer supporting material if it helps the user understand the proposal. Do not require a visual for a simple proposal that needs none.

```mermaid
flowchart LR
  N[Full draft and review in Backlog Notes] -->|Save first| S[Summary with useful visuals]
  S -->|Show next| C[Short approval card]
  C -->|If approved| P[Approved plan and criteria]
```

The card names the task, its intended result, and the exact draft in Notes. If the user asks for a change, save another draft before the next summary and card. If the draft is not available, withhold both. Only approval writes the final plan and criteria. Earlier drafts do not establish approved scope.

Keep the refinement policy in Backlog, which owns the task record. The refinement reviewer checks ownership and dependency direction against the project's design documents. The check adds no runtime dependency and does not change the project's testing policy.

### Scope

**Size:** Small change to four Markdown files in the source repository that holds the ledger.

**Files:**
- `extensions/backlog/skills/refine-task/SKILL.md`: Draft, summary, and card instructions.
- `extensions/backlog/skills/refine-task/references/ledger-write.md`: Draft note and approval record.
- `extensions/backlog/agents/refinement-review.md`: Ownership and dependency checks.
- `extensions/backlog/README.md`: Explain the new approval flow and review checks.

**Non-goals:** Do not change application code, the approval card layout, the Backlog board or its labels, the approval choices, ledger fields, or audit and test policy. Do not create a separate draft task or copy the full draft into the approval message.

**Related task:** ULT-160, Define the levels of work items and use them in refinement, can proceed in either order. No change to the Backlog extension milestone, dependencies, or follow-up tasks.

### Decisions

1. Put the full unapproved draft and review in the existing task's Notes before the summary and approval card. [user]
2. Post a fuller summary immediately above a short approval card. [user]
3. Mark the draft in Notes. Do not put a Draft marker on the board. [user]
4. Keep useful visuals and supporting material available in the summary. [user]

### Choices I made

- Give each draft a unique label that the card and approval record can cite. Keep the approved plan and criteria fields as the record of approved work.
- Keep images previously shown in the conversation there until approval. Refer to them in the draft. Keep inline diagrams in the draft and the existing rule for attaching approved images.
- Use the existing review finding types. Report a design conflict as a gap that the user resolves.

### Verification before submission

Inspect the changed Markdown for the acceptance criteria. As an additional check of the wording, use `skill-creator` to compare the current and revised instructions with the same model and inputs. Use a recent long approval such as ULT-155 and a draft with a useful diagram or mock, such as ULT-74. Run the two versions for each case in parallel. Note whether each response describes the required order, gives enough detail to check the proposal, and shows or points to the useful visual next to what it explains. Record what the model said separately from what the branch actually did. Do not write to the live ledger, ask the user for test approval, or commit evaluation fixtures.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #296970

User decision: Keep the full draft and refinement review in the Backlog task notes before approval. Show only the short summary in the approval card. The user chose task notes instead of keeping the full draft and review in the refinement conversation (question 2897).

Refinement in progress, #296970

Draft clarification: The new draft note does not add a second place for approved scope. Only approval writes the plan and acceptance criteria fields. A new ask after a Change answer identifies a new draft note so readers can tell which version applies.

Documentation proposal: Update `extensions/backlog/README.md` in implementation. Document why the short card points to the full draft and review in Notes, and explain the refinement reviewer's check of module ownership and new dependencies. The README describes the shipped workflow, so this cannot land before the workflow change.

Draft fix (visuals): Keep inline diagrams in the draft note. If a visual was already shown in the conversation, point to it from the note. Keep the existing approval-time rule for attaching approved images to the task.

Refinement in progress, #296970

Refinement review #298243, evidence for card and README: Fixed. Check the named passages in the changed Markdown before submission. A sample approval is useful as an optional example, not a deterministic test of model output. The card criterion now names all the sections and does not imply that the layer or test lines are absent.

Refinement review #298243, evidence for owner and dependency checks: Fixed. The criterion is about explicit instructions in the reviewer definition. Inspect those instructions, rather than treating one model answer as proof. The current instruction to check the design can already cause a reviewer to find both problems. Keep the existing fast test of the four finding types as regression evidence only. Record the inspection in the task notes before submission. No check requires a landing.

Refinement in progress, #296970

Refinement review #298243, old drafts in task Notes: Fixed. Label every snapshot unapproved. The approval note identifies the approved snapshot. Only the approved plan and criteria fields and actual approved changes in task notes apply to implementation. A draft is not an approval, a scope change, or a waiver. The README and ledger instructions will explain this. This preserves the existing landing-audit rule that an exception must be an actual user decision or an approved scope change. No audit change.

Refinement review #298243, visuals in draft Notes: Fixed without a scope change. `references/visuals.md` already permits an image link in a draft and keeps task attachments until after approval. Keep previously shown images in the conversation before approval, with a reference from the draft note. Include inline diagrams where applicable. Do not attach an image before approval or add an attachment flow.

Refinement in progress, #296970

Refinement review #298243, remaining findings: Fixed. Put ownership and dependency details in Approach, without a new template field. Put the review findings under existing Gaps, refer to the project's design documents, and raise design conflicts to the user. Name the draft label and task in the card and record that label on approval. Reuse the existing failed-write procedure and withhold the card until the draft is available. Keep the no-user path, for which there is no card. Remove the required trial runs and fixture. State the length target only in the card rule. Inspection covers the changes before submission.

Relationship check: ULT-160 “Define the levels of work items and use them in refinement” also touches the refinement skill. It does not require this change first, and this change does not require it. Keep the Backlog extension milestone. No parent, dependencies, dependents, follow-up tasks, or milestone change.

Refinement in progress, #296970

User feedback on approval question 2903: The example summary was too short to show that the branch understood the task or selected the right approach. Keep the full draft in Backlog. Show the full problem, a useful summary of the approach, and the important decisions in enough detail to check. Make the draft clearly identifiable. The user suggested a Backlog label or other marker as possibilities, not as an approved design. If the summary does not fit the approval card well, consider a separate summary and a short card. Before settling the format, the user asked for a subagent on the default model to apply the proposed instructions to a recent long draft. The approval question was not answered.

Refinement in progress, #296970

User decision (question 2908): Show the fuller summary in the conversation immediately above a short approval card. This replaces the earlier choice to put the summary in the card. The full draft and review are available in Backlog Notes before both the summary and the card. The user asked to confirm the order. The card links to the same task and identifies the draft, so an Inbox reader can still find it. The default-model trial (#298938, openai-codex/gpt-6.2-sol) used the 15,028-character ULT-155 approval (#287886, entry 293181) and compared both formats.

Refinement in progress, #296970

User decision (question 2912): Mark the draft in Notes on the existing task. Do not add a Backlog board label or a board marker.

Draft fix after the format decision: Save the full draft and review first. Show the complete problem, a useful overview of the approach, the important decisions, the file scope, the layer and dependency changes, and the test plan in a separate summary. Follow it with a short card that names the task, the intended result, and the exact draft. The approved detail level is illustrated by sample B in #296970. The same four files and review dispositions still apply. No new storage, status, user interface change, or independent review is necessary.

Refinement in progress, #296970

## Draft 1 (unapproved), #296970

This is a draft for review. It does not approve the task or change its implementation scope.

### Problem

The current approval message shows the full refinement draft and review before the approval card. The user needs the full detail to be available, but cannot quickly check the problem, approach, decisions, files, and tests in a long message. It is hard to spot a behavior moved to the wrong layer, an unnecessary dependency, or an end-to-end test that a fast test can replace.

### Outcome

Before approval, the task holds the full draft and review in Notes. The conversation shows a fuller summary, then a short approval card.

### Approach

Use the Backlog skill and the existing approval card. First save the full draft with an unapproved heading that identifies the version. Then post the summary. Give the full problem and a useful overview of the approach, decisions that affect the result, file scope, layer ownership, new dependencies, and tests. Use the level of detail in sample B for ULT-155 in conversation #296970. Do not set a fixed word count or copy all criteria and review findings.

The card names the task, its intended result, and the exact draft in Notes. If the user asks for a change, save another draft before the next summary and card. If the draft is not available, withhold both. Only approval writes the final plan and criteria. Earlier drafts do not establish approved scope.

Keep the refinement policy in Backlog, which owns the task record. The refinement reviewer checks ownership and dependency direction against the project's design documents. The check adds no runtime dependency and does not change the project's testing policy.

### Scope

**Size:** Small change to four Markdown files in the source repository that holds the ledger.

**Files:**
- `extensions/backlog/skills/refine-task/SKILL.md`: Draft, summary, and card instructions.
- `extensions/backlog/skills/refine-task/references/ledger-write.md`: Draft note and approval record.
- `extensions/backlog/agents/refinement-review.md`: Ownership and dependency checks.
- `extensions/backlog/README.md`: Explain the new approval flow and review checks.

**Non-goals:** Do not change application code, the approval card layout, the Backlog board or its labels, the approval choices, ledger fields, or audit and test policy. Do not create a separate draft task or copy the full draft into the approval message.

**Related task:** ULT-160, Define the levels of work items and use them in refinement, can proceed in either order. No change to the Backlog extension milestone, dependencies, or follow-up tasks.

### Decisions

1. Put the full unapproved draft and review in the existing task's Notes before the summary and approval card. [user]
2. Post a fuller summary immediately above a short approval card. [user]
3. Mark the draft in Notes. Do not put a Draft marker on the board. [user]

### Choices I made

- Give each draft a unique label that the card and approval record can cite. Keep the approved plan and criteria fields as the record of approved work.
- Keep images previously shown in the conversation there until approval. Refer to them in the draft. Keep inline diagrams in the draft and the existing rule for attaching approved images.
- Use the existing review finding types. Report a design conflict as a gap that the user resolves.

### Acceptance criteria (draft)

1. The branch saves the complete unapproved draft and refinement review before the summary or card. Check: inspect the skill and ledger instructions for the required draft note, including the plan, criteria, and visual references when applicable. If the note is absent after a failed write, the instructions withhold the summary and card.
2. The conversation shows a fuller summary immediately above a short approval card. Check: inspect the approval step for a complete problem statement, a useful overview of the approach, important decisions, file areas, and scope limits. It directs the branch to keep detailed criteria and review findings in Notes.
3. The summary makes changes to layer ownership and dependencies visible. Check: inspect the instructions for what stays with its owner, the current and proposed owner for any move, and the direction and reason for each new dependency. If there are no changes of those kinds, the summary says so.
4. The summary distinguishes fast tests from end-to-end tests. Check: inspect the summary instructions for what the fast tests prove and for the purpose and justification of each end-to-end test, with the fast coverage that accompanies it. The summary states if no end-to-end test is planned.
5. The approval card stays short and identifies what the user can approve. Check: inspect the approval step for the task ID, intended result, exact draft label and Notes location, and the same four approval choices.
6. Each card refers to the latest draft it asks the user to approve. Check: inspect the Change and approval instructions. They require a new version before a new ask and name the chosen version in the approval record. Draft notes do not change the task's approved plan, criteria, or status.
7. The refinement reviewer checks for misplaced ownership and unjustified or prohibited dependencies. Check: inspect the agent instructions for both checks against the project's design documents, with design conflicts in the existing category for the user's decision.
8. The README explains how to review and identify a draft. Check: inspect it for the order and location of the full draft, summary, and card, why Notes keeps the draft before approval, how the record distinguishes drafts from approved scope, and what the refinement reviewer checks.

### Refinement review

- Evidence: Fixed. Inspect the changed Markdown for named requirements. The existing fast test of the review categories checks preserved behavior only. The default-model trial on ULT-155 tested the proposed text and detail level, not the runtime. All acceptance checks can run before submission.
- Draft history and visuals: Fixed. Each snapshot is clearly unapproved. The approval note names the chosen snapshot. Keep the existing image attachment timing and point to visuals shown in the conversation. The README and ledger instructions explain the distinction between draft notes and approved scope. No audit change.
- Ownership, findings, and navigation: Fixed. The Approach names ownership and dependencies. The reviewer uses the existing Gaps category and the project design documents. The card identifies the task and draft. If the draft note is not available, the skill uses the existing failed-write procedure. The path without a user to approve stays unchanged.
- Excess detail: Fixed. No mandatory model trials, fixture, or fixed word count. No unresolved findings.

Refinement in progress, #296970

User direction after approval question 2917: Read `skill-creator` and reconsider the task. Preserve visuals and useful supporting material so the user can understand the outcome without first reading the full draft. The approval question was not answered.

Source check: The earlier investigation in #17425, entry 18058, applied Andrej Karpathy's post on diagrams and other explainers to task review. ULT-83 “Restructure the refine-task skill: scope first, ask only what changes the build” records the user's decision to keep each useful visual beside what it explains. `references/visuals.md` already guides the choice of a diagram, mock, or other visual. Reuse that rule in the summary: show the key visual beside the relevant text when it helps the user review. Link to longer supporting material when it helps. Keep the full draft and visual references in Notes. No new visual format, board control, or file area.

Skill-creator review: Keep the order of the draft write, summary, and card explicit. Leave the choice of the right visual and the length of the summary flexible. Reuse the visual and ledger references instead of copying their rules into the skill. Add a small paired evaluation of the revised and current texts on realistic inputs during implementation. This checks actual model responses separately from direct inspection of the instructions. No test helper, script, trigger change, or runtime code is needed.

Refinement in progress, #296970

Follow-up refinement review #299346 found no unresolved issue. Visual check: inspect the new summary step, not the existing discussion rule. Use an inline diagram when suitable. For an image that the summary cannot show inline, name it next to the explanation and use the existing image delivery or link. The card text remains short. No change to the visual guide.

Evidence check: the read-only comparison can show what the model writes and the order it states. It cannot prove that the branch actually saved a note. Check the save requirement in the instructions. The paired sample is additional verification from `skill-creator`, not a deterministic test or a new landing requirement. It replaces the earlier idea of several approval rehearsals and requires no committed fixture.

Refinement in progress, #296970

## Draft 2 (unapproved), #296970

This draft replaces Draft 1 for review. It does not approve the task or change its implementation scope.

### Problem

The current approval message shows the full refinement draft and review before the approval card. The user needs the full detail to be available, but cannot quickly check the problem, approach, decisions, files, and tests in a long message. It is hard to spot a behavior moved to the wrong layer, an unnecessary dependency, or an end-to-end test that a fast test can replace.

### Outcome

Before approval, the task holds the full draft and review in Notes. The conversation shows a fuller summary, then a short approval card.

### Approach

Use the Backlog skill and the existing approval card. First save the full draft with an unapproved heading that identifies the version. Then post the summary. Give the full problem and a useful overview of the approach, decisions that affect the result, file scope, layer ownership, new dependencies, and tests. Use the level of detail in sample B for ULT-155 in conversation #296970. Keep the full criteria and review findings in Notes. Use enough detail to check the proposal without a fixed word count.

Use the existing visual guide. Put a useful diagram or mock next to the part of the summary it explains. If an image cannot appear inline, identify it there and use the existing way to deliver or link to it. Link to longer supporting material if it helps the user understand the proposal. Do not require a visual for a simple proposal that needs none.

```mermaid
flowchart LR
  N[Full draft and review in Backlog Notes] -->|Save first| S[Summary with useful visuals]
  S -->|Show next| C[Short approval card]
  C -->|If approved| P[Approved plan and criteria]
```

The card names the task, its intended result, and the exact draft in Notes. If the user asks for a change, save another draft before the next summary and card. If the draft is not available, withhold both. Only approval writes the final plan and criteria. Earlier drafts do not establish approved scope.

Keep the refinement policy in Backlog, which owns the task record. The refinement reviewer checks ownership and dependency direction against the project's design documents. The check adds no runtime dependency and does not change the project's testing policy.

### Scope

**Size:** Small change to four Markdown files in the source repository that holds the ledger.

**Files:**
- `extensions/backlog/skills/refine-task/SKILL.md`: Draft, summary, and card instructions.
- `extensions/backlog/skills/refine-task/references/ledger-write.md`: Draft note and approval record.
- `extensions/backlog/agents/refinement-review.md`: Ownership and dependency checks.
- `extensions/backlog/README.md`: Explain the new approval flow and review checks.

**Non-goals:** Do not change application code, the approval card layout, the Backlog board or its labels, the approval choices, ledger fields, or audit and test policy. Do not create a separate draft task or copy the full draft into the approval message.

**Related task:** ULT-160, Define the levels of work items and use them in refinement, can proceed in either order. No change to the Backlog extension milestone, dependencies, or follow-up tasks.

### Decisions

1. Put the full unapproved draft and review in the existing task's Notes before the summary and approval card. [user]
2. Post a fuller summary immediately above a short approval card. [user]
3. Mark the draft in Notes. Do not put a Draft marker on the board. [user]
4. Keep useful visuals and supporting material available in the summary. [user]

### Choices I made

- Give each draft a unique label that the card and approval record can cite. Keep the approved plan and criteria fields as the record of approved work.
- Keep images previously shown in the conversation there until approval. Refer to them in the draft. Keep inline diagrams in the draft and the existing rule for attaching approved images.
- Use the existing review finding types. Report a design conflict as a gap that the user resolves.

### Verification before submission

Inspect the changed Markdown for the acceptance criteria. As an additional check of the wording, use `skill-creator` to compare the current and revised instructions with the same model and inputs. Use a recent long approval such as ULT-155 and a draft with a useful diagram or mock, such as ULT-74. Run the two versions for each case in parallel. Note whether each response describes the required order, gives enough detail to check the proposal, and shows or points to the useful visual next to what it explains. Record what the model said separately from what the branch actually did. Do not write to the live ledger, ask the user for test approval, or commit evaluation fixtures.

### Acceptance criteria (draft)

1. The branch saves the complete unapproved draft and refinement review before the summary or card. Check: inspect the skill and ledger instructions for the required draft note, including the plan, criteria, and visual references when applicable. If the note is absent after a failed write, the instructions withhold the summary and card.
2. The conversation shows a fuller summary immediately above a short approval card. Check: inspect the approval step for a complete problem statement, a useful overview of the approach, important decisions, file areas, and scope limits. It directs the branch to keep detailed criteria and review findings in Notes.
3. The summary makes changes to layer ownership and dependencies visible. Check: inspect the instructions for what stays with its owner, the current and proposed owner for any move, and the direction and reason for each new dependency. If there are no changes of those kinds, the summary says so.
4. The summary distinguishes fast tests from end-to-end tests. Check: inspect the summary instructions for what the fast tests prove and for the purpose and justification of each end-to-end test, with the fast coverage that accompanies it. The summary states if no end-to-end test is planned.
5. When a visual helps the user review the problem, approach, or scope, the summary presents it near the text it explains. Check: inspect the summary step for its reference to the existing visual guide, its rule for displaying or pointing to the useful visual, and its guidance for links to supporting material.
6. The approval card stays short and identifies what the user can approve. Check: inspect the approval step for the task ID, intended result, exact draft label and Notes location, and the same four approval choices.
7. Each card refers to the latest draft it asks the user to approve. Check: inspect the Change and approval instructions. They require a new version before a new ask and name the chosen version in the approval record. Draft notes do not change the task's approved plan, criteria, or status.
8. The refinement reviewer checks for misplaced ownership and unjustified or prohibited dependencies. Check: inspect the agent instructions for both checks against the project's design documents, with design conflicts in the existing category for the user's decision.
9. The README explains how to review and identify a draft. Check: inspect it for the order and location of the full draft, summary, and card, why Notes keeps the draft before approval, how the record distinguishes drafts from approved scope, how the summary uses helpful visuals, and what the refinement reviewer checks.

### Refinement review

- Evidence: Fixed. Inspect the changed Markdown for named requirements. The existing fast test of the review categories checks preserved behavior only. The default-model trial on ULT-155 tested the proposed text and detail level, not the runtime. All acceptance checks can run before submission.
- Draft history and visuals: Fixed. Each snapshot is clearly unapproved. The approval note names the chosen snapshot. Keep the existing image attachment timing and point to visuals shown in the conversation. The README and ledger instructions explain the distinction between draft notes and approved scope. No audit change.
- Ownership, findings, and navigation: Fixed. The Approach names ownership and dependencies. The reviewer uses the existing Gaps category and the project design documents. The card identifies the task and draft. If the draft note is not available, the skill uses the existing failed-write procedure. The path without a user to approve stays unchanged.
- Excess detail: Fixed. No committed evaluation fixture, fixed word count, or additional workflow machinery. The bounded paired comparison checks the wording separately from the acceptance evidence.
- Follow-up review: Check the visual rule in the summary step. Keep an inline diagram by its explanation. For an image, name it there and use the existing image or link path. The paired comparison shows model output and the order it states. It does not prove a ledger write. The README covers the new behavior. No finding remains open.

Approved by the user on 2026-12-18 in #296970. The user selected “Approve and implement here” on question 2922 for Draft 2 (unapproved). The approved plan and acceptance criteria fields hold the implementation scope.

Rejected: Full draft in the conversation. The user chose Backlog Notes so the complete draft is available without a long transcript message.
Rejected: Put the summary in the approval card. After the trial on ULT-155, the user chose the fuller summary immediately above a short card.
Rejected: Mark the draft on the Backlog board. The user chose a marker on the draft note, which identifies the exact version.

### Refinement review

- Evidence: Fixed. Inspect the changed Markdown for named requirements. The existing fast test of the review categories checks preserved behavior only. The default-model trial on ULT-155 tested the proposed text and detail level, not the runtime. All acceptance checks can run before submission.
- Draft history and visuals: Fixed. Each snapshot is clearly unapproved. The approval note names the chosen snapshot. Keep the existing image attachment timing and point to visuals shown in the conversation. The README and ledger instructions explain the distinction between draft notes and approved scope. No audit change.
- Ownership, findings, and navigation: Fixed. The Approach names ownership and dependencies. The reviewer uses the existing Gaps category and the project design documents. The card identifies the task and draft. If the draft note is not available, the skill uses the existing failed-write procedure. The path without a user to approve stays unchanged.
- Excess detail: Fixed. No committed evaluation fixture, fixed word count, or additional workflow machinery. The bounded paired comparison checks the wording separately from the acceptance evidence.
- Follow-up review: Check the visual rule in the summary step. Keep an inline diagram by its explanation. For an image, name it there and use the existing image or link path. The paired comparison shows model output and the order it states. It does not prove a ledger write. The README covers the new behavior. No finding remains open.

Implementation in #296970: Updated the four approved Markdown files. Direct inspection of the worktree matched the nine checks. Step 7 of `extensions/backlog/skills/refine-task/SKILL.md` now requires a successful Notes write before the summary and short card, separate summary content, ownership and dependency detail, fast and end-to-end test detail, useful visuals, and a new label after Change. `references/ledger-write.md` specifies the complete notes-only write with visuals and review, the failed-write check, and the note that identifies the approved version. `agents/refinement-review.md` adds explicit ownership and dependency checks to the existing Gaps category. `extensions/backlog/README.md` describes the sequence, how to identify each draft, and the reviewer checks.

Regression: `pnpm test --run extensions/backlog/test/audit.test.ts -t 'the refinement review definition'` passed both selected tests on the base and after the edits. This preserves the four review finding types and the Files-list rule. `git diff --check` passed. The model comparison is in progress. No scope drift.

Implementation evidence for tip 185943a60c861115e09b41595885c7c7d3171b88, #296970. All nine checks passed by direct inspection of the changed Markdown:
1. Draft first: `skills/refine-task/SKILL.md:130` and `references/ledger-write.md:11-17` require a Notes-only save of the full plan, criteria, visual references, and review before output. The branch withholds the summary and card if the draft note is absent after a write error.
2. Fuller summary: `SKILL.md:131,135,142` requires the full problem, who it affects, intended result, approach, important decisions, file areas, and scope limits. It leaves the full criteria and review in Notes and puts the short card immediately after the summary.
3. Ownership and dependencies: `SKILL.md:132` requires what stays with its owner, the old and new owners for moves, and the direction and reason for new dependencies. It requires an explicit statement when either type of change is absent.
4. Tests: `SKILL.md:133` requires what fast tests prove and what each end-to-end test proves that a fast test cannot, plus accompanying fast coverage or an explicit statement that no end-to-end test is planned.
5. Visuals: `SKILL.md:134` uses the visual guide and places the useful visual or its reference beside the relevant explanation. It links to supporting detail only when useful to review.
6. Short card: `SKILL.md:135-140` requires the task ID, title, intended result, and exact label in Notes. The four choices and their effects remain the same.
7. Version and approval: `SKILL.md:144` and `references/ledger-write.md:13-31` require a new complete draft and label after Change, preserve earlier versions as history, and name the chosen version in the approval note. Only approval writes the final task fields.
8. Reviewer: `agents/refinement-review.md:12` checks placement, reasons for moves, and the direction and reasons for new dependencies. It reports misplaced ownership and unjustified or prohibited dependencies in Gaps, and routes design conflicts to the user.
9. Documentation: `extensions/backlog/README.md:245-253` explains the order, why the draft stays in Notes, the visual guidance, the distinction between drafts and approved fields, and the reviewer's architecture checks.

Model comparison, additional evidence only: paired runs on the same default model, `openai-codex/gpt-6.2-sol`, for ULT-155 (#299568 current, #299582 revised) and ULT-74 (#299546 current, #299596 revised). Both current runs placed the whole draft in the conversation. Both revised runs described saving the full labeled draft first, posted a selective summary with ownership and test detail, and put the same draft label in a short card. ULT-74 kept the mock reference next to the corner-control explanation in the revised summary, instead of only in the full conversation draft. ULT-155 distinguished a fast check of end-to-end file patterns from a real end-to-end run. Its recorded fixture did not include the title, so the revised trial identified the title as provisional. The simulations did not write a ledger note, open a mock, or send an actual approval card.

Regression selected by `pnpm test --run extensions/backlog/test/audit.test.ts -t 'the refinement review definition'`: 2 passed on base and revised trees; unchanged categories and Files rule. `git diff --check` passed. Markdown only; no end-to-end or mutation check. Review: not run, the branch changes no source file.

Divergence from approved scope: None.

Review: not run, the branch changes no source file.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-18T12:12:49Z

---

Landing audit #299747 checked 185943a: passed.
- Criterion 1: met. `extensions/backlog/skills/refine-task/SKILL.md` Step 7 item 1 saves the full unapproved draft in Notes before the summary or card and withholds both if the note is absent after a failed write. `references/ledger-write.md` section 'Before the approval summary: save the draft note' requires the full plan, criteria, refinement review, and visual references.
- Criterion 2: met. `SKILL.md` Step 7 item 2 requires the full problem, who it affects, the intended result, the approach, the important decisions, the file areas, and the limits, and keeps the detailed criteria and review findings in Notes. Item 3 places the short card immediately after the summary.
- Criterion 3: met. `SKILL.md` Step 7 item 2 'Ownership and dependencies' names what stays with its owner, the old and new owners for a move, the direction and reason for each new dependency, and states when there is no move or new dependency.
- Criterion 4: met. `SKILL.md` Step 7 item 2 'Tests' names what fast tests prove, what each end-to-end test proves that a fast test cannot with its fast coverage, and requires an explicit statement when no end-to-end test is planned.
- Criterion 5: met. `SKILL.md` Step 7 item 2 'Visuals' points to `references/visuals.md`, places a useful diagram or mock beside the text it explains, names the image or uses the existing delivery or link when inline is not possible, and links to longer material when it helps.
- Criterion 6: met. `SKILL.md` Step 7 item 3 requires one short `ask_user` card with the task ID and title, the intended result, the exact draft label in Notes, and keeps the same four approval choices with their effects.
- Criterion 7: met. `SKILL.md` Step 7 requires a new draft label before the next ask after Change, and `references/ledger-write.md` appends a complete labeled draft, keeps earlier drafts as history, states that draft notes change no approved field, and names the chosen draft label in the approval note.
- Criterion 8: met. `extensions/backlog/agents/refinement-review.md` now checks ownership, the reason for a move, and the direction and reason for each new dependency against the project's design documents, flags them under Gaps, and keeps design conflicts with the user.
- Criterion 9: met. `extensions/backlog/README.md` states that the full draft and review go to Notes before the summary and short card, why Notes holds them, the unapproved label and approval note that separate drafts from approved fields, the visual guidance, and the reviewer's ownership and dependency checks.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as ff1ce2e3efb5206be768e75d96e983367badef3c on ulti-agent-main (#24069), 2 commits.

ULT-161 moves the full unapproved refinement draft and review into the task Notes and keeps the approval message short. Step 7 of `SKILL.md` now saves the draft note before it posts a summary with the problem, approach, ownership and dependency changes, tests, and visuals, and then the short approval card. `references/ledger-write.md`, `agents/refinement-review.md`, and `extensions/backlog/README.md` hold the matching draft label, review check, and documentation. Direct inspection of the four changed Markdown files meets all nine acceptance criteria, and the four files match the approved Files list. No application code or source file changed.
<!-- SECTION:FINAL_SUMMARY:END -->
