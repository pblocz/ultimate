---
id: ULT-115
title: Let an agent wait on a background process with one call
status: To implement
assignee: []
created_date: '2026-12-13T17:42:15Z'
updated_date: '2026-12-13T19:39:13Z'
labels:
  - tools
milestone: m-4
dependencies: []
priority: medium
ordinal: 141000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "we added recently a background process extension to run things on the background. It's working fine, but I can see that agents are not using the wait command for it and just do a slip."

The review found that the `process` tool has no `wait` operation, so an agent that starts a long command has no call that blocks: it waits with a `bash` sleep and then polls `status`. The user chose to add `wait` to the `process` tool. The details are decided in the refinement of this task.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `wait` stays pending while the process runs, then returns its state, its exit code or stop reason, and the tail of its output. Check: one fast test: a `wait` on a fake group that has not ended gives no result; the group then ends with code 3 and one line, and the call returns `done`, 3 and that line.
- [ ] #2 A `wait` whose process ends at the same moment as the message about its end returns the end, not the interrupted notice. Check: one fast test: a wait with a steer delivered as the group ends returns `done` with its exit code.
- [ ] #3 The cap is 600 s by default and `timeout` overrides it; at the cap the call returns the record and the tail with the line that the process is still running, and the group is not stopped. Check: one fast test on a group that never ends: the call with no `timeout` returns that line, the call with `timeout: 0` does the same, the fake group received no stop, and the default cap is 600 s.
- [ ] #4 A cancelled `wait` ends with `[Cancelled by the user after Ns; <id> keeps running.]`, and the group is not stopped, also when the cancel arrives after the wait started. Check: one fast test over the tool call with a fake watch that delivers the cancel after the call starts.
- [ ] #5 A steering message ends a `wait` the same way, with `[Interrupted by a steering message after Ns; <id> keeps running.]`, also when the steer arrives after the wait started. Check: one fast test over the tool call with a fake inbox watch that delivers the steer after the call starts.
- [ ] #6 The cancel marks the call id and drops the marks of calls no longer running; a call that is not running fails with its message. Check: one fast test over the marking with a running set and with one that omits the call.
- [ ] #7 The × on a running wait card sends the cancel for that call. Check: one fast web card test that clicks the × and asserts the action call carries the call id.
- [ ] #8 When the group of a process the task watches ends, one input enters its conversation with the entry kind `processes.ended`, the exit code and the last lines, and an idle conversation starts a run for it. Check: one fast test over the durable harness: the entries hold one `processes.ended` input with the record, and a run starts.
- [ ] #9 A process the user kills while the agent is idle sends the notice, with the reason `killed`. Check: one fast test over the durable harness: a kill of a watched process puts one `processes.ended` input with that reason in the entries.
- [ ] #10 A process that ended inside its own `run` call sends no notice, and a conversation that concludes while its process runs gets none after its task stops. Check: one fast test over the durable harness: neither conversation holds a `processes.ended` input.
- [ ] #11 The `process` tool's description names `wait` and says when to use it. Check: one fast test reads the registered tool's description.
- [ ] #12 The guidance an agent reads recommends waiting on a process instead of sleeping: the prompt's `process` line names `wait`, the bash `interruptible` line stays as it is, and the codemode note points at the process wait. Check: one fast test in `extensions/prompt/` renders the tools section for an agent with `process` and `bash` and shows both lines; one fast test in `extensions/codemode/` renders the codemode section for an agent with `codemode` and `process` and shows the wait sentence.
- [ ] #13 The arrow finds the call that started the process among the entries the page holds, is absent when the call is not there, and a click reveals that entry with its call id. Check: one fast web test of the finder with entries that hold the call and entries that do not; one fast web card test that the click emits the reveal.
- [ ] #14 The cards show their states: the wait card the command, `wait p1`, the elapsed time, the output and the ×; the end card the icon of the end, and it is folded when the process ended cleanly and open when it failed or was stopped; the call at the cap reads `still running`. Check: one fast web card test for each of the three.
- [ ] #15 The cards match the approved images at desktop and phone width, in the dark and light theme. Check: four screenshots of a preview next to `process-cards.png` and `process-cards-phone.png`.
- [ ] #16 The README lists `wait` in its operations table and explains the cap and its override, the wake, the cancel and the end card. Check: read `extensions/processes/README.md`.
- [ ] #17 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

