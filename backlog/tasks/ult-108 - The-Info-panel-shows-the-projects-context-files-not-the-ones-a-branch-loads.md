---
id: ULT-108
title: The Info panel shows the project's context files, not the ones a branch loads
status: Done
assignee: []
created_date: '2026-12-13T12:38:24Z'
updated_date: '2026-12-13T15:53:48Z'
labels: []
dependencies: []
type: bug
ordinal: 134000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user looked at the Info panel of a branch. Its "Context files" section listed two files, `~/.ultimate/AGENTS.md` and `/workspace/AGENTS.md`. The branch's model also reads the `AGENTS.md` at the root of its worktree, and the panel does not show it. The user asked to raise a bug for the Info panel.

Found in conversation #180100 on 2026-12-13:
- The panel's list comes from `server/system.ts` (lines 153 to 156): `loadProjectContextFiles({ cwd: host.projectRoot, ... })`, which is the same for every conversation of the project.
- The system prompt's `project_context` section comes from `contextFiles(host, cwd)` in `extensions/prompt/server.ts` (lines 96 to 110 and 312 to 313), which uses the conversation's own working directory and adds the worktree's `AGENTS.md`.
- The stored system prompts of branches #175901 and #180959 hold three `project_instructions` paths; the third is `worktrees/<id>/AGENTS.md`.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A conversation that works in a folder of its own lists that folder's `AGENTS.md` after the user's file and the project's. Check: one fast test of the `contextFiles` action over a temporary fixture (a project root that is not a repository, a checkout folder with its own `.git` and `AGENTS.md`, a user file): the action for the conversation in the checkout answers the user file, the project file, then the checkout's, in that order.
- [x] #2 A conversation that works in the project root answers the two files the panel shows today. Check: the same fast test file: the action for the project's conversation answers exactly the user file and the project file, in that order. This pins the rows that must not change; the rule for a checkout of the project's own repository is untouched.
- [x] #3 The Context files section shows the action's files in order, their count in its header, each row's copy title with the full path, `no AGENTS.md or CLAUDE.md` after an empty answer, and the error text after a failure. Check: one fast render test of the section with a stubbed action, one case per state.
- [x] #4 A conversation's skills include the skills in its own folder's `.pi/skills`. Check: one fast test of the skills action over a temporary fixture with a skill in the checkout's `.pi/skills`: the action for the conversation in the checkout names that skill, and the action for the project's conversation does not.
- [x] #5 A skill file in the conversation's folder that Pi rejects appears in that conversation's warnings. Check: one fast test of the same action with a `.pi/skills` file that has no description: its warnings name that file with `description is required`, and the project's conversation has none of them.
- [x] #6 The Skills section shows the action's skills with their name, scope, owner, override count and manual mark, its count in the header, `no skills` after an empty answer, and one line per warning. Check: one fast render test of the section with a stubbed action.
- [x] #7 The ⌘K Run a skill picker offers the shown conversation's skills. Check: one fast render test with a stubbed SDK, whose skills action answers two skills and whose system information holds none: the picker offers both names.
- [x] #8 The system event carries no project-wide context files or skills. Check: one fast test over the extension harness, which reports the real system information without a server: the system information has none of `contextFiles`, `skills` or `skillDiagnostics`.
- [x] #9 The documents name the shown conversation's folder for the instruction files and the `.pi/skills` layer, while the user, extension and project sources stay. Check: the diff of `extensions/info/README.md`, `extensions/prompt/README.md`, `docs/extensions/server.md`, `docs/extensions/sdk.md`, `docs/settings.md` and `docs/testing.md` reads that way.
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

The Info panel shows one list of context files and one list of skills for the whole project. Every conversation shows the same two lists, and a branch that works in its own checkout reads different files.

On this installation the panel shows two context files for a branch: `~/.ultimate/AGENTS.md` and `/workspace/AGENTS.md`. The branch's own prompt reads a third, its checkout's `AGENTS.md`: the prompt's own `contextFiles` function for `…/worktrees/182148` returns `~/.ultimate/AGENTS.md`, `/workspace/AGENTS.md`, then `…/worktrees/182148/AGENTS.md`.

