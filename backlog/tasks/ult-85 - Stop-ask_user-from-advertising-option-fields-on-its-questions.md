---
id: ULT-85
title: Stop ask_user from advertising option fields on its questions
status: Done
assignee: []
created_date: '2026-12-11T01:26:06Z'
updated_date: '2026-12-11T01:57:37Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The `ask_user` schema lists `key`, `detail`, `recommended`, and `preview` on options only, and the question schema rejects extra fields. Check: `pnpm test extensions/messages/`.
- [x] #2 The `ask_user` help distinguishes card context, question fields, and option fields. Its one choice example passes the published schema. Check: `pnpm test extensions/messages/`.
- [x] #3 A call with any of the four option fields on a question gets the existing error that tells the agent to put it inside an entry of `options`. The tool sends no card. Check: `pnpm test extensions/messages/`.
- [x] #4 A call with another unknown field on an otherwise valid question gets the standard validation error with the field path. The tool sends no card. Check: `pnpm test extensions/messages/`.
- [x] #5 The tool still rejects a call that omits card context, question text, or question kind. Check: `pnpm test extensions/messages/`.
- [x] #6 Valid calls still send the same questions and resume with the user's answer. Check: `pnpm test extensions/messages/`.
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

The `ask_user` tool lists four option fields as if they also belong on a question. In the history sample in the task, agents put an option field on a question in 19 of 667 calls. The tool refused those calls before it sent a card, but agents had to try again.

### Outcome

The schema lists only valid fields at each level. The tool still tells an agent where to put a misplaced option field and does not send a card for an invalid call.

### Approach

Remove `key`, `detail`, `recommended`, and `preview` from the question fields. Keep the schema closed to unknown fields. Use the existing `prepareArguments` hook to give a targeted error before schema validation if an agent puts any of the four fields on a question. Leave all other invalid fields to the standard validator.

Describe each level in the tool help. Include one valid choice example that shows the card context, a question, and two options with keys.

```json
{"text":"Both checks are available.","questions":[{"text":"Which check should run?","kind":"choice","options":[{"key":"a","label":"Quick check"},{"key":"b","label":"Full check"}]}]}
```

This follows [OpenAI's function calling guide](https://developers.openai.com/api/docs/guides/function-calling#best-practices-for-defining-functions) on clear parameter descriptions and schema constraints, and [Anthropic's tool guide](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools#providing-tool-use-examples) on examples for nested inputs. It does not enable provider-side strict mode.

### Scope

**Size:** Small change in the Messages extension. Keep the Improvements to tools milestone. No parent or dependencies.

**Files:** `extensions/messages/questions.ts`, `extensions/messages/ask-user.ts`, `extensions/messages/test/messages.test.ts`, and `extensions/messages/README.md`.

**Non-goals:** Do not make context optional or infer a question from a list of options. Do not change model settings, card rendering, who can ask, or how the call waits for an answer.

**Related task:** ULT-82, Render Markdown in the ask_user card instead of raw text, may also edit tool help. Its changes concern formatting, not field placement. Neither task needs to go first.

### Choices I made

- Keep the published schema closed and use the existing hook. This keeps one schema for valid fields instead of adding a second list for runtime checks.
- Put one example in the tool help. The current tool API does not expose a separate examples field across providers.
- Add this line to the Messages README under `ask_user`: “The schema lists only valid fields. A check before schema validation gives a targeted error if a question has a field that belongs on an option.”
- Use tests to verify the contract before landing. Once the new version gets real calls, compare the misplaced-field rate for the same model against the baseline. Treat the rate as an observation, not a landing requirement.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-11 in #102751 (message 1596).

Rejected: open the question schema and reject unknown fields later: the existing `prepareArguments` hook preserves the guided error without weakening the schema or duplicating its valid field list.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 78503a3f3d895bd841b0858a3e78d9b85fb6f329 on ulti-agent-main (#24069), 2 commits.

The ask_user tool no longer lists key, detail, recommended and preview as fields of a question. The question schema stays closed, and a new prepareArguments hook gives the existing guided error before schema validation when one of those four fields is placed on a question, so no card is sent. The tool help now separates card context, question fields and option fields, and carries one valid choice example that the schema accepts. The tests cover the closed schema, the help text and its example, each misplaced field, an unknown question field, the three missing-field cases, and the parked call that keeps its questions and resumes with the user answer. The branch reports that pnpm test extensions/messages/ passed with 133 tests, together with pnpm check and the shared questions tests. The misplaced-field rate against real calls remains an observation for later, as the task records. No landing or push has happened.
<!-- SECTION:FINAL_SUMMARY:END -->
