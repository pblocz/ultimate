---
id: ULT-66
title: Explore unblocking a waiting ask_user call
status: Done
assignee: []
created_date: '2026-12-07T23:36:14Z'
updated_date: '2026-12-12T03:04:45Z'
labels:
  - questions
  - automations
  - tools
milestone: m-4
dependencies: []
type: feature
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `ask_user` with `wait: false` returns a result naming the message id and does not park: the run reaches its next tool round without an answer. Check: `pnpm test extensions/messages/`.
- [x] #2 The card of a `wait: false` call stays open, and its answer reaches the asker as an input reading `Answer to message N:`, with no second card. Check: `pnpm test extensions/messages/`.
- [x] #3 A call without `wait` parks as today: the existing `timeout` and expiry tests pass unchanged. Check: `pnpm test extensions/messages/`.
- [x] #4 A card asked with `wait: false` does not hold its run open: the run ends its turn normally, and the next fire starts a run instead of being recorded `skipped`. Check: `pnpm test extensions/automations/`.
- [x] #5 A Codemode script can ask with `wait: false` and continue; a waiting call from a script is still refused, and its message names `wait: false`. Check: `pnpm test extensions/messages/`.
- [x] #6 The tool description, the messages prompt section and the `message-decisions` skill state the flag, its default, and that an unanswered card is not approval. `extensions/messages/README.md` gives the default, the script rule and the answer path. `extensions/automations/README.md` says a card asked with `wait: false` does not hold the schedule, and that its later answer is an ordinary turn in the run's conversation rather than a new run result. Check: read the files.
- [x] #7 `pnpm check` passes.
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

Every `ask_user` call parks until the answer or its timeout. A run that asks therefore keeps its turn open. In an automation run that costs the schedule: each later fire is recorded `skipped` while the run waits, for up to 24 hours. In a branch or a chat it costs the turn: the agent cannot finish work that does not need the answer, and a message you type waits behind the card.

**Why:** "A automation being blocked is a different issue. We probably should create a follow-up task to explore against unblocking ask users." and later "have an explicit flag so whoever is sending the ask can decide if it wants to park to wait for the user or if it wants to be an unblock ask".

### Outcome

An `ask_user` call with `wait: false` posts the same card, returns a result at once, and the answer arrives later as a new input. A call without `wait` keeps today's park.

### Approach

`wait` is an optional boolean, true by default, so every existing caller keeps the park. With `false`, `ask-user.ts` sends the card through `send()` without the park option and returns a text result. The message then carries no park marker, which is exactly a card whose call is gone: `send()` records the user's reply and its delivery hands the asker `Answer to message N:` as an input. That path exists today and has a test, so the flag adds no signal, deadline or task.

```mermaid
sequenceDiagram
  participant A as asker
  participant M as messages
  participant U as user
  A->>M: ask_user { wait: false }
  M->>U: question card
  M-->>A: asked as message N, no wait
  Note over A: turn continues or ends
  U->>M: answer to message N
  M-->>A: new input: Answer to message N
```

Upstream keeps the other model: its `ask` ends the run after its tool round, records the admitted card as the run's answer, and steers an answer into a busy asker. That machinery reads a card out of a tool round; our reply already names its card by `re`, so none of it is needed for this flag.

### Scope

**Size:** small change: one tool, the three texts that teach it, its docs and tests, and one line in the automations README.

**Follow-up tasks:**
- ULT-97 Let the user continue a waiting `ask_user` call without closing its card: a control on an open card releases the call that waits on it, the card stays answerable, and a release that meets an answer in the same commit is settled once.

**Non-goals:**
- Do not change the default, the 24-hour deadline or the 30 s to 24 h bounds. A call without `wait` parks as today.
- Do not add a control to the card. ULT-97 owns it.
- Do not change `report_user`, or make a message to the user end a turn.
- Do not change how a reply to a question is delivered for other messages.