An agent that starts a long command with the `process` tool has no call that waits for its end. The operations are `run`, `list`, `status`, `output` and `kill`, and `run` returns after one second. So an agent that wants a build's result sleeps with `bash` and reads `status`, one tool round per check. And nothing tells a conversation that a process ended: the task that watches the process commits its end with `result: null`, leaves the Tasks panel, and the model learns of the end only when its next turn asks.

**Why:** the user's words: "when the process finishes it sends a message, a steering message to the parent so it knows it has finished and then the behavior is normally you don't need to do anything because you are going to get notified or you can Wait for it actively with a wait and that way you will block any new message until it finishes." Success: an agent either waits in one call or ends its turn and is woken with the end, and neither route is a sleep loop.

### Outcome

A finished process sends one message into the conversation that started it, and the `process` tool blocks on a process with `wait`, which the user can cancel and a steering message can end.

### Approach

The durable task that watches a process already waits for the end of its group; the new `wait` operation reuses that wait. When the group ends, the task sends one input into its conversation, with a `processes.ended` entry: the message says how the process ended and shows the last lines it printed, and the transcript draws it as a card in the shape of the process card. The `wait` operation awaits the same end, raced against its time cap, a steering message and the user's cancel, and returns the record with the tail of the output.

The cancel copies the shape `bash` uses today: a durable conversation document of cancelled calls, a user-only `cancel { callId }` action, a watch inside the call, and the × on the running card. The card's arrow reveals the `run` call that started the process, from the call id the record already keeps.

![The approved cards: the running process with its Kill ×, a running wait with the arrow and the ×, the end of a failed process, the end of a clean one, and a wait at the cap](../assets/ult-115/process-cards.png)

![The same cards at phone width](../assets/ult-115/process-cards-phone.png)

```mermaid
flowchart TD
  run["process run p1"] --> task["the durable task that watches p1"]
  task -- "the group ended" --> end{"how it ended"}
  end -- "exit code or stop reason" --> input["input into the conversation: processes.ended card"]
  wait["process wait p1"] -- "the end, raced with cap, steer, cancel" --> record["the record and the tail"]
```

### Scope

**Size:** one branch.

**Follow-up tasks:** decide the shared design of the tool-call cancel: `coding-tools` and `processes` will each hold the cancel document, its action and its watch. This task copies the shape on the user's decision.

**Non-goals:**
- Do not change `bash`: its cancel and its `interruptible` behavior stay as they are.
- Do not wake a conversation that has concluded.
- Do not send a message for a process that ended inside its own `run` call: that result already carries the end.
- Do not wait on several processes in one call.
- Do not change how a process is started, stopped, listed or read.

**Files:**
- `extensions/processes/server.ts`, `runner.ts`, `refs.ts`, `web.tsx`, `README.md`: the `wait` operation, the cancel, the wake, the two cards and the link.
- `extensions/processes/test/processes.test.ts` and `extensions/processes/test/web/`: the tests.
- `extensions/prompt/server.ts` and `extensions/prompt/test/`: the `process` line in the tool guidance.
- `extensions/codemode/server.ts` and `extensions/codemode/test/`: the codemode note's wait sentence.

### Decisions

