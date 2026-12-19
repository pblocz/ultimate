---
id: ULT-181
title: Fail an Anthropic account limit without pausing the host
status: To refine
assignee: []
created_date: '2026-12-19T17:51:13Z'
labels: []
dependencies: []
ordinal: 218000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "change the behavior to be consistent with what's happening in the others. So for example, in the others it just fails when you get to the account limit. So the parent gets notified, for example, if it's a superagent, and the parent can then decide to start a different branch in a different model. So in that way it doesn't block the work."

Today an Anthropic account limit pauses the whole host. The pause records in `state.sqlite` hold `429 {"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your account's rate limit. Please try again later."}}`. `rateLimited()` in `lib/rate-limit.ts` accepts the text and `isRetryableAssistantError()` is true, so Pi retries and `extensions/pause/server.ts` holds the scheduler. OpenCode Go and Codex report an account limit with distinct codes that Pi does not retry, so their run fails with no pause and the parent gets the failure.

The facts and the upstream check are in the notes of ULT-23.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
