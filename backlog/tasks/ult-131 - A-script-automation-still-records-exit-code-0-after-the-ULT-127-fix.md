---
id: ULT-131
title: A script automation still records exit code 0 after the ULT-127 fix
status: Done
assignee: []
created_date: '2026-12-14T19:43:54Z'
updated_date: '2026-12-14T21:20:02Z'
labels: []
milestone: m-7
dependencies: []
type: bug
ordinal: 163000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asked for a task for the exit-code issue that still persists after ULT-127 (A script automation records exit code 0 for every command, Done).

Found in conversation #216429 on 2026-12-14. The ULT-127 fix landed at 17:02 UTC (66baa8b8b, 0b957f93d), and `/opt/ultimate/extensions/automations/runner.ts` holds it: `finish` reads the `exit` file that the wrapper wrote and keeps it. The running server still records 0:
- A probe automation with the command `bash -c 'exit 7'` ran at about 18:35 UTC (run R10) and again at about 20:10 UTC (run R13). Both runs show `done exit 0`, and the run's `exit` file holds `0`.
- The nightly mutation runs R8, R9 and R12 of automation A5 recorded exit 0. Their script exits with 124 when `timeout` stops it, and a direct run of the script under `sh -c` returns 124.

Not known yet: whether the running server still uses the code from before the fix (the extension reloaded, but a reload-stable resource or the server may keep the old `startCommand`), or whether the fix does not cover the wrapper as the server runs it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 When the automations extension loads again in the same process, as a file change makes it do, a `script` automation run uses the provider of the new load, not the provider of the previous load. Check: one fast test in `extensions/automations/`: two loads of the extension share one host resource and have different `home` folders. The first load closes, and the test asserts that no built-in kind stays registered after that close. The second load then opens, and a `script` automation run uses the run folder under the second load's `home`; on the base revision the run uses the first load's folder.
- [x] #2 A kind that another extension registers through the automations service stays registered when the automations extension loads again, and a record that names it still fires. Check: one fast regression test in `extensions/automations/`: register a custom trigger, a custom condition and a custom action through the service; create a record that names all three; close the first load and open the second over the same resource; the record fires. The test also passes on the base revision.
- [x] #3 The contract in `extensions/automations/api.ts` and the provider section of `extensions/automations/README.md` state the lifetime of a registered kind: register it in `onOpen`; call the returned function in `onClose`, so a reload registers the kind again; a harness release empties the registry and each extension registers its kinds again in `onOpen`; a duplicate kind throws. The README example shows both callbacks. Check: read `extensions/automations/api.ts` and the provider section of `extensions/automations/README.md`; they state these rules, and the example shows `onOpen` and `onClose`.
- [x] #4 A registering extension removes its kind in its `onClose` and registers the kind again after its own reload, while the automations extension stays open; the record fires on the new provider. Check: one fast regression test in `extensions/automations/`: register a trigger kind with provider A through the service; create a record with a wake action; remove the kind with the returned function, as the registering extension's close does; the record does not fire while the kind is absent; register the same kind with provider B; the record fires and its row words come from provider B. The test also passes on the base revision.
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

A `script` automation still recorded exit code 0 after the ULT-127 fix. The automations extension keeps the providers of its kinds in a host resource, `automations.kinds`, and that registry stays while the extension loads again. On each load, the extension adds a built-in kind only when its name is not in the registry. So the reload that the lander caused at 17:11 UTC kept the `script` provider of the previous load, and with it the old `runner.ts`. Runs R8 to R13 ran that old code and recorded 0.

**Why:** the user asked for a task on the exit code that stayed 0 after the ULT-127 fix. Success: a landed change to the automations extension takes effect when the extension reloads, without a server swap. Also, the registration of a kind lasts while the registering extension is loaded.

### Outcome

A reload of the automations extension uses the built-in kinds of the new code. The provider contract tells an extension to remove its kind in `onClose`, so its own reload registers the kind again.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change the `script` runner, the command wrapper or the way a run records its exit code. ULT-127 did that; this task makes the new code run after a reload.
- Do not change what happens to a running command on a server restart or on an extension reload. ULT-128 owns that.

