---
id: ULT-119
title: Add a settings flag to enable the landing queue
status: Done
assignee: []
created_date: '2026-12-13T20:57:43Z'
updated_date: '2026-12-13T22:14:08Z'
labels:
  - lander
  - workspaces
dependencies: []
type: feature
ordinal: 151000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's request, in their words: "add a flag in settings to Enable landing queue. Landing queue should be enabled by default, but without it is the behavior that we have described. So the reference is the GitHub default and the GitHub queue."

The problem this follows from: a lander loops when another writer commits on the target branch while its checks run. The lander merges the submission into the target tip, runs the checks, tries to fast-forward, finds the target no longer at the tip it started from, and starts the whole attempt again, checks included (extensions/workspaces/lander.ts, lines 182, 831, 1112, 1185). On /repo/src this hit 6 of the last 14 landings, because the backlog extension commits ledger writes onto ulti-agent-main about every 8 minutes. The two reference behaviors are the GitHub default pull request merge, which does not block when the base moves and builds the merge commit at merge time, and the GitHub merge queue, which rebuilds the queued group and reruns its checks when the base moves.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `lander.queue` reads as on when the settings do not name it, and as off when it is `false`. Check: one fast test of the settings parse of `lander`, with no `queue` key and with `queue: false`.
- [x] #2 `lander.queue` that is not a boolean is refused, and the message names `lander.queue`. Check: one fast test of the settings parse: `queue: "yes"` throws a message that names `lander.queue`.
- [x] #3 A target that did not move during the checks lands as today, with the queue on and with the queue off. Check: one fast test of the landing step with an unmoved target, for both settings values.
- [x] #4 With the queue on, a target that moved during the checks starts the attempt again, and nothing lands. Check: one fast test of the landing step with the queue on and a moved target.
- [x] #5 With the queue off, a moved target lands without a new attempt, so no check runs again. Check: one fast test of the landing step with the queue off and a moved target: the result is a landing, and no attempt repeats.
- [x] #6 With the queue off, the landed commit is a fast-forward of the moved target that holds the moved tip and the submitted work. Check: one fast test over real Git repositories: a checked merge and a target that moved; the target branch moves to a commit whose history holds the moved tip, and both files are in its tree.
- [x] #7 With the queue off, a commit that arrived and conflicts with the submission leaves the target where it was and names the conflicting path. Check: one fast test over real Git repositories: the result names the conflicting path, and the target branch did not move.
- [x] #8 With the queue off, a target that moves again before the fast-forward lands starts the attempt again, and nothing lands. Check: one fast test over real Git repositories: a target tip that is not the branch head makes the step report a new attempt, and the branch did not move.
- [x] #9 With the queue off, a submission that changes a submodule, or a moved target that moves a submodule pointer, starts the attempt again and lands nothing. Check: one fast test of the landing step with each of the two cases.
- [x] #10 The report of a landing on a moved target says that the target moved, how many commits arrived, and that no check ran again. Check: one fast test that builds the report of such a landing and asserts those three facts.
- [x] #11 The landing of a moved target lists the submission's commits and not the arrived ones in its commit range and paths. Check: one fast test over real Git repositories: the landed result's commits and paths hold only the submission's work.
- [x] #12 `extensions/workspaces/README.md` names `lander.queue`, its default and what the off state does; its step 5 names the queue-on case and the queue-off case; its settings line covers all three keys. Check: read the lander section of that README for those sentences.
- [x] #13 `docs/settings.md` names `lander.queue`, its default and what the off state does, in its lander example. Check: read the settings page for the flag, its default and its off state.
- [x] #14 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

While the lander runs a submission's checks, another writer commits on the target branch: the backlog extension commits ledger writes on `/repo/src`'s target about every 8 minutes. The lander merges the submitted tip into the target tip and runs the checks on that merge. It moves the target only when the target still sits at the tip it merged onto. One commit from another writer voids the attempt, checks included: the lander starts again from the new tip, runs every check again, and after three attempts fails the submission with `<target> kept moving during 3 attempts`. In the last 14 landings on `/repo/src`, 6 looped this way, and one submission ran three check runs for 23 minutes and then failed.

