---
id: ULT-95.7
title: Shorten onboarding to Get ready
status: To refine
assignee: []
created_date: '2026-12-12T01:58:53Z'
updated_date: '2026-12-13T03:26:18Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 118000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Keep Get ready for provider login and model selection. Keep project trust and extension controls. Remove the automatic coding tour, Start here, the manual walkthrough, and the coding setup cards. Do not require Git or an automatic agent turn to finish first run. Keep normal agent help and worktree behavior outside onboarding.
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
## Research for refinement

- Conversation #124345: the user chose to remove the walkthrough and setup cards, not keep the walkthrough as a manual command. Keep Get ready, project trust, and extension controls. Splash removal is in ULT-95.1, Remove unused extensions.
- Upstream: [Get ready only commit](https://github.com/HazAT/ultimate/commit/7ae0be64b), [step 9 of the v2 plan](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md), and [final onboarding README](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/onboarding/README.md). Upstream keeps provider login and model selection. It removes Start here, the survey, coding walkthrough, and setup cards.
- Our [Onboarding](../../extensions/onboarding/README.md) owns generic setup and project trust. [Coding workflow](../../extensions/coding-workflow/README.md#coding-onboarding) already supplies the walkthrough and cards through an extension point. Remove unused coding onboarding paths without moving them into core or changing ordinary Git and worktree features. Apply [Core and extensions](../../docs/architecture/core-and-extensions.md).

Refinement in progress, #174980.

Decision 1 (user): after the removal, @ultimate reads the project on the user's first input in a project, as upstream step 9 does. One paragraph in `extensions/supercoordinator/agents/ultimate.md`: read `README.md`, `AGENTS.md` and the repository, write one `project-overview` memory, and offer `.ultimate/settings.json` only when the user wants it. Reason: the tour wrote the project's first memories, and the project bar shows that memory count; the reading must not need a turn the user did not ask for. Rejected: pure removal with nothing reading the project, because a new project then starts with an empty memory and nothing learns the project.

Refinement in progress, #174980.

Decision 2 (user): remove `integrate-ultimate` and `adopt-ultimate-setup` with `how-ultimate-works`, as upstream step 9 does. Also remove the @ultimate sentence that names `integrate-ultimate`. Reason: after the tour goes, no automatic path reaches these skills, and the generic documents hold the advice a direct request needs. Rejected: keeping them with rewritten trigger text, because that leaves three onboarding skills in a fork that shortens onboarding.

Refinement in progress, #174980. Independent review of the draft (the `refinement-review` subagent), and each finding:

- **Fixed, criteria 1 and 2:** the first run had one check for two results. The dialog's content is now its own criterion (two steps, no extension list), and the Continue result another, both as one preview observation on a private preview without a completed first run.
- **Fixed, criterion 3:** a registry test cannot show that the Start here card, the setup card and the Walk me through command are gone. Added criterion 9, a web test on the coding workflow's facet contributions, and added `applyFirstRun` to the removed actions, since the retired `choose` action was its only caller.
- **Fixed, criterion 4:** the `status` shape is its own test, not the same test as criterion 3.
- **Fixed, criterion 5:** `trust.test.ts` does not call the switch action, so the check now also names the switch assertions in `onboarding.test.ts`.
- **Fixed, criterion 6:** the reminder check now covers four states: undecided with `.ultimate/`, undecided with an old dismissed record, decided, and no `.ultimate/`.
- **Fixed, criteria 7 and 8:** the previews now name an undecided project with the coding workflow enabled, and a known `.ultimate/README.md` text, so the old route cannot pass them.
- **Fixed, criterion 10:** the old `onboarding.choice` check now asserts the recorded summary and the absence of a setup control, and adds stored start and walkthrough entries.
- **Fixed, criterion 11:** the definition's instructions are captured from @ultimate's first prompt in the scripted fixture, because the `definitions` action omits the instructions.
- **Fixed, criterion 12:** the host's discovered skill list is checked, not only the prompt, and the tool list separately.
- **Fixed, criterion 13:** the registered `workspaces` actions and service members are checked, not the `userActions` list, which does not register an action.
- **Fixed, criterion 14:** the check reads the guides for the three statements and uses the search only to find stale text.
- **Fixed, Approach:** the internal cleanup list is gone; the public contracts stay.
- **Fixed, Files:** added `extensions/setup/server.ts` (two impact lines name the `integrate-ultimate` skill), `extensions/lineage/README.md` (two lines describe the first memories as written during onboarding) and `.ultimate/README.md` (offers the `adopt-ultimate-setup` tour).
- **No change, Continue without a standing @ultimate:** the reviewer asked what Continue opens then. It leaves the view where it is and still records the run, which is a choice I made, and first-run completion does not depend on it.
- **No change, the parent repository's `docs/agent-core.md`:** this branch works in the `src` submodule, so the parent checkout records that update after this lands. It is a non-goal.
- **Fixed, the destination after ULT-95.10:** the Approach says the Extensions section of the Settings page is the surface named here if that task has landed first.

Refinement in progress, #174980. Second review pass (the same `refinement-review` subagent, after the scope gained the three files) and each finding:

- **Fixed, criterion 2:** the preview check now reads `~/.ultimate/onboarding.json` and compares each conversation's newest entry before and after Continue, because a conversation list cannot prove that no entry arrived.
- **Fixed, criterion 6:** added a preview observation that changes the project decision and flips one switch and reads both after a reload. The server tests alone would pass with controls missing from the panel.
- **Fixed, criterion 8:** the preview names onboarding and @ultimate active, because the old link also opens the panel when onboarding is off.
- **Fixed, criterion 9:** the click now proves that @ultimate gains no entry, next to the known chip and README text.
- **Fixed, criterion 10:** the check now also covers the Git card provider and the onboarding facet's `setup` tool renderer.
- **Fixed, criterion 11:** the stored choice is rendered through the onboarding facet's registered renderer. The plain render of old start and walkthrough entries is no longer claimed, since the core transcript draws them, not our facets.
- **Fixed, criterion 1:** it is now a check that Get ready did not change, and criterion 2 proves that no setup flow follows it.
- **Fixed, criterion 15:** the search also covers the `setup` tool and the three skill names, and a reference to preserved history is not stale.
- **Fixed, Files:** added `extensions/README.md` (names the coding onboarding), `extensions/messages/README.md` (compact mode lists the setup cards), and `extensions/side-chat/server.ts` with its README (the `setup` tool is in the tracked persistent actions).
- **No change:** no remaining criterion was reported unobtainable, and criteria 3, 4, 7, 12, 13 and 14 were confirmed as written.
<!-- SECTION:NOTES:END -->
