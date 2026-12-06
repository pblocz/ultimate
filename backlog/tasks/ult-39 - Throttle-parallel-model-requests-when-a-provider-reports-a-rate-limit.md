---
id: ULT-39
title: Throttle parallel model requests when a provider reports a rate limit
status: To Do
assignee: []
created_date: '2026-12-06T14:44:30Z'
labels:
  - limits
  - models
milestone: m-2
dependencies: []
priority: medium
type: feature
ordinal: 50000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Handle a provider rate limit gracefully. The user's words: "add a task to handle rate limit in open code gracefully, in open code rate limit is not subscription limit reached, but you are requesting too much in parallel, in this case we should gracefully throttle it".

On the OpenCode Go provider, a rate-limit reply does not mean the subscription is used up. It means Ultimate asked for too much at the same time.

Two other tasks cover a used-up subscription: ULT-23 pauses the limited model, and ULT-24 resumes it when its reset time arrives. Neither covers this case.

I checked the code. The limits extension reads the subscription headers of Claude Code and Codex. The model layer in server/ and extensions/models/ has no throttle, no backoff and no retry for a provider reply with status 429. Nothing holds back the next request, so the failure repeats for every request in flight.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->
