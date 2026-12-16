---
id: ULT-109
title: Add the mutation flow to the public coding workflow
status: Done
assignee: []
created_date: '2026-12-13T13:32:21Z'
updated_date: '2026-12-16T01:27:57Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The `coding-execution` skill has the "Prove the test" section: the three evidence kinds, the failing run before the code, the fast-test boundary rule, and the shapes of a test that cannot fail. Check: read `extensions/coding-workflow/skills/coding-execution/SKILL.md`; the section states each rule.
- [x] #2 The `coding-execution` skill has the "Mutate the change" section: the check runs on the changed line ranges, not whole files, and names the tests that cover them; a test that reaches the code without importing it is not dropped by an import filter; static mutants are ignored, and the covering test of each ignored static mutant on a changed line is named; incremental mode and a fresh run after a changed dependency, environment variable or snapshot; the report folder and incremental file are kept; the five-minute budget; the hand check of a claimed equivalent mutant; and `Mutation: not run, no repository command`. Check: read the same file; the section states each rule, and the command, options and paths come from the project instructions or testing policy.
- [x] #3 The `coding-execution` skill has the task record rules and the review before submit: one `reviewer` on the branch range, a follow-up range to the same reviewer, the Review section shape, and the failing run, passing run and mutation run in the commit message. Check: read the same file; the sections "Keep the task record current" and "Review before submit" state each rule.
- [x] #4 The `coding-review` skill has the "Test quality" section (the three evidence checks, the six dimensions, the tests that cannot fail, the mutation check: changed line ranges, ignored static mutants with a named covering test, the disposition of each survivor and the hand check of a claimed equivalent mutant), the follow-up range paragraphs, the team brief line, and the whole covered range in the report. Check: read `extensions/coding-workflow/skills/coding-review/SKILL.md`; the file states each rule.
- [x] #5 The `refine-task` skill adds the standard review criterion word for word for a task that changes source, and its template carries it. Check: read `extensions/backlog/skills/refine-task/SKILL.md` and `assets/ready-task.md`; the text is "The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision."
- [x] #6 The `refine-task` skill, its template and its references carry the other overlay changes: task notes before approval, the Refinement review report, lasting decisions, the check-by-kind rules, the fast-test boundary rule, the pre-submit and post-landing evidence rule, the review brief questions, and the updated examples. Check: read the four changed files; each change in the overlay README is present.
- [x] #7 The `refinement-review` agent reports the four kinds of findings, Evidence gap and Documentation gap before Gaps and Too much, and puts each Evidence gap in `minor` or `the user` and each Documentation gap in `the user`. Check: read `extensions/backlog/agents/refinement-review.md`; the four kinds and the piles appear.
- [x] #8 The `landing-audit` agent has the "The review criterion" section: the criterion text, the Review and Review follow-up formats, the four conditions, the no-source-file line, the P3 rule and the reuse of an earlier verdict. It adds the review criterion once when the task omits it, and uses the task's row when it lists it. Check: read `extensions/backlog/agents/landing-audit.md`; the section and the added-criterion rule state each of these.
- [x] #9 `extensions/backlog/README.md` describes the review criterion and the four refinement review findings as built-in behavior, states that a user decision or an override cannot waive the review itself, and no longer says that a user overlay adds the review criterion. Check: read the sections "The landing audit" and "The refinement review".
- [x] #10 The five built-in workflow files are generic: they name no command, tool option, path, helper, file pattern or landing check of this repository or installation (such as `pnpm test:mutation`, `--ignoreStatic`, `mutate`, `testFiles`, `related: false`, `.ts`, `.tsx`, `test/`, `Vitest`, `reports/`, `/opt/ultimate`, `asd-ste100`). Each rule that needs a project value points to the project instructions or testing policy, and the text covers a project with no mutation command and one with no configured landing checks. Check: read the five files and record each occurrence of a command, option, path or pattern.
- [x] #11 `AGENTS.md` names this repository's mutation check command and the range command, and points to `docs/testing.md` for the policy. Check: read `AGENTS.md`; both commands appear with `docs/testing.md`.
- [x] #12 `docs/workflow.md` explains how a project makes the generic workflow specific: what its `AGENTS.md` supplies, how to write it, and an example; `README.md` links to the page. Check: read `docs/workflow.md` and the link in `README.md`.
- [x] #13 `stryker.config.mjs` sets `ignoreStatic: true`, `disableTypeChecks: false`, and `vitest.pool: 'forks'`. Check: one fast test in `test/stryker-config.test.ts`: the default export of the config has these three values.
- [x] #14 The header comment of `stryker.config.mjs` shows a run on changed line ranges and the range command, not a whole file. Check: read the header comment; the example passes ranges and names the range command.
- [x] #15 The range function turns the added and changed lines on the tip side of a `git diff -U0` output into comma-separated `file:start-end` ranges, and adds no range for a deleted line. Check: one fast test in `test/mutation-ranges.test.ts`: a sample diff with two hunks, a one-line hunk and a deleted file returns the expected ranges and none for the deleted path.
- [x] #16 The `test:mutation:ranges` command prints the ranges of the `.ts` and `.tsx` source files outside `test/` in the given range, from `<base>` to `<tip>`, and uses `HEAD` as the tip when it is omitted. Check: one fast test in `test/mutation-ranges.test.ts`: with a fake git runner that returns a sample diff, the command prints the expected ranges for an explicit tip and for no tip, and no range for a test file.
- [x] #17 `package.json` has a `test:mutation:ranges` script that runs the range script. Check: read `package.json`; the script exists and runs `scripts/mutation-ranges.ts`.
- [x] #18 `docs/testing.md` names `pnpm test:mutation:ranges <base> <tip>` as the command that prints the changed line ranges, in place of the inline `git diff ... | awk` command, and the mutation command it shows does not carry `--ignoreStatic`. Check: read the section "Test design"; the range command appears, the inline pipeline does not, and the mutation command has no `--ignoreStatic`.
- [x] #19 `docs/testing.md` states the three `stryker.config.mjs` settings with their reasons and the Stryker pitfalls: a mutated `api.ts` or `refs.ts` changes text that Ultimate reads, and a run stopped by `timeout` saves only on one `SIGINT` (start `node_modules/.bin/stryker` directly and use `timeout --foreground`). Its paragraph on `ignoreStatic: true` agrees with the shown command, and the partial-report paragraph stays in "Read a mutation report". Check: read the file; each item appears.
- [x] #20 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
- [x] #21 Each specific that the built-in skills and agents drop is in `AGENTS.md` with its option or pattern, and `AGENTS.md` links to `docs/testing.md` for the policy. Ultimate-repository specifics are in `/repo/src/AGENTS.md`, installation-only specifics in `/workspace/AGENTS.md`. Check: read `AGENTS.md`; the mutation commands, the ignore of static mutants, `related: false`, the fresh run, the kept report files, the throw assertion and the ledger folder appear, with the link to `docs/testing.md`.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

