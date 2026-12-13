---
id: ULT-51
title: Never remove Discard in a side chat, force a summary instead
status: Done
assignee: []
created_date: '2026-12-06T20:37:26Z'
updated_date: '2026-12-13T17:27:24Z'
labels:
  - ui
  - feature
milestone: m-5
dependencies: []
priority: medium
ordinal: 62000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create a task to never remove the discard side chat, now it can just force you to summarize with the message \"This side chat changed things · summarize to keep main informed\"".

Current behaviour, from the code: a side chat that changes anything loses Discard. `extensions/side-chat/web.tsx:336` renders the button only when `can.discard` is true, the `discard` action refuses with a "has effects" error, and `extensions/side-chat/test/web/side-chat.test.ts:21` holds the rule as "offers Discard only while the side chat changed nothing".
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
## Triage 2026-12-09, checked at 3660126c

Origin: #32629, "create a task to never remove the discard side chat, now it can just force you to summarize with the message "This side chat changed things · summarize to keep main informed"". Created in commit 765c50015. Siblings: ULT-49.

Record: type none; no criteria and no plan; no open points.

Estimate: complexity 3, effort 3, uncertainty 3; one branch.
- One owner folder, `extensions/side-chat`, and 6 files in scope: `web.tsx`, `logic.ts`, `refs.ts`, `README.md`, `test/web/side-chat.test.ts` and `test/side-chat.test.ts`. Two tests assert the refusal today, and the open point is the reason recorded in the README.

Claims tested:
- "`extensions/side-chat/web.tsx:336` renders the button only when `can.discard` is true": holds. Evidence: `sed -n '325,350p' extensions/side-chat/web.tsx` prints `{can.discard && (` at line 336.
- "the `discard` action refuses with a "has effects" error": holds. Evidence: `sed -n '105,160p' extensions/side-chat/server.ts` prints `throw new Error(`Side chat #${id} has effects; inject its summary instead`)` at server.ts:140.
- "`extensions/side-chat/test/web/side-chat.test.ts:21` holds the rule as "offers Discard only while the side chat changed nothing"": holds. Evidence: line 21 of that file is `it('offers Discard only while the side chat changed nothing', () => {`.
- "a side chat that changes anything loses Discard": holds. Evidence: `grep -n discard extensions/side-chat/logic.ts` returns logic.ts:49 `return { inject: live, discard: live && !side.effects, locked: live && !!side.effects }`.
- "force you to summarize with the message "This side chat changed things · summarize to keep main informed"": false. Evidence: `grep -rn 'keep main informed' .` returns `extensions/side-chat/web.tsx:331`, so the text already shows while `can.locked` is true; the work left is the Discard rule, not this text.
- Title: the title and the description agree.

Paths checked: `extensions/side-chat/web.tsx`, `extensions/side-chat/logic.ts`, `extensions/side-chat/server.ts`, `extensions/side-chat/refs.ts`, `extensions/side-chat/README.md`, `extensions/side-chat/test/web/side-chat.test.ts`, `extensions/side-chat/test/side-chat.test.ts`.

Context:
- Today: `endings()` in `logic.ts:47-50` returns `discard: live && !side.effects`, the footer renders Discard from `can.discard` and shows the "changed things" line from `can.locked`, and `discard` throws `Side chat #N has effects; inject its summary instead`. The package test `test/side-chat.test.ts:343` and `:353` expect `/has effects/`.
- Decided: "`effects` is sticky and committed **before** a potentially effectful tool executes. It deliberately locks Discard even if that call subsequently fails: a crash must not leave an effect behind while Discard is still permitted." (`extensions/side-chat/README.md:29`). This task reverses that rule.
- related: ULT-52, the same owner folder `extensions/side-chat` and the same footer.
- Milestone: m-5 "Side chat improvements" fits, because ULT-52 works in `extensions/side-chat` and ULT-47 and ULT-58 are side chat tasks.

Suggestions:
- type: feature, because the task removes a restriction on a side chat and the task already carries the `feature` label.

Questions for the user:
- What happens to the reason at `extensions/side-chat/README.md:29` when Discard stays available, because a side chat that already ran an effectful tool could then be thrown away with no summary in main?

Not checked: the rendered footer in a browser, because a UI repro is out of reach; the note tests only the pure functions that the footer calls. The e2e test `extensions/side-chat/test/e2e/side-chat-composer.test.ts` was not run.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Closed without implementation. ULT-95.2 removes side chat and its Discard action: a thread ends by closing it, and the source keeps a line under the message and a row in the sidebar, so no summary is needed to keep the source informed and no Discard exists to protect.
<!-- SECTION:FINAL_SUMMARY:END -->
