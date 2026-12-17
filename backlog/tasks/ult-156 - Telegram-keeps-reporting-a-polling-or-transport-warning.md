---
id: ULT-156
title: Telegram keeps reporting a polling or transport warning
status: To refine
assignee: []
created_date: '2026-12-17T23:26:21Z'
updated_date: '2026-12-17T23:31:21Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #288656

Decision: polling warnings raise an Inbox notice only when polling stays down. The user chose option a: a single recoverable SDK polling warning goes to the host log only, and one Inbox notice appears when polling keeps failing for about a minute. Reason: the Chat SDK logs `Telegram polling request failed` when one `getUpdates` request fails or reaches its deadline, then retries and keeps the update offset by itself. The SDK docs (4.45.0 and 4.49.0) describe this warning as the normal result of a dropped connection, so the warning cannot be removed from normal networks and an SDK upgrade does not change it. The extension currently turns every SDK `logger.warn` call into the same Inbox notice, which stays until dismissed.

Relationships: no dependencies and no dependent tasks. ULT-151.1 (Remove the dead extensions and features) edits a tool hint in `extensions/telegram/`; it does not overlap this behavior. No milestone fits.
<!-- SECTION:NOTES:END -->