The Skills section and the ⌘K → Run a skill picker have the same cause: they list the skills of `/workspace`, so a skill in the shown conversation's own folder `.pi/skills` never appears.

**Why:** the user looked at a branch's Info panel and could not see the instructions that branch loads. Success: both sections, and the picker, describe the shown conversation.

### Outcome

The Info panel's Context files and Skills sections, and the ⌘K Run a skill picker, list what the shown conversation loads.

### Approach

All three readers ask the server about the shown conversation's folder, because the browser cannot read files. The prompt extension owns both rules today: its `project_context` and `skills` sections read that folder and those files. So the prompt extension answers with two new actions, one for the context files and one for the skills. Each takes no argument: it reads the shown conversation's folder from the conversation record, falls back to the project root, and answers that folder's list.

The project-wide copies in the system event (`contextFiles`, `skills`, `skillDiagnostics`) go away, so one rule serves the prompt, the panel and the picker.

The sections keep their rows, elision, copy buttons and collapse state. Only the source of the data changes. For a branch, today and after:

```
today                              after
Context files                  2   Context files                  3
~/.ultimate/AGENTS.md              ~/.ultimate/AGENTS.md
/workspace/AGENTS.md               /workspace/AGENTS.md
                                   ~/.ultimate/projects/…/182148/AGENTS.md
```

### Scope

**Size:** one branch, `extensions/prompt`, `extensions/info`, and the core plumbing that carries their data.

**Non-goals:**
- Do not change the sections' look, row markup, order, collapse state, elision or copy title. Only the rows' values change.
- Do not change which files or skills a conversation loads. The panel and the picker report the rule that exists.
- Do not read `AGENTS.md` or `.pi/skills` in the browser, and add no panel, surface or section.
- Do not refresh the sections while the panel stays open when a file changes. Today the system event does; the sections re-ask when the panel remounts, when the window regains focus, and after a server restart.

**Files:**
- `extensions/prompt/`: the two actions, their browser contract, README and tests.
- `extensions/info/`: the two sections, the ⌘K skill picker, README and tests.
- `server/extensions.ts`: the host answers a folder's skills as the browser lists them, with Pi's warnings.
- `server/system.ts`: drops the project-wide context files and skills.
- `shared/protocol.ts`: the skill row types leave `SystemInfo`, whose three fields go.
- `extensions/onboarding/test/onboarding.test.ts`, `extensions/onboarding/test/onboarding-flow.test.ts`: they read the project's skills through the system event today.
- `test/extension-harness.ts`, `docs/testing.md`: they name the system event as a source of skills.
- `test/e2e/extension-resources.test.ts`, `test/e2e/project-actions.test.ts`: the same, as integration checks.
- `docs/extensions/server.md`, `docs/extensions/sdk.md`, `docs/settings.md`: the source of each list.

### Decisions

1. The Skills section of the Info panel has the same defect as its Context files section: fix both in this task. [user]
2. The ⌘K Run a skill picker follows the shown conversation too: the command it writes runs with that conversation's skills, so it must offer them. [user]

### Choices I made

- Both actions take no arguments and resolve the shown conversation's folder on the server: the browser cannot read files, and one source for the folder keeps the panel, the picker and the prompt together.
- The project-wide `contextFiles`, `skills` and `skillDiagnostics` leave the system event: with two sources the next reader picks the wrong one, and nothing else reads them.
- The panel lists every skill that the folder loads, manual ones and those a persona hides included, as it does today: the panel describes the folder, not one agent.
- The mapping from a loaded skill to the panel's row stays in `server/system.ts`; no helper moves to `lib/`, which the architecture page reserves for helpers that no feature owns.
- The switch of conversation needs no new code: a read outside a conversation scope follows the shown conversation, which `test/web/conversation-scope.test.ts` covers.

### Plan

