---
id: ULT-118
title: Fall back to another model family when a family's limit is reached
status: To refine
assignee: []
created_date: '2026-12-13T20:46:39Z'
updated_date: '2026-12-13T20:59:31Z'
labels:
  - models
  - agents
milestone: m-2
dependencies: []
priority: medium
ordinal: 150000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Can we do something? Can we record a feature in the backlog to have fallback models? So for example, if we find out that a reviewer just like the reviewer model limit is reached, it can fall back to another family. So we could have a family fallback to another one. So for example I would do this with maybe the reviewer family have a fallback to the design family and vice versa. So the claude and the anthropic subscriptions can fall back in one another."

The idea came from the run of #117460 that stopped with `Codex error: The usage limit has been reached` on `openai-codex/gpt-6.2-sol`, which the `review` family names.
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
A second case of the same limit, today: the `refinement-review` agent, which runs on the `review` family, failed on a usage limit of its model during the refinement of ULT-113. The same definition then ran on `anthropic/claude-opus-5-5` with the same findings. That fallback was a manual switch of the agent, which is the case this task would make automatic.
<!-- SECTION:NOTES:END -->
