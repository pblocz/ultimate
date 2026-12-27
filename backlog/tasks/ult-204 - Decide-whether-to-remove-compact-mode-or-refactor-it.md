---
id: ULT-204
title: Decide whether to remove compact mode or refactor it
status: To refine
assignee: []
created_date: '2026-12-27T21:18:31Z'
updated_date: '2026-12-27T21:36:09Z'
labels: []
milestone: m-6
dependencies: []
ordinal: 247000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Compact mode in @ultimate feels more like a hassle than normal conversations, and the user sees little value in it. An interim one-line change disables compact mode for @ultimate. Then decide whether to remove compact mode in this fork completely, or refactor it, for example to match upstream's `compact-transcript` extension (compact mode on for every conversation with a settings toggle, no `thread` and `summary` in the web SDK contract).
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
Refinement in progress, #383811. User decision: remove compact mode completely (not the upstream `compact-transcript` port, and not keep it disabled). Also file a separate `To refine` idea for a fold per turn ("Worked for Xm · N steps") in every conversation, with a settings switch. Reason: the user asked for a comparison first. Codex, Claude Code, OpenCode, Hermes and upstream fold a finished turn's work in every conversation with a switch. None has a view for one conversation only or hides messages between agents, which this fork's compact mode does. Sources: github.com/manaflow-ai/cmux/issues/16541, github.com/NousResearch/hermes-agent/issues/106524, github.com/openai/codex/issues/21252, opencode.ai/docs/cli/config.
<!-- SECTION:NOTES:END -->
