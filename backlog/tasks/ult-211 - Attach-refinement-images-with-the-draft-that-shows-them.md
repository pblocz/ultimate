---
id: ULT-211
title: Attach refinement images with the draft that shows them
status: Done
assignee: []
created_date: '2026-12-30T13:40:43Z'
updated_date: '2026-12-30T14:49:05Z'
labels:
  - backlog
  - skills
milestone: m-0
dependencies: []
type: docs
ordinal: 264000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (conversation #391900, about the refinement of ULT-208): "I mean, do you see that this does not make sense if you are saving drafts already? I have not approved any of the draphs or the diagrams, and you have already added them, so that does not make sense as it's not consistent."

Facts checked in conversation #393726, in `extensions/backlog/skills/refine-task/`:
- `references/ledger-write.md` line 13 (save the draft note): "Keep inline diagrams beside what they explain. Refer to images shown during refinement. Attach approved images only after approval." So a Mermaid diagram goes into the unapproved draft, but an image is only mentioned.
- `references/ledger-write.md` lines 37 to 39 ("Visuals", under the steps after approval) attach only approved visuals.
- `references/visuals.md` line 29 says a visual goes into the draft "as a link", and line 31 says to keep the image files in `/home/node/refine/<task id>/` until the approval and attach them after it. The two lines contradict each other, because no link exists before the attach.
- `/home/node/refine/` is a path of this container, in a skill that ships with Ultimate.
- In ULT-208 the user asked to attach the mocks before the approval, and they are now in `assets/ULT-208/`.

Possible fix, discussed in #393726 and not yet decided: attach each image with the draft note that shows it, marked as a mock that is not approved, so diagrams and images follow one rule; the approval note names the approved visuals.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `references/ledger-write.md` tells the agent to attach each image of a draft before it saves the draft note, and to link it in the note as a mock that is not approved. Check: read the draft step; it names `attach`, the link and the label.
- [x] #2 A new draft replaces a changed image and detaches an image it no longer shows, so the task holds only the images of the current draft. Check: read the draft step; it names `replace` and `detach` and says earlier drafts keep no images.
- [x] #3 The approval step names the approved visuals in the approval note and detaches the images that are not approved. Check: read the approval step; both statements are present.
- [x] #4 `references/visuals.md` "Where it goes" holds the same rule, with no `/home/node/refine/` path and no instruction to keep an image out of the task. Check: `grep -rn "home/node/refine" extensions/backlog/` prints nothing, and read the section.
- [x] #5 The README paragraph on drafts says where the images of a draft live. Check: read the paragraph; it names attached images, the label and the current-draft rule.
- [x] #6 Guard: no line in the refine-task files contradicts another on when an image is attached. Check: `grep -rn -i "after the approval\|only after approval" extensions/backlog/skills/refine-task/` shows only lines about the approval note and the detach.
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
The `refine-task` skill treats diagrams and images differently before the approval. A Mermaid diagram goes into the saved draft note at once, but an image is only mentioned, and its file waits in `/home/node/refine/<task id>/` until the approval. `references/visuals.md` line 29 says an image goes into the draft "as a link", and line 31 says to attach it after the approval, so no link exists. The user saw this in ULT-208.

**Why:** "I have not approved any of the drafts or the diagrams, and you have already added them, so that does not make sense as it's not consistent." Success: one rule for diagrams and images, and a draft that shows everything the user is asked to review.

### Outcome
Each saved draft note shows its diagrams inline and its images by link, with the images attached to the task and marked as mocks that are not approved. The approval keeps only the approved visuals.

### Approach
Reuse the `backlog` `attach`, `replace` and `detach` actions. In the draft step of `references/ledger-write.md`, attach each image before the draft note and link it from the note, with the label "MOCK, not approved". A new draft after **Change** replaces an image that changed and detaches an image it no longer shows, so the task holds only the images of the current draft. Earlier draft notes stay as text, and their image links can break. After the approval, the approval note names the approved visuals and detaches the others. `references/visuals.md` states the same rule in "Where it goes" and drops the `/home/node/refine/<task id>/` folder.

### Scope
**Size:** small change.

**Non-goals:**
- Do not change the `backlog` tool or its actions.
- Do not keep the images of earlier drafts.
- Do not change when a diagram or a mock is shown, or its form (ULT-210 owns the choice of diagram).

**Files:** repository `/repo/src`.
- `extensions/backlog/skills/refine-task/references/ledger-write.md`: the draft step and the approval step.
- `extensions/backlog/skills/refine-task/references/visuals.md`: "Where it goes".
- `extensions/backlog/README.md`: the paragraph on drafts.

**Related tasks:**
- ULT-210 Make refinement diagrams show real components and use sequence diagrams: edits `references/visuals.md` too; either can land first.

### Decisions
1. Attach each image with the draft that shows it, marked as a mock that is not approved. [user]
2. Keep images only for the current draft. Rejected: keep the images of every draft. [user]

### Choices I made
- An image that stays in the next draft is not attached again.
- The label "MOCK, not approved" goes in the draft note beside the link.
- No code review criterion: skill text and one README paragraph only, like ULT-93.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #398018. Decision [user]: when a draft changes, Backlog keeps the images only for the current draft (the user picked option b on the card, "Keep images only for the current draft"). Rejected: keep the images of every saved draft as history. Earlier draft notes stay as text; their image links can break. Draft fix [mine]: attach each image with the draft note that shows it, marked as a mock that is not approved; a new draft replaces or detaches the images it changes or drops; the approval note names the approved visuals and the approval detaches the rest. The `/home/node/refine/<task id>/` holding folder goes away.

Draft 1 (unapproved), #398018

### Problem
The `refine-task` skill treats diagrams and images differently before the approval. A Mermaid diagram goes into the saved draft note at once, but an image is only mentioned, and its file waits in `/home/node/refine/<task id>/` until the approval. `references/visuals.md` line 29 says an image goes into the draft "as a link", and line 31 says to attach it after the approval, so no link exists. The user saw this in ULT-208: drafts held diagrams the user had not approved, and no mocks.

**Why:** "I have not approved any of the drafts or the diagrams, and you have already added them, so that does not make sense as it's not consistent." Success: one rule for diagrams and images, and a draft that shows everything the user is asked to review.

### Outcome
Each saved draft note shows its diagrams inline and its images by link, with the images attached to the task and marked as mocks that are not approved. The approval keeps only the approved visuals.

### Approach
Reuse the `backlog` `attach`, `replace` and `detach` actions. In the draft step of `references/ledger-write.md`, attach each image before the draft note and link it from the note, with the label "MOCK, not approved". A new draft after **Change** replaces an image that changed and detaches an image it no longer shows, so the task holds only the images of the current draft. Earlier draft notes stay as text, and their image links can break. After the approval, the approval note names the approved visuals and detaches the others. `references/visuals.md` states the same rule in "Where it goes" and drops the `/home/node/refine/<task id>/` folder, which is a path of this container in a skill that ships to every project.

### Scope
**Size:** small change, one file area.

**Non-goals:**
- Do not change the `backlog` tool or its actions.
- Do not keep the images of earlier drafts.
- Do not change when a diagram or a mock is shown, or its form (ULT-210 owns the choice of diagram).

**Files:** repository `/repo/src`. `extensions/backlog/skills/refine-task/references/ledger-write.md`, `extensions/backlog/skills/refine-task/references/visuals.md`, and `extensions/backlog/README.md` (the paragraph on drafts).

**Related tasks:**
- ULT-210 Make refinement diagrams show real components and use sequence diagrams: edits `references/visuals.md` and `SKILL.md` rule 6 as well; the two edits do not conflict in meaning, and either can land first.

### Decisions
1. Attach each image with the draft that shows it, marked as a mock that is not approved. [user, on the ULT-208 case; mine for the wording]
2. Keep images only for the current draft. Rejected: keep the images of every draft as history. [user]

### Choices I made
- An image that stays in the next draft is not attached again: the same file keeps its link.
- The label "MOCK, not approved" goes in the draft note beside the image link, not in the file name.
- No code review criterion: the task changes skill text and one README paragraph only, like ULT-93.

### Acceptance criteria
1. `references/ledger-write.md` tells the agent to attach each image of a draft before it saves the draft note, and to link it in the note as a mock that is not approved. Check: read the draft step; it names `attach`, the link and the label.
2. A new draft replaces a changed image, and detaches an image it no longer shows, so the task holds only the images of the current draft. Check: read the draft step; it names `replace` and `detach` and says earlier drafts keep no images.
3. The approval step names the approved visuals in the approval note and detaches the images that are not approved. Check: read the approval step; both statements are present.
4. `references/visuals.md` "Where it goes" holds the same rule, with no `/home/node/refine/` path and no instruction to keep an image out of the task. Check: `grep -rn "home/node/refine" extensions/backlog/` prints nothing, and read the section.
5. The README paragraph on drafts says where the images of a draft live. Check: read the paragraph; it names attached images, the label and the current-draft rule.
6. Guard: no line in the two skill files contradicts another on when an image is attached. Check: `grep -rn -i "after the approval\|only after approval" extensions/backlog/skills/refine-task/` shows lines about the approval note and the detach only.

### Refinement review
The task changes no code and no test, so the independent review is skipped (Step 6). Read as the implementer: the files, the actions and the labels are named, and no guess changes what the user gets. Documentation check: no lasting design decision outside the skill files; the README paragraph is in the Files list with criterion 5.

Approved by the user on 2026-12-30 in #398018: Draft 1 (unapproved), #398018, with "Approve and implement here". Rejected: keep the images of every saved draft as history: the user chose the current draft only. Refinement review: skipped, because the task changes no code and no test; documentation check found no lasting decision outside the Files list.

Evidence, commit 78aa44d12 (#398018):
1. ledger-write.md draft step: names `attach` before the draft note, the link and the label "MOCK, not approved". Observed.
2. Same step: `replace` a changed image, `detach` a dropped one, the task holds only the current draft's images, earlier notes keep no working links. Observed.
3. ledger-write.md "Visuals": approval note names approved visuals; `detach` each unapproved image. Observed.
4. `grep -rn "home/node/refine" extensions/backlog/` prints nothing; visuals.md "Where it goes" holds the same rule. Observed.
5. README draft paragraph names inline diagrams, attached images, the label, the current-draft rule and the approval detach. Observed.
6. `grep -rn -i "after the approval\|only after approval" extensions/backlog/skills/refine-task/` prints nothing, so no contradicting line remains.
Also: `quick_validate.py extensions/backlog/skills/refine-task`: Skill is valid!
Drift: none. Review: not run, the branch changes no source file.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-30T14:36:26Z

---

Landing audit #402484 checked 78aa44d: passed.
- Criterion 1: met. ledger-write.md line 15, in the draft step, names the `backlog` `attach` action before the draft note is saved, the link from the answer, and the label "MOCK, not approved".
- Criterion 2: met. ledger-write.md line 15 tells the agent to `replace` a changed image and `detach` an image the draft no longer shows, says the task holds only the images of the current draft, and says earlier draft notes stay as text and their image links can break.
- Criterion 3: met. ledger-write.md line 41, in the Visuals section under the approval steps, says to name each approved visual in the approval note and to `detach` each attached image the user did not approve.
- Criterion 4: met. `grep -rn "home/node/refine" extensions/backlog/` prints nothing, and visuals.md line 31, in "Where it goes", tells the agent to attach each image with the draft that shows it and label it a mock that is not approved.
- Criterion 5: met. README.md line 254 names the inline diagrams, the attached images, the label "MOCK, not approved", the current-draft rule with replace and detach, and the approval detach.
- Criterion 6: met. `grep -rn -i "after the approval\|only after approval" extensions/backlog/skills/refine-task/` prints nothing, so no line instructs the agent to attach an image after the approval.
- Criterion 7 (not in the task): met. The branch changes only Markdown files (extensions/backlog/README.md and two files under extensions/backlog/skills/refine-task/references/), so it changes no source file, and the task notes record `Review: not run, the branch changes no source file.`

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 73870af46f5f98e05b1744e676070167ff4751bb on ulti-agent-main (#24069), 2 commits.

The branch moves image handling in the refine-task skill to the draft step: each image is attached before the draft note and linked with the label 'MOCK, not approved', a new draft replaces or detaches images so only the current draft keeps them, and the approval note names the approved visuals and detaches the rest. The /home/node/refine/ holding folder is removed, and the backlog README paragraph now states the same rule. The grep checks, the skill validation in the commit message and the read of the three files prove all six criteria. The branch has not been landed yet.
<!-- SECTION:FINAL_SUMMARY:END -->