**Files:**
- `extensions/automations/server.ts`: the built-in kinds of each loaded instance.
- `extensions/automations/registry.ts`: the comment on the kind registry, if the code there changes or the comment no longer holds.
- `extensions/automations/api.ts`: the contract comments of `registerTrigger`, `registerCondition` and `registerAction`.
- `extensions/automations/README.md`: the provider section.
- `extensions/automations/test/`: the new fast tests.

**Related tasks:**
- ULT-128 A server restart breaks a running script automation: it changes `runner.ts`, `providers/script.ts` and the recovery in `open()` in the same extension. Neither task waits for the other.
- ULT-129 Show live output of a running script automation in the Automations panel: it follows ULT-128.

### Decisions

1. ULT-131 covers both the built-in kinds on reload and the public registration contract with its text. [user]
2. The clarification of the resource rule in `docs/extensions/server.md` lands from this refinement branch (commit `4a769cfd1`). [user]

### Choices I made

- The built-in kinds that a load registers are removed when that extension facet closes, like the backlog extension does with its landing gate. So a reload registers them again, and a disabled extension leaves no stale providers.
- The test that proves the new provider runs uses a fake process group in place of a real shell, as the ULT-127 tests do.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Correction to the description: the two probe runs were at about 18:30 UTC (R10, automation A7) and 19:43 UTC (R13, automation A8), not 18:35 and 20:10. Both probe automations are deleted.

Refinement in progress, #223751

Finding: the kinds registry in `extensions/automations` survives a reload of the extension (`host.resource('automations.kinds')`). On each open, `builtins()` adds a built-in kind only when its name is not in the map (`extensions/automations/server.ts`). So a reload of the automations extension keeps the providers of the previous instance, and the old `script` provider still calls the `runner.ts` of that instance.

Evidence:
- The lander fast-forwarded the checkout to de935816e at 17:11:05 UTC (reflog; `runner.ts` mtime 17:11:05.599).
- Run R7 of A5 was running then. Its record is `failed` exit 128, reason `stopped when the server restarted`, and its folder has no `pid` or `pid.start` file (stopGroup removes both). Only the recovery in `open()` writes that reason. Its `exit` file holds 128 and was written at 17:11:05.789.
- The server did not swap again until 19:47:11 UTC (supervisor.log).
- Runs R8, R9, R10, R11, R12 and R13 recorded 0, and each `exit` file holds 0. The fixed `runner.ts` keeps the code that the wrapper writes (124 from nightly.sh, 7 from `bash -c 'exit 7'`), so the old `runner.ts` ran.
- The server swapped at 19:47:11 UTC. The current server therefore holds the built-in providers of the fixed code. The defect remains for the next reload of the automations extension, which again keeps the previous providers until a server swap.

Refinement in progress, #223751

Decision (user, card 2331, answer 1c): ULT-131 covers two changes.
1. A reload of the automations extension must use the built-in kinds of the new code. The registry keeps the kinds that other extensions registered through the service.
2. The public registration contract of kinds and its text change: the registering extension calls the returned function in its own `onClose`, so its reload registers the kind again.

Refinement in progress, #223751

Independent refinement review (subagent refinement-review) on the draft. Results:

1. Minor, criterion 1 (reload order): fixed in the draft. Criterion 1 now follows the order of the extension manager: the first load closes and its cleanup leaves no built-in kind registered; the second load opens after that. The test asserts that no built-in kind stays after the close and that a `script` run uses the second load's folder.
2. Minor, criterion 4 (registering extension reload): fixed in the draft. Criterion 4 keeps the automations extension open, removes the kind in the registering extension's close, asserts that the record does not fire while the kind is absent, and asserts that it fires on provider B after the registration.
3. Minor, criterion 2 (three maps): fixed in the draft. Criterion 2 now registers a custom trigger, a custom condition and a custom action, and the record names all three.
5. Answered, criterion 3 (harness release): the registry empties on a harness release (`registry.ts`). Criterion 3 now requires the contract and the provider guide to state that a release empties the registry and each extension registers again in `onOpen`, and to show both callbacks in the README example.
4. User decision, documentation: `docs/extensions/server.md` says to never capture facet functions in a resource; the approved design keeps the provider callbacks of loaded extensions in `automations.kinds`, as the landing gates already do. Question to the user is open.

Refinement in progress, #223751