1. Tests first for criteria 1, 2, 4 and 5: they fail with no action. Then criteria 3, 6, 7 and 8.
2. Prompt: the two action refs, their browser contract file, the two handlers, README.
3. Core: the host's skill capability, the dropped fields in `shared/protocol.ts` and `server/system.ts`, and the readers that follow (the onboarding tests, the harness comment, the e2e reads).
4. Info: the two sections and the picker on the actions, README.
5. Docs: the six pages.
6. `pnpm test:mutation` on the changed source files with their tests; fix or explain each survivor.
7. Checks for the changed files: `pnpm exec vp check` on them, `pnpm test` on the new and changed test files, `pnpm deps` for the new `info → prompt` edge.

**Post-landing check:** open the Info panel of a branch in the landed app. Context files lists the checkout's `AGENTS.md` as an extra row, Skills and ⌘K Run a skill list what that branch loads, and no other section moved.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #182148. Decision (user): the Skills section of the Info panel has the same defect as its Context files section; fix both in this task. Reason: one fix for the whole panel, chosen over a follow-up task. Findings from the code and this installation: `server/system.ts` builds both lists once from the project root; the prompt's `contextFiles` for the branch worktree #182148 adds `worktrees/182148/AGENTS.md` (measured with the function itself, no code change); `host.skills(cwd)` already takes a folder but returns no diagnostics; `skillInfo` in `server/system.ts` maps a loaded skill to the panel's row.

Refinement in progress, #182148. Decision (user): the ⌘K Run a skill picker follows the shown conversation too; it does not stay project-wide. Reason: the command it writes runs with the shown conversation's skills, so the picker must offer those. Consequence: the project-wide skills list leaves the system event for all three readers. Review findings and their results are being recorded as they are resolved.

Refinement in progress, #182148. Refinement review, findings on the criteria, each resolved in the draft. Fixed: criterion 1 now names a project root that is not a repository and a checkout of its own repository, so the third file appears; the replace rule for a checkout of the project's own repository (README and e2e context-files test) is unchanged and out of this criterion. Fixed: criterion 2 no longer claims a both-sides regression; it pins the two rows that the panel shows today. Fixed: criterion 3 names the copy title, the empty message after an empty answer and the error text, so the row markup is checked and the empty state cannot flash while loading. Fixed: criterion 5 also asserts that the project's conversation gets none of the checkout's warnings. Fixed: criterion 6 names each part of a skill row, the header count, the empty message and one line per warning. Fixed: criterion 8 was a type check plus a diff read; it is now a fast test over `extensionHarness()`, which reports the real system information without a server, and asserts that the three keys are absent. Fixed: criterion 9 said the documents name the conversation's folder as the source, but the user, extension and project sources stay; the wording now names only the instruction files and the `.pi/skills` layer. No change: the switch of conversation is not re-tested in the sections (a section render test sees no store); it is `useAction`'s existing conversation scoping, covered by `test/web/conversation-scope.test.ts`, and the plan names it.

Refinement in progress, #182148. Refinement review, findings on scope and detail, each resolved. Fixed (Files): the branch may also change `extensions/onboarding/test/onboarding.test.ts`, `extensions/onboarding/test/onboarding-flow.test.ts`, `test/extension-harness.ts`, `docs/testing.md` and the two e2e files, because they read or describe the project's skills through the system event. Fixed (owner): the loaded-skill mapping stays in `server/system.ts` and the host answers a folder's skills in the panel's shape, so no helper moves to `lib/`, which the architecture page reserves for helpers that no feature owns. Fixed (detail): the draft no longer prescribes a new file for the sections; where they live is the implementer's choice. Fixed (check): criterion 7 renders the picker with a stubbed SDK whose skills action answers and whose system information holds none, and asserts the names it offers; the draft no longer dictates a dialog stub or an action-ref assertion. Choice (not a user question): the panel lists every skill the folder loads, manual ones and those a persona hides included, as today; the panel describes the folder, not one agent. Choice and non-goal: no live refresh while the panel stays open when a file changes; the sections re-ask on remount, on window focus and after a restart.

