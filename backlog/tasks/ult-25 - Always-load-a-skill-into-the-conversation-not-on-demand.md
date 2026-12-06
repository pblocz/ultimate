---
id: ULT-25
title: Always load a skill into the conversation, not on demand
status: Done
assignee:
  - '@ultimate'
created_date: '2026-12-06T02:23:41Z'
updated_date: '2026-12-06T12:23:38Z'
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
- [x] #1 A skill marked `always-load: true` has its body in the system prompt from the first turn, of every conversation that lists it, with no match and no `/skill:` command.
- [x] #2 A skill without the mark loads no body; a skill with `disable-model-invocation: true` and the mark loads no body, and `skillDiagnostics` carries a warning that names the conflict.
- [x] #3 A later skill of the same name replaces an earlier one and the winner's own mark decides; the Info tab shows the winner and its overrides.
- [x] #4 An agent definition whose Skills field omits an always skill keeps that body out of its prompt.
- [ ] #5 The Info tab tags an always skill with its estimated token cost and the Skills section counts the always skills; the skill picker tags it too.
- [x] #6 The on-demand path is unchanged: the skills list and the `/skill:name` expansion keep their current text and behaviour.
- [x] #7 `pnpm check` and the skills and prompt tests pass, including the new always cases.
- [x] #8 `docs/settings.md` states the mark, its prompt cost, the conflict with `disable-model-invocation`, and the persona filter.
- [x] #9 The conversation header counts and shows all skills in each recorded prompt, including always-on skills. The start and pinned current views each use their own snapshot.
- [x] #10 An automatic body from `.pi/skills` requires trust for the project that owns the working directory. An external untrusted checkout cannot inherit that trust from the host project. Listing and manual invocation stay unchanged.
- [x] #11 The Info tab has no separate estimate for an always-on skill. Prompt token estimates still come from the existing context breakdown.
- [x] #12 The winning skill file supplies both the strict `always` flag and body in one read after Pi discovery. The prompt does not reopen that file to get the automatic body.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## Design: the skill file carries the mark

A boolean `always` in `SKILL.md` frontmatter. `always: true` loads the body; a missing key or `always: false` keeps the skill on demand. No alias and no settings list. The mark travels with the skill through the existing scopes and overrides, so `projectSkills()` stays the only loader and nothing is on by default.

- `server/skills.ts`: `ScopedSkill` gains `always?: { tokens: number }`, read from the winning `SKILL.md` frontmatter with `parseFrontmatter` (one more read of the file Pi read; the same read gives the token estimate, characters ÷ 4). `always: true` with `disable-model-invocation: true` loads nothing and adds a warning to `skillDiagnostics`. The working directory's `.pi/skills` layer keeps listing and answering `/skill:` without trust, while a body it marks `always` waits for the project's trust, because that text enters the system prompt.
- `extensions/prompt/server.ts`, the `skills` section: the on-demand list holds the skills without the mark, then one line sends the reader to it, then one line introduces every marked skill whose `<skill>` block follows. A marked body needs no file reader, so it loads for an agent without one, and such an agent keeps the list hidden. The persona's Skills filter (`definitionSkills`) narrows the list and the bodies alike.
- `lib/skills.ts`: `skillBody()` and `skillBlock()`, shared by `/skill:` in `server/skills.ts` and the always path, because an extension cannot import `server/`. `docs/pi-upstream.md` moves its Pi coupling entry here.
- `server/system.ts`, `shared/protocol.ts`: `always?: { tokens: number }` on a skill.
- `extensions/info/web.tsx`: the row tag `· always ~N`, next to `· manual`.
- `extensions/subagents/fields.tsx`: the Skills hint says "skills in its prompt", because the field now governs the bodies too.
- `docs/settings.md` and `extensions/prompt/README.md`: the mark, its cost, the conflict rule, the persona filter, the trust rule for the working directory, and the next-request reload. No bundled skill is marked; the user marks `asd-ste100` in `~/.ultimate/skills/` if they want it.

## Steps

1. `server/skills.ts`: the mark, the token estimate, the conflict diagnostic, the trust rule, `lib/skills.ts` for the shared block.
2. `extensions/prompt/server.ts`: the always bodies inside the `skills` section.
3. Protocol, `system.ts`, Info row tag, persona hint text.
4. Tests: `test/skills.test.ts` (marked, `always: false`, unmarked, a later skill with `always: false` overriding a marked one, the conflict diagnostic, `/skill:` still working, an untrusted `.pi/skills` mark) and `test/prompt.test.ts` (body present, body absent, persona filter, no reader tool, a mark changed on disk reaching the next request without a restart).
5. `docs/settings.md`, `extensions/prompt/README.md`, `docs/pi-upstream.md`.

## Verification

