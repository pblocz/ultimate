---
id: ULT-211
title: Attach refinement images with the draft that shows them
status: To refine
assignee: []
created_date: '2026-12-30T13:40:43Z'
updated_date: '2026-12-30T14:32:58Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #398018. Decision [user]: when a draft changes, Backlog keeps the images only for the current draft (the user picked option b on the card, "Keep images only for the current draft"). Rejected: keep the images of every saved draft as history. Earlier draft notes stay as text; their image links can break. Draft fix [mine]: attach each image with the draft note that shows it, marked as a mock that is not approved; a new draft replaces or detaches the images it changes or drops; the approval note names the approved visuals and the approval detaches the rest. The `/home/node/refine/<task id>/` holding folder goes away.
<!-- SECTION:NOTES:END -->