**Why:** the user's words: "add a flag in settings to Enable landing queue. Landing queue should be enabled by default, but without it is the behavior that we have described. So the reference is the GitHub default and the GitHub queue." Success: a project can choose the GitHub default merge, and a commit that arrives during the checks then costs no second check run.

### Outcome

`lander.queue: false` in a project's settings lands a submission on the target as it stands when the checks pass, with no second check run, and the report says that the target moved during the checks.

### Approach

The lander reads `lander.queue`, a boolean that defaults to true. On, nothing changes. Off, the landing step decides differently when the target is no longer at the base it merged onto: it merges the arrived target commits into the checked merge in its own checkout, and moves the target branch to that commit without running a check. A commit that arrived and conflicts with the submission keeps today's conflict report and leaves the target where it was. A submission that changes a submodule, or a moved target that moves a submodule pointer, keeps the existing attempt again. A `folders` entry replaces the project's `lander` settings, so each repository has its own flag.

The landing decision and its Git work become one exported step of the extension, and the text of the landing's report a second one, so the fast tests reach them without the lander task. The phase keeps the dispatch, the durable records and the log steps.

```mermaid
flowchart LR
  A[merge the submitted tip on the target tip] --> B[checks on the merge] --> C{target still at that tip?}
  C -- yes --> E[fast-forward: landed]
  C -- "no, queue off" --> F[merge the arrived commits into the checked merge] --> E
  C -- "no, queue on" --> G[start again on the new tip: checks rerun]
```

### Scope

**Size:** small change, one extension and one settings page.

**Non-goals:**
- Do not batch queued submissions into one integration, one check run and one landing: the flag decides only what a moved target costs.
- Do not change the behavior with the queue on: three attempts, then `<target> kept moving during 3 attempts`.
- Do not change the landing gates, the checks, or the retry after a rejected push.
- Do not add a control to the Settings page: `lander.queue` lives in `.ultimate/settings.json`, as `lander.checks` does.
- Do not set the flag in this project's settings: they live in the parent repository `/repo`, which this branch does not change.

**Files:**
- `extensions/workspaces/`: the source, the README and the tests.
- `docs/settings.md`: the lander example and the flag.

### Decisions

1. `lander.queue` in the settings, on by default. On keeps today's behavior; off lands a moved target without a new check run. [user]
2. No batching of queued submissions. Rejected: the queue that merges several queued submissions into one integration and one check run, because it changes every landing and must blame one submission for a group failure. [user]
3. `docs/settings.md` documents the flag as well as the extension README. [user]

### Choices I made

- The flag is `lander.queue`, next to `lander.checks` and `lander.push`, with no form in the Settings page: it reuses their place and their parse.
- The lander merges the arrived commits into the checked merge in its own checkout: the checked commit stays in the target's first-parent history, and one merge produces the landed commit.
- That merge commit carries `Merge <target> into <submitted tip>` and the `Ultimate-Conversation: <id>` trailer: the landed tip keeps the conversation that made it, as the ordinary merge does.
- The landing records the tip it fast-forwarded from as its base, so its commit range, paths and weight are the submission's alone. The arrived commits appear only in the report line.
- The user sees the move in two places: the log step `landing on the moved target`, and the report line `3 commits arrived on main during the checks; no check ran again.` The landing card gets no new field.
- A commit that arrived and conflicts with the submission keeps today's conflict report and leaves the target where it was.
- A submission that changes a submodule, or a moved target that moves a submodule pointer, keeps the existing attempt again.
- When the target moves again before the fast-forward lands, the step reports that the attempt must start again when the attempt count allows it, and the submission fails with the existing `<target> kept moving during 3 attempts` when it does not.
- The setting is refused when it is not a boolean, with `lander.queue must be true or false`, as `lander.checks` is.