Finding 4 resolved (user, card 2343, answer 1a): the clarification of the resource rule lands from this refinement branch in `docs/extensions/server.md`, commit 4a769cfd1 on ultimate/2d418b-223751. The text allows a shared registry to hold a facet callback from a loaded facet when its owner removes it in `onClose` and each install registers it again, as the landing gates do. The landing gates of `extensions/workspaces/gates.ts` and the audit gate of `extensions/backlog/server.ts` follow the rule today.

Approved by the user on 2026-12-14 in #223751.

Rejected: split the public registration contract into a follow-up task and keep ULT-131 to the built-in kinds: the user chose to include the contract and its text in ULT-131 (card 2331, answer 1c).
Rejected: put the `docs/extensions/server.md` clarification in ULT-131, or keep the current rule: the user chose to land the clarification from this refinement branch (card 2343, answer 1a).

Refinement review report, shown with the approved draft:

Independent review (`refinement-review` subagent): five findings, all resolved.
- Finding 1, minor, fixed: criterion 1 now follows the extension manager's reload order (the first load closes before the second opens) and asserts that no built-in kind stays registered after that close.
- Finding 2, minor, fixed: criterion 4 keeps the automations extension open, asserts that the record does not fire while the kind is absent, and asserts that it fires on provider B after the registration.
- Finding 3, minor, fixed: criterion 2 registers a custom trigger, a custom condition and a custom action, and the record names all three.
- Finding 4, user decision: `docs/extensions/server.md` forbade facet functions in a shared resource. The user chose that this branch lands the clarification (card 2343, answer 1a), commit 4a769cfd1.
- Finding 5, answered, fixed: the registry empties on a harness release (`registry.ts`); criterion 3 now requires the release rule, and the README example shows both callbacks.

Criteria check: criterion 1 fails on the base revision and passes after the change. Criteria 2 and 4 are regression checks and pass on the base revision and after the change. Criterion 3 is an observation of the two documents. Criterion 5 is the standard review criterion. Every check runs before submission; there are no post-landing checks.

Documentation check: `docs/extensions/server.md` lands from this branch in commit 4a769cfd1. `extensions/automations/api.ts` and `extensions/automations/README.md` are in Files with criterion 3. `extensions/automations/registry.ts` is in Files. No other document becomes false.

Implementation evidence (branch ultimate/2d418b-226330, src commit 3ceae2f39, root pointer commit 4db15913).

Criterion 1: `extensions/automations/test/reload.test.ts` > "replaces the built-in kinds a closed load registered with the providers of the new load". Two loads of the extension share the `automations.kinds` host resource and have different homes (`home` and `reloaded-home`). After the first load closes, the registry has no trigger, condition or action; the second load opens, and `run` starts the script through the second load's runner at `runFolder(reloaded.host, A1, R1)/pid` and records exit code 7. Base 08ca08aaf: failed (the registry kept schedule, event, rate, wake, conversation and script, and the run folder was under `home`, not `reloaded-home`). After 3ceae2f39: passed.

Criterion 2: `reload.test.ts` > "keeps the kinds another extension registered when the automations extension loads again". A custom trigger, condition and action are registered through the service; a record names all three; the first load closes and the second opens over the same resource; `run` fires the record (the condition was asked, the custom action ran, the row words come from the three providers). Passed on base 08ca08aaf and after 3ceae2f39.

Criterion 3: `extensions/automations/api.ts` states the lifetime of a registered kind in the `registerTrigger` contract (call in `onOpen`, call the returned function in `onClose`, a kind that is not removed keeps the previous provider, a reload registers it again, a harness release empties the registry and each extension registers again in `onOpen`, a duplicate throws) and refers `registerCondition` and `registerAction` to it. `extensions/automations/README.md`, "Extend it: a provider", states the same rules, and its example shows `host.onOpen` and `host.onClose`.

Criterion 4: `extensions/automations/test/automations.test.ts` > "fires on the new provider after the registering extension removes its kind and registers it again". Provider A is registered and a wake record is created; `remove()` is called; after 2 s the record did not fire and the row's missing kind is `trigger switched`; provider B is registered; the record fires and its trigger words are `on B`. Passed on base 08ca08aaf and after 3ceae2f39.

Criterion 5: review pending.

