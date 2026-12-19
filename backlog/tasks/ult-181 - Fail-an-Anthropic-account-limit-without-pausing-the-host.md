---
id: ULT-181
title: Fail an Anthropic account limit without pausing the host
status: Done
assignee: []
created_date: '2026-12-19T17:51:13Z'
updated_date: '2026-12-19T21:17:06Z'
labels: []
milestone: m-2
dependencies: []
type: bug
ordinal: 218000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "change the behavior to be consistent with what's happening in the others. So for example, in the others it just fails when you get to the account limit. So the parent gets notified, for example, if it's a superagent, and the parent can then decide to start a different branch in a different model. So in that way it doesn't block the work."

Today an Anthropic account limit pauses the whole host. The pause records in `state.sqlite` hold `429 {"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your account's rate limit. Please try again later."}}`. `rateLimited()` in `lib/rate-limit.ts` accepts the text and `isRetryableAssistantError()` is true, so Pi retries and `extensions/pause/server.ts` holds the scheduler. OpenCode Go and Codex report an account limit with distinct codes that Pi does not retry, so their run fails with no pause and the parent gets the failure.

The facts and the upstream check are in the notes of ULT-23.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A 429 whose response headers mark an Anthropic unified status as `rejected` becomes a non-retryable error that keeps the provider message and ends with ` (Anthropic account quota exceeded)`. Check: one fast test in `test/`: guarded streams with a top-level `anthropic-ratelimit-unified-status: rejected` header and with an `anthropic-ratelimit-unified-7d-status: rejected` header each return the exact provider message followed by ` (Anthropic account quota exceeded)`, and Pi's retry check returns false for the final message.
- [x] #2 A 429 whose error body has the structured spend-cap error code becomes the same non-retryable error. Check: one fast test in `test/`: a guarded stream with a 429, no rejected header, and `"error_code": "enforced_spend_limit_reached"` in its error body returns the exact provider message followed by ` (Anthropic account quota exceeded)`, and Pi's retry check returns false.
- [x] #3 A 429 with neither a rejected Anthropic unified header nor the structured spend-cap error code stays unchanged, and a non-429 error is never rewritten. Check: one fast regression test in `test/`: a 429 with `anthropic-ratelimit-unified-status: allowed`, a 429 from another provider with no Anthropic headers, a 429 whose message only mentions the words `enforced_spend_limit_reached` outside an `error_code` field, and a non-429 error with a rejected unified header all keep the original message and their retryability; the test also passes on the base revision.
- [x] #4 The stream guard preserves the caller's `onResponse` callback. Check: one fast regression test in `test/`: a guarded stream with a caller-supplied `onResponse` delivers the response status and headers to that callback; the same test passes on the base revision.
- [x] #5 A generation that hits the Anthropic plan-quota 429 fails immediately without pausing the host, with one model request. Check: one fast test in `extensions/pause/`: the model stream sends a 429 with a rejected unified header through the guarded stream; the submission ends `unanswered` with `reason: 'model_error'`, the provider is called once, `pause.state` is not paused, and no `pause.limit` card is written.
- [x] #6 A subagent that fails with the Anthropic account-quota 429 produces one failure report for its parent without automatic retry or a rate-limit hint. Check: one fast test in `extensions/watchdog/`: over guarded models with Pi retries enabled, a child run's model stream sends a 429 with a rejected unified header; the parent receives one `watchdog.failure` entry with `retried: false` and no `hint`, no `watchdog-retry:` input is queued, and the provider is called once.
- [x] #7 `extensions/pause/README.md` states that an Anthropic plan or spend limit fails the run without pausing. Check: the Rate limits section names the 429 header or the spend-cap code and states the run fails without a pause.
- [x] #8 `docs/pi-upstream.md` records the wording coupling and when to remove it. Check: the `server/tool-arguments.ts` entry names the appended `(Anthropic account quota exceeded)` phrase, its trigger, and the condition to drop it.
- [x] #9 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Today a 429 from Anthropic with the message `This request would exceed your account's rate limit. Please try again later.` pauses the whole host. Pi treats that text as a retryable rate limit, so its generation sleeps in a retry, `extensions/pause/server.ts` holds the scheduler, and every conversation stops until Play. Anthropic sends the same 429 text for a short per-minute limit and for an exhausted Claude plan window or spend cap. The pause records keep only the message, so the two cases look the same. An Anthropic account limit therefore blocks every model and branch, unlike an OpenCode Go or Codex account limit, which fails the run and lets the parent switch models.

