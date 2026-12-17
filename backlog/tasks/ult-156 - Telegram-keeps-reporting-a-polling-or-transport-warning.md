---
id: ULT-156
title: Telegram keeps reporting a polling or transport warning
status: To refine
assignee: []
created_date: '2026-12-17T23:26:21Z'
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
