---
id: ULT-44
title: Add virtual limits on agents and models
status: To refine
assignee: []
created_date: '2026-12-06T17:42:40Z'
updated_date: '2026-12-09T19:47:47Z'
labels:
  - limits
milestone: m-2
dependencies: []
priority: medium
type: feature
ordinal: 55000
complexity: 3
effort: 4
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Add a task to have virtual limits on agents or models. For example, I might want to use a stronger model on opencode sub, but stop it from consuming the whole subscription as that will also stop the cheaper models that can work more."

The problem: one subscription is shared between models. A strong model can use the whole allowance, and the cheaper models that do most of the work then stop.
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

Origin: #18269, "Add a task to have virtual limits on agents or models. For example, I might want to use a stronger model on opencode sub, but stop it from consuming the whole subscription as that will also stop the cheaper models that can work more". Created in bbade9ffc. Siblings: none.

Record: type feature; no criteria and no plan; no open points.

Estimate: complexity 3, effort 4, uncertainty 4; likely split.
- No path is named, so the spread comes from the area: `extensions/limits` holds 6 code files and its tests, and a limit needs a place that stops a model, which is a second owner folder.

Claims tested:
- "Add virtual limits on agents and models": holds. Evidence: `grep -rniE 'virtual ?limit|per-model limit|modelLimit' --include=*.ts --include=*.tsx --include=*.md .` returns no match outside `backlog/`.
- "one subscription is shared between models": not tested. Evidence: `extensions/limits/refs.ts:4-10` gives a `UsageWindow` of `id`, `name`, `used`, `resetsAt`, `limited` with no model or agent field, so usage is read per provider account; that one provider allowance serves every model is a provider fact with no repro in this code.
- "the cheaper models that do most of the work then stop": holds. Evidence: `extensions/pause/server.ts:7,147,462` calls `harness.hold()` on a rate-limited answer, which pauses the whole host, so every model stops.
- Title: claims more than the description shows, because the title says "agents and models", the user said "agents or models", and the description gives only the model case on one subscription.

Paths checked: `extensions/limits`, `lib/rate-limit.ts`, `extensions/pause`.

Context:
- Today: `extensions/limits` reads the provider's own usage windows (5h, 7d) and shows them in one status-line chip. `lib/rate-limit.ts:12` detects a retryable rate-limit error. `extensions/pause` holds the whole scheduler when it finds one. Nothing counts use per agent or per model, and nothing stops a model before the provider stops it.
- No open task leaves work to this one: the only mention, `ult-23` line 77, places ULT-23 in m-2 and names ULT-44 as a task with the same subject.
- related: ULT-11 (Done), the usage chip in the same `extensions/limits` folder; ULT-23 and ULT-24 (To refine), which share `lib/rate-limit.ts` and `extensions/pause` and handle the pause and the resume of a limited model.
- Milestone: m-2; it fits, because ULT-11 (the usage chip) and ULT-39 (throttle on a rate limit) share the subject of limits and usage, and the task is already in m-2.

Questions for the user:
- What does a virtual limit count, and over which period, because neither the task nor the origin says (requests, tokens, or a share of the provider window).
- Where does the user set the value, because `settings.json`, the limits popover and the agent definition all exist and none of them holds a limit today.
- What happens when the limit is reached, because a stop, a fallback to a cheaper model and a pause are all possible today and the code does none of them.

Not checked:
- The provider side: no live call was made, so the shared-allowance claim stays unproven.
- No repro was run, because the task names no file, no tool and no command.
<!-- SECTION:NOTES:END -->
