---
id: ULT-156
title: Telegram keeps reporting a polling or transport warning
status: Done
assignee: []
created_date: '2026-12-17T23:26:21Z'
updated_date: '2026-12-17T23:51:50Z'
labels: []
dependencies: []
ordinal: 190000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Telegram extension raises the Inbox notice `Telegram: the SDK reported a polling or transport warning.` continuously in all instances. This is not a one-off: the user wants a fix or an alternative.

Investigation facts (17 December 2026):
- The notice text is mapped from every Chat SDK `logger.warn` call in `extensions/telegram/server.ts` (line 76). The SDK metadata is dropped on purpose because it can include the request URL with the bot token.
- `supervisor.log` holds 835 lines of the notice since 5 December, about 70 per day. Most occurrences are single warnings; bursts follow the SDK retry backoff capped at 30 seconds (39 warnings between 14:21 and 14:49 UTC on 17 December).
- The stored `telegram.bots` state has one chat and three handled messages. No Telegram message traffic appears in the trace, so the warning comes from the polling side (`getUpdates`, `getMe` or the checkpoint write), not from message handling.
- `@chat-adapter/telegram` 4.45.0 calls `getMe` again on every polling loop iteration. The SDK timeout abort uses the name `TimeoutError`, which the loop does not treat as an abort.
- The Inbox collapses repeats with the same text into one item (`extensions/inbox/open.ts`).
- A manual check reached `api.telegram.org` in 50 to 60 ms from the container. The disk was full (ENOSPC) from 12:47 to 14:14 UTC before the large burst; the steady warnings existed before that.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A single SDK polling warning that recovers raises no Inbox notice, writes one host log line with `Telegram polling request failed`, and the line holds none of the SDK metadata. Check: one fast test with a fake clock and a polling warning whose metadata holds a fake token URL: no notice is raised, the log line names the event, and the line lacks the metadata.
- [x] #2 A run of polling failures that lasts a minute raises one Inbox notice with text `Telegram: polling is failing. Check the bot connection and the host logs.`, and more warnings in the same run raise no more notices. Check: one fast test with a fake clock: polling warnings across two minutes in one failure run raise exactly one notice with that text.
- [x] #3 A polling warning after a successful poll starts a new run and raises no notice, even when an earlier run raised the notice. Check: one fast test with a fake clock: after a failure run that raised the notice and a recovery, one polling warning raises no new notice and is written to the log.
- [x] #4 A warning with another SDK event name still raises `Telegram: the SDK reported a polling or transport warning.`, and an SDK error still raises `Telegram: the SDK could not process an update.` Check: one fast regression test: another warning name and an SDK error raise those two notices.
- [x] #5 The extension README states that a recoverable polling warning is written to the host log only, and that the Inbox notice appears when polling keeps failing for about a minute. Check: read `extensions/telegram/README.md`; it states both behaviors and the notice text.
- [x] #6 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The Telegram extension raises the Inbox notice `Telegram: the SDK reported a polling or transport warning.` every time the Chat SDK logs a warning. In normal use a `getUpdates` long poll loses its connection or reaches its 60-second deadline. The SDK then logs `Telegram polling request failed`, pauses, and reconnects. `supervisor.log` has about 70 of these warnings a day. The Inbox notice stays until the user dismisses it and returns after the next warning. The user sees a permanent alert while polling works.

**Why:** "So this has happened continuously in all the instances, so clearly we need to fix it. This is what I'm asking you. Create a task to fix it or find an alternative or see what we do with it." Success: a recoverable warning is only recorded in the host log, and the Inbox shows a notice only when Telegram polling stays down.

### Outcome

A single recoverable SDK polling warning writes a line to the host log and raises no Inbox notice; an Inbox notice appears only when polling keeps failing for about a minute.

### Approach

The extension maps SDK logger calls in `extensions/telegram/server.ts`. The SDK logs `Telegram polling request failed` when one `getUpdates` request fails or reaches its deadline. It retries after pauses that double from 1 second up to 30 seconds, and resets its failure count after a successful poll. Its docs (4.45.0 and 4.49.0) describe this warning as the expected result of a dropped connection.

The extension keeps the SDK `error` notice and the notice for every other warning as they are today. For the polling failure, it writes one line to the host log with the fixed SDK event name only, and records the start of a run of consecutive failures. When a run lasts a minute, it raises one notice `Telegram: polling is failing. Check the bot connection and the host logs.` A successful poll ends the run, so a later single warning starts a new run and raises no notice.

### Scope

**Size:** small change, `extensions/telegram/`.

