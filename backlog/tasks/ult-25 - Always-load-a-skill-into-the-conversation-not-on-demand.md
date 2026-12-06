---
id: ULT-25
title: Always load a skill into the conversation, not on demand
status: In Progress
assignee:
  - '@ultimate'
created_date: '2026-12-06T02:23:41Z'
updated_date: '2026-12-06T02:33:19Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A skill marked `always-load: true` has its body in the system prompt from the first turn, of every conversation that lists it, with no match and no `/skill:` command.
- [ ] #2 A skill without the mark loads no body; a skill with `disable-model-invocation: true` and the mark loads no body, and `skillDiagnostics` carries a warning that names the conflict.
- [ ] #3 A later skill of the same name replaces an earlier one and the winner's own mark decides; the Info tab shows the winner and its overrides.
- [ ] #4 An agent definition whose Skills field omits an always skill keeps that body out of its prompt.
- [ ] #5 The Info tab tags an always skill with its estimated token cost and the Skills section counts the always skills; the skill picker tags it too.
- [ ] #6 The on-demand path is unchanged: the skills list and the `/skill:name` expansion keep their current text and behaviour.
- [ ] #7 `pnpm check` and the skills and prompt tests pass, including the new always cases.
- [ ] #8 `docs/settings.md` states the mark, its prompt cost, the conflict with `disable-model-invocation`, and the persona filter.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## Design: the skill file carries the mark

`always-load: true` in `SKILL.md` frontmatter. The mark travels with the skill through the existing scopes and overrides, and `projectSkills()` stays the only loader. Nothing is on by default: the mark is off until a file asks for it.

- `server/skills.ts`: `ScopedSkill` gains `always?: { tokens: number }`, read from the winning `SKILL.md` frontmatter with `parseFrontmatter` (one more read of the file Pi already read; the same read gives the token estimate, body length ÷ 4). `always-load: true` with `disable-model-invocation: true` loads nothing and adds a warning to `skillDiagnostics`. Export `skillBlock(skill)` and use it in `expandSkillCommand`, so the always path and `/skill:` share one block format.
- `extensions/prompt/server.ts`, the `skills` section: after the formatted list, append the `<skill>` block of every listed skill that is always, under one line that says the bodies are in the prompt and their files need no read. The persona's Skills filter (`definitionSkills`) narrows the list and the bodies alike. No file reader tool in the agent, no section: the same rule as the list.
- `server/system.ts`, `shared/protocol.ts`: `always?: { tokens: number }` on a skill.
- `extensions/info/web.tsx`, `extensions/info/skill-picker.tsx`: row tag `· always ~0.8k`, and the Skills section meta counts them (`12 · 2 always`).
- `extensions/subagents/fields.tsx`: the Skills hint says "in its prompt", not "listed in its prompt", because the field now governs the bodies too.
- `docs/settings.md`, Skills section: the mark, its cost, the conflict rule, the persona filter. No bundled skill is marked: the user marks `asd-ste100` in `~/.ultimate/skills/` if they want it.

## Steps

1. `server/skills.ts`: the mark, the token estimate, the conflict diagnostic, `skillBlock` shared with `/skill:`.
2. `extensions/prompt/server.ts`: the always bodies inside the `skills` section.
3. Protocol, `system.ts`, Info row and picker tag, persona hint text.
4. Tests: `test/skills.test.ts` (marked, unmarked, later skill overrides the mark, conflict diagnostic) and `test/prompt.test.ts` (body present, body absent, persona filter, no reader).
5. `docs/settings.md` and the persona hint.

## Verification

`pnpm check`, then `pnpm vitest run test/skills.test.ts test/prompt.test.ts test/profile-prompt.test.ts` in the branch worktree.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Started on 2026-12-06. Branch #12900 assesses the four open questions and proposes one design before it builds. No milestone fits today: m-0 is the Backlog extension, m-1 decouples coding and Git, m-2 is usage and limits, m-3 is the remote server UI. A skills milestone is the user's call.

Correction: the branch is #13809, not #12900.

User decision: use a boolean `always` field in `SKILL.md` frontmatter. `always: true` opts the skill in. `always: false` or no field keeps the current on-demand behavior. Do not add a settings list or a persona field to mark skills. The user recalls this field on the ASD-STE100 skill, but the current copy has no such field. Branch #13809 has this decision.
<!-- SECTION:NOTES:END -->
