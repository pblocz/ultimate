---
id: ULT-23
title: Pause the limited model only, not the whole host
status: To refine
assignee: []
created_date: '2026-12-06T01:57:48Z'
updated_date: '2026-12-19T17:51:21Z'
labels:
  - feature
dependencies: []
priority: medium
ordinal: 23000
complexity: 3
effort: 4
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create a task for pause per model, rather than the global pause right now, on a limit reached".

Today one rate limit stops the whole host. `rateLimited()` in `lib/rate-limit.ts` decides that an error is a limit, and `limited()` in `extensions/pause/server.ts` records it as `limit` in the root `pause.state` document (`{ paused, since, runs, limit }`). `hold()` then holds Pi Durable's task scheduler, so every conversation parks at its next step, whichever provider or model it uses. One 429 on a Claude model therefore stops a Codex, Gemini and DeepSeek run too, and the user must press Play for all of them.

Wanted: a limit pauses only the work that would use the limited model. Other models keep running.

Questions to settle before the code:
- Scope of the block: the provider and model pair, the provider, or the account a provider login uses. `limit` already carries `{ provider, model, error, at, conversationId }`.
- How a held run is kept back without holding the scheduler. The scheduler hold is global by nature, so this likely needs a per-run gate rather than `harness.hold()`.
- What happens to a run that switches model while held, and to an agent whose model changes on Play (the Play note already says the run continues on the model its agent has by then).
- What the user sees: one pause card per limited model, the status line (which reads `Rate limited · claude-code`), and the Play note on each held run.
- Whether Play presses for one model or for all, and what **Play by itself** (`autoPlay`) means per model.
- A limit hit by a subagent whose parent is mid-turn on another model.
- Whether the run keeps Pi's retry sleeping (3 retries per generation) or fails at once.

Related: ULT-11 added the per-model usage display for Claude Code and Codex, which reads the same limit data.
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
## Triage 2026-12-09, checked at 39a72a86

Origin: #12290, "create a task for pause per model, rather than the global pause right now, on a limit reached". Created in 981df7d6a. Siblings: ULT-24 (ee8eeb70).

Record: type none; no criteria and no plan; 7 open points in the task.

Estimate: complexity 3, effort 4, uncertainty 4; likely split.
- `extensions/pause/` holds 5 or more files the change touches (server.ts, web.tsx, refs.ts, README.md, test/); `lib/rate-limit.ts` is a second owner folder, and the per-run gate may also need the Pi scheduler patch under `patches/`.

Claims tested:
- "`rateLimited()` in `lib/rate-limit.ts` decides that an error is a limit": holds. Evidence: `lib/rate-limit.ts:10` exports `rateLimited`, which tests the error text and `isRetryableAssistantError`.
- "`limited()` in `extensions/pause/server.ts` records it as `limit` in the root `pause.state` document": holds. Evidence: `extensions/pause/refs.ts:57` defines `docRef<PauseDocState>('pause.state')`, and `extensions/pause/server.ts:277` calls `hold(host, limit)`, which writes `doc.limit` at `server.ts:152` and `server.ts:175`.
- "`hold()` then holds Pi Durable's task scheduler, so every conversation parks at its next step, whichever provider or model it uses": holds. Evidence: `patches/@earendil-works__pi-durable@1.7.0.patch` adds one `#held` flag, and its dispatch loop skips every task with `if (mode === "run" && this.#held) continue;`, with no test of the conversation, provider or model.
- "One 429 on a Claude model therefore stops a Codex, Gemini and DeepSeek run too": holds. Evidence: the same patch lines, and `extensions/pause/server.ts:147` calls `harness.hold()` with no argument. It was not run as a repro.
- "`limit` already carries `{ provider, model, error, at, conversationId }`": holds. Evidence: `extensions/pause/refs.ts:8-14`.
- Other claims: 3 hold (the status line shows `Rate limited · {provider}` at `extensions/pause/web.tsx:249` with `claude-code` as a provider id in `lib/families.ts:46`; Pi retries 3 times per generation by default in `node_modules/@earendil-works/pi-coding-agent/dist/core/settings-defaults.js:19`; the hold is global, so a per-run gate is needed), 0 not checked.
- "the Play note already says the run continues on the model its agent has by then": false as stated. Evidence: the `pause.note` text is built at `extensions/pause/server.ts:387` and rendered at `extensions/pause/web.tsx:312-336`; it says "continued after Play" and names no model. The sentence is in the pause popup at `extensions/pause/web.tsx:120` and in `extensions/pause/README.md:19`.
- "ULT-11 added the per-model usage display for Claude Code and Codex, which reads the same limit data": false. Evidence: `grep -rn "pause" extensions/limits/*.ts extensions/limits/*.tsx` prints nothing, and `grep -rn "model" extensions/limits/refs.ts` prints nothing; the chip shows per-provider subscription windows from provider headers and the ChatGPT usage endpoint (`extensions/limits/README.md`), not the pause `limit`.
- Title: claims more than the description, because the title names a per-model pause while the first open point leaves the block at the provider-and-model pair, the provider or the account login.

