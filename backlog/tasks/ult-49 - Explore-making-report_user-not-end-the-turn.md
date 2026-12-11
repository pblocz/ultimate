---
id: ULT-49
title: Explore making report_user not end the turn
status: To refine
assignee: []
created_date: '2026-12-06T19:27:16Z'
updated_date: '2026-12-09T19:52:43Z'
labels:
  - spike
  - tools
milestone: m-4
dependencies: []
priority: medium
ordinal: 60000
complexity: 3
effort: 2
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "exploring making report_user not end the turn".

Current behaviour, from the code: `report_user` ends the turn. `extensions/messages/tools.ts` returns `control: { terminate: true }` for it when no delivered message is still owed a reply, and `extensions/messages/README.md` says "It ends the turn unless there is a delivered message still owed a reply."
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
From the ULT-64 refinement (#48318), with the user's decision: ULT-64 gives `report_user` the same permission rule as `ask_user` (any conversation except a subagent). The refinement of ULT-49 also decides whether to remove `report_user`.

Usage data from #48318, store from 2026-12-05 16:22 to 2026-12-07: 35 calls in 10 conversations, all on 2026-12-05 and 2026-12-06 (363 `ask_user` calls in the same period). An earlier @ultimate conversation, #4251: 9 calls, mostly screenshots with `images: "latest"` and a caption. Eight branches: 25 calls, mostly drafts and status lines before an `ask_user` card. One ordinary chat, #33584: 1 call, refused.

What removal would lose: the "finished" sound for an @ultimate update after a run that an agent woke (`sounds/cues.ts:35-48`), the record in the message log, the one way to send the user an image without a question, and a path for an update in the middle of a turn. Upstream removed one-way messages to the user ("Write to the user in your final answer", `HazAT/ultimate` `fb35b4e9`, `extensions/messages/server.ts`).

## Triage 2026-12-09, checked at 266b729b

Origin: #27383, "create a task for exploring making report_user not end the turn". Created in 69c41289e. Siblings: none.

Record: type none; no criteria and no plan; no open points in the task.

Estimate: complexity 3, effort 2, uncertainty 3; size: report.
- The report covers extensions/messages (`tools.ts`, `README.md`, `server.ts`) and extensions/sounds (`cues.ts`): two owner folders. A report adds no test, so effort is one sitting. One point needs the user, whether to remove the tool, and the usage data in the notes are not checked.

Claims tested:
- "`report_user` ends the turn": holds. Evidence: `grep -n terminate extensions/messages/tools.ts` returns line 64 `return { output, ...(owed ? {} : { control: { terminate: true as const } }) }`, and the tool description at `tools.ts:85` says "It ends your turn."
- "`tools.ts` returns `control: { terminate: true }` for it when no delivered message is still owed a reply": holds. Same line 64; the `owed` test reads the messages owed to `api.conversationId` with `isOwed`.
- "`extensions/messages/README.md` says "It ends the turn unless there is a delivered message still owed a reply."": holds. `sed -n '100,115p' extensions/messages/README.md` prints the sentence across lines 107 and 108.
- "ULT-64 gives `report_user` the same permission rule as `ask_user`": holds. `README.md:24` and `extensions/messages/server.ts:296` both print "Every conversation except a subagent can use ask_user and report_user", and `messages.test.ts:563` holds that sentence as `userRule`.
- "the 'finished' sound for an @ultimate update ... (`sounds/cues.ts:35-48`)": holds, but the line range is stale. `grep -n finished extensions/sounds/cues.ts` puts the cue at line 56, `sound: message.reply ? 'input' : 'finished'`, inside `cuesOf` at lines 41 to 58.
- "Upstream removed one-way messages to the user ('Write to the user in your final answer', `fb35b4e9`, `extensions/messages/server.ts`)": holds in this checkout. `git grep -n "Write to the user in your final answer" fb35b4e9 -- extensions/messages/server.ts` returns line 443, and the same grep at HEAD over `extensions/` returns nothing. `git branch -a --contains fb35b4e9` prints no branch, and the only remote is `pblocz/ultimate`, so "upstream" is not confirmed.
- Other claims: 2 not checked.
- Title: claims less than the task, because the notes also decide whether to remove `report_user`.

Paths checked: `extensions/messages/tools.ts`, `extensions/messages/README.md`, `extensions/messages/server.ts`, `extensions/sounds/cues.ts`.

Context:
- Today: `tools.ts` defines `agent_message` and `report_user`, and `ask-user.ts` defines `ask_user`. `ask_user` parks the call until the answer; `report_user` sends a one-way update to `user` and returns `control.terminate` when nothing is owed. The prompt at `server.ts:296` and `README.md:24` give both tools to every conversation except a subagent. `extensions/sounds/cues.ts:56` plays 'finished' for a message to the user that expects no reply.
- ULT-64.1 (Done) leaves the behaviour to this task: "Do not remove `report_user` or change when it ends the turn. ULT-49 owns that."
- ULT-50 (Done) leaves the behaviour to this task: "Do not change what `report_user` does. Only its description changes. ULT-49 owns the behavior."
- Decided: "The refinement of ULT-49 also decides whether to remove `report_user`" (the notes, from the ULT-64 refinement #48318, entry 54421: "a note on ULT-49 about removing `report_user`, with usage data").
- related: ULT-66, shares `extensions/messages/README.md` and the subject of a tool that waits for a person, with a different outcome.
- related: ULT-50, changed only the `report_user` description in `extensions/messages/tools.ts` and left the behaviour here.
- Milestone: m-4; it fits, because ULT-66 and ULT-72 in it are about how an agent tool behaves.

Suggestions:
- type: spike, because the task holds the `spike` label, names no paths to change, and delivers a report.

Questions for the user:
- Should `report_user` be removed, or kept and changed so that it does not end the turn? The notes hold both options and no decision on either.
- If the tool is removed, which of the four things the notes say removal would lose must still work: the 'finished' sound, the record in the message log, a one-way image to the user, or an update during a turn?

Not checked: the usage data in the notes, because `ultimate.trace` keeps only the newest 1000 records and they covered 2026-12-09T19:43 to 19:49. No test asserts that the run ends after `report_user`: the focused test `lets an ordinary chat report to the user` passed but asserts the delivery only. Whether a `report_user` message shows in the message log and reaches the user in the middle of a turn needs a UI run.
<!-- SECTION:NOTES:END -->
