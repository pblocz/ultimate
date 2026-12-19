---
id: ULT-173
title: Limit the refine-task review skip to a task that changes no code and no test
status: Done
assignee: []
created_date: '2026-12-19T13:17:38Z'
updated_date: '2026-12-19T13:26:59Z'
labels: []
milestone: m-0
dependencies: []
type: enhancement
ordinal: 208000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Two refinement branches on 2026-12-19, #316822 (ULT-171) and #313796 (ULT-79), skipped the independent `refinement-review` subagent under Step 6 of `extensions/backlog/skills/refine-task/SKILL.md`: "Skip the independent review for a small change: one module, and the behavior is clear from the discussion." The user asked for the review on both approval cards. Each review then found gaps in the checks (ULT-171: criteria 1 to 4 could not run the tool from the fixture; ULT-79: criterion 2 did not prove the closed default, and the planned placement breaks `pinned.test.ts`).

Origin: ULT-83 (#96219, 2026-12-10) took the skip from the obra/superpowers `brainstorming` skill. The agent wrote the "one module" definition; the user did not give it. The user's intent was a really simple task, such as a change to documentation only, that does not need the full process.

User decision (message 3130, #318796): skip the independent review only when the task changes no code and no test. Every task that changes code or tests runs the review.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Step 6 of `extensions/backlog/skills/refine-task/SKILL.md` allows the skip of the independent review only when the task changes no code and no test, and says that every task that changes code or a test runs the review. Check: read Step 6; its first paragraph holds the words "no code and no test", the examples documentation, a skill text and a setting value, and the rule for a task that changes code or a test.
- [x] #2 The old condition is gone. Check: `grep -n -e "one module" -e "clear from the discussion" extensions/backlog/skills/refine-task/SKILL.md` prints nothing (on the base revision it prints line 135).
- [x] #3 A skipped review still needs its reason in the review report, and the final criteria check and the documentation check still run after a skip. Check: Step 6 still holds "State why in the review report." and "Do the final criteria check and the documentation check even if you skip the independent review." unchanged, as `git diff` against the base shows.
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

Step 6 of the `refine-task` skill lets a refinement skip the independent review for "a small change: one module, and the behavior is clear from the discussion". Almost every bug fix changes one module, so refinements skip the review on code changes. On 2026-12-19, #316822 (ULT-171) and #313796 (ULT-79) skipped it; when the user asked for the review, it found gaps in the checks of both drafts.

**Why:** The user meant the skip for a really simple task, such as a change to documentation only, that does not need the full process. The agent wrote the "one module" definition in ULT-83; the user did not give it.

### Outcome

A refinement skips the independent review only when the task changes no code and no test; every other refinement runs it.

### Scope

**Size:** small change

**Non-goals:**
- Do not change the epic rule in `references/epics.md`: an epic has no criteria, and each child gets its own review.
- Do not change the final criteria check or the documentation check: they run with or without the independent review.
- Do not change the `refinement-review` agent or the standard code-review criterion.

**Files:**
- `extensions/backlog/skills/refine-task/SKILL.md`: the skip sentence at the start of Step 6.

### Decisions

1. When may a refinement skip the independent review?: only when the task changes no code and no test, for example a change to documentation, a skill text or a setting value only (the examples are the text of the option that the user picked). Rejected: always run the review, and keep the current rule. [user, message 3130]

### Choices I made

- Remove "the behavior is clear from the discussion" from the condition: the kind of file now decides the skip, and the final criteria check still runs.
- No code-review criterion and no fast test: the task changes only Markdown, as ULT-146 did ("Review: not run, the branch changes no source file"). The checks are readings of the text.
- Keep "State why in the review report": a skipped review stays visible to the user and the landing audit.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #318796. The user confirmed (message 3141) that this refinement runs in #318796 instead of a separate refinement conversation; every other step stays. Decision [user, message 3130]: skip the independent review only when the task changes no code and no test. Every task that changes code or a test runs the review. Origin of the current sentence: commit 21eb7425a (ULT-83, #96219), moved unchanged by 91fe2d44f (ULT-109).

Draft 1 (unapproved), #318796

### Problem

Step 6 of the `refine-task` skill lets a refinement skip the independent review for "a small change: one module, and the behavior is clear from the discussion". Almost every bug fix changes one module, so refinements skip the review on code changes. On 2026-12-19, #316822 (ULT-171) and #313796 (ULT-79) skipped it; when the user asked for the review, it found gaps in the checks of both drafts.

**Why:** The user meant the skip for a really simple task, such as a change to documentation only, that does not need the full process. The agent wrote the "one module" definition in ULT-83; the user did not give it.

### Outcome

A refinement skips the independent review only when the task changes no code and no test; every other refinement runs it.

### Scope

**Size:** small change

**Non-goals:**
- Do not change the epic rule in `references/epics.md`: an epic has no criteria, and each child gets its own review.
- Do not change the final criteria check or the documentation check: they run with or without the independent review.
- Do not change the `refinement-review` agent or the standard code-review criterion.

**Files:**
- `extensions/backlog/skills/refine-task/SKILL.md`: the skip sentence at the start of Step 6.

### Decisions

1. When may a refinement skip the independent review?: only when the task changes no code and no test, for example a change to documentation, a skill text or a setting value only (the examples are the text of the option that the user picked). Rejected: always run the review, and keep the current rule. [user, message 3130]

### Choices I made

- Remove "the behavior is clear from the discussion" from the condition: the kind of file now decides the skip, and the final criteria check still runs.
- No code-review criterion and no fast test: the task changes only Markdown, as ULT-146 did ("Review: not run, the branch changes no source file"). The checks are readings of the text.
- Keep "State why in the review report": a skipped review stays visible to the user and the landing audit.

### Acceptance criteria

1. Step 6 of `extensions/backlog/skills/refine-task/SKILL.md` allows the skip of the independent review only when the task changes no code and no test, and says that every task that changes code or a test runs the review. Check: read Step 6; its first paragraph holds the words "no code and no test", the examples documentation, a skill text and a setting value, and the rule for a task that changes code or a test.
2. The old condition is gone. Check: `grep -n -e "one module" -e "clear from the discussion" extensions/backlog/skills/refine-task/SKILL.md` prints nothing (on the base revision it prints line 135).
3. A skipped review still needs its reason in the review report, and the final criteria check and the documentation check still run after a skip. Check: Step 6 still holds "State why in the review report." and "Do the final criteria check and the documentation check even if you skip the independent review." unchanged, as `git diff` against the base shows.

### Refinement review

Independent review by the `refinement-review` subagent (#318796 child) on the first draft. Both the old rule and the new rule allowed a skip for this Markdown-only task; the review ran anyway.

- Evidence gap, criteria 1 and 2 (minor): the checks named no observable text, and criterion 2 repeated criterion 1. Fixed: criteria 1 and 2 are merged into criterion 1, whose check names the words "no code and no test", the three examples and the rule for code or test changes.
- Evidence gap, criterion 4 (minor): the check passes on the base revision. No change in intent: it protects behavior that must not change. Fixed wording: criterion 3 now names both sentences and says they stay unchanged in `git diff`.
- Gap, the examples (raised for the user): the decision quoted only "no code and no test", and the draft added "agent text" and "a setting value". Answered: the option the user picked in message 3130 reads "For example, a change to documentation, a skill text or a setting value only." Fixed: Decision 1 and criterion 1 use exactly those three examples; "agent text" is removed.
- Gap, "source" against "code and test" (minor): the skill adds the code-review criterion when a task "changes source". Fixed: Choices I made now say why the task has no code-review criterion, with the ULT-146 precedent.
- Gap, epics (minor): no conflict with `references/epics.md`. No change: the non-goal covers it.
- Too much, template bullets after the criteria: No change: the draft file holds no such text; the finding does not match the draft.
- Too much, the ULT-137 choice: Fixed: removed.
- Too much, criterion 3 repeated the grep: Fixed: criterion 2 is one grep over the whole file for both phrases, which prints nothing after the change and line 135 before it.

Final criteria check: each criterion is an observation of the Markdown text with the value that shows it; criterion 2 fails on the base revision; criterion 3 passes before and after the change. No criterion needs a post-landing check, an e2e test or a fast test.

Documentation check: the rule lives in the skill itself, which the Files list holds. `extensions/backlog/README.md` (the `refinement-review` paragraph) and `references/epics.md` stay true. No other document states the skip rule.

Approved by the user on 2026-12-19 in #318796 (message 3144, Approve and implement here), Draft 1 (unapproved), #318796.
Rejected: always run the review: the user keeps the skip for a task that changes no code and no test.
Rejected: keep the current rule ("one module"): almost every code change meets it.
Refinement review outcome for Draft 1: six findings fixed (criteria 1 and 2 merged with observable text; criterion 3 names the unchanged sentences; examples limited to the picked option's text, "agent text" removed; the no code-review criterion reason added under Choices; the ULT-137 choice removed; one grep over the whole file in criterion 2), two with no change (epics: the non-goal covers it; template bullets: the draft holds no such text). The full report is in the Draft 1 note.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as commit fefc0ebb1 on ulti-agent-main in /repo/src, made in #318796 directly in the checkout with the user's permission (message 3144: "make the change yourself"), not through a worktree and the lander. Step 6 of extensions/backlog/skills/refine-task/SKILL.md now says: "Skip the independent review only when the task changes no code and no test, for example a change to documentation, a skill text or a setting value only. Every task that changes code or a test runs the independent review."

Evidence:
- AC1: Step 6 line 135 holds "no code and no test", the examples documentation, a skill text and a setting value, and the rule for a task that changes code or a test.
- AC2: `grep -n -e "one module" -e "clear from the discussion" extensions/backlog/skills/refine-task/SKILL.md` prints nothing (exit 1); on the base it printed line 135.
- AC3: `git diff` of the commit changes only the first two sentences of line 135; "State why in the review report." and "Do the final criteria check and the documentation check even if you skip the independent review." are unchanged.
Markdown only: no code review and no test suite, as in ULT-146. The /repo src pointer is not recorded in this change.
<!-- SECTION:FINAL_SUMMARY:END -->