The branch also adds one extra integration check, which is not a criterion: one case in `extensions/workspaces/test/e2e/workspaces-integration.test.ts` that runs the real lander with `lander.queue: false`, commits on the target while a check runs, and asserts that the submission lands and the check ran exactly once. The dispatch lines in the phase are reached only by that case, so the mutation run may report them as no coverage; the commit message names the test.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Open question for refinement, and the user's answer when it comes: the request names two reference behaviors and one flag, but does not say which state of the flag gives which behavior. Either the flag on (the default) keeps the strict behavior that the lander has today, the GitHub merge queue model, and the flag off gives the GitHub default merge; or the flag on introduces the merge queue and the flag off is the GitHub default merge. The answer changes what gets built, so refinement must ask it before writing acceptance criteria.

Refinement in progress, #197797. Decision (user). The flag is `lander.queue` in the project's `.ultimate/settings.json`, next to `lander.checks` and `lander.push`, and it is on by default. On keeps today's behavior unchanged: when the target moves during the checks, the lander throws the attempt away, starts again on the new target tip and runs the checks again. Off gives the GitHub default merge: the lander lands the submission on the target tip as it stands at merge time, with no new check run. The user rejected the other reading of "enable the landing queue", where the queue merges several queued submissions into one integration and one check run, because it changes how every landing works and must blame one submission for a group failure. Source: the answer to the card "What does the flag turn on in its default state?" in #197797.

Approved by the user on 2026-12-13 in #197797, after the review results were applied and the user added `docs/settings.md` to the scope.

Rejected: the queue that merges several queued submissions into one integration, one check run and one landing. It changes how every landing works, and it must blame one submission for a group failure.

Milestone: none. No open milestone covers the lander's merge; `m-1` covers decoupling and `m-8` covers extension concerns.

Refinement review, run by the `refinement-review` agent with the default model (`opencode-go/deepseek-v4.1-flash`), after its own model family reached a usage limit:
- No fast-test seam (minor). Criteria 3 to 9 had no reachable boundary, because the lander's phases are reached today only by the e2e fixture. Fixed: the Approach and the Choices name one exported landing step and one report-text step, tested against temporary Git repositories, as `extensions/setup/test/setup.test.ts` does.
- The landed record of a moved-target landing (minor). `base..sha` would also hold the arrived commits, so the landing card would list them. Fixed: the base is the tip the landed commit was fast-forwarded from, and criterion 11 checks it.
- The report criterion against the report line (minor). The criterion said the report names the commits; the decision gave a count. Fixed: criterion 10 asserts the count.
- "The target moves again during that merge, as today" was wrong (minor). Today a refused fast-forward reports a failure, it does not start an attempt again. Fixed: the Choices say what the step reports, and criterion 8 proves it.
- The merge commit's message and trailer (minor). The landed tip would lose `Ultimate-Conversation`. Fixed: the Choices name `Merge <target> into <tip>` and the trailer.
- The README sentences that the change makes false (minor). Step 5 says a moved target always starts again, at most three attempts, and the settings line says both keys are optional. Fixed: criterion 12 names step 5, the settings line and all three keys.
- The milestone placement (minor). Fixed: recorded above.
- Documents outside the extension (answered). No change: `docs/worktrees.md` describes no moved-target retry. The user then asked for `docs/settings.md` to carry the flag too, so that page is in the Files list with criterion 13.
- Mutation note: the dispatch lines in the phase are reached only by the extra e2e case, so the mutation run may report them as no coverage. The commit message names that test.

Implementation, branch ultimate/07e051-31971, commits fc14530a5, 3f4c17db1, 6fd01cebd (worktree /home/pabz/.ultimate/projects/ultimate-f09dc45e/worktrees/31971, base 0dfe09021).

