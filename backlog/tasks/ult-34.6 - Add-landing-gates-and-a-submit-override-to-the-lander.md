---
id: ULT-34.6
title: Add landing gates and a submit override to the lander
status: To implement
assignee: []
created_date: '2026-12-06T14:04:21Z'
updated_date: '2026-12-07T18:43:02Z'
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
- [ ] #1 More than one extension can register a gate. Check: run the Workspaces integration test with two test gate providers.
- [ ] #2 A gate failure prevents the lander from reaching the merge. Check: run the Workspaces integration test in which a gate blocks a normal submit.
- [ ] #3 A gate block does not stop the remaining gates from running. Check: run the Workspaces integration test whose result names both failed gate IDs.
- [ ] #4 A technical gate failure has an error result in the lander steps. Check: run the Workspaces test with a gate that throws.
- [ ] #5 A technical gate failure sends a warning notice for the toast and diagnostic. Check: run the Workspaces integration test and inspect the notice for the failed gate.
- [ ] #6 A gate that gives no verdict stops holding the queue after ten minutes. Check: advance the test clock to the deadline and verify that the lander moves to the next gate.
- [ ] #7 The submit card and lander log show one progress row per gate by ID. Check: in the preview, watch a running gate become a pass or failure row in both places.
- [ ] #8 A normal submit without gates still lands. Check: run the existing Workspaces landing integration test without providers.
- [ ] #9 An override without a prior normal gate failure is rejected before it enters the queue. Check: run the Workspaces integration test that submits an override first.
- [ ] #10 An override cannot use a gate failure from a different commit tip. Check: block a normal submit, change the tip, and assert that the override is rejected.
- [ ] #11 A gate receives only its own override reason. Check: run the Workspaces integration test with distinct reasons for two gate IDs.
- [ ] #12 A failed gate without a reason can still block an override submit. Check: retry with an override for only the other failed gate.
- [ ] #13 The same tip gets at most three override attempts across a host restart. Check: run the Workspaces integration test that restarts the host before the next attempt.
- [ ] #14 The override limit does not block a normal submit. Check: reach the limit in the Workspaces integration test, then submit without `override`.
- [ ] #15 An identical call that takes over a wait does not count as a new attempt. Check: run the Workspaces integration test for an interrupted wait.
- [ ] #16 A submit with override reasons still has to pass the existing merge and checks. Check: run the Workspaces integration test that passes the gates but fails a shell check.
- [ ] #17 The Workspaces landing card lists the submitted override reasons by gate ID. Check: in the preview, land a retry and compare the card with the submit.
- [ ] #18 `workspaces.landed` carries the submitted reasons by gate ID. Check: inspect the event in the Workspaces integration test that lands an override.
- [ ] #19 The shared landing card shows the additions of two providers in discovery order. Check: run `pnpm test extensions/workspaces/test/web/landing-card.test.tsx`.
- [ ] #20 The shared card adds no row or space without provider content. Check: run `pnpm test extensions/workspaces/test/web/landing-card.test.tsx`.
- [ ] #21 A landing card provider can identify the submitter and outcome. Check: run `pnpm test extensions/workspaces/test/web/landing-card.test.tsx` with a provider that reads those inputs.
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

An extension cannot stop a submit before the lander merges it. The lander has shell checks after the merge and an event after landing. Neither gives an extension a pre-merge verdict. The shared landing card does not let extensions add their own content.

**Why:** The user wants a normal submit first. If a gate fails, the branch can submit a reason for that gate to consider. Future integrations must not couple the lander or the card to Backlog.

### Outcome

Extensions can check submissions before the merge, receive per-gate override reasons on a retry, and add content to the shared landing card.

### Approach

Use a named gate registry in Workspaces. Record the gate list and override reasons with the queued submit. Run the gates before the first merge. Use the existing lander progress rows and warning notices. Keep the retry count and gate eligibility in a durable branch record. Use the existing `AllProvided` web point pattern to add content to `LandingCard`.

### Scope

**Size:** One branch. Workspaces owns both extension points, the submit rules, the UI, and the tests. Update the lander reference in `docs/worktrees.md`.

**Non-goals:**
- Do not add the Backlog audit gate or run a model in `@lander`. ULT-34.7 owns the audit gate.
- Do not add a Yes/No card, an approval check, or another `workspace` action.
- Do not skip a gate, the merge, or `lander.checks` when the submit has an override.
- Do not change Backlog, Lineage, or the web SDK. Do not write override notes to a task or close a task. ULT-34.9 owns task closure.
- Do not ship any provider for the new landing card point. The tests use sample providers.
- Do not change the History payload. Its existing shared card can render provider additions without a Lineage change.

**Unchanged:** A normal submit without registered gates takes the existing path. Keep the existing merge, shell check, push, and wait behavior. Do not add special override rules for failures outside the gates.