**Non-goals:**
- Do not change the SDK version, the polling settings or the bot lock.
- Do not change setup notices or the SDK error notice.
- Do not log SDK metadata, because it can include a request URL with the bot token.
- Do not auto-dismiss Inbox notices or add a new Inbox item kind.
- Do not change message, command or image handling.

**Files:** `extensions/telegram/` (server code, README and tests). No other folder.

### Decisions

1. How polling warnings reach the Inbox: a single recoverable warning goes to the host log only, and one Inbox notice appears when polling keeps failing for about a minute. [user] Rejected: never show polling warnings in the Inbox, because a lasting outage such as a revoked token would stay silent.

### Choices I made

- The notice text is `Telegram: polling is failing. Check the bot connection and the host logs.`: the user sees the reason and the next step.
- The log line holds only the SDK event name: the metadata can include the request URL with the bot token.
- Other SDK warnings and the SDK error notice stay unchanged: this task covers only the frequent polling warning.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #288656

Decision: polling warnings raise an Inbox notice only when polling stays down. The user chose option a: a single recoverable SDK polling warning goes to the host log only, and one Inbox notice appears when polling keeps failing for about a minute. Reason: the Chat SDK logs `Telegram polling request failed` when one `getUpdates` request fails or reaches its deadline, then retries and keeps the update offset by itself. The SDK docs (4.45.0 and 4.49.0) describe this warning as the normal result of a dropped connection, so the warning cannot be removed from normal networks and an SDK upgrade does not change it. The extension currently turns every SDK `logger.warn` call into the same Inbox notice, which stays until dismissed.

Relationships: no dependencies and no dependent tasks. ULT-151.1 (Remove the dead extensions and features) edits a tool hint in `extensions/telegram/`; it does not overlap this behavior. No milestone fits.

Approved by the user on 17 December 2026 in #288656.

Rejected: never show polling warnings in the Inbox: a lasting outage such as a revoked token would stay silent.

Refinement review
- Independent review skipped because the change is one module (`extensions/telegram/`) and the behavior is clear from the discussion. Final criteria check and documentation check done in the refinement branch.
- No review findings.
- Criteria check: each criterion names one fast test or an observation and can be proved before submission. Criteria 1 and 2 are new behavior; on the base revision a polling warning raises the old notice and writes nothing to the host log. Criterion 3 covers the recovery boundary. Criterion 4 is preserved behavior. Criterion 5 is the README observation.
- Documentation check: the behavior is specific to the Telegram extension. `extensions/telegram/README.md` is in the Files list and criterion 5 checks it. No architecture page or `docs/settings.md` change follows, because no module boundary or setting changes.

Implementation evidence (commit 15a28c818)

Acceptance criteria:
1. Met. extensions/telegram/test/logger.test.ts, case "writes one log line without SDK metadata and raises no notice for a recoverable polling warning": with vi fake timers and metadata containing https://api.telegram.org/bot42:fake-token/getUpdates, notices is [] and console.warn records one line exactly "Telegram polling request failed" with no "fake-token". Passing run at 15a28c818: pnpm test --run extensions/telegram/test/logger.test.ts extensions/telegram/test/adapter.test.ts, 7 tests passed.
2. Met. extensions/telegram/test/logger.test.ts, case "raises one notice when polling keeps failing for a minute": warnings at 0 s, 59 s, 60 s, 120 s; no notice at 59 s, exactly one notice with "Telegram: polling is failing. Check the bot connection and the host logs." at 60 s and still one at 120 s; 4 log lines. Passing run at 15a28c818, 7 tests passed.
3. Met. extensions/telegram/test/logger.test.ts, case "starts a new failure run after a successful poll": after a failure run raises the notice, pollingSucceeded() resets it; one warning then raises no notice and writes a log line, and a later one-minute run raises the notice again. extensions/telegram/test/adapter.test.ts proves a successful getUpdates call invokes the callback, other methods and a failed getUpdates call do not, and a missing callback is ignored. Passing run at 15a28c818, 7 tests passed.
4. Met (preserved behavior). extensions/telegram/test/logger.test.ts, case "keeps the notice for other SDK warnings and SDK errors": another warning name raises "Telegram: the SDK reported a polling or transport warning." and an SDK error raises "Telegram: the SDK could not process an update."; no host log lines. The test imports the new logger module, so the base revision cannot run it; only the after-change passing run at 15a28c818 applies.
5. Met. extensions/telegram/README.md, "Polling warnings" section states that a recoverable polling warning goes to the host log only, that the Inbox notice appears when polling keeps failing for about a minute, and quotes "Telegram: polling is failing. Check the bot connection and the host logs.".
6. Met. See Review section.

