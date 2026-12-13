---
id: ULT-115
title: Let an agent wait on a background process with one call
status: To refine
assignee: []
created_date: '2026-12-13T17:42:15Z'
updated_date: '2026-12-13T19:35:56Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #187262. Scope decision (user, message 2066): add the `wait` operation and fix the text that tells agents to sleep. That text is the `process` tool description and `extensions/processes/README.md`, one `process` line in the tool list of `extensions/prompt/server.ts`, and the codemode note in `extensions/codemode/server.ts` that says "wait with a bash sleep". The bash `interruptible` text stays, because it still covers a command that bash runs itself. Reason: the review of the origin conversation found that the agent follows the only wait rule that it reads.

Refinement in progress, #187262. Cap decision (user, message 2072): one `wait` call blocks for at most 600 s, the same ceiling as the bash tripwire, and an optional `timeout` in seconds overrides it. When the cap passes, the process keeps running and the result gives its record with the last output and a line that it is still running, so the agent calls `wait` again. The user also asked that a wait call be interruptible by the user, as a running bash command is (the cancel control on its card).

Refinement in progress, #187262. Wake decision (user, message 2082), which extends the earlier scope: when a process's group ends, the extension sends a message into the conversation that started it, as a steering message, so an idle agent is woken and a busy one gets it at its next boundary. The message carries the end of the process. `wait` stays as the active route for an agent that wants to block on the end, and the two routes do not exclude each other. The user's words: "when the process finishes it sends a message, a steering message to the parent so it knows it has finished ... or you can Wait for it actively with a wait and that way you will block any new message until it finishes." No wake exists today: the `processes.run` task ends with `result: null` and nothing submits an input.

Refinement in progress, #187262. Cancel and link decisions (user, message 2096): the cancel mechanism is a copy of the shape `coding-tools` uses today (a durable conversation document of cancelled calls, a user-only `cancel { callId }` action, a watch inside the call, and the × on the running card), kept inside `extensions/processes/`; a follow-up task will settle the shared design of that mechanism for both extensions. The wait card and the end card also get a link to the `run` call that started the process, from `meta.call`, which the record already keeps. Rejected for now: moving the shared part to `lib/` in this task, because the user wants the shared design, with any further refactor, decided in its own task.

Refinement in progress, #187262. Control decision (user, message 2094): the control on a running `wait` card is the same × as bash's cancel, with the tooltip "Cancel this wait; the process keeps running". The user chose it over a distinct stop icon after seeing both mocks.

Refinement in progress, #187262. Independent review of the draft (refinement-review subagent) and its results. (1) The wake was proven only by an entry in history; the checks now also show that an idle conversation starts a run, that a card kill sends the notice with its reason, and that a process which ends inside its own `run` call and a concluded conversation get none. (2) A `wait` could return at once and still pass; the check now shows the call pending before the group ends, and the default cap is checked at 600 s through the host's value, with `timeout` as the override; no fake clock is needed because the cap is a value the test reads. (3) The cancel and the steer were proven by a mark in place; they are now delivered after the wait starts, the marking is checked with a running set, and the × click is a fast card test instead of a preview click. (4) The arrow was proven by a lookup alone; a card test now checks the click and the absence of the arrow. (5) The guidance checks asserted only a word; they now check that the `process` line recommends the wait, that the bash `interruptible` line stays, and that the codemode note points at the wait. (6) The end must win over a steer that arrives with it, and 600 s is the default, not a ceiling: a criterion for the end winning was added, and the wording changed. (7) The Approach and the Plan no longer name internal helpers or the order of the operations, and the plan runs the check with the fast tests of the changed folders.
<!-- SECTION:NOTES:END -->