Approved by the user on 2026-12-13 in #182148.
Rejected: fix only the Context files section and file the Skills section as a follow-up task: the user chose one fix for the whole panel.
Rejected: keep the ⌘K Run a skill picker on the project-wide skills list: the user chose the shown conversation's skills, so the project-wide list leaves the system event.
Milestone: none approved; the card proposed m-1 "Decoupling coding and Git workflows" and the user did not decide it.

Refinement review (independent, on the first draft; every finding resolved):
- Criterion 1 assumed every checkout adds a third file. Fixed: the fixture is a project root that is not a repository, so the project's file stays; the replace rule for a checkout of the project's own repository is unchanged and outside this criterion (`extensions/prompt/README.md`, `extensions/prompt/test/e2e/context-files.test.ts`).
- Criterion 2 claimed a both-sides regression that a new action cannot have. Fixed: it pins the two rows that must not change.
- The row markup, elision, copy title and empty states had no check. Fixed: criterion 3 names the copy title, the empty message after an empty answer, and the error text.
- Criterion 5 could pass while both conversations got the checkout's warning. Fixed: it also asserts the project's conversation has none.
- Criterion 6 named no assertions. Fixed: it names each part of a skill row, the header count, the empty message and one line per warning.
- Criterion 8 checked a type and a diff, not the emitted event. Fixed: a fast test over `extensionHarness()`, which reports the real system information without a server, asserts that the three keys are absent.
- Criterion 9 said the folder replaces every other source. Fixed: it names the instruction files and the `.pi/skills` layer only, while the user, extension and project sources stay (`server/skills.ts`).
- The sections' reaction to a conversation switch was unproven. No change: that is `useAction`'s existing conversation scoping, covered by `test/web/conversation-scope.test.ts`; a section render test sees no store.
- All skills or only model-available ones. Choice: every skill the folder loads, manual ones included, as today.
- Should the picker change at all. User decision: yes, it follows the shown conversation.
- Live refresh of an open panel. Choice and non-goal: no refresh on a file change; remount, window focus and a restart re-ask.
- Files the change also reaches. Fixed: the onboarding tests, `test/extension-harness.ts`, `docs/testing.md` and the two e2e files are in the Files list.
- A helper move to `lib/`. Fixed: withdrawn; the mapping stays in `server/system.ts` and the host answers the panel's shape, because the architecture page reserves `lib/` for helpers that no feature owns.
- A prescribed new file for the sections and a prescribed dialog stub in criterion 7. Fixed: both are the implementer's choice.

Scope change recorded for the implementation branch #19169, approved by the user in that branch: the plan's Files list was incomplete, and these files are part of the change. None of them changes behaviour or the result the user sees.
- `extensions/subagents/server.ts` and `extensions/subagents/test/subagents.test.ts`: the Files list includes `server/extensions.ts`, and the task says the host's `skills(cwd)` must answer a folder's skills "as the browser lists them, with Pi's warnings". Pi's warnings come only from the loader's `diagnostics`, so `host.skills(cwd)` returns `{ skills, diagnostics }`. The subagents extension is the one other reader of that host method, so its action reads `.skills` and its test's fake hosts return the new shape.
- `test/skills.test.ts`: it imported the loaded-skills-to-row mapping, which the plan placed in `server/system.ts`. An extension may not import `server/**` at runtime (`no-restricted-imports` in `vite.config.ts`), so the mapping moved into `extensions/prompt/server.ts`, the extension that answers it, and this core test imports it from its new owner.
- `test/system-info.test.ts`: criterion 8 requires a fast test over `extensionHarness()` that asserts the system information holds none of `contextFiles`, `skills` or `skillDiagnostics`. The Files list names `test/extension-harness.ts` and `docs/testing.md` for the same subject but names no test file, and no listed test file fits the check.
- `extensions/info/ui.tsx` and `extensions/prompt/ui.tsx`: inside the plan's `extensions/info` and `extensions/prompt` scope. `usePath` moved to `extensions/info/ui.tsx` so both info modules share it, and `extensions/prompt/ui.tsx` is the browser contract that re-exports the two action refs, because other browser code reaches an extension through its `ui.tsx`.
Also recorded: the skill-row mapping is `skillRows` in `extensions/prompt/server.ts`, not in `server/system.ts`, for the same `no-restricted-imports` reason. The three skill-folder paths left the watch list of `server/system.ts` with the fields: a saved skill changes no system information any more.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-13T15:24:03Z