**Files:**
- `extensions/workspaces/api.ts`: publish the gate registration contract and context.
- `extensions/workspaces/gates.ts` (new): implement the registry, retry record, and gate rules.
- `extensions/workspaces/server.ts`: wire the registry and add `override` to `workspace submit`.
- `extensions/workspaces/workspaces.ts`: check override eligibility and admit submissions.
- `extensions/workspaces/lander.ts`: run gates, report progress, and carry the reasons to the outcome and event.
- `extensions/workspaces/types.ts`: define the queue, progress, and outcome data for gates and overrides.
- `extensions/workspaces/refs.ts`: extend `workspaces.landed` with optional override reasons.
- `extensions/workspaces/steps.tsx`: handle running and finished gate rows.
- `extensions/workspaces/log.tsx`: render gate rows and submitted reasons in Workspaces cards.
- `extensions/workspaces/landing.tsx`: declare `LandingCardAdditions` and render additions below the built-in details.
- `extensions/workspaces/ui.tsx`: export `LandingCardAdditions` and its input type.
- `extensions/workspaces/test/`: test the gate and submit behavior. Add `test/web/landing-card.test.tsx` for the new card point.
- `extensions/workspaces/README.md`: document the submit rules and both extension points. Give a small sample card provider.
- `docs/worktrees.md`: document gates in the lander flow.

### Decisions

1. Keep gates, overrides, progress, and the generic card extension point in one Workspaces branch. Do not add the task integration or change Lineage. [user, #46709 cards 742, 809 and 811, and the scope correction before card 809]
2. Expose a named registry that several extensions can use. Reuse the registration and removal pattern from `coding-workflow` branch settings. Reject duplicate IDs. Capture the gate IDs in registration order when the submit enters the queue. A captured gate that is missing when it must run is a technical error. Gates registered later apply to subsequent submits. [user, ULT-34 decision 11 and #46709 card 787]
3. Run all captured gates in order before the first merge. Supply the submit ID, submitter and breadcrumb, repository, target, tip, divergence, and the reason for that gate if present. Give no gate the other gates' reasons. A provider can use the submitter ID to resolve its own task link. Workspaces does not read task links. Run callbacks outside the write transaction. Retain finished gate results with their progress so a resumed submit does not repeat those gates. [user, #46709 cards 728 and 730; existing durable lander pattern in `extensions/workspaces/lander.ts`]
4. A gate can pass, block, or have a technical error. A block or error prevents the merge and can make that gate eligible for an override. Give each gate ten minutes and signal cancellation at the deadline. Show one row per gate in the live submit steps and the lander log. Show the gate ID, progress, and result. Only a technical error also raises the existing toast and diagnostic through `host.notice`. [user, #46709 cards 738, 770, 774 and 783]
5. `workspace submit` accepts `override` as a nonempty map from gate IDs to nonblank reasons. Require a completed normal submit of the same conversation, source, target, and tip that failed at the gates. A later normal submit must establish its own gate failures. Reject invalid override input before it enters the queue. Each named gate must still be registered and must have failed that normal submit. A subset of the failed gate IDs is allowed. Run the gates again and let each gate decide what to do with its reason. Do not require proof of a user ask. [user, #46709 cards 722, 724, 728 and 744]
6. Give the same tip at most three admitted override attempts. Keep the count and eligible gate IDs in a durable branch record, not the bounded UI result list. A new normal submit does not reset the count. A new tip must first submit normally. At the limit, refuse another override but allow a normal submit. An identical override can take over an existing wait under the existing wait rules and does not count again. Do not change the reasons of a queued submit. Do not add a special retry case for a merge or shell check failure. [user, #46709 cards 748, 750, 755, 757, 760 and 762, and response to card 796]
7. Show all submitted override reasons by gate ID on the Workspaces outcome card after an override landing. Include them in the existing `workspaces.landed` event. Do not claim that a reason caused a gate to pass. Do not add a Lineage or Backlog consumer in this task. [user, #46709 card 791 and the scope correction before card 809]
8. Add the independent `LandingCardAdditions` web point to the shared `LandingCard`. Use `definePoint` and `AllProvided`. Providers receive the submitter ID, the outcome, the source entry when present, and the commit SHA when present. Render provider content below the built-in details in discovery order. Do not give providers a way to replace the built-in card through this point. With no provider content, add no row or space. [user, #46709 cards 809, 813, 821 and 823]
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Approved by the user on 2026-12-07 in #46709 (card 823).
Refinement reviews: #47363 and #48815. The second review found only a possible conflict with the parent text. This task now states its approved scope directly. ULT-34 is unchanged.
Rejected: split gates and overrides into two tasks: the user chose to verify the complete flow in one branch (card 742).
Rejected: require a user approval card for the override in this task: the user chose to send the reason to the gate for a new verdict (card 722).
Rejected: write a task note or extend Lineage's History payload here: the user limited this task to generic Workspaces extension points. Backlog integration can come later.
<!-- SECTION:NOTES:END -->