1. The wake: when a process's group ends, the extension sends a message into the conversation that started it, as a steering message, so an idle agent is woken and a busy one gets it at its next boundary. `wait` stays as the active route, and the two routes do not exclude each other. [user]
2. The cap: one `wait` call blocks 600 s by default, and an optional `timeout` in seconds overrides that. At the cap the result says the process is still running, and the agent waits again. [user]
3. The user can interrupt a running `wait`, as the user can stop a running bash call. The control is the ×, the same as bash's cancel, with the tooltip "Cancel this wait; the process keeps running". [user]
4. The guidance: the change corrects the text that names the sleep: the tool description, the README, one `process` line in the prompt's tool guidance, and the codemode note. The bash `interruptible` text stays. [user]
5. A wait card and an end card carry a link to the `run` call that started the process. [user]
6. The cancel mechanism is a copy of the `coding-tools` shape, not a shared helper. The follow-up task owns the shared design. Rejected: moving the shared part to `lib/` now, because the user wants the shared design, with any further refactor, settled in its own task. [user]

### Choices I made

- A steering message ends a running `wait`, with the notice an interruptible bash call gives; the process keeps running. Reason: a wait must not hold a steer for 600 s, and the same behavior already serves bash and the browser.
- A `wait` whose process ends in the same moment as the message about its end returns the end, not the notice: the record decides what happened, and the notice would be wrong.
- The wait card names the process by its command, and shows the elapsed time and the output as it grows, so the reader sees what is being waited for.
- The end card follows the end: a check for exit 0, a red × for another code, the warning mark for a stop. It opens when the process failed or was stopped, and stays folded when it ended cleanly.
- The message and the card carry the last 20 lines the process printed. The whole tail stays in the record, one `status` call away: a 200-line tail in every message would spend context the agent did not ask for.
- A `wait` also ends when the process stops, whatever stopped it: the group's end is the end.
- A kill from the card wakes the conversation too: a user may kill a process while the agent is idle, and the agent must know.
- The arrow shows only when the started call is among the entries the page holds; a click reveals it, opening a folded run when it is inside one.

### Plan

1. Add `wait` to the tool schema and its wait helper with the cap; criteria 1 to 3.
2. Copy the cancel mechanism into `extensions/processes/` (document, user-only action, watch); criteria 4, 6 and 7.
3. Send the notice from the watching task with the `processes.ended` entry; criteria 8 to 10.
4. Draw the two cards with the ×, the arrow and the entry renderer; criteria 5, 13 and 14.
5. Correct the four guidance texts; criteria 11, 12 and 16.
6. Preview at desktop and phone, dark and light, against the approved images; criterion 15.
7. Review the branch diff with the `reviewer` subagent, and fix each P0 to P2 finding; criterion 17.
8. Run the project's check and the fast tests of `extensions/processes/`, `extensions/prompt/` and `extensions/codemode/`, including the web tests.

Post-landing checks: none.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #187262. Scope decision (user, message 2066): add the `wait` operation and fix the text that tells agents to sleep. That text is the `process` tool description and `extensions/processes/README.md`, one `process` line in the tool list of `extensions/prompt/server.ts`, and the codemode note in `extensions/codemode/server.ts` that says "wait with a bash sleep". The bash `interruptible` text stays, because it still covers a command that bash runs itself. Reason: the review of the origin conversation found that the agent follows the only wait rule that it reads.

Refinement in progress, #187262. Cap decision (user, message 2072): one `wait` call blocks for at most 600 s, the same ceiling as the bash tripwire, and an optional `timeout` in seconds overrides it. When the cap passes, the process keeps running and the result gives its record with the last output and a line that it is still running, so the agent calls `wait` again. The user also asked that a wait call be interruptible by the user, as a running bash command is (the cancel control on its card).

Refinement in progress, #187262. Wake decision (user, message 2082), which extends the earlier scope: when a process's group ends, the extension sends a message into the conversation that started it, as a steering message, so an idle agent is woken and a busy one gets it at its next boundary. The message carries the end of the process. `wait` stays as the active route for an agent that wants to block on the end, and the two routes do not exclude each other. The user's words: "when the process finishes it sends a message, a steering message to the parent so it knows it has finished ... or you can Wait for it actively with a wait and that way you will block any new message until it finishes." No wake exists today: the `processes.run` task ends with `result: null` and nothing submits an input.

