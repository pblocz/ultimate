---
id: ULT-94
title: Explain a landing by its task, not by its number
status: To refine
assignee: []
created_date: '2026-12-11T20:06:59Z'
updated_date: '2026-12-14T16:41:58Z'
labels:
  - lander
  - backlog
  - conversations
dependencies: []
priority: medium
ordinal: 109000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, in a side chat of #102462: "the task to improve the summaries on backlog branches. Right now, when you check the lander, you will see that most lander's messages are just generic. The task is to start working on issue number rather than actually explaining what was the issue number."

The user's words later: "if you look at the lander cards, they are not useful. They don't tell you what the task is landing. They just tell you this is task number landing and it's very generic. ... the problem that I'm trying to solve is the lander one."

The problem is the lander card: it names the task number that lands, not what lands.

Findings recorded at capture time, 2026-12-11. Read the code again in refinement, because the line numbers have moved since then.

- The lander's card and the landing event take their title and summary from the conversation's subject: the conversation title and the summarizer's summary.
- The board's Start branch sends `Start work on ledger task ULT-n.` with no title of the task. The branch's first input is therefore its whole goal, so the summarizer names the goal that way.
- The prompt section of a branch names the ID only: `Ledger task: ULT-93 (implementation).`
- Of the last 32 landings in lander conversation #24069, 15 carry a subject that names the task by ID, such as "Start Work on Ledger Task ULT-93", and 17 name the work.
- A landed commit subject is specific even when the card is not: #106929 landed "Refine-task visuals: drop the text sketch row, add a general row".

Open points for refinement:
- Which of the three places to change, and whether the lander needs its own fallback for a branch whose subject stays generic.
- Whether a branch's card should name the task's title at the start, or the change that landed at the end.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