---

Landing audit #24920 checked a9a243f: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T15:34:05Z

---

Landing audit #25627 checked a9a243f: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T15:39:00Z

---

Landing audit #26149 checked a9a243f: blocked.
- Criterion 1: met. Commit a9a243f adds `extensions/prompt/test/actions.test.ts`. Its fixture is a temporary folder with a user file at `<home>/.ultimate/AGENTS.md`, a project root that is not a repository, and a checkout that holds `.git` and `AGENTS.md`. The case `answers the files of the conversation's own folder after the user's and the project's` asserts exactly the user file, the project file, then the checkout's file. The commit records `pnpm test` passing on the tip after the earlier failing run of that file.
- Criterion 2: met. The case `answers only the user and project files for a conversation in the project root` asserts exact equality with the two files, in that order, for the conversation whose folder is the project root. The commit records the fast suite passing.
- Criterion 3: met. `extensions/info/test/web/sections.test.ts` renders the section with a stubbed `useAction`: three paths in order, the count `>3<` in the header, the copy title `title="/repo/app/AGENTS.md\nclick to copy"`, `no AGENTS.md or CLAUDE.md` after an empty answer with no row before the answer arrives, and the error text after a failed answer.
- Criterion 4: met. The same action test puts `.pi/skills/inspect/SKILL.md` in the checkout and asserts `[['inspect', 'project']]` for the conversation in the checkout. It asserts `[]` for the project's conversation.
- Criterion 5: met. The same file writes `.pi/skills/broken/SKILL.md` with a name and no description, and asserts `[{ type: 'warning', message: 'description is required', path: '<checkout>/.pi/skills/broken/SKILL.md' }]` for the checkout's conversation. It asserts `[]` for the project's conversation.
- Criterion 6: met. The same render test shows three skills in order with name, description and full path to copy, the count `>3<`, `extension · self · manual · overrides one`, `user · overrides 2`, `project` alone, `no skills` after an empty answer with no row before the answer arrives, and one line each for a warning in the warning colour and an error in the error colour.
- Criterion 7: met. `extensions/info/test/web/skill-picker.test.ts` stubs the SDK: `useAction` answers two skills and `useSystem` answers an object without `skills`. The case `offers the shown conversation's skills, which the system information no longer carries` gets `['inspect', 'style']` from the picker, and `offers nothing until the answer arrives` gets `[]`.
- Criterion 8: met. `test/system-info.test.ts` opens `extensionHarness` over a temporary project, with no server. It asserts the real event first (`info.project.root` and a non-empty `extensions` list), then asserts that `contextFiles`, `skills` and `skillDiagnostics` are all absent. The commit records the fast suite passing, and that folder is part of it.
- Criterion 9: met. The diff names the shown conversation's folder for `.pi/skills` in `docs/settings.md` and `docs/extensions/server.md` (`cwd`'s `.pi/skills`), and for the instruction files in `docs/settings.md`, `extensions/info/README.md` and `extensions/prompt/README.md`, which also keep the user, extension and project sources. `docs/extensions/sdk.md` and `docs/testing.md` remove the stale claim that the system event carries skills and context files.
- extensions/subagents/server.ts: extra file. The Files list names no file of `extensions/subagents/`. The change reads `.skills` from the new shape of `host.skills(cwd)`.
- extensions/subagents/test/subagents.test.ts: extra file. Same folder, not named by the Files list. Its two fakes return the new `{ skills, diagnostics }` shape.
- test/skills.test.ts: extra file. Not in the Files list. It imports `skillRows` from `extensions/prompt/server.ts`, because the mapping left `server/system.ts`.
- test/system-info.test.ts: extra file. Not in the Files list. It is the new fast test that criterion 8 asks for.

---