The coding workflow that this installation has tested lives in user-scope overrides: the skills `coding-execution`, `coding-review` and `refine-task`, and the agents `landing-audit` and `refinement-review`. Ultimate's built-in files lack those rules, so a fresh installation and other projects do not get the tested flow: the evidence for a test, the mutation check, the task record rules, the review before submit, the review criterion that the landing audit checks, and the evidence and documentation gap findings. The built-in mutation tooling also differs: `stryker.config.mjs` sets neither `ignoreStatic` nor the two settings a branch run needs (`vitest.pool: 'forks'` and `disableTypeChecks: false`). No built-in command prints a branch's changed line ranges.

**Why:** The user said to move the whole tested coding workflow from the overrides into the built-in one. The built-in text must be generic: project-specific commands and names "should be mentioned generic and then we should move the specifics to the agents.md". The user also asked for onboarding documentation on how a project makes the workflow specific for its setup and how to write its `AGENTS.md` for that.

### Outcome

A fresh Ultimate installation has the tested coding workflow built in and written for any project. The commands and names of Ultimate's own repository live in its `AGENTS.md`. `stryker.config.mjs` and a new `pnpm test:mutation:ranges` command support the flow. A public page explains how a project specializes the generic workflow in its `AGENTS.md`.

### Approach

Copy the five overrides into the built-in files and keep the tested wording. Replace each part that names this repository or installation with a generic rule, and put the specifics in `AGENTS.md` and `docs/testing.md`:

- The built-in skills state the rules and let the project instructions and testing policy name the commands, options and paths. The Stryker options (`mutate`, `testFiles`, `related: false`, `--ignoreStatic`), the `*.ts`/`*.tsx` pathspecs and `reports/` leave the skills. `coding-execution` refers to the project's mutation command and keeps `Mutation: not run, no repository command`, and points the triage to the project's testing policy (here, `docs/testing.md`, section "Read a mutation report").
- `coding-execution` and `coding-review` accept a config setting or a runner flag that ignores static mutants.
- `refine-task`: replace `/opt/ultimate/extensions/backlog/agents/refinement-review.md` with the installed application's agent file, as `branch-work` does, and drop the reference to the user-only `asd-ste100` skill from `references/ledger-write.md`.
- `refinement-review`: merge Evidence gap and Documentation gap into the four kinds of findings in the overlay's order.
- `landing-audit`: add the overlay's "The review criterion" section. `extensions/backlog/README.md` describes the review criterion and the four refinement review findings as built-in behavior.
- `AGENTS.md` names the repository's mutation check command and the range command. `stryker.config.mjs` sets `ignoreStatic: true`, `disableTypeChecks: false` and `vitest.pool: 'forks'`, with the reason of each, and a header comment that shows a run on changed line ranges. A new `scripts/mutation-ranges.ts` with a script in `package.json` prints the ranges.
- `docs/testing.md` uses the new range command and tells the settings and pitfalls.
- `docs/workflow.md` is a new page for users, linked from `README.md`: the generic skills, what the project's `AGENTS.md` supplies, and how to write it, with Ultimate's own `AGENTS.md` as an example.

### Scope

**Size:** one branch, across `extensions/backlog`, `extensions/coding-workflow`, `docs/`, `scripts/`, `test/` and the mutation tooling.

**Repositories:** The implementation branch starts on `/repo/src`. After the source change lands, the parent repository `/repo` removes the five overlays, adds the mutation commands to `data/agents/server/workspace/AGENTS.md`, and updates `docs/nightly-mutation.md`.

**Non-goals:**
- Do not move the `coordinator` or `ultimate` agent overlays, the `triage-task` or `self-docs` skills, or `shared/AGENTS.md`.
- Do not change the code of the landing gate or the audit parser. Only the agent, skill and README text changes.
- Do not change the workflow rules. Keep the tested wording, except for the generic replacements.
- Do not change the other service stacks or their restarts.

**Files:**
- `extensions/coding-workflow/skills/coding-execution/SKILL.md`: the generic workflow rules and the mutation step.
- `extensions/coding-workflow/skills/coding-review/SKILL.md`: the test quality checklist, the follow-up range and the team brief line.
- `extensions/backlog/skills/refine-task/`: `SKILL.md`, `assets/ready-task.md`, `references/examples.md` and `references/ledger-write.md`, as the overlay has them, with the generic replacements.
- `extensions/backlog/agents/refinement-review.md`: the Evidence gap and Documentation gap findings.
- `extensions/backlog/agents/landing-audit.md`: the review criterion section.
- `extensions/backlog/README.md`: the review criterion and the four refinement review findings as built-in behavior.
- `AGENTS.md`: this repository's mutation commands.
- `docs/workflow.md`: the new onboarding page.
- `README.md`: the link to `docs/workflow.md`.
- `docs/testing.md`: the range command, the settings and the pitfalls.
- `stryker.config.mjs`: the three settings and the header comment.
- `package.json`: the `test:mutation:ranges` script.
- `scripts/mutation-ranges.ts`: the range command.
- `test/mutation-ranges.test.ts` and `test/stryker-config.test.ts`: the fast tests.

**Related tasks:**
- ULT-130 "Keep the core tier and the contract summary readable when Stryker mutates an api.ts or refs.ts": it owns the code fix for the `api.ts`/`refs.ts` pitfall that `docs/testing.md` states.

