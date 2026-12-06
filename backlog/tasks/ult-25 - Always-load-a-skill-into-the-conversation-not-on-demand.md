---
id: ULT-25
title: Always load a skill into the conversation, not on demand
status: In Progress
assignee:
  - '@ultimate'
created_date: '2026-12-06T02:23:41Z'
updated_date: '2026-12-06T02:29:37Z'
labels:
  - skills
  - extension
dependencies: []
priority: medium
ordinal: 25000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Create a task for always on with skills", then "Skills that are always loaded into the conversation."

Today a skill is loaded on demand. Every agent's system prompt lists each skill's name, description and path after the project context, and the agent reads SKILL.md when a task matches. The body reaches the conversation only when the agent reads the file or the user runs `/skill:name request`. There is no way to say that a skill is always part of the conversation.

The idea: a skill can be marked, or named in settings, so its body loads into the conversation from the start, without a match and without the user running it.

Open questions to settle when this starts:
- Where the mark lives: a frontmatter field in SKILL.md, a project or user setting that names skills, or an agent definition field next to the existing Skills field.
- Which conversations load it: every conversation, only a root, or only the agents that name it.
- What happens to the prompt cost: a loaded body takes context in every conversation, so the setting must be rare and visible.
- How it interacts with `disable-model-invocation: true` and with the persona editor's Skills field, which narrows the list.

Starting point: docs/settings.md, the Skills section, which describes the list and the read on demand.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Started on 2026-12-06. Branch #12900 assesses the four open questions and proposes one design before it builds. No milestone fits today: m-0 is the Backlog extension, m-1 decouples coding and Git, m-2 is usage and limits, m-3 is the remote server UI. A skills milestone is the user's call.

Correction: the branch is #13809, not #12900.
<!-- SECTION:NOTES:END -->