author: landing-audit
created: 2026-12-13T15:42:28Z

---

Landing audit #26416 checked a9a243f: passed with findings.
- Criterion 1: met. Audit #26149 checked commit a9a243f5 and no commit follows it. I re-read extensions/prompt/test/actions.test.ts at the tip: the fixture holds a user file, a project root that is not a repository, and a checkout with .git and AGENTS.md, and the case for conversation 3 asserts the user file, the project file, then the checkout's file, in that order.
- Criterion 2: met. Audit #26149 checked commit a9a243f5 and no commit follows it. In the same file, the case for conversation 2 asserts equality with exactly the user file and the project file, in that order.
- Criterion 3: met. Audit #26149 checked commit a9a243f5 and no commit follows it. extensions/info/test/web/sections.test.ts renders the section with a stubbed action and asserts three paths in order, the count, the copy title with the full path, `no AGENTS.md or CLAUDE.md` after an empty answer with no row before the answer, and the error text after a failure.
- Criterion 4: met. Audit #26149 checked commit a9a243f5 and no commit follows it. actions.test.ts puts .pi/skills/inspect in the checkout, asserts `[['inspect', 'project']]` for the conversation in the checkout and an empty list for the project's conversation.
- Criterion 5: met. Audit #26149 checked commit a9a243f5 and no commit follows it. actions.test.ts writes .pi/skills/broken/SKILL.md without a description and asserts one warning, `description is required`, with that path for the checkout's conversation, and no warning for the project's conversation.
- Criterion 6: met. Audit #26149 checked commit a9a243f5 and no commit follows it. sections.test.ts asserts three skills in order with name, description and full path to copy, the header count, `extension · self · manual · overrides one`, `user · overrides 2`, `project` alone, `no skills` after an empty answer with no row before the answer, and one line per warning and per error.
- Criterion 7: met. Audit #26149 checked commit a9a243f5 and no commit follows it. extensions/info/test/web/skill-picker.test.ts stubs useAction to answer two skills and useSystem to answer an object without skills, and the picker offers both names, then nothing before the answer arrives.
- Criterion 8: met. Audit #26149 checked commit a9a243f5 and no commit follows it. test/system-info.test.ts opens extensionHarness over a temporary project with no server, asserts the real event first (project root and a non-empty extensions list), then asserts that contextFiles, skills and skillDiagnostics are absent.
- Criterion 9: met. Audit #26149 checked commit a9a243f5 and no commit follows it. I re-read the diff: docs/settings.md and docs/extensions/server.md name the shown conversation's folder or `cwd` for the .pi/skills layer; docs/settings.md, extensions/info/README.md and extensions/prompt/README.md name that folder for the instruction files; the user, extension and project sources stay; docs/extensions/sdk.md and docs/testing.md remove the claim that the system event carries skills and context files.
- extensions/subagents/server.ts: extra file. Not in the Files list. It reads `host.skills(cwd)`, whose return shape changed to `{ skills, diagnostics }`, so it must read `.skills`. Accepted: The override reason says the host's skills method must return the loader's diagnostics beside its skills, and the subagents action is the one other reader of that method. The diff shows only the `.skills` read, and no behaviour of that extension changes.
- extensions/subagents/test/subagents.test.ts: extra file. Not in the Files list. Its two fake hosts returned the old array shape and must return the new shape. Accepted: The override reason says this test's fake hosts follow the same new shape. The diff shows the two fakes only.
- test/skills.test.ts: extra file. Not in the Files list. It imported the loaded-skill mapping from `server/system.ts`, which moved to `extensions/prompt/server.ts` because an extension may not import `server/**` at runtime. Accepted: The override reason says the mapping moved to the extension that answers it because an extension may not import `server/` at runtime, and I confirmed that rule in `vite.config.ts`. The test imports the mapping from its new owner.
- test/system-info.test.ts: extra file. Not in the Files list. It is the new fast test over the extension harness that criterion 8 requires, and no listed file fits that check. Accepted: The override reason says criterion 8 itself requires a fast test over the extension harness, the Files list names no test file for it, and no listed fast test file fits the check. Criterion 8 asks for exactly this check.