**Files:**
- `extensions/messages/ask-user.ts`: the `wait` parameter, the result text, the script rule.
- `extensions/messages/server.ts`: the one prompt line that says the call waits.
- `extensions/messages/skills/message-decisions/SKILL.md`: the same rule where the skill states it.
- `extensions/messages/README.md`: the tool row and the park section.
- `extensions/messages/test/messages.test.ts`: the tests, including the Codemode case.
- `extensions/automations/test/automations-triggers.test.ts`: a run that asks with `wait: false` and the next fire.
- `extensions/automations/README.md`: one line about an asking run and the schedule.

### Decisions

1. The deliverable: a product change, after this refinement explores the options. [user]
2. Scope: automation runs, branches and chats, through one explicit flag on the call. [user]
3. `wait: false` returns without ending the turn; the card stays open and the answer arrives as a new input. [user]
4. The default stays the park; the flag only adds a way out. [user]
5. The rule for choosing `wait: false` goes in the tool description, the messages prompt section and the `message-decisions` skill, so an agent reads one rule. [user]

### Choices I made

- The parameter is `wait`, true by default: the tool's own descriptions ("parks until the answer") stay true, and `wait: false` reads as the behaviour it changes.
- A waiting call from a Codemode script stays refused; a `wait: false` call from a script is allowed, and the refusal message names `wait: false`. The refusal exists because a script cannot wait, which no longer applies.
- `timeout` with `wait: false` is refused with its own guided error and no card is sent: a wait that does not happen has no duration.
- The answer keeps the existing reply delivery, which follows up a busy asker rather than steering it, so an agent that continues its own work reads the answer at its next turn. Upstream steers answers instead; changing that here would change every reply.
- The result text carries the message id, that the answer arrives as a new input, and that the model continues only work that does not need the answer. Its wording is the implementer's.
- The flag does not end a turn: an agent that asks with `wait: false` decides whether to continue or finish, as it would without the card. The answer to a card asked by an automation run arrives after that run is `done`, as an ordinary turn in the run's conversation rather than a new run, so subscribers got only the run's own result.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-12 in #107681.

Rejected: adopt upstream's model, where `ask` ends the run after its tool round and is recorded as the run's answer. It answers a different problem (a card read out of a tool round) and the user chose a call that returns without ending the turn.
Rejected: shorten the default wait, or cap the wait of an automation run. It leaves the run open and only shortens it; the card still holds the schedule.
Rejected: have an automation react to the answer. `user.input` carries no answer text, and delivery that must happen once stays a direct call (`docs/extensions/events.md`), so the existing reply delivery owns it.
Rejected: keep the anonymised exploration as the deliverable. The user asked for a product change after the exploration.

Related: ULT-97 files the card control the user did not put in this task.
The type changed from none to `feature`; the milestone stays m-4.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 793ecff23202ca67ffbcffc87b2a62d293bfa95b on ulti-agent-main (#24069), 3 commits.

- Override for backlog.audit: The user approved the three files outside the Files list in this conversation on 2026-12-12: extensions/messages/parked.ts keeps the new result text with answeredResult and timedOut, extensions/messages/test/parked.test.ts keeps the two tool-level refusal tests next to the existing Codemode refusal test, and extensions/questions/README.md gains one clause so its statement that ask_user waits stays true.

`ask_user` takes an optional `wait` flag, true by default, so every existing caller keeps the park. With `wait: false` the call sends the card without the park marker and returns at once with a result naming the message id, so the run reaches its next tool round; the answer later arrives as an input reading `Answer to message N:` and posts no second card. Two refusals stay guided before any card commits: `timeout` with `wait: false`, and a waiting call from a Codemode script, whose error now names `wait: false`; a `wait: false` call works in a script. The tool description, the messages prompt section, the `message-decisions` skill and both READMEs state the flag, its default and that an unanswered card is not approval. The branches' evidence covers all seven criteria: the messages tests show the return, the answer path and the two refusals, the automations test shows two consecutive runs both `done` instead of the second fire skipped, and both commits state `pnpm check` passes. The full `pnpm test` reports timeouts in unrelated suites that pass alone, as the branch reports; the lander runs it after this audit. Three files outside the plan's Files list were approved by the user on 2026-12-12.
<!-- SECTION:FINAL_SUMMARY:END -->