What changed, and where:
- extensions/workspaces/lander.ts: `landerSettings` reads `lander.queue`, a boolean that defaults to true and is refused with `lander.queue must be true or false` otherwise. The landing decision and its Git work moved out of the `land` phase into the exported `landTarget` step (`LandInput`, `LandStep`); the report text moved into `landedText`, `movedLine` and `reportOf`. With the queue off, `movedTarget` merges the arrived commits into the checked merge in the lander's checkout and fast-forwards the target to that commit. The phase dispatches the step's result, logs the step `landing on the moved target` and builds the landed record. The `land` phase reads the lander checkout path each attempt, so a resumed attempt can merge in it.
- extensions/workspaces/types.ts: `Landed.arrived`, the count of target commits a landing joined, left out when none arrived.
- extensions/workspaces/README.md: `lander.queue` in step 5 with both cases, the settings line with all three keys, `arrived` in the landed record.
- docs/settings.md: the flag in the lander example and a paragraph with its default and the off state.
- extensions/workspaces/test/lander.test.ts (new): the landing step over temporary Git repositories.
- extensions/workspaces/test/lander-watchdog.test.ts: the two `lander.queue` parse tests, next to the other `landerSettings` tests.
- extensions/workspaces/test/e2e/workspaces-integration.test.ts: one integration case that lands with the queue off while a check runs and another writer commits on the target.

Drift from the approved plan, and why:
- The moved-target report line is `<target> moved during the checks: <n> commits arrived; no check ran again.` The plan's text was `<n> commits arrived on <target> during the checks; no check ran again.` Criterion 10 asks the report to say that the target moved, so the line says it.
- The settings examples show `"queue": true`, the default, so a reader does not take the non-default as the recommended value. Criterion 12 and 13 still name the key, its default and the off state in the prose.
- The landed record carries `arrived`, so a resumed landing reports the moved-target line too; the plan only named the record's `base`. The landing card gains no field.
- Two fast tests and one `LandStep` result cover cases the plan did not name: a target that was rewritten under the checks starts the attempt again (otherwise the landing puts the removed commits back), a merge of the arrived commits that fails with no conflicting path reports its own failure, and a crash replay of an unrecorded landing (the merge commit, or another commit or merge on top of it).
- The two parse tests live in test/lander-watchdog.test.ts, not in the new test file, so they can fail on their assertions on the base revision instead of failing at a missing export.

Evidence, by criterion:
1. `pnpm test extensions/workspaces/test/lander-watchdog.test.ts -t "turns the landing queue on unless the settings turn it off"`: on 0dfe09021 it fails with `expected undefined to be true`; on 6fd01cebd it passes (`landerSettings({}).queue` true, `{ lander: {} }` true, `{ queue: true }` true, `{ queue: false }` false).
2. `-t "refuses a lander.queue that is not a boolean, naming it"`: on 0dfe09021 it fails with `expected [Function] to throw an error`; on 6fd01cebd it passes for `queue: "yes"` and `queue: 1` with a message naming `lander.queue`.
3. `test/lander.test.ts > lands an unmoved target as today, with the queue on and with it off`: both settings values land at the checked merge, the target moves to it, and a second call reports the same landing.
4. `> starts the attempt again on a moved target, with the queue on`: `{ result: 'again' }`, and the target stays at the arrived commit.
5. `> lands on a moved target with the queue off, without a new attempt`: `landed` with `base` = the arrived tip and `arrived: 1`; the target moves to the landing, which holds both the arrived tip and the submitted tip; both files are in the checkout. The step runs once, so no check can run again.
6. `> lands on a moved target with the queue off, without a new attempt`: the target branch moves to a commit whose history holds the arrived tip, and both `work.txt` and `arrived.txt` are in its tree and in the checkout. The merge commit's message is `Merge main into <tip>` with the `Ultimate-Conversation: 7` trailer.
7. `> leaves the target where it was when an arrived commit conflicts with the submission`: `{ result: 'conflict', paths: ['base.txt'] }`, and `refs/heads/main` is not moved.
8. `> starts the attempt again when the target moves again before the fast-forward, with the queue off`: a `post-merge` hook commits on the target during the landing's merge; the step reports `again`, the target is at the other writer's commit, and no submission file is left in the checkout.
9. `> starts the attempt again when the submission changes a submodule, with the queue off` (`subs` non-empty) and `> starts the attempt again when an arrived commit moves a submodule pointer, with the queue off` (the added, changed and removed pointer forms): both `again`, target not moved.
10. `> reports a landing on a moved target: it moved, how many commits arrived, and no check ran again`: the exact report text of a landing with `arrived: 3`, plus the three facts and the singular `1 commit arrived`.
11. `> lists only the submission in a landing on a moved target`: `commits: ['<tip> change work.txt']` and `paths: ['work.txt']`, so the arrived commit is in neither.
12. `extensions/workspaces/README.md` step 5 names both cases of the setting, the settings line names `checks`, `push` and `queue` and says `queue` is on unless it is `false`, and the landed-record line names `arrived`.
13. `docs/settings.md` shows `"queue": true` in the lander example, and the paragraph after it gives the default and the off state.
14. Review sections below.

