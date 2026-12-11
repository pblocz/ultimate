---
id: ULT-93
title: >-
  Keep a text sketch out of the refine-task visuals and keep a general visual
  form
status: Done
assignee: []
created_date: '2026-12-11T20:01:38Z'
updated_date: '2026-12-11T20:04:23Z'
labels:
  - backlog
  - skills
milestone: m-0
dependencies: []
type: docs
ordinal: 108000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Refinement conversations now send box-drawing text blocks where the user expects a rendered picture. In branch #120807 for ULT-91 the agent read `extensions/backlog/skills/refine-task/references/visuals.md` at 18:28 and then sent a `text` sketch of the phone layout at 18:29 and another at 18:41. The file, added by ULT-83, lists a text sketch as the form for "a small layout", so a refinement agent that shows a layout picks it.

The user's words: "why the agents are sending me during refinement just text drawings". They want a layout shown as a rendered mock.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `references/visuals.md` names no text sketch. Check: `grep -ri "text sketch" extensions/backlog/skills/refine-task/` prints nothing.
- [x] #2 The form table ends with the general row. Check: `grep -c "Any other visual" extensions/backlog/skills/refine-task/references/visuals.md` prints 1.
- [x] #3 The change holds one file, one row removed and one row added. Check: `git diff --numstat` prints `1 1 extensions/backlog/skills/refine-task/references/visuals.md` and names no other path.
- [x] #4 The changed file holds no negative instruction. Check: `grep -nEi "(do not|don't|never)" extensions/backlog/skills/refine-task/references/visuals.md` prints nothing.
- [x] #5 The project's checks pass. Check: `pnpm check`.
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

Refinement conversations send box-drawing text blocks where the user expects a rendered picture. `extensions/backlog/skills/refine-task/references/visuals.md`, added by ULT-83, lists a text sketch as the form for "a small layout", so an agent that shows a layout picks it. In branch #120807 for ULT-91 the agent read that file at 18:28 and sent a text sketch of the phone layout at 18:29 and another at 18:41.

**Why:** the user's words: "why the agents are sending me during refinement just text drawings". They want a layout shown as a rendered picture.

### Outcome

The form table of `visuals.md` names no text sketch, and its last row keeps a general form for a visual that the other rows fit badly.

### Approach

Delete this row:

`| A text sketch | A small layout | A few lines of text in a code block that show what the user sees. |`

Add this row after the last form:

`| Any other visual | A case that none of the forms above covers | Make a visual of your own, as a picture or a diagram. Say in one line what it shows. |`

Every other row and every paragraph stays word for word. A negative instruction is an anti-pattern in a skill, so the change adds no prohibition: the removed row is what takes the option away.

### Scope

**Size:** small change

**Non-goals:**
- Change rule 6 of `SKILL.md`, "Show, do not only tell": it stays as it is.
- Change the mock row: its general case, "A UI change", already covers a layout.
- Change any other reference, the diagrams extension, or the renderer.

**Files:**
- `extensions/backlog/skills/refine-task/references/visuals.md`: one row removed, one row added.

### Decisions

1. The text sketch row: remove it, and add one general row for any other visual, so an agent keeps a fallback for a case the table fits badly. [user]
2. The mock row keeps its words: the general "A UI change" already covers a layout. [user]

### Choices I made

- Keep the word "sketch" in rule 4 of `SKILL.md` line 65: there it means the description of an option in a message, not a drawing.
- Keep the row order: the named forms first, the general one last.
- Keep the closing sentence "Label a mock as a mock" where it is.

### Evidence to return

- The output of each check in the acceptance criteria.
- The diff of the one file.
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 9195fccbe4808f964ba91dbb191e991ee72b311c on ulti-agent-main (#24069), 2 commits.

The refine-task visual guide no longer offers a text sketch: the form table in extensions/backlog/skills/refine-task/references/visuals.md drops the "A text sketch" row, so a refinement agent that shows a small layout picks the mock form with the app's own CSS instead. A last row, "Any other visual", keeps a general fallback for a case the named forms fit badly. The change holds one file, one row removed and one row added, and adds no negative instruction. The commit message records the five checks; I re-ran the four grep and diff checks at the tip and each gave the result the task states. The pnpm check result is taken from the commit message and has not been re-run here.
<!-- SECTION:FINAL_SUMMARY:END -->