**Why:** the user's words: "change the behavior to be consistent with what's happening in the others. So for example, in the others it just fails when you get to the account limit. So the parent gets notified, for example, if it's a superagent, and the parent can then decide to start a different branch in a different model. So in that way it doesn't block the work." Success: an Anthropic plan or spend limit fails only that run, does not pause the host, and the parent gets the failure.

### Outcome

An Anthropic account limit ends the generation at once with no retry and no pause, and the watchdog reports the failure to the parent. A plain Anthropic 429 keeps its current retry and pause behavior.

### Approach

Keep the current pause and watchdog behavior and change how the core model stream guard identifies an Anthropic account limit.

- `server/tool-arguments.ts` (`guardToolArguments` and `guardStream`) already wraps every model stream the harness runs. Wrap the stream's `onResponse` callback to keep the latest provider response, including its status and headers. Pi calls `onResponse` with the error response headers on a 429 (`provider-retry.js` calls `onErrorResponse` before throwing).
- Put the pure classification in `lib/rate-limit.ts`. On a 429 response, an error is an Anthropic account limit when either:
  - a response header whose lowercased name starts with `anthropic-ratelimit-unified-` and ends with `-status` has the value `rejected`, or
  - the error body contains the structured field `"error_code": "enforced_spend_limit_reached"`.
  The first covers a Claude plan window (the top-level `anthropic-ratelimit-unified-status` and a window status such as `anthropic-ratelimit-unified-7d-status`); the second covers the monthly spend cap. A non-429 response is never classified.
- When a stream ends with an error that is an account limit, append ` (Anthropic account quota exceeded)` to its `errorMessage`. Pi's `isRetryableAssistantError()` checks its non-retryable list first and `quota exceeded` is on that list, so Pi fails the generation at once. `rateLimited()` then returns false, the generation never sleeps, `extensions/pause/server.ts` never holds the scheduler, and `extensions/watchdog/server.ts` reports the failure once to the parent with no rate-limit hint.
- Keep the provider text at the start of the message. The transcript and the watchdog card keep the provider's status and wording, and the trace still records its leading 429 status.
- The same error response headers already reach the limits extension through `extensions/limits/claude-replies.ts`, so the caller's `onResponse` callback must still run. No new API call or Admin API key is needed.

### Scope

**Size:** one branch; two source files and two docs. No split.

**Non-goals:**
- Do not identify an account limit from the error text alone. A 429 with no rejected unified header and no spend-cap error code stays a transient rate limit; its retry and current pause behavior stay until ULT-23 changes the pause to one model.
- Do not change Pi's provider-level HTTP retry setting (`retry.provider.maxRetries`). It is off by default and affects every provider's 429 the same way. With it on, the provider may make extra attempts before the run fails, without a pause.
- Do not call Anthropic Admin APIs or add an Admin API key. The OAuth usage endpoint and the 429 headers already provide the data.
- Do not change the per-model pause or auto-play (ULT-23, ULT-24).
- Do not add automatic model fallback; the parent decides which model or branch to use (ULT-118).
- Do not change the limits usage chip or how other providers' account limits fail.
- Do not add a new pause card, status-line state, or watchdog hint.

**Files:**
- `lib/rate-limit.ts`: classify an Anthropic account limit from response headers and the spend-cap error code.
- `server/tool-arguments.ts`: capture response status and headers on the model stream and make an account-limit error non-retryable; keep the Pi wording coupling comment and marker.
- `extensions/pause/README.md`: state the rule in the Rate limits section.
- `docs/pi-upstream.md`: record the wording coupling and when to remove it.

**Related tasks:**
- ULT-23 Pause the limited model only, not the whole host: removes the host-wide hold for transient rate limits; this task handles only the Anthropic account quota.
- ULT-24 Resume a limited model when its reset time arrives: will use the same unified reset time to resume automatically; this task only fails the run.
- ULT-118 Fall back to another model family when a family's limit is reached: adds automatic fallback; this task lets the parent decide.

