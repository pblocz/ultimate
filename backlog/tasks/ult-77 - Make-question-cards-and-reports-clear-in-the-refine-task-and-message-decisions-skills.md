---
id: ULT-77
title: >-
  Make question cards and reports clear in the refine-task and message-decisions
  skills
status: Done
assignee: []
created_date: '2026-12-09T13:48:11Z'
updated_date: '2026-12-09T13:54:18Z'
labels:
  - workflow
dependencies: []
ordinal: 92000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
### Problem

The user often cannot follow or answer the question cards and the reports of agents, mostly in refinement conversations. A study of the stored conversations in #75626 on 2026-12-09 found 35 confused user replies in about 500 typed user inputs. The causes: missing context (18), internal words without an explanation (13), no clear recommendation or next step (11), labels or IDs without their meaning (9), too long (6). In 33 of the 35 cases, the user replied within 10 minutes.

Text in the two skills that agents read when they write a card causes part of this:
- `refine-task` calls its review step "The builder check". In #19026 the user asked: "what is this builder agent check and where is it coming from?"
- `refine-task` numbers the Decisions, and agents cite them by number in asks. In #46709 the user asked: "Is this your decision 10?" In #19323 the agent cited "Non-goal 2" and "Criterion 11".
- `refine-task` Step 1 asks about related tasks by ID only. In #17425 the user wrote: "if you do not tell what the overlapping tasks are I can not make a decision".
- `refine-task` does not say what the non-goals ask shows. In #30345 the user asked: "What do you mean do not change the ledger skill, where is all this going then?" In #43230 the user wrote: "I don't understand what you mean here by the approval flow, ledger fields, application code, and audit".
- `refine-task` Step 3 does not say that the ask about cuts (the ways to divide the work into tasks) describes the work that each cut covers. In #22781 the card asked "One task and one branch for all of it?", and the user replied: "what is the context of this?"
- `message-decisions` says "give context in `text`", but not which context. It asks for "short labels", and agents shorten labels into slogans. In #35301 the user asked: "what pattern is already in use in the project?" In #62703 the user wrote: "I don't know what do you mean here by agent judges code stays strict."

**Why:** In the user's words: "sometime passes and they just speak in vague terms and it's very hard to find to know what he's talking about and get the context." The user wants each reply to be "clear on the context" and to "not omit and use jargon". Success: the user can answer a card or follow a report without a search through other messages.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `refine-task` names the review step by what it does, and does not contain the term "builder check". Check: `grep -in "builder check" extensions/backlog/skills/refine-task/SKILL.md` prints nothing.
- [x] #2 `refine-task` tells the agent to quote a decision, a non-goal or a criterion in an ask or a report, not to give only its number. Check: read the section "The rule for every ask" in `extensions/backlog/skills/refine-task/SKILL.md`: it states this rule.
- [x] #3 `refine-task` tells the agent to give the ID, the title and one line on what the task does, in each ask about a related task or a dependency. Check: read the section "Check the relationships and the milestone": it states this rule.
- [x] #4 `refine-task` tells the agent to give each non-goal its reason, and the task that owns that work if one does, in the non-goals ask. Check: read Step 5 of `extensions/backlog/skills/refine-task/SKILL.md`: it states this rule.
- [x] #5 `refine-task` tells the agent to describe the work that each cut covers, in the ask about cuts. Check: read Step 3 of `extensions/backlog/skills/refine-task/SKILL.md`: it states this rule.
- [x] #6 `message-decisions` tells the agent that the card text lets the user answer without other messages: what the decision is about, the facts that the options depend on, and what each option changes, with each task, decision or file given by its content. Check: read the section "Cards and updates" in `extensions/messages/skills/message-decisions/SKILL.md`: it states this rule.
- [x] #7 `message-decisions` tells the agent to write each option label in plain words that the user understands without its `detail`. Check: read the section "Cards and updates" in `extensions/messages/skills/message-decisions/SKILL.md`: it states this rule.
- [x] #8 The work changes only the two skill files. Check: `git diff --name-only <branch base>..HEAD` lists only `extensions/backlog/skills/refine-task/SKILL.md` and `extensions/messages/skills/message-decisions/SKILL.md`.
- [x] #9 The frontmatter of both skills is unchanged. Check: `git diff <branch base>..HEAD -- extensions/backlog/skills/refine-task/SKILL.md extensions/messages/skills/message-decisions/SKILL.md | grep -E '^[-+](name|description):'` prints nothing.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Outcome

