---
id: ULT-109
title: Add the mutation flow to the public coding workflow
status: To refine
assignee: []
created_date: '2026-12-13T13:32:21Z'
updated_date: '2026-12-14T20:35:14Z'
labels: []
milestone: m-4
dependencies: []
type: task
ordinal: 135000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asked to "raise a follow up task to add mutation flow to the public repo, so we align all".

The corrected mutation flow runs today in this installation's user-scope overlays of the `coding-execution` and `coding-review` skills (`/shared/skills`, in the parent repository `ulti-agent`, commit to follow in conversation #180100). `docs/testing.md` describes the same flow. The public pieces in this repository do not have it yet.

The flow, as found in conversation #180100 on 2026-12-13:
- Mutate the changed line ranges (`file:start-end`), not whole files. A `git diff -U0` command in `docs/testing.md` prints them. ULT-95.7's whole-file run took 4 min 46 s with 71 survivors in unchanged code; the same change as ranges took 9 s.
- Add `--ignoreStatic`. With this Vitest runner, a static mutant (code that runs only when the module loads) survives with no covering test even when it breaks the code. This was the cause of "no honest result for `.tsx`" in ULT-104.
- Name the covering test of each ignored static mutant on a changed line, and triage the survivors on changed lines only.

What differs in the public repository today:
- The shipped `extensions/coding-workflow/skills/coding-execution/SKILL.md` and `coding-review/SKILL.md` have no mutation step.
- `stryker.config.mjs` does not set `ignoreStatic`, and its header comment shows a whole-file example.
- `package.json` has no command that derives the changed line ranges.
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
The overlay flow is in parent repository commit 8e731ab0 (`data/shared/skills/coding-execution` and `coding-review`). The `docs/testing.md` flow is in commit 45fb78075 of this repository.

2026-12-14, conversation #216429: the user decided (card 2317) that two more `stryker.config.mjs` settings go into this task, and that the Stryker pitfalls for `docs/testing.md` go with this config change.

Findings from the nightly mutation run (automation A5, script `/workspace/mutation/nightly.sh` in the parent repository):
- `vitest.pool: 'forks'`. The Vitest runner's default pool is threads. In a worker thread a test's `vi.stubEnv('HOME', ...)` does not reach `os.homedir()`, so 11 fast tests failed in a full dry run, and `extensions/cloud/test/cloud-backup.test.ts` moved files into the real `~/.ultimate/backups` before it failed. With `forks` the same tests pass, and the coverage is the same: `extensions/workspaces/lander.ts` gave 1023 no-coverage mutants in both pools.
- `disableTypeChecks: false`. By default Stryker adds `// @ts-nocheck` to every TypeScript and HTML file in its copy. `test/web/resume.test.ts` reads `web/index.html` as text and then fails to load. Vitest does not check types, so nothing needs the setting.

Pitfalls for `docs/testing.md`, with the config change:
- The two settings above, and why.
- A mutated `api.ts` or `refs.ts` changes text that Ultimate reads (the core tier line, the summary comment, the event names); see the separate task for that fix.
- A run stopped by `timeout` saves its partial results only on one `SIGINT`: start `node_modules/.bin/stryker` directly, not through `pnpm exec`, and use `timeout --foreground`. A second signal while Stryker saves makes it exit with nothing saved ("Forced exit. Received signal again while shutting down.").
- A partial report lists NoCoverage first (decided without a test run) and leaves out mutants that wait; a file that shows only NoCoverage may still have covered mutants.

2026-12-14, conversation #216429: `docs/testing.md` now has the section "Read a mutation report" (commit 08ca08aaf): what a mutant is, each status and what to do, equivalent mutants and how to record them, and branch, module and partial reports. The public skills of this task can point to that section and not repeat the triage list.

Refinement in progress, #222732. 2026-12-14, card 2330: the user widened ULT-109. The task moves the whole tested coding workflow from the installation's user-scope overrides into the public built-in workflow, not only the mutation step. It covers the `coding-execution`, `coding-review` and `refine-task` skills and the `refinement-review` and `landing-audit` agents. The built-in text stays generic: project-specific commands and names move to the project's `AGENTS.md`. The task also adds onboarding documentation that explains how a project makes the generic workflow specific for its setup, and how to write an `AGENTS.md` for it. Earlier proposal from this conversation (only the mutation flow) is replaced by this decision.

