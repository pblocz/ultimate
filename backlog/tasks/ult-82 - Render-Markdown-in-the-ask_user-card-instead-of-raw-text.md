---
id: ULT-82
title: Render Markdown in the ask_user card instead of raw text
status: To refine
assignee: []
created_date: '2026-12-10T12:50:13Z'
labels:
  - ui
  - messages
  - questions
milestone: m-6
dependencies: []
priority: medium
type: enhancement
ordinal: 97000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task enhancement for showing markdown properly in an ask user card. Right now it seems that it's not able to render markdown properly. So when the card wants to show evidence for an ask, it's just unreadable."

How the card renders today, from the code:

- The question text renders as a plain span (`extensions/questions/question.tsx:312`), so a list, a bold word or a code span in it shows as raw Markdown.
- An option's `label` and `detail` render as plain text too (`question.tsx:112`, `:115`).
- Only an option's `preview` goes through `MessageResponse`, the app's Markdown renderer (`question.tsx:363`).
- The contract disagrees with that: `extensions/messages/refs.ts` names only `preview` as Markdown, so an agent that writes Markdown in `text` or `detail` does it against the contract.
- The answer card in the transcript lists the option labels as plain text (`extensions/questions/card.tsx:145`).

The work makes the question text and the option text render as Markdown where that is the intent, and states in the tool contract which fields are Markdown.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
