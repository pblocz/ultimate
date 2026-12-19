---
id: ULT-181
title: Fail an Anthropic account limit without pausing the host
status: To refine
assignee: []
created_date: '2026-12-19T17:51:13Z'
updated_date: '2026-12-19T20:07:13Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #330266

- Research request (message 3235): the user asked how Anthropic behaves, what other tools do, and whether another API is needed.
- Findings: Anthropic uses 429 `rate_limit_error` and the message `This request would exceed your account's rate limit. Please try again later.` for both per-minute limits and exhausted Claude plan or spend limits. The official error and rate-limit docs say a monthly spend cap has no `retry-after` and carries `error.details.error_code: enforced_spend_limit_reached`; a ramp limit carries `ramp_limit_exceeded`. A recorded Claude OAuth 429 (CLIProxyAPI issue #4761) carries `Anthropic-Ratelimit-Unified-7d-Status: rejected`, `Anthropic-Ratelimit-Unified-Status: rejected`, `Anthropic-Ratelimit-Unified-7d-Utilization: 1.0` and a long `Retry-After`. Ultimate already receives error response headers through Pi's `onResponse` (verified in `provider-retry.js` and `anthropic-messages.js`), and `extensions/limits/claude-replies.ts` reads the unified headers. The live `limits.state` reading shows Claude `seven_day` at 100% with `limited: true`. The pause records keep only error text, so the headers of the earlier 429s are not available.
- Other tools: llxprt-code (issue #4162) treats a Claude 429 with `unified-status: rejected` as quota exhaustion and fails over immediately; CLIProxyAPI uses the unified headers and `Retry-After` for cooldown and failover; OpenClaw (issue #199) added model fallback on this error; Hermes Agent treats it as a rate limit with fallback and asks for an immediate terminal error when no fallback exists (issue #156481); Claude Code retries the text up to ten times then shows the error; Pi retries three times. None pauses unrelated work. Anthropic Admin APIs (Rate Limits, Usage and Cost Analytics, Spend Limits) need an Admin API key and are not a runtime dependency; the OAuth usage endpoint is already used by `extensions/limits`.
- User decision (message 3240): use the 429 response headers and error code, not the error text alone, to identify an Anthropic account limit. The aim is behavior consistent with the other subscriptions and no host-wide pause for a quota issue. Short per-minute throttles keep the current retry and pause behavior until ULT-23.
- Draft fix: the core model stream guard reads the response headers, detects a rejected `anthropic-ratelimit-unified-*-status` header or the `enforced_spend_limit_reached` code, and makes the error non-retryable so the run fails at once. No Pi patch, no new API call.
<!-- SECTION:NOTES:END -->
