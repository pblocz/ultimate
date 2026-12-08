---
id: ULT-34.6
title: Add landing gates and a submit override to the lander
status: Done
assignee: []
created_date: '2026-12-06T14:04:21Z'
updated_date: '2026-12-07T23:45:25Z'
labels:
  - workflow
milestone: m-0
dependencies: []
parent_task_id: ULT-34
priority: medium
type: feature
ordinal: 40000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Part of the scoped task workflow (ULT-34). This task owns the generic lander and landing card extension points, not their Backlog integrations.

The user's words: "The agent would need the ability to override it on submit, for example if a submit gets blocked, the next submit could add an override with a reason, for example if I allowed it."

The user refined the override in #46709: submit normally first. If a gate fails, submit again with a reason for that gate. The gate receives the reason and decides whether to pass. This task does not require a user approval card or write to the linked task. The approved plan below supersedes the original override proposal for this task.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 More than one extension can register a gate. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` passes, with two test gate providers.
- [x] #2 A gate failure prevents the lander from reaching the merge. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` passes, in which a gate blocks a normal submit.
- [x] #3 A gate block does not stop the remaining gates from running. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` passes, and its result names both failed gate IDs.
- [x] #4 A technical gate failure has an error result in the lander steps. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` passes, with a gate that throws.
- [x] #5 A technical gate failure sends a warning notice. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` passes, and the notice names the failed gate.
- [x] #6 A gate that gives no verdict stops holding the queue after ten minutes. Check: `pnpm test extensions/workspaces/test/gates.test.ts` advances fake timers to the deadline, and the lander moves on with a technical error.
- [x] #7 The submit card and the lander log show one progress row per gate by ID. Check: in the preview, a running gate becomes a pass or failure row in both places.
- [x] #8 A normal submit without gates still lands. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` passes, on the existing landing test with no providers.
- [x] #9 An override without a prior normal gate failure is rejected before it enters the queue. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` submits an override first, and the call fails.
- [x] #10 An override cannot use a gate failure from a different commit tip. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` blocks a normal submit, changes the tip, and the override call fails.
- [x] #11 A gate receives only its own override reason. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` passes, with distinct reasons for two gate IDs.
- [x] #12 A failed gate without a reason still blocks an override submit. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` retries with an override for only the other failed gate, and the submission fails.
- [x] #13 The same tip gets at most three override attempts across a host restart. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` reopens the host before the next attempt, and the fourth attempt fails.
- [x] #14 The override limit does not block a normal submit. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` reaches the limit, then submits without `override`, and that submit lands.
- [x] #15 An identical call that takes over a wait does not count as a new attempt. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` resumes an interrupted wait, and the count is unchanged.
- [x] #16 A submit with override reasons still has to pass the existing merge and checks. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` passes the gates, and a shell check fails.
- [x] #17 The Workspaces cards list the submitted override reasons, by gate ID. Check: in the preview, land a retry, and compare the report card of the submitter and the lander log with the submit.
- [x] #18 `workspaces.landed` carries the submitted reasons by gate ID. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` inspects the event of an override landing.
- [x] #19 The shared landing card shows the additions of two providers in discovery order. Check: `pnpm test extensions/workspaces/test/web/landing-card.test.ts` passes.
- [x] #20 The shared card adds no row or space without provider content. Check: `pnpm test extensions/workspaces/test/web/landing-card.test.ts` passes.
- [x] #21 A landing card provider can identify the submitter and the outcome. Check: `pnpm test extensions/workspaces/test/web/landing-card.test.ts` passes, with a provider that reads both inputs.
- [x] #22 A duplicate gate ID is rejected. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` registers two gates with one ID, and the registration fails.
- [x] #23 A captured gate that is missing when it must run is a technical error. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` unregisters a gate after the submit, and the submission gets the error row.
- [x] #24 A gate registered after a submit applies only to later submits. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` registers a gate while a submit is queued, and its result has no row for that gate while the next submit does.
- [x] #25 A resumed submit does not run gates that finished. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` reopens the host after a gate passed, and that gate ran once.
- [x] #26 A normal submit does not reset the attempt count. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` makes one override and one normal submit, admits two more overrides, and refuses the next.
- [x] #27 A submission that entered the queue keeps its reasons. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` lets an identical call take over the wait, and the queue entry keeps the first reasons.
- [x] #28 A merge or shell check failure gets no override shortcut. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` fails a shell check, then a submit with `override` fails.
- [x] #29 A provider cannot replace the built-in card. Check: `pnpm test extensions/workspaces/test/web/landing-card.test.ts` passes, with a provider that renders its own content while the built-in details still render.
- [x] #30 A gate block result names the failed gate IDs, the message of each gate, the retry with `override`, and the attempts left. Check: `pnpm test:e2e extensions/workspaces/test/e2e/workspaces-integration.test.ts` reads the result text of a blocked submit.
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