Checks:
- `pnpm test extensions/workspaces/`: 8 files, 55 tests passed.
- `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts`: 130 passed, 1 failed. The failure is `does not note the root about its own submission`, which also fails on 0dfe09021 with the same message, so it is not this change. The new case, `lands a target that moved during the checks without a new check, with the queue off`, passes.
- `pnpm check`: passes (formatting, lint, types, the extension dependency graph and the Pi couplings).
- Mutation: `pnpm test:mutation --mutate` the changed ranges of extensions/workspaces/lander.ts `--testFiles extensions/workspaces/test/lander.test.ts,extensions/workspaces/test/lander-watchdog.test.ts --ignoreStatic`: 157 killed, 5 survived, 111 no coverage, 0 errors. Survivors: the `^` anchor of `pointerChange`'s regex (every `git diff --raw` line satisfies it with or without the anchor); the two arguments of the best-effort `git merge --abort` after a conflict (its failure is swallowed on purpose and the next attempt resets the checkout); `inside(sub)` and the `'; '` separator of the put-back message, in the submodule fast-forward path the fast suite builds no submodule repository for, which the e2e submodule suite covers. No coverage: the same submodule fast-forward path, and the land phase's dispatch lines, which only the new e2e case reaches (the commit messages name it).

Review, #33308, range 0dfe09021..fc14530a5: NEEDS CHANGES
- [P2] A target that moved backwards or was rewritten gets landed, putting removed commits back, movedTarget, fixed in 3f4c17db1 (the attempt starts again unless the checks' base is still in the target's history; new test).
- [P2] The crash replay wrote a `landed` record whose `base` equalled its `sha`, fixed in 3f4c17db1 (the replay reads the landed merge commit's parents and records the landing the stopped attempt would have; three new tests).
- [P3] A merge that failed without a conflict was reported as a conflict with no paths, fixed in 6fd01cebd (its own `failed` result and report text).
- [P3] The recorded failing run did not match the committed test file, fixed in 3f4c17db1 (the parse tests moved to test/lander-watchdog.test.ts; the base runs are recorded above).
- [P3] The mutation reasons claimed that no test could observe the two submodule-path survivors, fixed in 3f4c17db1 (the reasons now name the e2e suite as their cover).
- [P3] README step 5 said the setting decides the submodule cases, fixed in 3f4c17db1.
Decisions: the conflict report keeps today's text `it conflicts with <target> in`, as the plan says; the settings examples show the default value. No user decision was needed.

Review follow-up, #33308, range fc14530a5..3f4c17db1: APPROVED. Both P2 findings fixed; the earlier P3s fixed or recorded.
Review follow-up, #33308, range 3f4c17db1..6fd01cebd: APPROVED. The two remaining P3 findings fixed, no new findings. The review now covers 0dfe09021..6fd01cebd.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-13T22:13:03Z

---

Landing audit #33737 checked 6fd01ce: passed.
- Criterion 1: met. The test `turns the landing queue on unless the settings turn it off` in extensions/workspaces/test/lander-watchdog.test.ts asserts `landerSettings({}).queue` true, `{ lander: {} }` true and `{ queue: false }` false. Commit fc14530a5 and 6fd01cebd record `pnpm test extensions/workspaces/`: 8 files, 55 tests passed. The task notes record the base commit failing with `expected undefined to be true`.
- Criterion 2: met. The test `refuses a lander.queue that is not a boolean, naming it` asserts a throw naming `lander.queue` for `'yes'` and `1`, in the recorded passing run of `pnpm test extensions/workspaces/`. The task notes record the base commit failing with `expected [Function] to throw an error`.
- Criterion 3: met. The test `lands an unmoved target as today, with the queue on and with it off` calls the step with `queue` true and false. Both land at the checked merge and move the target to it, and a second call reports the same landing.
- Criterion 4: met. The test `starts the attempt again on a moved target, with the queue on` gets `{ result: 'again' }` and the target stays at the arrived commit.
- Criterion 5: met. The test `lands on a moved target with the queue off, without a new attempt` gets `landed` with `base` the arrived tip and `arrived: 1` from one step call, so the result is a landing and no attempt repeats.
- Criterion 6: met. The same test asserts the target branch is at the landed `sha`, that `merge-base --is-ancestor` holds for both the arrived tip and the submitted tip, and that `work.txt` and `arrived.txt` read from that commit hold their content, over real Git repositories in temporary folders.
- Criterion 7: met. The test `leaves the target where it was when an arrived commit conflicts with the submission` gets `{ result: 'conflict', paths: ['base.txt'] }` and asserts `refs/heads/main` is still the arrived commit.
- Criterion 8: met. The test `starts the attempt again when the target moves again before the fast-forward, with the queue off` uses a `post-merge` hook that commits on the target during the merge. The step reports `again`, the target is at the other writer's commit, and no submitted file is in the checkout.
- Criterion 9: met. Two tests cover the cases: `starts the attempt again when the submission changes a submodule` with a non-empty `subs`, and `starts the attempt again when an arrived commit moves a submodule pointer` with the added, changed and removed pointer forms. Both get `again` and the target is not moved.
- Criterion 10: met. The test `reports a landing on a moved target: it moved, how many commits arrived, and no check ran again` asserts the whole report text with `main moved during the checks: 3 commits arrived; no check ran again.`, and the singular `1 commit arrived`. The line lives in `movedLine` in extensions/workspaces/lander.ts.
- Criterion 11: met. The test `lists only the submission in a landing on a moved target` asserts `commits: ['<tip> change work.txt']` and `paths: ['work.txt']` on a landing with an arrived commit, so the arrived commit is in neither.
- Criterion 12: met. extensions/workspaces/README.md step 5 names the queue on case and the queue off case, the settings line shows `checks`, `push` and `queue` and says `queue` is on unless it is `false`, and the landed-record line names `arrived`.
- Criterion 13: met. docs/settings.md shows `"queue": true` in the lander example, and the paragraph after it gives the default and the off state, including that a conflicting commit leaves the target where it was.
- Criterion 14: met. The Review sections in the task notes start `Review, #33308, range 0dfe09021..fc14530a5` and two follow-ups end at 3f4c17db1 and the submitted tip 6fd01cebd, so the ranges cover the tip. Both P2 findings have `fixed in 3f4c17db1`, a commit in the range. Each P3 finding is fixed or recorded.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 3a7df8e8f2892b97542b834c4d3d16d423c00daa on ulti-agent-main (#23144), 4 commits.

ULT-119 adds `lander.queue`, on by default, that decides what a target which moved during the checks costs. With the queue on nothing changes. With it off the lander merges the arrived commits into the checked merge and lands it, so no check runs again. The landing decision and its report text moved into exported steps, which fast tests reach over temporary Git repositories. Fast tests prove the settings parse, both settings values on an unmoved and a moved target, the conflict case, the submodule cases, a second move before the fast-forward, the report text, and that the landed range and paths hold only the submission. The README and `docs/settings.md` document the flag, its default and its off state. The recorded review covers the submitted tip and both P2 findings are fixed. Limit: one e2e test, `does not note the root about its own submission`, fails, and the divergence records that it fails the same way on the base commit `0dfe09021`. No landing or push has happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