Refinement in progress, #222732. 2026-12-14, card 2347, answer 1a: ULT-109 moves the five workflow overrides into the public built-in files: the `coding-execution`, `coding-review` and `refine-task` skills, and the `refinement-review` and `landing-audit` agents. It leaves out the `coordinator` and `ultimate` agent overlays, the `triage-task` and `self-docs` skills, and `shared/AGENTS.md`. The built-in files stay generic. The specifics for a project go into its `AGENTS.md`, and a public page explains how a project specializes the workflow. Earlier proposal replaced: only the mutation flow and the three config/ranges items are not the whole task now.

Refinement in progress, #222732. 2026-12-14, message 2351: the cleanup of the five overlays in the parent repository is part of the implementation of this task, not a separate task and not a refinement question. The plan records it after the landing: remove the five overlay folders and files in `/repo`, put the installation's specifics in the project's `AGENTS.md`, and record the new `src` pointer.

Refinement in progress, #222732. Refinement review, #225531, findings resolved:

- Fixed (criterion 15, 16): the range tests now cover the command's printed output end to end with a fake git runner: changed lines on the tip side, a one-line hunk, a deleted path, an explicit tip and no tip, and no range for a test file. The exact git argument list is removed, as the review reported it as too much; the test checks the revision range, the HEAD default and the file scope by their effect. The branch also runs `pnpm test:mutation:ranges <base> <tip>` once on itself and records the output.
- Fixed (criterion 10): the generic check now covers file patterns and landing checks, not only the listed command and path words. It checks a project with no mutation command and one with no configured landing checks.
- Fixed (criterion 6): it now names the overlay rule that each criterion needs evidence the branch can obtain before submission, with a check after the landing in the plan.
- Fixed (criterion 8): it now checks that the audit adds the review criterion once when the task omits it, and uses the task's row when it lists it. Source: `extensions/backlog/agents/landing-audit.md`, "When your instructions add a criterion that the task does not list".
- Fixed (criterion 9, 18, 19): the README criterion now covers that a user decision or an override cannot waive the review itself, and that the refinement notes are part of the task record. The testing document criteria now check that the shown command drops `--ignoreStatic` and that the paragraph agrees with `ignoreStatic: true` in the config.
- Fixed (scope): the task names both stages. Stage 1 is the implementation branch on `/repo/src`. Stage 2 is a branch on `/repo` after stage 1 lands, because a branch on `/repo/src` cannot change `/repo` (`/workspace/AGENTS.md`, "Branches on the two repositories"). Stage 2 removes the five overlays, updates `data/agents/server/workspace/AGENTS.md` and `docs/nightly-mutation.md`, and records the `src` pointer. It verifies the exact files of its commit, the pointer and the retained overlays, not a clean checkout: the parent checkout has unrelated changes. ULT-109 closes at the source landing, so stage 2 names ULT-109 in its commit and reports the commit in the task notes without a task link.
- Documentation fix (parent stage): `docs/nightly-mutation.md` lists `vitest.pool` and `disableTypeChecks` as differences from branch runs. Stage 2 updates that section, because the settings now apply to branch runs too.
- Open for the user: which service restart and owner let stage 2 remove the shared skill overlays without removing them from `ultimate-assist` while it still runs the old build (`docker-compose-server.yml` mounts `/shared` into both stacks).

Refinement in progress, #222732. 2026-12-14, message 2359: the user said to ignore the other stack (`ultimate-assist`) and to stop writing a two-branch handoff. The user will create the implementation branch in the source repository. The draft names the parent repository files as part of the implementation, without a second branch, an owner or a restart. Also updated the draft for the review: the built-in skills state the rules in generic terms. The Stryker options (`mutate`, `testFiles`, `related: false`, `--ignoreStatic`), the `*.ts`/`*.tsx` pathspecs, `reports/` and the command move to `docs/testing.md` and `AGENTS.md`. Criteria 2, 4 and 10 now check the rules without those names.
<!-- SECTION:NOTES:END -->