Checks:
- `pnpm test --run extensions/automations/test`: 4 files, 29 tests passed.
- `pnpm exec vp check --no-fmt extensions/automations`: no warnings, lint errors or type errors.
- `pnpm test --run test/agent-core.test.ts test/conversations-reopen.test.ts`: 2 files, 8 tests passed.
- `pnpm test:mutation --mutate extensions/automations/server.ts:112-129,extensions/automations/server.ts:143-143,extensions/automations/server.ts:151-155 --testFiles extensions/automations/test/reload.test.ts,extensions/automations/test/automations.test.ts --ignoreStatic`: 10 mutants, all killed, 0 survived, 0 no coverage.

Drift: none. `engine.ts` did not change. `extensions/automations/test/fixture.ts` now models the extension manager lifecycle: each load has its own host, `onOpen`, `onClose` and `onRelease` over shared resources, and its harness close runs `onRelease`.

Review round 1 finding P1 (first live upgrade keeps old providers): fixed in src commit 37b357a02. The base version left its built-in kinds in the shared `automations.kinds` resource with no cleanup; a new load now replaces the six built-in names before it registers. Test: `reload.test.ts` > "replaces the built-in kinds left in the registry by the version before the fix" (failed on 3ceae2f39 with `Trigger schedule is already registered`, passes after).

Review round 1 finding P2 (unopened replacement clears kinds.changed): fixed in src commit 37b357a02. onClose clears `kinds.changed` only when `kinds.changed === arming`, the callback this load captured after open; onOpen assigns a fresh removals list. Test: `reload.test.ts` > "keeps arming records whose kind registers after an unopened replacement closes". Failing run on 3ceae2f39: the record did not fire (timeout). Recorded run of the exact final test on the pre-fix onClose code: failed with `expected undefined to be defined` at reload.test.ts:169.

Review round 1 finding P2 (provider contract wording): fixed in src commit 37b357a02. `api.ts` and the README provider section state that the cleanup permits the next registration, and that without cleanup the old provider stays and the next registration throws.

Review round 1 finding P3 (removal callbacks accumulate): fixed in src commit 37b357a02. Each open assigns a fresh removals list.

Review round 2 finding P2 (name collision): user decision in this conversation, answer card 2366, option a. The six built-in kind names (`schedule`, `event`, `rate`, `wake`, `conversation`, `script`) are reserved for the automations extension. Its open replaces any provider under them, whether an older version left it or another extension registered it; kinds under other names keep their places. Recorded in src commit df771f2f2: the `api.ts` contract, the README provider section and the `server.ts` comment state the rule. New test: `reload.test.ts` > "reserves the built-in kind names when another extension registered one": another extension registers `script` and a kind under another name; after the automations extension opens, the built-in `script` replaces the other provider, the other name stays, and the record's script run uses the new load's run folder.

Review round 2 finding P3 (record the failing run of the exact final test): recorded in src commit df771f2f2. On the code before the unopened-replacement fix, the final test fails at `expect(kindsOf(f.host).changed).toBeDefined()` (reload.test.ts:169: expected undefined to be defined).

Checks after round 2 changes:
- `pnpm test --run extensions/automations/test`: 4 files, 32 tests passed.
- `pnpm exec vp check --no-fmt extensions/automations`: no warnings, lint errors or type errors.
- `pnpm test:mutation --mutate extensions/automations/server.ts:112-112,extensions/automations/server.ts:116-137,extensions/automations/server.ts:151-151,extensions/automations/server.ts:154-168 --testFiles extensions/automations/test/reload.test.ts,extensions/automations/test/automations.test.ts --ignoreStatic`: 21 mutants, all killed, 0 survived, 0 no coverage.

Commits: src 3ceae2f39, 37b357a02, df771f2f2; root pointer 4db15913, ce13af54, 83aaec00.

Review section (final tip: src 79d4839e83b607faaa3f6c75c7b26aa4858ff9f7, root pointer 67e451f3eff5a34952e3ccc155db2a8fe2d2a2d5).

Criterion 5: passed. Review rounds below; the last APPROVED round covers the submitted src tip 79d4839e8, and every P0 to P2 finding is fixed or resolved by the user's decision.

