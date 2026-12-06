---
id: ULT-23
title: Pause the limited model only, not the whole host
status: To refine
assignee: []
created_date: '2026-12-06T01:57:48Z'
updated_date: '2026-12-06T16:29:33Z'
labels:
  - feature
dependencies: []
priority: medium
ordinal: 23000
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
