---
id: ULT-119
title: Add a settings flag to enable the landing queue
status: To implement
assignee: []
created_date: '2026-12-13T20:57:43Z'
updated_date: '2026-12-13T21:24:14Z'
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
- [ ] #1 `lander.queue` reads as on when the settings do not name it, and as off when it is `false`. Check: one fast test of the settings parse of `lander`, with no `queue` key and with `queue: false`.
- [ ] #2 `lander.queue` that is not a boolean is refused, and the message names `lander.queue`. Check: one fast test of the settings parse: `queue: "yes"` throws a message that names `lander.queue`.
- [ ] #3 A target that did not move during the checks lands as today, with the queue on and with the queue off. Check: one fast test of the landing step with an unmoved target, for both settings values.
- [ ] #4 With the queue on, a target that moved during the checks starts the attempt again, and nothing lands. Check: one fast test of the landing step with the queue on and a moved target.
- [ ] #5 With the queue off, a moved target lands without a new attempt, so no check runs again. Check: one fast test of the landing step with the queue off and a moved target: the result is a landing, and no attempt repeats.
- [ ] #6 With the queue off, the landed commit is a fast-forward of the moved target that holds the moved tip and the submitted work. Check: one fast test over real Git repositories: a checked merge and a target that moved; the target branch moves to a commit whose history holds the moved tip, and both files are in its tree.
- [ ] #7 With the queue off, a commit that arrived and conflicts with the submission leaves the target where it was and names the conflicting path. Check: one fast test over real Git repositories: the result names the conflicting path, and the target branch did not move.
- [ ] #8 With the queue off, a target that moves again before the fast-forward lands starts the attempt again, and nothing lands. Check: one fast test over real Git repositories: a target tip that is not the branch head makes the step report a new attempt, and the branch did not move.
- [ ] #9 With the queue off, a submission that changes a submodule, or a moved target that moves a submodule pointer, starts the attempt again and lands nothing. Check: one fast test of the landing step with each of the two cases.
- [ ] #10 The report of a landing on a moved target says that the target moved, how many commits arrived, and that no check ran again. Check: one fast test that builds the report of such a landing and asserts those three facts.
- [ ] #11 The landing of a moved target lists the submission's commits and not the arrived ones in its commit range and paths. Check: one fast test over real Git repositories: the landed result's commits and paths hold only the submission's work.
- [ ] #12 `extensions/workspaces/README.md` names `lander.queue`, its default and what the off state does; its step 5 names the queue-on case and the queue-off case; its settings line covers all three keys. Check: read the lander section of that README for those sentences.
- [ ] #13 `docs/settings.md` names `lander.queue`, its default and what the off state does, in its lander example. Check: read the settings page for the flag, its default and its off state.
- [ ] #14 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
<!-- SECTION:NOTES:END -->