**Post-landing check:** After the source change lands, in `/repo`: remove `data/shared/skills/coding-execution/`, `coding-review/` and `refine-task/`, and `data/agents/server/ultimate/agents/landing-audit.md` and `refinement-review.md`. Keep the `coordinator.md` and `ultimate.md` overlays. Add the mutation commands to `data/agents/server/workspace/AGENTS.md` and update `docs/nightly-mutation.md`, where `vitest.pool` and `disableTypeChecks` are no longer differences from branch runs. Record the new `src` pointer in the same commit. Inspect: the commit holds only these files, the five overlay files are absent, `/repo/data/agents/server/ultimate/agents/` holds only `coordinator.md` and `ultimate.md`, the `src` pointer is the landed commit, and the other changes in the parent checkout are untouched.

### Decisions

1. Which workflow files move into the built-in workflow: the three skills `coding-execution`, `coding-review` and `refine-task`, and the two agents `landing-audit` and `refinement-review`. The `coordinator` and `ultimate` agent overlays, the `triage-task` and `self-docs` skills, and `shared/AGENTS.md` stay out. [user]
2. The built-in text is generic. Project-specific commands and names go into the project's `AGENTS.md`. [user]
3. The task adds a public onboarding page on making the generic workflow specific through `AGENTS.md`. [user]
4. The cleanup of the five overlays in the parent repository is part of the implementation, not a separate task. [user]
5. Each criterion needs evidence the branch can obtain before submission; a check after the landing goes in the plan as a post-landing check. [user, the overlay workflow]
6. Two `stryker.config.mjs` settings, `vitest.pool: 'forks'` and `disableTypeChecks: false`, and the Stryker pitfalls in `docs/testing.md` go into this task. [user, card 2317 in #216429]
7. The mutation check uses changed line ranges, ignores static mutants, and names the covering test of each ignored static mutant on a changed line. [user, the task description]

### Choices I made

- The range command is `pnpm test:mutation:ranges <base> [tip]`, with a new `scripts/mutation-ranges.ts` and `tip` defaulting to `HEAD`. It replaces the inline `git diff | awk` command in `docs/testing.md`.
- `stryker.config.mjs` sets `ignoreStatic: true`, so the documented command drops the flag. The skills refer to a config setting or a runner flag without naming it.
- The onboarding page is `docs/workflow.md`, linked from `README.md`.
- The status table of a mutation report stays in `docs/testing.md`. The skills point to the project's testing policy and keep only the rules the skill itself states.
- The branch runs `pnpm test:mutation:ranges <base> <tip>` once on itself and records the output, next to the fast tests.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-14 in #222732.

Rejected: only the mutation flow: the user widened the task to move the whole tested workflow into the built-in files.
Rejected: moving the `coordinator` and `ultimate` agent overlays, the `triage-task` and `self-docs` skills, or `shared/AGENTS.md`: they are not workflow overrides or belong to this installation.
Rejected: a separate follow-up task for the parent repository cleanup: the cleanup is part of the implementation.
Rejected: a two-branch handoff with a service restart: the user said to ignore the other stack and will create the implementation branch.

Refinement review, #225531 (refinement-review):
- Evidence gap, range command (minor): Fixed in criteria 15 and 16. The fast tests assert the printed output with a fake git runner: changed lines, a one-line hunk, a deleted path, a test file, an explicit tip and no tip. The branch runs the command once on itself.
- Evidence gap, generic skill (minor): Fixed in criterion 10. It covers file patterns, landing checks, a project with no mutation command and one with no configured landing checks.
- Evidence gap, refinement rules (minor): Fixed in criterion 6. It adds the pre-submit and post-landing evidence rule.
- Documentation gap, nightly mutation guide: Fixed. The parent repository files and the post-landing check include `/repo/docs/nightly-mutation.md`.
- Documentation gap, `--ignoreStatic`: Fixed in criteria 18 and 19. The shown command drops the flag and the paragraph agrees with `ignoreStatic: true` in the config.
- Documentation gap, backlog review policy: Fixed in criterion 9. The README states that a user decision or an override cannot waive the review, and that the refinement notes are part of the task record.
- Gap, which branch: Fixed in the Scope "Repositories" line. The implementation branch starts on `/repo/src`; the parent repository files are part of the task.
- Gap, parent branch completion: User decision (message 2359). No second branch; ULT-109 closes at the source landing.
- Gap, removal before the assist restart: User decision (message 2359). Ignore the other stack for now; it is in Non-goals.
- Gap, task that omits the review criterion: Fixed in criterion 8. The audit adds the criterion once when absent and uses the task's row when present.
- Too much, exact git arguments in criterion 16: Fixed. Criterion 16 checks the revision range, the `HEAD` default and the file scope by their effect.
Final criteria check and documentation check done before approval; no gaps remained.

2026-12-16, conversation #257576: review of the task against the generic-text rule of ULT-137 (State the rule that skills and agent text is generic and the project holds the specifics). User decisions:
- Specifics of Ultimate's repository (commands, options, patterns) go to `/repo/src/AGENTS.md`. Installation-only specifics go to `/workspace/AGENTS.md`.
- Added criterion: each specific that the skills drop is in the chosen `AGENTS.md`, with its option or pattern, and `AGENTS.md` links to `docs/testing.md` for the policy.
- Five amendments from the review: criterion 10 covers the `refine-task` assets and references and the examples use generic names (`my-app`); `coding-review` points to the project's testing policy for the report statuses; `docs/workflow.md` links to "Text that works in any project" and explains agents against skills; the ledger folder is named generically; this task is the revisit of the memory `backlog-legacy-refine-skill-frozen` (the older `refine-task` copy in `src/` is now replaced).
- The user asked for a hotfix: the work ran in the worktree `/home/node/worktrees/ult-109` (branch `ult-109-workflow`), outside the lander, and the user asked for a manual merge. The policy question (can a project turn the review criterion off) was not answered; the approved text stays: the review criterion is built-in and a user decision or an override cannot waive the review.
- Parent repository stage: the five overlays are removed in `/repo`, the mutation commands go to `data/agents/server/workspace/AGENTS.md`, `docs/nightly-mutation.md` is updated, and the new `src` pointer is recorded.

Review, #259113, range 73c7e5339..91fe2d44f: NEEDS CHANGES
- [P2] AGENTS.md lacks specifics that the skills dropped (throw assertion, ledger folder and its asset path, the related: false sentence), AGENTS.md:131: fixed in 3e7cb0b80
- [P3] Missing article in refine-task/SKILL.md:114: fixed in 3e7cb0b80
- [P3] docs/workflow.md example is a shortened copy of the AGENTS.md paragraph: fixed in 3e7cb0b80
- [P3] `lander` and `ULT-n` stay in the generic files: no change: they are Ultimate and ledger concepts, not repository specifics
Decisions: none
Review follow-up, #259113, range 91fe2d44f..3e7cb0b80: APPROVED. The reviews cover 73c7e5339..3e7cb0b80. A later commit, d31dbed92, only formats docs/testing.md and docs/workflow.md.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The tested coding workflow is now built in. The skills coding-execution, coding-review and refine-task and the agents landing-audit and refinement-review carry the overlay rules in generic terms. Source merge 883ef289a (branch ult-109-workflow, merged by hand at the user's request, not through the lander). Commands and options of Ultimate's repository are in /repo/src/AGENTS.md and docs/testing.md; docs/workflow.md explains how a project specializes the workflow. New: scripts/mutation-ranges.ts and pnpm test:mutation:ranges, three stryker.config.mjs settings, docs/testing.md updates, backlog README text. Evidence: test/mutation-ranges.test.ts and test/stryker-config.test.ts failed first and then passed (4 tests); a mutation run on scripts/mutation-ranges.ts:1-49 gave 40 killed, 3 equivalent survivors checked by hand, 17 ignored (entry point); pnpm check passed; review #259113 APPROVED over 73c7e5339..3e7cb0b80 (P2 fixed). The full fast suite had timeouts in test/extension-enablement.test.ts, test/projects.test.ts and test/ultimate.test.ts under machine load (load average about 12); the first two files pass alone, and one test of test/ultimate.test.ts still timed out in a rerun (accepted by the user as unrelated). Parent repository commit 6bf4099c removes the five overlays, adds the mutation commands to data/agents/server/workspace/AGENTS.md, updates docs/nightly-mutation.md and records the src pointer. Not pushed. The policy question on a project turning off the review criterion stayed open; the approved text stands.
<!-- SECTION:FINAL_SUMMARY:END -->