Review, #227440, range 08ca08aafb5361f0df2511c193ff119fa4eb1a39..3ceae2f3979871a4e5679cdba45ccde9ee66a5a0: NEEDS CHANGES
- [P1] The first live upgrade keeps the old providers, extensions/automations/server.ts:122: fixed in 37b357a02
- [P2] A failed replacement can stop the active extension from scheduling records, extensions/automations/server.ts:151: fixed in 37b357a02
- [P2] The provider contract gives conflicting reload instructions, extensions/automations/api.ts:26-29, extensions/automations/README.md:57: fixed in 37b357a02
- [P3] Removal callbacks accumulate when the harness reopens, extensions/automations/server.ts:120-127: fixed in 37b357a02
- [P3] The mutation range named blank line 143 instead of the changed service spread: fixed in 37b357a02; the rerun covers line 151
Decisions: none

Review follow-up, #227440, range 3ceae2f3979871a4e5679cdba45ccde9ee66a5a0..37b357a02efa1b2ea72c2fe54734c1ab07c9161d: NEEDS CHANGES
- Earlier findings: fixed (first live upgrade, unopened replacement, provider documentation, removal callbacks, mutation range)
- [P2] The cleanup deletes entries by name, not by ownership, extensions/automations/server.ts:126-131: user decision (card 2366, option a): the six built-in kind names are reserved for the automations extension; its open replaces any provider under them in the same group. Recorded in df771f2f2
- [P3] The recorded failure for the unopened replacement was a later timeout, extensions/automations/test/reload.test.ts:169: fixed in df771f2f2; the exact final test fails on the pre-fix code with `expected undefined to be defined` at reload.test.ts:169
Decisions: user chose to reserve the six built-in names for the automations extension (card 2366, option a)

Review follow-up, #227440, range 37b357a02efa1b2ea72c2fe54734c1ab07c9161d..df771f2f240ba47253b2bc7374a7a52c676f2237: APPROVED
- Earlier findings: all fixed or resolved by the user's decision
- [P3] The reserved-name text said the extension replaces any provider under the names, while the code replaces a provider only in the built-in's group, extensions/automations/api.ts:30-31, extensions/automations/README.md:57: fixed in 79d4839e8
Decisions: none

Review follow-up, #227440, range df771f2f240ba47253b2bc7374a7a52c676f2237..79d4839e83b607faaa3f6c75c7b26aa4858ff9f7: APPROVED
- P3 fixed in this range; no blocking or non-blocking findings
Decisions: none

Final checks (tip 79d4839e8):
- `pnpm test --run extensions/automations/test`: 4 files, 32 tests passed.
- `pnpm exec vp check --no-fmt extensions/automations`: no warnings, lint errors or type errors.
- `pnpm test:mutation --mutate extensions/automations/server.ts:112-112,extensions/automations/server.ts:116-137,extensions/automations/server.ts:151-151,extensions/automations/server.ts:154-168 --testFiles extensions/automations/test/reload.test.ts,extensions/automations/test/automations.test.ts --ignoreStatic`: 21 mutants, all killed, 0 survived, 0 no coverage.

Commits: src 3ceae2f39, 37b357a02, df771f2f2, 79d4839e8; root pointer 4db15913, ce13af54, 83aaec00, 67e451f3.

Merge with main and final review (2026-12-14).

The first submit of 67e451f was not landed: it conflicted with main in `src`. Main's src pointer was bfd3d65a5b43ba8b2ec7d2a3571ef8e841573feb (ULT-130 changes). The src branch merged bfd3d65a5 in 2f6074b82ffbe73289811c7cfc4a3d6c8021e746 (no conflicts); the root branch merged main in 35fbdd7e and points `src` at 2f6074b82. Checks after the merge: `pnpm test --run extensions/automations/test` (4 files, 32 tests passed) and `pnpm exec vp check --no-fmt extensions/automations` (pass). The files under `extensions/automations` are identical to the approved tip 79d4839e8.

Review follow-up, #227440, range 79d4839e83b607faaa3f6c75c7b26aa4858ff9f7..2f6074b82ffbe73289811c7cfc4a3d6c8021e746: APPROVED
- The merge preserves the reviewed ULT-131 change; the incoming main commit does not touch `extensions/automations`. No blocking or non-blocking findings.
Decisions: none

