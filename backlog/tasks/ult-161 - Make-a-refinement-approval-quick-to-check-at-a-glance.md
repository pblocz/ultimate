---
id: ULT-161
title: Make a refinement approval quick to check at a glance
status: To refine
assignee: []
created_date: '2026-12-18T01:48:17Z'
updated_date: '2026-12-18T11:57:37Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
