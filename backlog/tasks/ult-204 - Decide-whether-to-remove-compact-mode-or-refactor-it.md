---
id: ULT-204
title: Decide whether to remove compact mode or refactor it
status: To refine
assignee: []
created_date: '2026-12-27T21:18:31Z'
updated_date: '2026-12-27T22:00:54Z'
labels: []
milestone: m-6
dependencies: []
ordinal: 247000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Compact mode in @ultimate feels more like a hassle than normal conversations, and the user sees little value in it. An interim one-line change disables compact mode for @ultimate. Then decide whether to remove compact mode in this fork completely, or refactor it, for example to match upstream's `compact-transcript` extension (compact mode on for every conversation with a settings toggle, no `thread` and `summary` in the web SDK contract).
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
Refinement in progress, #383811. User decision: remove compact mode completely (not the upstream `compact-transcript` port, and not keep it disabled). Also file a separate `To refine` idea for a fold per turn ("Worked for Xm · N steps") in every conversation, with a settings switch. Reason: the user asked for a comparison first. Codex, Claude Code, OpenCode, Hermes and upstream fold a finished turn's work in every conversation with a switch. None has a view for one conversation only or hides messages between agents, which this fork's compact mode does. Sources: github.com/manaflow-ai/cmux/issues/16541, github.com/NousResearch/hermes-agent/issues/106524, github.com/openai/codex/issues/21252, opencode.ai/docs/cli/config.

Refinement in progress, #383811. Refinement review (refinement-review subagent) of the first draft, findings resolved without the user:
- `data-compact-*` attributes on general cards (`extensions/messages/cards.tsx`, `extensions/questions/card.tsx:333`, read by `extensions/messages/test/e2e/reply-without-question.test.ts:89`): minor, draft choice: keep the attribute names. They are selector hooks with no behavior, and a rename adds `extensions/questions/` and an e2e change for no user-visible gain.
- `docs/extensions/sdk.md:62` names `useCompact`/`useCompactThread`: answered, draft fix: add it to the documents that the removal updates and to the search check.
- The search check in criterion 1 missed case variants, comments, tests and `blocks`: minor, draft fix: a case-insensitive search over source, tests and documents, with the extra patterns.
- The document criterion needed a manual read: minor, draft fix: merge it into the search check.
- The review criterion is a process check: no change. The refine-task skill requires it word for word for a task that changes source.
- "Eleven modules" was wrong: draft fix: replace the count with the list of areas.

Refinement in progress, #383811. User decision (review finding on `blocks`): remove the entry renderer's `blocks` property and its readers. Scope adds `extensions/threads/` (`showsEnd` in `logic.ts`, `web.tsx`, README) and `extensions/wire/link.tsx`; `extensions/context/web.tsx` (`CacheRebuilt`) was already in scope.

Refinement in progress, #383811. User decision (review finding on check kinds): no new tests, because the task adds no feature or code. Every test of the removed code is removed too (for example `test/web/compact.test.ts`, `test/web/fold.test.ts`, the compact parts of `test/web/registry.test.ts`, `extensions/messages/test/web/messages.test.ts` and `extensions/threads/test/logic.test.ts`, and the `useCompact` and `Fold` mocks in other tests). The criteria use observation checks: a search for leftover names over source, tests and documents, and preview screenshots. This is an exception to the workspace rule "Prove each acceptance criterion with a fast test", approved by the user.
<!-- SECTION:NOTES:END -->