---

author: landing-audit
created: 2026-12-13T15:51:10Z

---

Landing audit #26871 checked 0df3a86: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T15:52:41Z

---

Landing audit #27061 checked 0df3a86: passed.
- Criterion 1: met. Commit 0df3a8663 changes extensions/prompt/test/actions.test.ts: the fixture holds a user file, a project root that is not a repository, and a checkout with .git and AGENTS.md, and the case for the checkout asserts the user file, the project file, then the checkout's file, in that order, through the relative helper `fixtureFiles`. The commit records a passing run of the fast suite with the lander's arrangement.
- Criterion 2: met. In the same file at the tip, the case for the conversation in the project root asserts equality with exactly the user file and the project file, in that order. Commit 0df3a8663, which changed this file, records the fast suite passing.
- Criterion 3: met. Audit #4 checked commit a9a243f and extensions/info/test/web/sections.test.ts did not change after it: three paths in order, the count in the header, the copy title with the full path, `no AGENTS.md or CLAUDE.md` after an empty answer, and the error text after a failure.
- Criterion 4: met. Read at the tip in extensions/prompt/test/actions.test.ts: .pi/skills/inspect sits in the checkout, the conversation in the checkout answers `[['inspect', 'project']]`, and the project's conversation answers an empty list. The skill cases did not change in commit 0df3a8663.
- Criterion 5: met. Read at the tip: .pi/skills/broken/SKILL.md has a name and no description, the checkout's conversation gets one warning with `description is required` and that path, and the project's conversation gets none. These cases did not change in commit 0df3a8663.
- Criterion 6: met. Audit #4 checked commit a9a243f and extensions/info/test/web/sections.test.ts did not change after it: name, description and full path to copy, the header count, `extension · self · manual · overrides one`, `user · overrides 2`, `project` alone, `no skills` after an empty answer, and one line per warning and per error.
- Criterion 7: met. Audit #4 checked commit a9a243f and extensions/info/test/web/skill-picker.test.ts did not change after it: useAction answers two skills, useSystem answers an object without skills, and the picker offers both names and nothing before the answer arrives. I read the stub of that file at the tip and it matches.
- Criterion 8: met. Audit #4 checked commit a9a243f and test/system-info.test.ts did not change after it. It opens extensionHarness over a temporary project with no server, asserts the real event (project root, non-empty extensions list), then asserts that contextFiles, skills and skillDiagnostics are absent. I read it at the tip and it matches.
- Criterion 9: met. Audit #4 checked commit a9a243f and the six documents did not change after it. I read the diff at the tip: docs/settings.md and docs/extensions/server.md name the shown conversation's folder or `cwd` for `.pi/skills`, docs/settings.md, extensions/info/README.md and extensions/prompt/README.md name that folder for the instruction files, the user, extension and project sources stay, and docs/extensions/sdk.md and docs/testing.md remove the claim that the system event carries skills and context files.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as f02357316289babcbe7a674aee6554e31973d846 on ulti-agent-main (#23144), 3 commits.

The Info panel's Context files and Skills sections, and the ⌘K Run a skill picker, now read prompt's contextFiles and skills actions, which answer for the shown conversation's folder; the project-wide contextFiles, skills and skillDiagnostics leave the system event. Fast tests prove all nine criteria: the prompt action tests over a temporary fixture, the section and picker render tests with a stubbed action and SDK, and the extension-harness test that the system event carries none of the three fields. The six documents name the shown conversation's folder and remove the stale claim about the system event. The last commit makes the action test independent of an AGENTS.md above the fixture, and records a passing run with the lander's arrangement (250 files, 1683 tests). Four changed files outside the Files list are covered by an approved scope change in the task notes. Two limits remain: the panel was checked on a scratch server from this checkout, not on the live host, so the plan's post-landing check on a real branch stays open; and the task carries no code-review criterion, so no recorded review covers the tip. No landing or push has happened.
<!-- SECTION:FINAL_SUMMARY:END -->