### Decisions

1. Classify an Anthropic account limit by the 429 response headers and error code, not by the message text. The text is also sent for short per-minute limits. [user]
2. Fail the run without pausing the host on an Anthropic account quota, so the parent gets the failure and can switch models. [user]

### Choices I made

- Match any `anthropic-ratelimit-unified-*-status` header with value `rejected`, not only the top-level one: a real 429 carries the top-level and window statuses, and either identifies the exhausted window.
- Match the spend-cap code as the structured `"error_code": "enforced_spend_limit_reached"` field, not as loose words: only the provider's error code marks the account limit. The documented response carries that field.
- Require a 429 response for both signals: a non-429 error never becomes an account limit.
- Append ` (Anthropic account quota exceeded)` instead of replacing the message: keeps the provider text and its 429 status in the transcript and trace while matching Pi's existing non-retryable `quota exceeded` phrase.
- Keep the existing watchdog failure card with no extra hint: it already reports a failed run once to the owning parent or the default destination, as for OpenCode Go and Codex.
- Leave Pi's provider-level HTTP retry setting alone: it is off by default, affects every provider the same way, and does not change the pause behavior.
- No new API or Admin credential: Pi already passes the 429 response headers to `onResponse`.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #330266

- Research request (message 3235): the user asked how Anthropic behaves, what other tools do, and whether another API is needed.
- Findings: Anthropic uses 429 `rate_limit_error` and the message `This request would exceed your account's rate limit. Please try again later.` for both per-minute limits and exhausted Claude plan or spend limits. The official error and rate-limit docs say a monthly spend cap has no `retry-after` and carries `error.details.error_code: enforced_spend_limit_reached`; a ramp limit carries `ramp_limit_exceeded`. A recorded Claude OAuth 429 (CLIProxyAPI issue #4761) carries `Anthropic-Ratelimit-Unified-7d-Status: rejected`, `Anthropic-Ratelimit-Unified-Status: rejected`, `Anthropic-Ratelimit-Unified-7d-Utilization: 1.0` and a long `Retry-After`. Ultimate already receives error response headers through Pi's `onResponse` (verified in `provider-retry.js` and `anthropic-messages.js`), and `extensions/limits/claude-replies.ts` reads the unified headers. The live `limits.state` reading shows Claude `seven_day` at 100% with `limited: true`. The pause records keep only error text, so the headers of the earlier 429s are not available.
- Other tools: llxprt-code (issue #4162) treats a Claude 429 with `unified-status: rejected` as quota exhaustion and fails over immediately; CLIProxyAPI uses the unified headers and `Retry-After` for cooldown and failover; OpenClaw (issue #199) added model fallback on this error; Hermes Agent treats it as a rate limit with fallback and asks for an immediate terminal error when no fallback exists (issue #156481); Claude Code retries the text up to ten times then shows the error; Pi retries three times. None pauses unrelated work. Anthropic Admin APIs (Rate Limits, Usage and Cost Analytics, Spend Limits) need an Admin API key and are not a runtime dependency; the OAuth usage endpoint is already used by `extensions/limits`.
- User decision (message 3240): use the 429 response headers and error code, not the error text alone, to identify an Anthropic account limit. The aim is behavior consistent with the other subscriptions and no host-wide pause for a quota issue. Short per-minute throttles keep the current retry and pause behavior until ULT-23.
- Draft fix: the core model stream guard reads the response headers, detects a rejected `anthropic-ratelimit-unified-*-status` header or the `enforced_spend_limit_reached` code, and makes the error non-retryable so the run fails at once. No Pi patch, no new API call.

Draft 1 (unapproved), #330266

### Problem

Today a 429 from Anthropic with the message `This request would exceed your account's rate limit. Please try again later.` pauses the whole host. Pi treats that text as a retryable rate limit, so its generation sleeps in a retry, `extensions/pause/server.ts` holds the scheduler, and every conversation stops until Play. Anthropic sends the same 429 text for a short per-minute limit and for an exhausted Claude plan window or spend cap. The pause records keep only the message, so the two cases look the same. An Anthropic account limit therefore blocks every model and branch, unlike an OpenCode Go or Codex account limit, which fails the run and lets the parent switch models.

**Why:** the user's words: "change the behavior to be consistent with what's happening in the others. So for example, in the others it just fails when you get to the account limit. So the parent gets notified, for example, if it's a superagent, and the parent can then decide to start a different branch in a different model. So in that way it doesn't block the work." Success: an Anthropic plan or spend limit fails only that run, does not pause the host, and the parent gets the failure.

### Outcome

An Anthropic account limit ends the generation at once with no retry and no pause, and the watchdog reports the failure to the parent. A plain Anthropic 429 keeps its current retry and pause behavior.

### Approach

Keep the current pause and watchdog behavior and change how the core model stream guard identifies an Anthropic account limit.

- `server/tool-arguments.ts` (`guardToolArguments` and `guardStream`) already wraps every model stream the harness runs. Wrap the stream's `onResponse` callback to keep the latest provider response, including its status and headers. Pi calls `onResponse` with the error response headers on a 429 (`provider-retry.js` calls `onErrorResponse` before throwing).
- Put the pure classification in `lib/rate-limit.ts`. On a 429 response, an error is an Anthropic account limit when either:
  - a response header whose lowercased name starts with `anthropic-ratelimit-unified-` and ends with `-status` has the value `rejected`, or
  - the error body contains the structured field `"error_code": "enforced_spend_limit_reached"`.
  The first covers a Claude plan window (the top-level `anthropic-ratelimit-unified-status` and a window status such as `anthropic-ratelimit-unified-7d-status`); the second covers the monthly spend cap. A non-429 response is never classified.
- When a stream ends with an error that is an account limit, append ` (Anthropic account quota exceeded)` to its `errorMessage`. Pi's `isRetryableAssistantError()` checks its non-retryable list first and `quota exceeded` is on that list, so Pi fails the generation at once. `rateLimited()` then returns false, the generation never sleeps, `extensions/pause/server.ts` never holds the scheduler, and `extensions/watchdog/server.ts` reports the failure once to the parent with no rate-limit hint.
- Keep the provider text at the start of the message. The transcript and the watchdog card keep the provider's status and wording, and the trace still records its leading 429 status.
- The same error response headers already reach the limits extension through `extensions/limits/claude-replies.ts`, so the caller's `onResponse` callback must still run. No new API call or Admin API key is needed.

### Scope

**Size:** one branch; two source files and two docs. No split.

**Non-goals:**
- Do not identify an account limit from the error text alone. A 429 with no rejected unified header and no spend-cap error code stays a transient rate limit; its retry and current pause behavior stay until ULT-23 changes the pause to one model.
- Do not change Pi's provider-level HTTP retry setting (`retry.provider.maxRetries`). It is off by default and affects every provider's 429 the same way. With it on, the provider may make extra attempts before the run fails, without a pause.
- Do not call Anthropic Admin APIs or add an Admin API key. The OAuth usage endpoint and the 429 headers already provide the data.
- Do not change the per-model pause or auto-play (ULT-23, ULT-24).
- Do not add automatic model fallback; the parent decides which model or branch to use (ULT-118).
- Do not change the limits usage chip or how other providers' account limits fail.
- Do not add a new pause card, status-line state, or watchdog hint.

**Files:**
- `lib/rate-limit.ts`: classify an Anthropic account limit from response headers and the spend-cap error code.
- `server/tool-arguments.ts`: capture response status and headers on the model stream and make an account-limit error non-retryable; keep the Pi wording coupling comment and marker.
- `extensions/pause/README.md`: state the rule in the Rate limits section.
- `docs/pi-upstream.md`: record the wording coupling and when to remove it.

**Related tasks:**
- ULT-23 Pause the limited model only, not the whole host: removes the host-wide hold for transient rate limits; this task handles only the Anthropic account quota.
- ULT-24 Resume a limited model when its reset time arrives: will use the same unified reset time to resume automatically; this task only fails the run.
- ULT-118 Fall back to another model family when a family's limit is reached: adds automatic fallback; this task lets the parent decide.

### Decisions

1. Classify an Anthropic account limit by the 429 response headers and error code, not by the message text. The text is also sent for short per-minute limits. [user]
2. Fail the run without pausing the host on an Anthropic account quota, so the parent gets the failure and can switch models. [user]

### Choices I made

- Match any `anthropic-ratelimit-unified-*-status` header with value `rejected`, not only the top-level one: a real 429 carries the top-level and window statuses, and either identifies the exhausted window.
- Match the spend-cap code as the structured `"error_code": "enforced_spend_limit_reached"` field, not as loose words: only the provider's error code marks the account limit. The documented response carries that field.
- Require a 429 response for both signals: a non-429 error never becomes an account limit.
- Append ` (Anthropic account quota exceeded)` instead of replacing the message: keeps the provider text and its 429 status in the transcript and trace while matching Pi's existing non-retryable `quota exceeded` phrase.
- Keep the existing watchdog failure card with no extra hint: it already reports a failed run once to the owning parent or the default destination, as for OpenCode Go and Codex.
- Leave Pi's provider-level HTTP retry setting alone: it is off by default, affects every provider the same way, and does not change the pause behavior.
- No new API or Admin credential: Pi already passes the 429 response headers to `onResponse`.

### Acceptance criteria

1. A 429 whose response headers mark an Anthropic unified status as `rejected` becomes a non-retryable error that keeps the provider message and ends with ` (Anthropic account quota exceeded)`. Check: one fast test in `test/`: guarded streams with a top-level `anthropic-ratelimit-unified-status: rejected` header and with an `anthropic-ratelimit-unified-7d-status: rejected` header each return the exact provider message followed by ` (Anthropic account quota exceeded)`, and Pi's retry check returns false for the final message.
2. A 429 whose error body has the structured spend-cap error code becomes the same non-retryable error. Check: one fast test in `test/`: a guarded stream with a 429, no rejected header, and `"error_code": "enforced_spend_limit_reached"` in its error body returns the exact provider message followed by ` (Anthropic account quota exceeded)`, and Pi's retry check returns false.
3. A 429 with neither a rejected Anthropic unified header nor the structured spend-cap error code stays unchanged, and a non-429 error is never rewritten. Check: one fast regression test in `test/`: a 429 with `anthropic-ratelimit-unified-status: allowed`, a 429 from another provider with no Anthropic headers, a 429 whose message only mentions the words `enforced_spend_limit_reached` outside an `error_code` field, and a non-429 error with a rejected unified header all keep the original message and their retryability; the test also passes on the base revision.
4. The stream guard preserves the caller's `onResponse` callback. Check: one fast regression test in `test/`: a guarded stream with a caller-supplied `onResponse` delivers the response status and headers to that callback; the same test passes on the base revision.
5. A generation that hits the Anthropic plan-quota 429 fails immediately without pausing the host, with one model request. Check: one fast test in `extensions/pause/`: the model stream sends a 429 with a rejected unified header through the guarded stream; the submission ends `unanswered` with `reason: 'model_error'`, the provider is called once, `pause.state` is not paused, and no `pause.limit` card is written.
6. A subagent that fails with the Anthropic account-quota 429 produces one failure report for its parent without automatic retry or a rate-limit hint. Check: one fast test in `extensions/watchdog/`: over guarded models with Pi retries enabled, a child run's model stream sends a 429 with a rejected unified header; the parent receives one `watchdog.failure` entry with `retried: false` and no `hint`, no `watchdog-retry:` input is queued, and the provider is called once.
7. `extensions/pause/README.md` states that an Anthropic plan or spend limit fails the run without pausing. Check: the Rate limits section names the 429 header or the spend-cap code and states the run fails without a pause.
8. `docs/pi-upstream.md` records the wording coupling and when to remove it. Check: the `server/tool-arguments.ts` entry names the appended `(Anthropic account quota exceeded)` phrase, its trigger, and the condition to drop it.
9. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review by `refinement-review` on this draft. No finding requires a post-landing check.

1. **Criterion 4 and 5 fixtures did not establish the guarded stream or retry prevention.** Fixed: criteria 5 and 6 now state that the rejected 429 headers go through the guarded model stream and that the watchdog check enables Pi retries and asserts one provider call.
2. **Criterion 1 did not prove the provider message stays intact.** Fixed: criterion 1 now asserts the exact provider message followed by the suffix.
3. **No check protected other providers and the 429 boundary.** Fixed: criterion 3 now covers a 429 with an allowed unified header, a 429 from another provider without Anthropic headers, a message that merely mentions the spend-cap words, and a non-429 response with a rejected header; all keep their original message and retryability. The draft also requires a 429 response.
4. **The caller's `onResponse` callback had no regression check.** Fixed: criterion 4 checks that a caller-supplied `onResponse` still receives the response status and headers.
5. **The approach claimed the trace records the spend-cap error code.** Fixed: the approach now only says the leading provider 429 status stays in the trace; it does not claim the trace records `enforced_spend_limit_reached`. The trace's allowlisted classification is unchanged.
6. **The spend-cap check could match loose words.** Fixed: the approach and criterion 2 now require the structured `"error_code": "enforced_spend_limit_reached"` field; criterion 3 has a negative case for the bare words.
7. **Provider-level HTTP retries could run before the guarded stream ends.** No change: Pi's `retry.provider.maxRetries` is off by default, is not set in this project, and applies the same way to every provider's 429. The draft adds it to Non-goals and Choices; it does not change pause behavior.
8. **Test file names in the checks were more detail than needed.** Fixed: the checks now name the test areas (`test/`, `extensions/pause/`, `extensions/watchdog/`), not individual test files.

Approved by the user on 2026-12-19 in #330266, as `Draft 1 (unapproved), #330266`. The user clarified that the aim is consistency with the other subscriptions and no host-wide pause for a quota issue.

Rejected: classifying an Anthropic account limit from the error text with a pi-ai retry-list patch: Anthropic sends the same message for short per-minute limits, so it would fail normal throttles; the user chose the 429 response headers and error code.
Rejected: calling Anthropic Admin APIs (Rate Limits, Usage and Cost Analytics, Spend Limits): they need an Admin API key, and the 429 response already carries the headers and error code.
Rejected: changing Pi's provider-level HTTP retry setting: it is off by default and affects every provider the same way.
Rejected: adding automatic model fallback in this task: the parent decides; ULT-118 owns automatic fallback.

Refinement review outcome for this draft: 8 findings, no post-landing check. Fixed 7: criteria 1 and 2 now assert the exact provider message plus suffix; criteria 5 and 6 state the guarded stream, rejected headers and enabled Pi retries; criterion 3 adds negative cases for allowed headers, another provider, bare words and non-429 responses; criterion 4 adds the caller `onResponse` regression; criteria 7 and 8 cover the two docs; the checks name test areas only. The approach no longer claims the trace records the spend-cap code; it only keeps the leading 429 status. No change 1: Pi's provider-level HTTP retry setting is off by default and shared by all providers, so it is a non-goal and Choice. The full criteria and findings stay in the Draft 1 note.

Implementation evidence, tip c0266ac73 (base 79f897922).

Acceptance criteria:
1. test/tool-arguments.test.ts "makes a rejected Anthropic unified status a non-retryable account quota error": guarded streams with top-level, 7d, and mixed-case `anthropic-ratelimit-unified-*-status: rejected` headers return the exact provider message followed by ` (Anthropic account quota exceeded)`; `isRetryableAssistantError` is false. Failed on base (suffix missing), passes on tip.
2. test/tool-arguments.test.ts "makes the spend-cap error code a non-retryable account quota error": 429 with no rejected header and structured spend-cap `error_code` (both `"error_code": "..."` and `"error_code" :"..."`) returns the exact message plus the suffix; retry check false. Failed on base, passes on tip.
3. test/tool-arguments.test.ts "leaves other 429s and non-429 errors unchanged": 429 with `anthropic-ratelimit-unified-status: allowed`, wrong-suffix/wrong-prefix rejected headers, no Anthropic headers, bare `enforced_spend_limit_reached` words, missing response report, 400 with rejected header, and aborted error with rejected header all keep their message and retryability. Passes on base and tip.
4. test/tool-arguments.test.ts "passes the provider response to the caller onResponse callback": caller `onResponse` receives the response status and headers through the guarded stream. Passes on base and tip.
5. extensions/pause/test/pause.test.ts "fails an Anthropic account quota at once without pausing or retrying": 429 with rejected header through the guarded stream ends the submission `unanswered` with `reason: 'model_error'`, provider called once, `pause.state.paused` false, no `pause.limit` card. Failed on base (`f.paused()` true), passes on tip.
6. extensions/watchdog/test/watchdog.test.ts "reports an Anthropic account quota once without a retry or rate-limit hint": guarded models with Pi retries enabled (maxRetries 3, baseDelayMs 0), child fails with rejected-header 429; parent receives one `watchdog.failure` entry with `retried: false` and no `hint`, no `watchdog-retry:` input, child provider called once. Failed on base (4 calls), passes on tip.
7. extensions/pause/README.md Rate limits section states an Anthropic plan or spend limit does not pause, names the 429 unified header and spend-cap error code, and says the run fails at once without a retry or pause.
8. docs/pi-upstream.md `server/tool-arguments.ts` entry names the appended `(Anthropic account quota exceeded)` phrase, its rejected-header/spend-cap trigger, and the drop condition; `node scripts/pi-upstream.ts` reports 18 couplings checked.
9. Code review recorded in the Review section below.

Checks:
- `pnpm test --run test/tool-arguments.test.ts extensions/pause/test/pause.test.ts extensions/watchdog/test/watchdog.test.ts test/trace.test.ts` passed (126 tests).
- `pnpm test --run test/trace.test.ts extensions/limits/test/claude-replies.test.ts` passed (33 tests).
- `pnpm exec vp check --no-fmt lib/rate-limit.ts server/tool-arguments.ts test/tool-arguments.test.ts extensions/pause/test/pause.test.ts extensions/watchdog/test/watchdog.test.ts` passed.
- `node scripts/pi-upstream.ts && node scripts/deps.ts` passed.
- Mutation on changed ranges with those 4 test files: 54 Killed, 1 Timeout, 0 Survived, 0 NoCoverage, 1 Ignored. Timeout at server/tool-arguments.ts:212:7 (drops `!`, keeps account limit retryable) made the pause test's host pause until the 30 s limit; counted as detected. Ignored static mutant at server/tool-arguments.ts:204:40 is the suffix string value asserted by the two account-quota tests.

Drift: None. Extra regression cases stay inside the planned test files: header-shape negatives, missing response report, aborted message, spend-cap whitespace, and a direct guardStream error-event test without a response getter.

Review, #336136, range 79f897922..c0266ac73: APPROVED
- No findings.
Decisions: none

Review follow-up, #336136, range c0266ac73..68619c419: APPROVED
- No findings. Formatter-only commit 68619c419 changes three test files; vp check --no-fmt and 99 targeted tests passed on tip. Reviews now cover 79f897922..68619c419.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T21:10:39Z

---

Landing audit #336223 checked c0266ac: passed.
- Criterion 1: met. Commit c0266ac73 adds the test 'makes a rejected Anthropic unified status a non-retryable account quota error' in test/tool-arguments.test.ts. It asserts the exact provider message plus the suffix and a false retry check for top-level, 7d and mixed-case rejected headers. The commit states this test failed on base because the suffix was missing and the tip run of the file passed.
- Criterion 2: met. Commit c0266ac73 adds the test 'makes the spend-cap error code a non-retryable account quota error' in test/tool-arguments.test.ts. It uses a 429 with no rejected header and the structured error_code field in the body, and asserts the exact message plus the suffix and a false retry check. The commit states it failed on base and the tip run passed.
- Criterion 3: met. Commit c0266ac73 adds the regression test 'leaves other 429s and non-429 errors unchanged' in test/tool-arguments.test.ts. It covers an allowed unified header, a wrong-suffix header, no Anthropic headers, bare spend-cap words, a missing response report, a 400 with a rejected header and an aborted error. The commit states the two regression tests passed on base 79f897922 and on the tip.
- Criterion 4: met. Commit c0266ac73 adds the regression test 'passes the provider response to the caller onResponse callback' in test/tool-arguments.test.ts. It checks that a caller onResponse receives the response status and headers through the guarded stream. The commit states it passed on base 79f897922 and on the tip.
- Criterion 5: met. Commit c0266ac73 adds the fast test 'fails an Anthropic account quota at once without pausing or retrying' in extensions/pause/test/pause.test.ts. It sends a rejected-header 429, asserts an unanswered submission with reason model_error, one provider call, pause.state paused false and no pause.limit card. The commit states it failed on base and the tip run passed.
- Criterion 6: met. Commit c0266ac73 adds the fast test 'reports an Anthropic account quota once without a retry or rate-limit hint' in extensions/watchdog/test/watchdog.test.ts. It guards the models, sets maxRetries 3 with baseDelayMs 0, sends a rejected 7d-header 429, and asserts one watchdog.failure entry for the parent with retried false and no hint, no watchdog-retry input and one provider call. The commit states it failed on base and the tip run passed.
- Criterion 7: met. Commit c0266ac73 adds a paragraph to the Rate limits section of extensions/pause/README.md. It names the rejected anthropic-ratelimit-unified-*-status header and the enforced_spend_limit_reached code, and states the run fails at once without a retry or pause.
- Criterion 8: met. Commit c0266ac73 extends the server/tool-arguments.ts entry in docs/pi-upstream.md. It names the appended (Anthropic account quota exceeded) phrase, the rejected-header and spend-cap trigger, and the condition to drop the wording. The commit states node scripts/pi-upstream.ts reports 18 couplings checked.
- Criterion 9: met. The task notes hold 'Review, #336136, range 79f897922..c0266ac73: APPROVED' with no findings, and c0266ac73 is the submitted tip. No commit follows the reviewed tip and no P0 to P2 finding is open.

---

author: landing-audit
created: 2026-12-19T21:11:47Z

---

Landing audit #336223 checked 68619c4: passed.
- Criterion 1: met. Audit #336223 checked c0266ac. git diff c0266ac..68619c419 shows only line wrapping in the account-quota test in test/tool-arguments.test.ts, so the checked test and its evidence did not change.
- Criterion 2: met. Audit #336223 checked c0266ac. git diff c0266ac..68619c419 shows no change to the spend-cap test in test/tool-arguments.test.ts, so the earlier verdict holds.
- Criterion 3: met. Audit #336223 checked c0266ac. git diff c0266ac..68619c419 rewraps two entries of the negative-case table in test/tool-arguments.test.ts without changing their response, message or retryability values, so the earlier verdict holds.
- Criterion 4: met. Audit #336223 checked c0266ac. git diff c0266ac..68619c419 only changes the import formatting in test/tool-arguments.test.ts, not the onResponse regression test, so the earlier verdict holds.
- Criterion 5: met. Audit #336223 checked c0266ac. git diff c0266ac..68619c419 only rewraps the fixture signature and the until call in extensions/pause/test/pause.test.ts, so the earlier verdict holds.
- Criterion 6: met. Audit #336223 checked c0266ac. git diff c0266ac..68619c419 only rewraps the scanSubmissions call in extensions/watchdog/test/watchdog.test.ts, so the earlier verdict holds.
- Criterion 7: met. Audit #336223 checked c0266ac. extensions/pause/README.md is not in the diff from c0266ac to 68619c419, so the earlier verdict holds.
- Criterion 8: met. Audit #336223 checked c0266ac. docs/pi-upstream.md is not in the diff from c0266ac to 68619c419, so the earlier verdict holds.
- Criterion 9: met. The task notes hold 'Review, #336136, range 79f897922..c0266ac73: APPROVED' and 'Review follow-up, #336136, range c0266ac73..68619c419: APPROVED', both with no findings. The reviewed ranges end at the submitted tip 68619c419, and no P0 to P2 finding is open.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as d7de3bf7e3755f486403688057e61def4df967bf on ulti-agent-main (#24069), 3 commits.

Commit 68619c419 only reformats three test files of the ULT-181 change; the tests, the two docs and the source files are unchanged from c0266ac73. The earlier evidence for criteria 1 to 8 still holds, and the commit states the targeted tests passed on the new tip. A review follow-up covers c0266ac73..68619c419, so the recorded review now ends at the submitted tip with no findings. The work has not landed yet.
<!-- SECTION:FINAL_SUMMARY:END -->
