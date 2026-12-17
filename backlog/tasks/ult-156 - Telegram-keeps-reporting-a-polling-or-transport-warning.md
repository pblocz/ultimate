---
id: ULT-156
title: Telegram keeps reporting a polling or transport warning
status: To implement
assignee: []
created_date: '2026-12-17T23:26:21Z'
updated_date: '2026-12-17T23:32:37Z'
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
- [ ] #1 A single SDK polling warning that recovers raises no Inbox notice, writes one host log line with `Telegram polling request failed`, and the line holds none of the SDK metadata. Check: one fast test with a fake clock and a polling warning whose metadata holds a fake token URL: no notice is raised, the log line names the event, and the line lacks the metadata.
- [ ] #2 A run of polling failures that lasts a minute raises one Inbox notice with text `Telegram: polling is failing. Check the bot connection and the host logs.`, and more warnings in the same run raise no more notices. Check: one fast test with a fake clock: polling warnings across two minutes in one failure run raise exactly one notice with that text.
- [ ] #3 A polling warning after a successful poll starts a new run and raises no notice, even when an earlier run raised the notice. Check: one fast test with a fake clock: after a failure run that raised the notice and a recovery, one polling warning raises no new notice and is written to the log.
- [ ] #4 A warning with another SDK event name still raises `Telegram: the SDK reported a polling or transport warning.`, and an SDK error still raises `Telegram: the SDK could not process an update.` Check: one fast regression test: another warning name and an SDK error raise those two notices.
- [ ] #5 The extension README states that a recoverable polling warning is written to the host log only, and that the Inbox notice appears when polling keeps failing for about a minute. Check: read `extensions/telegram/README.md`; it states both behaviors and the notice text.
- [ ] #6 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
<!-- SECTION:NOTES:END -->