Criterion 5 remains passed: the last APPROVED review covers the submitted src tip 2f6074b82. Failing and passing runs, mutation results and checks are recorded above and in the commit messages of 3ceae2f39, 37b357a02, df771f2f2 and 79d4839e8; the merge 2f6074b82 brought only main's changes.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-14T21:16:53Z

---

Landing audit #228425 checked 67e451f: passed.
- Criterion 1: met. src commit 3ceae2f39 records the failing run on base 08ca08aaf (the registry kept the six built-in kinds and the run used the first load's folder) and a passing run of `pnpm test --run extensions/automations/test`. The test is in extensions/automations/test/reload.test.ts and asserts the registry maps are empty after the first close and the run writes to the second load's folder with exit code 7.
- Criterion 2: met. extensions/automations/test/reload.test.ts > 'keeps the kinds another extension registered when the automations extension loads again' registers a custom trigger, condition and action, names all three in a record, and fires it after the reload. The task notes record a pass on base 08ca08aaf and after the change, and the final run at 79d4839e8 records 32 tests passed.
- Criterion 3: met. extensions/automations/api.ts states the rules in the registerTrigger contract (call in onOpen, call the returned function in onClose, the reload registers the kind again, a harness release empties the registry and each extension registers again in onOpen, a duplicate throws). extensions/automations/README.md 'Extend it: a provider' states the same rules, and its example shows host.onOpen and host.onClose.
- Criterion 4: met. extensions/automations/test/automations.test.ts:264 removes a trigger kind with the returned function, shows the record does not fire in the 2 s window and that missing is 'trigger switched', registers provider B, and asserts the row words are 'on B'. The task notes record the test passed on base 08ca08aaf and after the change.
- Criterion 5: met. The Review sections for reviewer #227440 run from 08ca08aaf to 79d4839e8, the src tip that root tip 67e451f3 points to. The P1 and both P2 findings are fixed in 37b357a02, inside the range. The name-collision P2 has the user decision from card 2366, option a. The last range df771f2f2..79d4839e8 is APPROVED.

---

author: landing-audit
created: 2026-12-14T21:20:01Z

---

Landing audit #228425 checked 35fbdd7: passed.
- Criterion 1: met. Audit #228425 checked commit 67e451f and met this criterion on the test in extensions/automations/test/reload.test.ts, the failing run on base 08ca08aaf and the passing run recorded in src commit 3ceae2f39. I compared `git log 67e451f..35fbdd7`, `git diff main...35fbdd7` and `git diff 79d4839e8 2f6074b82 -- extensions/automations`: the merge brings only main's changes and leaves the automations files identical.
- Criterion 2: met. Audit #228425 checked commit 67e451f and met this criterion on the test 'keeps the kinds another extension registered when the automations extension loads again' and the recorded passes on base 08ca08aaf and after the change. The commits since 67e451f change no file under extensions/automations, and the post-merge run records 32 tests passed.
- Criterion 3: met. Audit #228425 checked commit 67e451f and met this criterion from the registerTrigger contract in extensions/automations/api.ts and the provider section of extensions/automations/README.md. The merge changes neither document: `git diff --stat 79d4839e8 2f6074b82 -- extensions/automations` is empty.
- Criterion 4: met. Audit #228425 checked commit 67e451f and met this criterion on the test at extensions/automations/test/automations.test.ts:264 and its recorded passes on base 08ca08aaf and after the change. The merge does not touch that file.
- Criterion 5: met. I checked this criterion again because the task notes add a Review section and the src tip changed. The section 'Review follow-up, #227440, range 79d4839e8..2f6074b82' is APPROVED with no findings, and 2f6074b82 is the src pointer that root tip 35fbdd7 records. The earlier P0 to P2 findings stay fixed in 37b357a02 or settled by the user decision from card 2366, option a.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 459213abf4d10bff5b04ceaf6e989beb5a1b79a4 on main (#30170), 6 commits.

This submit only merges main into the ULT-131 branch. The branch change to the automations extension is the same seven files under extensions/automations that the previous audit passed, and the merge with main leaves them identical. The root diff against main contains only the src pointer. The earlier evidence for the reload tests, the name-collision test, the service contract and the README still holds, and a new APPROVED review section covers the merged src tip 2f6074b82. No landing or push has happened.
<!-- SECTION:FINAL_SUMMARY:END -->