An extension cannot stop a submit before the lander merges it. The lander has shell checks after the merge and an event after landing. Neither gives an extension a pre-merge verdict. The shared landing card does not let extensions add their own content.

**Why:** The user wants a normal submit first. If a gate fails, the branch can submit a reason for that gate to consider. Future integrations must not couple the lander or the card to Backlog.

### Outcome

Extensions can check submissions before the merge, receive per-gate override reasons on a retry, and add content to the shared landing card.

### Approach

Use a named gate registry in Workspaces. Record the gate list and override reasons with the queued submit. Run the gates before the first merge. Use the existing lander progress rows and warning notices. Keep the retry count and gate eligibility in a durable branch record. Use the existing `AllProvided` web point pattern to add content to `LandingCard`.

Two mechanisms make the work provable. The gate runner takes its deadline as an injected limit, as `runLanderCheck` takes `CheckLimits`, so a unit test with fake timers proves the deadline. The card point passes the full `LanderOutcome` when the card has one.

### Scope

**Size:** One branch. Workspaces owns both extension points, the submit rules, the UI, and the tests. Update the lander reference in `docs/worktrees.md`.

**Non-goals:**
- Do not add the Backlog audit gate or run a model in `@lander`. ULT-34.7 owns the audit gate.
- Do not add a Yes/No card, an approval check, or another `workspace` action.
- Do not skip a gate, the merge, or `lander.checks` when the submit has an override.
- Do not change Backlog, Lineage, or the web SDK. Do not write override notes to a task or close a task. ULT-34.9 owns task closure.
- Do not ship any provider for the new landing card point. The tests use sample providers.
- Do not change the History payload. Its existing shared card can render provider additions without a Lineage change.

**Unchanged:** A normal submit without registered gates takes the existing path. Keep the existing merge, shell check, push, and wait behavior. Do not add special override rules for failures outside the gates. An override submit follows the same attach and wait rules as a normal submit of the same tip. The `workspace_workflow` section text does not change.

**Files:**
- `extensions/workspaces/api.ts`: publish the gate registration contract and context.
- `extensions/workspaces/gates.ts` (new): implement the registry, the retry record, the gate rules, and the deadline limit.
- `extensions/workspaces/server.ts`: wire the registry, and add `override` with its rules to the `workspace submit` schema.
- `extensions/workspaces/workspaces.ts`: check override eligibility and admit submissions.
- `extensions/workspaces/lander.ts`: run gates, report progress, and carry the reasons to the outcome and event.
- `extensions/workspaces/types.ts`: define the queue, progress, and outcome data for gates and overrides.
- `extensions/workspaces/refs.ts`: extend `workspaces.landed` with optional override reasons.
- `extensions/workspaces/steps.tsx`: handle running and finished gate rows.
- `extensions/workspaces/log.tsx`: render gate rows and submitted reasons in Workspaces cards.
- `extensions/workspaces/landing.tsx`: declare `LandingCardAdditions` and render additions below the built-in details.
- `extensions/workspaces/ui.tsx`: export `LandingCardAdditions` and its input type.
- `extensions/workspaces/test/e2e/workspaces-integration.test.ts`: test the gate and submit behavior.
- `extensions/workspaces/test/gates.test.ts` (new): prove the deadline with fake timers.
- `extensions/workspaces/test/web/landing-card.test.ts` (new): prove the card point.
- `extensions/workspaces/README.md`: document the submit rules and both extension points. Give a small sample card provider.
- `docs/worktrees.md`: document gates in the lander flow.

### Decisions

