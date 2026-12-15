---
id: ULT-137
title: >-
  State the rule that skills and agent text is generic and the project holds the
  specifics
status: Done
assignee: []
created_date: '2026-12-15T21:40:44Z'
updated_date: '2026-12-15T21:58:06Z'
labels:
  - docs
  - skills
  - agents
milestone: m-4
dependencies: []
priority: medium
type: docs
ordinal: 170000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#248184): "when we are defining tasks, extensions, etc., the idea is that let's say that you create a skill or an agent. The idea is that the agent or the skill should use language like 'follow the project guidance' ... so they are generic and then you create a specific guidance either in your own overlay or in the agents.md of the project that you are using."

This is not documented anywhere today. It exists only as an approved decision for five workflow files in ULT-109 ("Add the mutation flow to the public coding workflow", decision 2).

The user's words (message 2476): "what we should do is create a task right now in the backlog and refine it here. For adding this guidance that we are just discussing and as part of the refinement we should probably add it to the right extension skill, the src agents.md and also as part of the docs on the SRC repo that names the design as it's a design principle. I think those three places are where it should go."
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `docs/architecture/core-and-extensions.md` has a section that states the rule and its reason: text that ships with Ultimate states a rule in generic terms and points to the project instructions for the commands, paths and tools, and the specifics live in the project's `AGENTS.md` or a user overlay. Check: read the section; it states each of these, and that a built-in file that names one repository's commands is wrong in another project.
- [x] #2 `AGENTS.md` has a bullet in "Conventions" with the rule. Check: read the bullet; it names skills, agent definitions and prompt sections, and points to the project instructions or a user overlay.
- [x] #3 `extensions/self/skills/write-extension/SKILL.md` has a bullet in "Rules that bite" with the rule. Check: read the bullet; it states the rule for skills, agent definitions and prompt sections, and points to the project instructions.
- [x] #4 The three files agree that the rule covers skills, agent definitions and prompt sections. Check: read the three files; each names those three, and none says the rule covers a `README.md` or a `docs/` page.
- [x] #5 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

No document in the source repository says that a built-in skill, agent definition or prompt section states a rule in generic terms and leaves the commands, paths and tools to the project instructions. The rule is decision 2 of ULT-109 "Add the mutation flow to the public coding workflow", and that decision covers five workflow files.

**Why:** "the agent or the skill should use language like 'follow the project guidance' ... so they are generic and then you create a specific guidance either in your own overlay or in the agents.md of the project that you are using." Success: an author reads the rule before writing text that ships to every project.

### Outcome

Three files state the rule: `docs/architecture/core-and-extensions.md` with its reason, `AGENTS.md` as a convention, and the `write-extension` skill as a rule for authors.

### Approach

The text to add.

`docs/architecture/core-and-extensions.md`, a new section after "Where helpers belong":

> ## Text that works in any project
>
> A skill, an agent definition or a prompt section that ships with Ultimate gives rules to a model in every project that installs it. This text is the same in each project, but the commands, paths and tools differ. The text therefore states the rule in generic terms and points to the project instructions for the details. The project instructions are the project's `AGENTS.md`, or a user overlay that adds to them.
>
> A built-in file that names a command of one repository gives a wrong instruction in another project. For example, the `ledger` skill tells a branch to follow the project's rules for approvals, placement and status changes, and this repository's `AGENTS.md` names the commands that these rules need.
>
> The rule covers text that a model reads as instructions. A `README.md` or a page in `docs/` describes an extension to a person. Text that describes Ultimate's own files may name them, because they are the same in every installation.

`AGENTS.md`, one bullet in "Conventions":

> - Skills, agent definitions and prompt sections state a rule in generic terms and point to the project instructions, the project's `AGENTS.md` or a user overlay. This repository's commands stay in this file.

`extensions/self/skills/write-extension/SKILL.md`, one bullet in "Rules that bite":

> - Text that ships to every project (a skill, an agent definition, a prompt section) states a rule in generic terms. Point to the project instructions for the commands, paths and tools. A rule for Ultimate's own files may name them.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change the five workflow files that ULT-109 owns: `coding-execution`, `coding-review`, `refine-task`, `refinement-review` and `landing-audit`.
- Do not change any `README.md` or `docs/` page to follow the rule. The rule covers model-facing text only.
- Do not add a lint or a check that enforces the rule.

**Files:**
- `docs/architecture/core-and-extensions.md`: the new section.
- `AGENTS.md`: the Conventions bullet.
- `extensions/self/skills/write-extension/SKILL.md`: the rule in "Rules that bite".

**Related tasks:**
- ULT-109 "Add the mutation flow to the public coding workflow": it writes the five workflow files in generic terms, and it adds `docs/workflow.md`, which tells a user how a project specializes the workflow in its `AGENTS.md`.

### Decisions

