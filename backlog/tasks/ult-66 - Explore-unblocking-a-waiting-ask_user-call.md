---
id: ULT-66
title: Explore unblocking a waiting ask_user call
status: To refine
assignee: []
created_date: '2026-12-07T23:36:14Z'
updated_date: '2026-12-09T20:00:43Z'
labels:
  - questions
  - automations
  - tools
milestone: m-4
dependencies: []
ordinal: 77000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words, from the ULT-64 refinement (#48318): "A automation being blocked is a different issue. We probably should create a follow-up task to explore against unblocking ask users."

Context: after ULT-64, an automation run can call `ask_user`. The call waits up to 24 hours (`PARKED_DEADLINE_MS`, `extensions/messages/parked.ts:16`). While a run is in progress, each next fire of its automation is recorded as `skipped` (`extensions/automations/scheduler.ts:168-170, 218-220`), so an unanswered card stops a schedule. `extensions/messages/README.md:87-89` says: "A parked call assumes the user is present. [...] Nothing ends a park but the answer, the dismissal, the timeout and Stop. An automated unblock is not built yet."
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
## Triage 2026-12-09, checked at 9ff17c9d

Origin: #48318, "A automation being blocked is a different issue. We probably should create a follow-up task to explore against unblocking ask users." The words are the user's card answer 827 (entry 53203). Created in 0a6387bed. Siblings: ULT-65.

Record: type none; no criteria and no plan; no open points.

Estimate: complexity 3, effort 3, uncertainty 3; likely split.
- Two owner folders: `extensions/messages` (`parked.ts`, `ask-user.ts`, `send.ts`, `README.md`, `test/parked.test.ts`) and `extensions/automations` (`scheduler.ts`). A control on the card would add `web/`. The task does not bound what may end a park, so that choice needs the user.

Claims tested:
- "The call waits up to 24 hours (`PARKED_DEADLINE_MS`, `extensions/messages/parked.ts:16`)": holds. Evidence: `grep -n PARKED_DEADLINE_MS extensions/messages/parked.ts` prints `16:export const PARKED_DEADLINE_MS = 24 * 60 * 60 * 1000`, and `parked.ts:19` caps a call's own `timeout` at `24 * 60 * 60` seconds.
- "after ULT-64, an automation run can call `ask_user`": holds. Evidence: `grep -n 'Every conversation except a subagent can use' extensions/messages/README.md` prints `24:`, and line 25 names "automation runs"; `send.ts:39-41` refuses only a subagent's message to anyone but its parent, and `parentIn` (`addresses.ts:10-13`) returns a parent only for a conversation in the owner's `Subagents` record.
- "each next fire of its automation is recorded as `skipped`": holds. Evidence: `grep -n "const skip =\|status: 'skipped'" extensions/automations/scheduler.ts` prints `168:    const skip =` and `220:      a.runs.push({ ... status: 'skipped' })`, and line 168 tests `a.runs.some((r) => r.status === 'running')`.
- "Nothing ends a park but the answer, the dismissal, the timeout and Stop. An automated unblock is not built yet.": holds. Evidence: `grep -rn -i unblock extensions/ web/src` prints only `extensions/goal/README.md:19`, `extensions/messages/README.md:88` and `extensions/sounds/conductor.ts:34` (audio); `answer()` and `dismiss()` (`extensions/messages/api.ts:77-92`) are called only from the card, `extensions/voice-live/server.ts:953-957` and the watchdog's own card.
- Title: the title and the description agree.

Paths checked: `extensions/messages/parked.ts`, `extensions/messages/README.md`, `extensions/automations/scheduler.ts`.

Context:
- Today: `ask_user` sends a card and parks the call on a `QuestionAnswered` signal keyed by the message id (`parked.ts:69-83`). The call resumes with the answer or the dismissal, reads the timeout as `timedOut` (`ask-user.ts:76-78`), and a Stop ends the park (`README.md:81`). An automation run that parks keeps its run `running`, so its later fires start nothing (`scheduler.ts:168-170`). `README.md:85-88` states one park for every conversation except a subagent.
- ULT-64.1 (Done) leaves the unblock to this task: "Do not add an unblock or a shorter limit for a waiting `ask_user` call. ULT-66 owns that."
- ULT-64 (Done) created the follow-up: "Follow-up ideas from this refinement: ULT-65 (record who started a branch), ULT-66 (unblock a waiting ask_user call)."
- related: ULT-49, shares `extensions/messages/README.md` and the subject of a tool that waits for a person, with a different outcome.
- related: ULT-40, shares `extensions/messages` and the waiting-question subject, with a different outcome.
- related: ULT-59, shares `extensions/automations/scheduler.ts`, with a different outcome.
- Milestone: m-4 "Improvements to tools"; it fits, because ULT-49 and ULT-72 in it are about how an agent tool behaves.

Suggestions:
- type: `spike`, because the title says "Explore", `backlog/config.yml` lists `spike` in `types`, and the task has no type and no criteria.

Questions for the user:
- Should an automated unblock reach every parked call or only an automation run's call, because `README.md:85-88` describes one park for every conversation and the origin names only a blocked automation.
- Is the deliverable a report or a change to the park, because the title says "Explore" and the task holds no type, no criteria and no plan.

Not checked: the writer of the park's `expired` state and the watchdog's treatment of a parked automation run were not traced, because no claim in the task depends on them.
<!-- SECTION:NOTES:END -->