The `refine-task` and `message-decisions` skills tell the agent what a question card or a report must hold, so the user can answer it without other messages.

### Approach

Edit the text of the two skills. Keep every step of `refine-task`, its order, its ledger writes and its approval gate. Change only what an ask or a report shows to the user. The general reply rules are already in the user's personal `AGENTS.md` (`/repo` commit `f23a16e`). This task puts the rules for cards and reports into the skills that ship with Ultimate.

### Scope

**Size:** one branch: text in two skill files, in the `backlog` and `messages` extensions.

**Non-goals:**
- Do not change the steps of `refine-task`, their order, the ledger writes or the approval gate.
- Do not remove the numbers of the Decisions or of the acceptance criteria from the task record or from `assets/ready-task.md`. Only an ask or a report quotes the content instead of the number.
- Do not change the `ask_user` tool, the card UI or `extensions/questions`.
- Do not change `branch-work`, `coding-execution` or `coding-review`. ULT-34.8 (Make scope changes asks and review scope both ways in the branch skills) changes those skills.
- Do not change the frontmatter (`name`, `description`) of either skill.

**Files:** repository `/repo/src`
- `extensions/backlog/skills/refine-task/SKILL.md`: the five changes of Decision 3.
- `extensions/messages/skills/message-decisions/SKILL.md`: the two changes of Decision 4.

### Decisions

1. One task for both skills: the change is small and self-contained. [user, #75626]
2. The task goes to To implement from this conversation, without a separate refinement conversation, after an approval card. [user, #75626]
3. The changes to `refine-task`: (a) name the review step by what it does, an independent review of the draft by a second agent, and remove "The builder check"; (b) in an ask or a report, quote a decision, a non-goal or a criterion, not only its number; (c) in each ask about a related task or a dependency, give its ID, its title and one line on what it does; (d) in the non-goals ask, give each non-goal its reason and the task that owns that work, if one does; (e) in the ask about cuts, describe the work that each cut covers. [user, #75626]
4. The changes to `message-decisions`: (a) the card `text` lets the user answer without other messages: what the decision is about, the facts that the options depend on, and what each option changes, with each task, decision or file given by its content and not only by a number or a name; (b) each option label is in plain words that the user understands without its `detail`. [user, #75626]
5. General reply rules stay in the personal `AGENTS.md`. This task does not copy them into the skills. [user, #75626]
6. No milestone, no parent and no dependencies. [user, #75626]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-09 in #75626 (approval card, message 1333). The user skipped the milestone question, so the task has no milestone. Source: the conversation study in #75626 (data files in /tmp/clarity/, lost when the container is recreated).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed on 2026-12-09 as merge 3db2198 (work commit bc829ce) on ulti-agent-main, from branch #76428. Lander log: #24069. Not pushed. Divergence: None. The branch also rewrote the example card in message-decisions to follow the two new rules; that is in an allowed file.

Evidence, checked in #75626 on the landed commit:
1. `grep -in "builder check" extensions/backlog/skills/refine-task/SKILL.md` prints nothing. The method table now says "A second agent reviews the draft".
2. "The rule for every ask" has rule 6: quote a decision, a non-goal or an acceptance criterion, not only its number.
3. "Check the relationships and the milestone" says: in each ask about a related task or a dependency, give the ID, the title and one line on what that task does.
4. Step 5, Non-goals: in the non-goals ask, give each non-goal its reason, and the ID, title and role of the task that owns that work.
5. Step 3: for each cut, describe the work that it covers.
6. message-decisions, "Cards and updates": the `text` lets the user answer without other messages (the subject, the facts, what each option changes), with each task, decision or file given by its content.
7. message-decisions, "Cards and updates": each option label is in plain words that the user understands without its `detail`.
8. `git diff --name-only 3db2198^1..3db2198` lists only the two skill files.
9. `git diff 3db2198^1..3db2198 -- <both files> | grep -E '^[-+](name|description):'` prints nothing.

The installed copies in /opt/ultimate match the source after the build reload (7db6c77b7fd8). The research behind the task is in /repo docs/reply-clarity-research.md (commit b6892a3).
<!-- SECTION:FINAL_SUMMARY:END -->