1. The rule covers model-facing text only: skills, agent definitions and prompt sections of extensions. `README.md` files and `docs/` pages describe an extension to a person, so the rule does not apply to them. [user, card 2482]
2. The guidance goes in three places: the skill of the extension that owns the authoring work, `AGENTS.md` of the source repository, and the design documentation in `docs/architecture/`. [user, #2476]
3. The specifics live in the project's `AGENTS.md` or in a user overlay. [user, #248184]

### Choices I made

- Text that describes Ultimate's own files keeps those names. `write-extension`, `maintain-ultimate` and `verify-ui` name `pnpm check` and `web/src/` because these are the same in every installation. The rule covers text that gives a rule for work in the user's project.
- The skill that gets the rule is `write-extension`: it is the skill of the `self` extension for authors of extensions, and its description already names prompt sections.
- The section is named "Text that works in any project" and follows "Where helpers belong", because that page holds the design rules of the layers and extensions and ends with a rule about text.
- Milestone: `m-4` "Improvements to tools", which holds ULT-109 and ULT-132 "Explore skill overlays that append to a shipped skill".
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #248184. The user decided to record one rule for the text that built-in skills, agents and prompts use: the text states the rule in generic terms and points to the project guidance, and the specifics live in the project's `AGENTS.md` or in a user overlay. The user named three places for the guidance: the skill of the extension that owns the authoring work, `AGENTS.md` of the source repository, and the source repository's design documentation as a design principle (#2476). This task exists because the rule is written today only as decision 2 of ULT-109, for five workflow files.

Refinement in progress, #248184. The user answered card 2482: the rule covers model-facing text only, that is skills, agent definitions and the prompt sections of extensions. `README.md` files and `docs/` describe an extension to a person, so the rule does not apply to them.

Refinement in progress, #248184. Draft fix: the design principle goes in `docs/architecture/core-and-extensions.md` as the section "Text that works in any project", after "Where helpers belong". `AGENTS.md` gets one bullet in "Conventions". The `write-extension` skill of the `self` extension gets one bullet in "Rules that bite". Text that describes Ultimate's own files keeps those names, because they are the same in every installation. Related task: ULT-109 owns the five workflow files that name this repository's commands today, and criterion 12 of ULT-109 adds `docs/workflow.md` for users.

Approved by the user on 2026-12-15 in #248184.
Rejected: extending the rule to `README.md` files and `docs/` pages: they describe an extension to a person, not to a model. The user chose model-facing text only (card 2482).
Rejected: extending the rule to the ledger tasks and branch briefs that we write for a project: the user chose model-facing text only (card 2482).

Refinement review report shown with the draft. The independent review was skipped: the change is three short document edits, and the discussion settled the scope and the wording.
- Criteria check: no findings. Each criterion observes a document and names the statements to look for. Criteria 1 to 4 cover each statement that the user decided. No criterion needs a test or a post-landing check.
- Documentation check: no findings. The lasting decision is the principle itself, and its documents are in the Files list with criteria 1 to 3. This conversation has no worktree for the source repository, so the documents do not land from here. No existing document becomes false with this change.

Implementation evidence, commit a7177df83:

Criterion 1: docs/architecture/core-and-extensions.md section "Text that works in any project" (after "Where helpers belong") states the rule, its reason, that the specifics live in the project's AGENTS.md or a user overlay, and that a built-in file that names one repository's commands gives a wrong instruction in another project. Observed in git diff cb2c858..a7177df83.
Criterion 2: AGENTS.md "Conventions" has the bullet naming skills, agent definitions and prompt sections, and pointing to the project instructions, the project's AGENTS.md or a user overlay. Observed in git diff cb2c858..a7177df83.
Criterion 3: extensions/self/skills/write-extension/SKILL.md "Rules that bite" has the bullet stating the rule for a skill, an agent definition and a prompt section, and pointing to the project instructions. Observed in git diff cb2c858..a7177df83.
Criterion 4: All three files name skills, agent definitions and prompt sections; none says the rule covers a README.md or a docs/ page (the architecture section names them only to exclude them). Observed in git diff cb2c858..a7177df83.
Criterion 5: Review below covers the tip a7177df83.

Checks: pnpm check passed (format, lint, types, import boundaries, dependency graph, Pi couplings); pnpm test test/skills.test.ts test/prompt.test.ts passed (4 files, 16 tests).

Review, #249717, range cb2c858178148d92b684105ff43a5e02dc074a09..a7177df83: APPROVED
- No findings. The branch changes no source file, so no mutation run applies.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-15T21:53:11Z

---

Landing audit #249841 checked a7177df: passed.
- Criterion 1: met. Diff cb2c858..a7177df83 adds the section "Text that works in any project" after "Where helpers belong" in `docs/architecture/core-and-extensions.md`. It states that the text states the rule in generic terms, points to the project instructions for commands, paths and tools, and that the specifics live in the project's `AGENTS.md` or a user overlay. It also states that a built-in file that names one repository's commands gives a wrong instruction in another project.
- Criterion 2: met. The `AGENTS.md` Conventions section holds the new bullet. It names skills, agent definitions and prompt sections, and points to the project instructions, the project's `AGENTS.md` or a user overlay.
- Criterion 3: met. `extensions/self/skills/write-extension/SKILL.md` has the new bullet under the heading "## 4. Rules that bite". It states the rule for a skill, an agent definition and a prompt section, and points to the project instructions for the commands, paths and tools.
- Criterion 4: met. All three changed files name skills, agent definitions and prompt sections. None says the rule covers a `README.md` or a `docs/` page; the architecture section names them only to state that the rule does not cover them.
- Criterion 5: met. The task notes hold `Review, #249717, range cb2c858178148d92b684105ff43a5e02dc074a09..a7177df83: APPROVED` with no findings. The range ends at the submitted tip a7177df8313c0bdbe75fec71b1e6dc7143b62cd1, and there are no P0 to P2 findings to settle.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 616f36807fcab195a1df5d42a2d475482ff239e2 on ulti-agent-main (#24069), 2 commits.

The branch adds the generic-text rule in its three places: the section "Text that works in any project" in `docs/architecture/core-and-extensions.md`, one bullet in "Conventions" in `AGENTS.md`, and one bullet in "Rules that bite" in `extensions/self/skills/write-extension/SKILL.md`. The three files agree that the rule covers skills, agent definitions and prompt sections, and the architecture page states the reason and excludes `README.md` and `docs/` pages. Commit a7177df83 reports `pnpm check` and `pnpm test test/skills.test.ts test/prompt.test.ts` (16 passed), and review #249717 approved the tip with no findings. The branch changes no source file, so no mutation run applies. The landing has not happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
