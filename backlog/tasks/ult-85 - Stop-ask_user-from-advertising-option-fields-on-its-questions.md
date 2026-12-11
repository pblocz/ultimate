---
id: ULT-85
title: Stop ask_user from advertising option fields on its questions
status: To refine
assignee: []
created_date: '2026-12-11T01:26:06Z'
labels:
  - questions
  - messages
milestone: m-4
dependencies: []
priority: medium
type: bug
ordinal: 100000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user reported that many agents make mistakes with the `ask_user` tool, and asked for the cause and a task.

Measured over this project's stored history: 667 `ask_user` calls, 41 with an error (6.2%). The groups:

- A `key` on the question object instead of on its options: 19 calls (18 with `key`, 1 with `recommended`). Error: `question 1: 'key' belongs on options, not on the question`.
- No top-level `text`, so the card has no context: 12 calls, 11 of them in one conversation (#88504). Error: `Validation failed for tool "ask_user": - text: missing`.
- The options passed as the `questions` array, with no question `text` and no `kind`: 3 calls. Error: `questions.0.label: unknown field`.
- An option labelled "Something else", which the card adds itself: 2 calls.
- A side chat calling `ask_user`: 4 calls on 5 and 6 December only. ULT-64.1 removed that restriction, and the message is gone from the code.

All 40 shape errors come from `opencode-go/deepseek-v4.1-flash`. `anthropic/claude-opus-5-5` made 0 errors in 253 calls, and `openai-codex/gpt-6.2-sol` made 1 aborted call. `/home/node/.ultimate/model-families.json` sets `default`, `fast` and `tiny` to that flash model, so most conversations and every subagent use it. 35 of the 37 shape errors were fixed on the next card, so each mistake costs one model round trip and no user sees a broken card.

My reading: the schema is the instruction that every model reads on every call, and `extensions/messages/questions.ts` declares `key`, `detail`, `recommended` and `preview` as properties of the question object so that `checkQuestions` can name a misplaced field. The same declarations tell a weak model that a question accepts a `key`. A model copies a field list before it reads a description.

The change I would make, which is the reason this task exists:

1. In `extensions/messages/questions.ts`, remove those four declarations from the question object and open the object (`obj(..., { open: true })`), so the tool still accepts a misplaced field and `checkQuestions` still gives the guided message. Add a check in `checkQuestions` that rejects any field name a question does not have, so `open` loses no check.
2. In `extensions/messages/ask-user.ts`, replace "Put key, detail, recommended, and preview on options, not on the question" with what each level holds: the call's `text` is the context for the card, a question holds `text` and `kind`, and an option holds `label` and may hold `key`, `detail`, `recommended` and `preview`.
3. Update `extensions/messages/test/messages.test.ts` (the description assertion at about line 2343) and add tests: the published schema no longer describes the four fields on a question, a question carrying `key` still gets the guided message, and an unknown field name gets the new message.

Not in this scope, and why: the 12 calls without a top-level `text` would need `text` to become optional in the schema, which then tells every model that the context is optional. Normalising a flattened options list would have to guess `kind`, and a card the user cannot answer is worse than one retry. The model choice is a separate decision: a stronger `default` family removes these errors and changes the cost of every conversation.

Verification: recount the stored `ask_user` calls by error group and compare the `key` group before and after.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