1. Keep gates, overrides, progress, and the generic card extension point in one Workspaces branch. Do not add the task integration or change Lineage. [user, #46709 cards 742, 809 and 811, and the scope correction before card 809]
2. Expose a named registry that several extensions can use. Reuse the registration and removal pattern from `coding-workflow` branch settings. Reject duplicate IDs. Capture the gate IDs in registration order when the submit enters the queue. A captured gate that is missing when it must run is a technical error. Gates registered later apply to subsequent submits. [user, ULT-34 decision 11 and #46709 card 787]
3. Run all captured gates in order before the first merge. Supply the submit ID, submitter and breadcrumb, repository, target, tip, divergence, and the reason for that gate if present. Give no gate the other gates' reasons. A provider can use the submitter ID to resolve its own task link. Workspaces does not read task links. Run callbacks outside the write transaction. Retain finished gate results with their progress so a resumed submit does not repeat those gates. [user, #46709 cards 728 and 730; existing durable lander pattern in `extensions/workspaces/lander.ts`]
4. A gate can pass, block, or have a technical error. A block or error prevents the merge and can make that gate eligible for an override. Give each gate ten minutes and signal cancellation at the deadline. A gate that reaches the deadline is a technical error. Show one row per gate in the live submit steps and the lander log. Show the gate ID, progress, and result. Only a technical error also raises the existing toast and diagnostic through `host.notice`. A block verdict carries a message from its gate, as a failed check carries its reasons (see the ULT-34.7 description). [user, #46709 cards 738, 770, 774 and 783; #49089 card 868]
5. `workspace submit` accepts `override` as a nonempty map from gate IDs to nonblank reasons. Require a completed normal submit of the same conversation, source, target, and tip that failed at the gates. A later normal submit must establish its own gate failures. Reject invalid override input before it enters the queue. Each named gate must still be registered and must have failed that normal submit. A subset of the failed gate IDs is allowed. Run the gates again and let each gate decide what to do with its reason. Do not require proof of a user ask. [user, #46709 cards 722, 724, 728 and 744]
6. Give the same tip at most three admitted override attempts. Keep the count and eligible gate IDs in a durable branch record, not the bounded UI result list. A new normal submit does not reset the count. A new tip must first submit normally. At the limit, refuse another override but allow a normal submit. An identical override can take over an existing wait under the existing wait rules and does not count again. Do not change the reasons of a submitted queue entry. Do not add a special retry case for a merge or shell check failure. [user, #46709 cards 748, 750, 755, 757, 760 and 762, and response to card 796]
7. Show all submitted override reasons by gate ID on the Workspaces cards after an override landing. Include them in the existing `workspaces.landed` event. Do not claim that a reason caused a gate to pass. Do not add a Lineage or Backlog consumer in this task. [user, #46709 card 791 and the scope correction before card 809]
8. Add the independent `LandingCardAdditions` web point to the shared `LandingCard`. Use `definePoint` and `AllProvided`. Providers receive the submitter ID, the outcome, the source entry when present, and the commit SHA when present. Render provider content below the built-in details in discovery order. Do not give providers a way to replace the built-in card through this point. With no provider content, add no row or space. [user, #46709 cards 809, 813, 821 and 823]
9. The gate runner takes its ten minute deadline as an injected limit, the way `runLanderCheck` takes `CheckLimits`. A unit test with fake timers proves that the lander moves on at the deadline, as the check watchdog test does. [user, #49089 card 834]
10. `LandingCardAdditions` gives providers `{ from, outcome?, sourceEntry?, sha? }`, where `outcome` is the full `LanderOutcome`. The report card and the lander log outcome give it. The root landing note gives none, because the Lineage note data holds no outcome. [user, #49089 cards 842 and 872]
11. The `override` parameter description in the tool schema states the rules: a normal submit first, a reason for each failed gate ID, and the attempt limit. A block result names the failed gate IDs, the message of each gate, the retry with `override`, and the attempts left. The `workspace_workflow` section text does not change. [user, #49089 card 848]
12. Each acceptance criterion names its test file and command, or the preview observation for the two card criteria (7 and 17). [user, #49089 cards 854 and 876]
13. The card test is `extensions/workspaces/test/web/landing-card.test.ts`, with `createElement` and `renderToStaticMarkup`, as every other web test in this repository. No `.tsx` test. [user, #49089 card 856]
14. A gate that reaches its deadline is a technical error: an error row, a `host.notice`, and an override path. The remaining gates still run. [user, #49089 card 868]
15. An override submit follows the existing attach and wait rules of a normal submit for the same conversation and tip, with no special rule. A call with a wait attaches to the queue entry, also while it lands, and becomes the waiter. The "Another workspace submit call is still waiting" guard applies. A call with no wait while the entry lands queues a second entry. The reasons of a submission that entered the queue never change. [user, #49089 card 862]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-07 in #46709 (card 823).
Refinement reviews: #47363 and #48815. The second review found only a possible conflict with the parent text. This task now states its approved scope directly. ULT-34 is unchanged.
Rejected: split gates and overrides into two tasks: the user chose to verify the complete flow in one branch (card 742).
Rejected: require a user approval card for the override in this task: the user chose to send the reason to the gate for a new verdict (card 722).
Rejected: write a task note or extend Lineage's History payload here: the user limited this task to generic Workspaces extension points. Backlog integration can come later.

Re-refined in #49089 after a readiness review of the approved task.
Approved by the user on 2026-12-07 in #49089 (card 880): the second approval, after that review.
Answers in #49089: gate deadline card 834; card input cards 842 and 872; override rules card 848; criteria naming card 854; card test file card 856; override attach rules card 862; timed-out gate card 868; preview criteria card 876.
Refinement reviews: #47363, #48815, and #49089. The last one found five gaps. The user answered four of them (cards above). The fifth is answered by the ULT-34.7 description: a gate fail returns its reasons like a failed check, so a block verdict carries the message of its gate.
The 21 approved criteria were replaced by 30 in the same write. Their requirement text is unchanged, and each check now names its file and command, except criteria 7 and 17, which name the preview observation (card 876). Eight criteria are new, for decision clauses that had no proof: duplicate gate ID, a captured gate missing at run time, a gate registered after a submit, a resumed submit, the attempt count, the reasons of a submitted queue entry, a merge or check failure, and a provider that replaces the card.
Rejected: a separate rejection rule for an override submit that arrives during a landing of the same tip. The user chose the existing same-tip rules for override submits (card 862).
Rejected: a gate timeout as a block, or as a failure with no override path. The user chose a technical error with an override path (card 868).

Implementation plan reference: #50356 E1. The plan tracks work and does not change the approved task.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as `ce6544b8` on `ulti-agent-main` in `/repo/src` (merge of `ce4cde3` from #50356). Not pushed.

**What changed (16 files, all inside the approved scope):**
- `extensions/workspaces/gates.ts` (new): the gate registry, the ten-minute deadline, per-tip attempt counts, and the block result that names each failed gate, its message, the retry with `override`, and the attempts left.
- `lander.ts`, `server.ts`, `workspaces.ts`, `api.ts`, `refs.ts`, `types.ts`: gates run before the merge, the submit takes `override` reasons by gate ID, and `workspaces.landed` carries them.
- `landing.tsx`, `log.tsx`, `steps.tsx`, `ui.tsx`: one progress row per gate in the submit card and the lander log, and the `LandingCardAdditions` point below the built-in details.
- `README.md` and `docs/worktrees.md`: the gate contract, the override rules, and the retry limit.

**Evidence on the landed tree:**
- `vp check`: 1127 files formatted, no lint or type error in 985 files.
- `extensions/workspaces/test/gates.test.ts`: 5 passed. `extensions/workspaces/test/web/landing-card.test.ts`: 7 passed.
- `extensions/workspaces/test/e2e/workspaces-integration.test.ts`: 131 passed. These tests need the `ps` binary, which this container lacks; the run used a scratch `procps` shim on `PATH`. Without it, the six tests that use the `holdGit` helper fail, and no test of the change fails.
- Criteria 7 and 17: the preview, approved by the user on card 920.
- Independent read-only audit on Opus 5.5: APPROVED for the range to `87a9f7b7` and for the follow-up to `ce4cde3b`.

**Divergence:** none against the approved scope. The gate decides whether an override passes; no user approval card and no Backlog record of an override, as approved.

**Pending:** `ulti-agent-main` is not pushed, and the `src` pointer in `/repo` is not committed. ULT-64 still blocks ULT-34.10.
<!-- SECTION:FINAL_SUMMARY:END -->