`pnpm check`; `test/skills.test.ts`, `test/prompt.test.ts`, `test/profile-prompt.test.ts`; the Info row seen in a headless browser on a fixture with a marked skill. The full unit suite has pre-existing timeouts in this container that the base commit reproduces.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Started on 2026-12-06. Branch #12900 assesses the four open questions and proposes one design before it builds. No milestone fits today: m-0 is the Backlog extension, m-1 decouples coding and Git, m-2 is usage and limits, m-3 is the remote server UI. A skills milestone is the user's call.

Correction: the branch is #13809, not #12900.

User decision: use a boolean `always` field in `SKILL.md` frontmatter. `always: true` opts the skill in. `always: false` or no field keeps the current on-demand behavior. Do not add a settings list or a persona field to mark skills. The user recalls this field on the ASD-STE100 skill, but the current copy has no such field. Branch #13809 has this decision.

Correction, 2026-12-06: criteria 1 and 2 below say `always-load: true`. The user settled the key as the boolean `always` (`always: true`, `always: false`, or no key), with no alias. The backlog tool can add a criterion but cannot replace one, so this note carries the correction rather than a duplicate criterion. The plan above and the code use `always`.

Implemented on branch `ult-25-always-skill`, commit `6383635a`, worktree `/home/node/worktrees/ult-25-always-skill`. `pnpm check` passes; `test/skills.test.ts`, `test/prompt.test.ts` and `test/profile-prompt.test.ts` pass (22 tests). The Info row was seen in a headless browser: `house-style user · always ~14`, next to `quiet user` with no tag. `workspace submit` is unavailable to this branch: conversation #13809 has no workspace record because the project cannot be isolated, so the branch's commit is not landed. The full `pnpm test` run has 10 to 13 files timing out in this container; a baseline worktree at `ulti-agent-main` reproduces the same files with the same "Test timed out in 30000ms" errors, and each failing file passes when run alone.

Review fixes, 2026-12-06, commit `4f34b77d` on `ult-25-always-skill` (after `6383635a`):

1. An agent without a `read` or `bash` tool lost the whole `skills` section, so a marked body vanished with the on-demand list. The body now loads for such an agent too, and the on-demand list stays hidden because that agent can open no skill file. The list carries the on-demand skills only, so no skill is both listed for a read and stated as already present; the read instruction names "one of these skills".
2. The working directory's `.pi/skills` loads before the project's trust decision. That was harmless while those skills were only listed and run by hand, but a body that enters the system prompt is project-controlled text. A `.pi/skills` mark now waits for trust, through `bodyNeedsTrust` in the layer list; the skill keeps its listing, its `/skill:` body and its overrides. User and extension skills are unchanged, and the project's own `.ultimate/skills` and `.agents/skills` load only when trusted as before.

Verified: `pnpm check` passes; `test/skills.test.ts`, `test/prompt.test.ts` and `test/profile-prompt.test.ts` pass (23 tests), including a persona without tools that still carries the body and an untrusted `.pi/skills` mark that cannot inject text. The host was not restarted and the personal STE skill was not changed.

Follow-up authorized by the user in #16191: “Ok, fix this.” GPT-6.2-Sol review identified the missing recorded-prompt header entry, the cross-project trust gap, the separate Info token estimate, and duplicate reads. Preserve the strict `always` key, persona filtering, system-prompt injection and manual invocation. Criterion 5 is superseded: remove the separate estimate instead of adding more skill cost UI. No milestone or dependency change.

Review fixes implemented in #16191 at the user's direction, commit 6dfed6e2, fast-forwarded into the main checkout. Criterion 5 is superseded: the user did not ask for a separate token estimate or skill-cost UI, so it was removed instead of extended; the prompt token cost stays in the context breakdown. The picking-up work: the shared header now reads the active and on-demand skills of each recorded prompt (start and pinned alike) and keeps the /skill: chip; the .pi/skills automatic body uses trust for the project that owns the working directory; the winning file is read once for the flag and the body; the Info estimate is gone. Verified with pnpm check, 39 focused tests, test/e2e/project.test.ts (5 tests), and a temporary Chromium smoke check of both headers and a chip.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The boolean always mark in a SKILL.md frontmatter puts the skill's body in the system prompt from the first turn, for every persona that lists it, with no match and no /skill: command; false or absent keeps the skill on demand. The winning scope decides, manual-only skills stay manual with a diagnostic, and /skill:name is unchanged. The final fixes: the conversation header reads each recorded prompt (start and pinned) and shows its active and on-demand skills as chips; an automatic body from the working directory's .pi/skills needs trust for the project that owns that directory; the winning file is read once for the flag and the body; no separate token estimate remains in Info. Criterion 5 is superseded and unchecked: the user asked for no skill-cost UI. Landed as 6dfed6e2 on ulti-agent-main. Verified: pnpm check, 39 focused skill/prompt/context tests, test/e2e/project.test.ts, and a Chromium smoke check of both headers. The host needs a restart to load the server changes.
<!-- SECTION:FINAL_SUMMARY:END -->