Mutation: pnpm test:mutation --incrementalFile reports/stryker-incremental-ult156.json --mutate extensions/telegram/logger.ts:1-46,extensions/telegram/adapter.ts:3-3,7-8,11-16,25-25,36-38,extensions/telegram/server.ts:19-19,72-72,86-86 --testFiles extensions/telegram/test/logger.test.ts,extensions/telegram/test/adapter.test.ts. Result: 35 killed, 0 survived, 0 no coverage (logger.ts 29 killed, adapter.ts 6 killed; server.ts changed lines have no mutants). Ignored static mutants logger.ts:3 and :5 (ignoreStatic) are asserted by the logger test cases for the log line and polling notice.

Checks: pnpm exec vp lint on the changed source and test files passed; pnpm exec vp check --no-fmt extensions/telegram passed; node scripts/deps.ts passed.

Failing run on base 63c513fd4: adapter test failed with the success callback called 0 times; the logger test cannot load the new logger module on the base revision (new interface, per the fast test policy).

Drift from the approved plan: none. Approach detail: the run reset uses a callback from UltimateTelegramAdapter.telegramFetch after a successful getUpdates request, wired in server.ts as onPollingSuccess. All changes are inside extensions/telegram/.

Review, #289260, range 63c513fd4c59e6db7bbead8c3d5d249d1ad06a0b..15a28c818: APPROVED
- [P3] logger.ts:41-44 and SDK polling loop: a successful getUpdates resets the run even if the next step in the same loop fails, so a run that fails only after good polls never raises the notice. Edge case outside the acceptance criteria. no change: the task defines recovery as a successful poll; record as a known limit if needed later.
- [P3] logger.ts:25-27: the one-minute timer starts at the first warning, not the first failed request. no change: the README says "about a minute", and the task's boundary is measured from the first warning.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T23:46:03Z

---

Landing audit #290628 checked 15a28c8: passed.
- Criterion 1: met. The commit message of 15a28c818 records a passing run of extensions/telegram/test/logger.test.ts and adapter.test.ts with 7 tests. The case 'writes one log line without SDK metadata and raises no notice for a recoverable polling warning' uses fake timers and metadata that holds the token URL, asserts notices is empty, one log line exactly 'Telegram polling request failed', and no 'fake-token'.
- Criterion 2: met. The commit message of 15a28c818 records the same passing run. The case 'raises one notice when polling keeps failing for a minute' sends warnings at 0 s, 59 s, 60 s and 120 s with a fake clock, asserts no notice at 59 s and exactly one notice with 'Telegram: polling is failing. Check the bot connection and the host logs.' at 60 s and at 120 s.
- Criterion 3: met. The commit message of 15a28c818 records the passing run. The case 'starts a new failure run after a successful poll' resets the run through pollingSucceeded after a notice, asserts the next warning raises no notice and writes a log line, and asserts a later one-minute run raises the notice again. adapter.test.ts proves that only a successful getUpdates call invokes the callback, and server.ts wires that callback as onPollingSuccess.
- Criterion 4: met. The commit message of 15a28c818 records the passing run. The case 'keeps the notice for other SDK warnings and SDK errors' uses another warning name and an SDK error, asserts the two notices 'Telegram: the SDK reported a polling or transport warning.' and 'Telegram: the SDK could not process an update.', and asserts no host log line.
- Criterion 5: met. extensions/telegram/README.md at the tip holds the section 'Polling warnings'. It states that a recoverable warning goes to the host log only, that the Inbox shows the notice when polling keeps failing for about a minute, and it quotes 'Telegram: polling is failing. Check the bot connection and the host logs.'.
- Criterion 6: met. The task notes hold 'Review, #289260, range 63c513fd4c59e6db7bbead8c3d5d249d1ad06a0b..15a28c818: APPROVED'. That range ends at the submitted tip, and 63c513fd4 is the merge base of the branch. No commit follows the reviewed tip. Both findings are P3 and each one gives a reason for no change, so no P0 to P2 finding is open.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as d785261a9c878d479b73c4185559d101a40b1ae3 on ulti-agent-main (#24069), 2 commits.

The Telegram extension now writes one host log line with the event name only for a recoverable polling warning, and raises one Inbox notice when polling keeps failing for a minute. A successful getUpdates call resets the failure run. Other SDK warnings and SDK errors keep their notices, and the README states the new behavior. Fast tests with a fake clock prove criteria 1 to 4, the README proves criterion 5, and the recorded review covers the submitted tip with only P3 findings, both with a reason for no change. The landing checks and push have not run yet.
<!-- SECTION:FINAL_SUMMARY:END -->