Refinement in progress, #187262. Cancel and link decisions (user, message 2096): the cancel mechanism is a copy of the shape `coding-tools` uses today (a durable conversation document of cancelled calls, a user-only `cancel { callId }` action, a watch inside the call, and the × on the running card), kept inside `extensions/processes/`; a follow-up task will settle the shared design of that mechanism for both extensions. The wait card and the end card also get a link to the `run` call that started the process, from `meta.call`, which the record already keeps. Rejected for now: moving the shared part to `lib/` in this task, because the user wants the shared design, with any further refactor, decided in its own task.

Refinement in progress, #187262. Control decision (user, message 2094): the control on a running `wait` card is the same × as bash's cancel, with the tooltip "Cancel this wait; the process keeps running". The user chose it over a distinct stop icon after seeing both mocks.

Refinement in progress, #187262. Independent review of the draft (refinement-review subagent) and its results. (1) The wake was proven only by an entry in history; the checks now also show that an idle conversation starts a run, that a card kill sends the notice with its reason, and that a process which ends inside its own `run` call and a concluded conversation get none. (2) A `wait` could return at once and still pass; the check now shows the call pending before the group ends, and the default cap is checked at 600 s through the host's value, with `timeout` as the override; no fake clock is needed because the cap is a value the test reads. (3) The cancel and the steer were proven by a mark in place; they are now delivered after the wait starts, the marking is checked with a running set, and the × click is a fast card test instead of a preview click. (4) The arrow was proven by a lookup alone; a card test now checks the click and the absence of the arrow. (5) The guidance checks asserted only a word; they now check that the `process` line recommends the wait, that the bash `interruptible` line stays, and that the codemode note points at the wait. (6) The end must win over a steer that arrives with it, and 600 s is the default, not a ceiling: a criterion for the end winning was added, and the wording changed. (7) The Approach and the Plan no longer name internal helpers or the order of the operations, and the plan runs the check with the fast tests of the changed folders.

Refinement in progress, #187262. Approved by the user on 2026-12-13 in #187262 (message 2105). The plan, the 17 acceptance criteria and the review report below are recorded as approved. The approved look is `backlog/assets/ult-115/process-cards.png` with its phone-width version, both a mock built with the app's stylesheet.

Refinement review, shown with the approved draft. The review was independent (the `refinement-review` subagent read the draft and the code). No criterion needs a landing. (1) The wake was proven by an entry in history only: fixed, criterion 8 also shows that an idle conversation starts a run, criterion 9 covers a kill from the card and its reason, and criterion 10 covers a process that ends inside its own `run` call and a concluded conversation, checked after its task stops. (2) A `wait` could pass while returning at once: fixed, criterion 1 checks that the call is pending before the group ends, and criterion 3 reads the host's default cap at 600 s and checks `timeout` as the override; no fake clock is needed because the cap is a value the test reads. (3) A mark already in place does not prove the cancel or the steer reaches a running wait: fixed, criteria 4 and 5 deliver each after the call starts, criterion 6 checks the marking with a running set, and criterion 7 replaces the preview click with a fast card test of the ×. (4) The lookup test does not prove the arrow works: fixed, criterion 13 adds a card test for the click and for the absent arrow, and criterion 14 adds the fold states, the live output and `still running`; the screenshots stay for the look only, in criterion 15. (5) The text checks asserted only a word: fixed, criterion 12 asserts that the `process` line recommends the wait, that the bash `interruptible` line stays unchanged, and that the codemode note points at the wait; criterion 16 adds the default and its override. (6) A steer that arrives with the end could turn a clean end into an interruption, and 600 s is a default, not a ceiling: fixed, criterion 2 makes the end win, and Decision 2 and criterion 3 say "by default" and "overrides". (7) The Approach and the Plan carried internal helper names and the order of the operations: fixed, the Approach names the reuse without helper names, the Plan no longer orders internals, and the last step names the check and the fast tests of the changed folders.

The follow-up task for the shared cancel design is filed as ULT-116.

Correction to the note above: the follow-up task for the shared cancel design is ULT-117, not ULT-116.
<!-- SECTION:NOTES:END -->
