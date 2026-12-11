---
id: ULT-94
title: Explain a landing by its task, not by its number
status: To refine
assignee: []
created_date: '2026-12-11T20:06:59Z'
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

Findings at capture time, 2026-12-11:
- The lander's card and the landing event take their title and summary from the conversation's subject (`extensions/workspaces/lander.ts:589` to `:608`), which is the conversation title and the summarizer's summary (`extensions/conversations/server.ts:439`).
- The board's Start branch sends `Start work on ledger task ULT-n.` with no title of the task (`extensions/backlog/actions.tsx:680`). The branch's first input is therefore its whole goal, so the summarizer names the goal that way.
- The prompt section of a branch names the ID only: `Ledger task: ULT-93 (implementation).` (`extensions/backlog/server.ts:1141`).
- Of the last 32 landings in lander conversation #24069, 15 carry a subject that names the task by ID: "Start Work on Ledger Task ULT-93", "Start Work on Ledger Task ULT-38", "Start Work on Ledger Task ULT-71", "Implement Approved Ledger Task ULT-77", "Begin work on ledger task ULT-34.13", and the like. The other 17 name the work, for example "Port tested refine-task flow into Backlog extension and validate it".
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
