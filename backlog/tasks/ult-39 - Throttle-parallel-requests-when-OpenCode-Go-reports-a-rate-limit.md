---
id: ULT-39
title: Throttle parallel requests when OpenCode Go reports a rate limit
status: To refine
assignee: []
created_date: '2026-12-06T14:44:30Z'
updated_date: '2026-12-09T19:48:15Z'
labels:
  - limits
  - models
milestone: m-2
dependencies: []
priority: medium
type: feature
ordinal: 50000
complexity: 3
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Handle a rate limit from OpenCode Go gracefully. The user's words: "add a task to handle rate limit in open code gracefully, in open code rate limit is not subscription limit reached, but you are requesting too much in parallel, in this case we should gracefully throttle it" and "I said opencode go, not a provider, this is a specific provider behaviour".

This task is about OpenCode Go. On OpenCode Go, a rate-limit reply does not mean the subscription is used up. It means Ultimate asked for too much at the same time.

Two other tasks cover a used-up subscription: ULT-23 pauses the limited model, and ULT-24 resumes it when its reset time arrives. Neither covers this case.

I checked the code. The limits extension reads the subscription headers of Claude Code and Codex, and nothing reads a rate limit from OpenCode Go. The model layer in server/ and extensions/models/ has no throttle, no backoff and no retry for the reply OpenCode Go sends when it is asked for too much at once. Nothing holds back the next request, so the failure repeats for every request in flight.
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
## Triage 2026-12-09, checked at 790d934d

Origin: #20143, "add a task to handle rate limit in open code gracefully, in open code rate limit is not subscription limit reached, but you are reuqesting too much in parallel, in this case we should gracefully throttle it", and "I said opencode go, not "a provider" thiis is a specific provider behaviour". Created in 7823b5d2, renamed in 39d555a8. Siblings: ULT-38, ULT-36.

Record: type feature; no criteria and no plan (the 4 Definition of Done items are unchecked); no open points.

Estimate: complexity 3, effort 3, uncertainty 4; likely split.
- The change needs the model request path in `server/harness.ts` and a switch or a wait in `extensions/models`, with a test in each folder.

Claims tested:
- "The limits extension reads the subscription headers of Claude Code and Codex, and nothing reads a rate limit from OpenCode Go": holds. Evidence: `grep -rn -i 'opencode' extensions/limits/*.ts` prints nothing, and `extensions/limits/README.md` names only Claude Code and Codex. The user extension `/shared/extensions/opencode-go-usage` reads the OpenCode Go subscription allowance, not a rate-limit reply.
- "The model layer in server/ and extensions/models/ has no throttle, no backoff and no retry for the reply OpenCode Go sends": false. Evidence: `grep -rn -iE 'semaphore|throttl' server extensions/models extensions/limits lib extensions/pause` prints nothing, so the throttle part holds, but `server/harness.ts:86` and `server/harness.ts:108` give the harness Pi's provider retry settings, and `node_modules/@earendil-works/pi-ai/dist/utils/retry.js:29` makes "rate.?limit" and "too many requests" retryable.
- "Nothing holds back the next request, so the failure repeats for every request in flight": false. Evidence: `sed -n '430,470p' extensions/pause/server.ts` shows that the first rate-limited answer holds Pi Durable's scheduler, for every provider (`extensions/pause/README.md`, commit a63e2fb61). Requests already in flight still get their own 429.
- "Two other tasks cover a used-up subscription ... Neither covers this case": holds. Evidence: the descriptions of ULT-23 and ULT-24 speak of a limit reached and of its reset time, not of requests in parallel.
- "we should gracefully throttle it" (the throttling it asks for is absent): holds. Evidence: the same `semaphore|throttl` grep prints nothing.
- Other claims: 2 not checked (the text of an OpenCode Go rate-limit reply, and the claim that the reply means too much at once).
- Title: the title and the description agree.

Paths checked: `extensions/limits`, `extensions/models`, `server/harness.ts`, `lib/rate-limit.ts`, `extensions/pause`.

Context:
- Today: `lib/rate-limit.ts:11` decides that an error is a retryable rate limit. `extensions/pause/server.ts` then holds the whole host on the first such answer, and Pi's own retry (3 per generation) continues it on Play. Nothing limits how many model requests run at once, and `extensions/limits` reads usage, not rate-limit replies.
- related: ULT-23 and ULT-24, the same files `lib/rate-limit.ts` and `extensions/pause`, and a different outcome (pause one model, resume at the reset time).
- related: ULT-11, `extensions/limits`, the usage display for the same providers.
- Milestone: m-2 "Usage and limits"; it fits, because ULT-11 (the usage chip), ULT-44 (virtual limits) and ULT-48 share the subject of usage and limits.

Questions for the user:
- Is the throttle still wanted now that the global pause already holds the host on the first rate-limit answer, because the description is built on "Nothing holds back the next request"?
- Which requests does "gracefully" cover, the ones already in flight, and what happens to them: wait and retry, queue them, or fail them with a clear message? The code has no queue today.

Not checked: the text of an OpenCode Go rate-limit reply and its match with Pi's retryable pattern, because no live provider call is possible here; a repro of a parallel burst, because it needs an OpenCode Go key and the network; the `/shared/extensions/opencode-go-usage` code beyond its README.
<!-- SECTION:NOTES:END -->
