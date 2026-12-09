---
id: ULT-77
title: >-
  Make question cards and reports clear in the refine-task and message-decisions
  skills
status: To refine
assignee: []
created_date: '2026-12-09T13:48:11Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