Paths checked: `lib/rate-limit.ts`, `lib/families.ts`, `extensions/pause/server.ts`, `extensions/pause/refs.ts`, `extensions/pause/web.tsx`, `extensions/pause/parked.ts`, `extensions/pause/README.md`, `extensions/pause/test/pause.test.ts`, `extensions/limits/README.md`, `extensions/limits/refs.ts`, `server/harness.ts`, `patches/@earendil-works__pi-durable@1.7.0.patch`.

Context:
- Today: the pause extension watches commits for an assistant error that `rateLimited` accepts, holds the whole scheduler, records `limit` in the root `pause.state` document, writes one `pause.limit` card, and leaves a `pause.held` entry in a held parent. Play releases the one hold and clears `limit`; `autoPlay` arms a timer outside the scheduler.
- ULT-24 (To refine) depends on this task: "This depends on the answer to ULT-23 (pause per model instead of globally)."
- ULT-39 (To refine) narrows this task: "Two other tasks cover a used-up subscription: ULT-23 pauses the limited model, and ULT-24 resumes it when its reset time arrives. Neither covers this case."
- related: ULT-24, the resume half of the same `pause.limit` data. related: ULT-39, the same rate-limit handling for a used-up subscription.
- Milestone: none; m-2 fits, because ULT-11 (the usage chip), ULT-39 (throttle on a rate limit), ULT-44 (virtual limits) and ULT-48 share the subject of limits and usage.

Suggestions:
- milestone: m-2 "Usage and limits", because its tasks treat limits and usage and its ULT-11 is the task's own Related line.
- type: feature, because the task is a new behaviour of the pause extension and its label list already says feature.

Questions for the user:
- Is the block per provider-and-model pair, per provider, or per account login, because `RateLimit` carries provider and model, and a login's quota can cover several models (`extensions/limits/README.md` shows plan-level windows).
- Does Play mean one limited model or all of them, because `play()` at `extensions/pause/server.ts:368` releases one global hold and deletes `limit`, so a per-model pause must decide what a Play clears.

Not checked:
- An end-to-end repro of one 429 on one model while another model runs: it needs the fixture in `extensions/pause/test/pause.test.ts` and a faux provider that fails one model only.
- The running host in `/opt/ultimate` was not compared with this checkout.
- The scope of ULT-24 and ULT-39 beyond the lines that name ULT-23.

## Investigation 2026-12-18 (#285992): why an Anthropic account limit pauses the whole host

- The pause records in `state.sqlite` (`pause.limit` entries) hold this error for `claude-opus-5-5` (4 times) and `claude-sonnet-5-5` (3 times): `429 {"type":"error","error":{"type":"rate_limit_error","message":"This request would exceed your account's rate limit. Please try again later."}}`. The latest was at 13:14 UTC from conversation 305933.
- Anthropic sends that same error text for a short throttle and for an exhausted account quota. `rateLimited()` in `lib/rate-limit.ts` accepts it and `isRetryableAssistantError()` in `@earendil-works/pi-ai` is true, so Pi schedules a retry and `extensions/pause/server.ts` holds the whole scheduler.
- OpenCode Go and Codex report an account limit with distinct codes and texts (`GoUsageLimitError`, `Monthly usage limit reached`, `available balance`, `subscription_sharing_usage_limit_exceeded`). Pi's non-retryable list in `node_modules/@earendil-works/pi-ai/dist/utils/retry.js` catches them. No generation sleeps, so the pause never starts and the run just fails.
- Upstream check (`upstream-check/main` at `bac21fa0d`, 17 December 2026): `lib/rate-limit.ts` and the pause trigger are the same, and Pi's retry module is the same in 1.9.0 and 1.10.0. There is no upstream change to adopt.
- Options weighed then: treat Anthropic's `would exceed your account's rate limit` as an account limit; pause on account limits for every provider; or fix the global pause in ULT-23, ULT-24 and ULT-118. The user chose the first: an Anthropic account limit should fail the run without pausing, as the other providers do. That change is captured in a separate task.

Follow-up: the user's chosen behaviour is recorded in ULT-181 "Fail an Anthropic account limit without pausing the host".
<!-- SECTION:NOTES:END -->
