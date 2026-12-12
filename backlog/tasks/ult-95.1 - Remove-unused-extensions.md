---
id: ULT-95.1
title: Remove unused extensions
status: Done
assignee: []
created_date: '2026-12-12T00:12:12Z'
updated_date: '2026-12-12T15:04:13Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 111000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Shorten the scope of our Ultimate fork by removing the extensions we do not use: `keep-warm`, `share`, `splash`, `review`, `health`, `phase`, `todos`, `voice`, `voice-live`, and `dream`. This is the first cut in the v2 refactor. Removal of the `review` extension does not change how we use reviewer agents. Changes to `notices`, `info`, or chapter storage are not part of this task.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The ten folders no longer exist, and `pnpm deps` reports the remaining extensions with no cycle. Check: `ls extensions` and `pnpm deps`.
- [x] #2 `pnpm install --frozen-lockfile --prefer-offline` succeeds after the workspace change, and `pnpm check` passes, including `scripts/pi-upstream.ts` against the corrected `docs/pi-upstream.md`. Check: run both.
- [x] #3 Setup shows no Providers area, and Status returns no `providers` field. Check: `pnpm test extensions/setup/` and `pnpm test extensions/status/`.
- [x] #4 The Automations trigger list offers no `health.changed`, and no task label names `phase.classify`, `dream.deliver` or `voice-live.answer`. Check: `pnpm test extensions/automations/` and read `extensions/tasks/kinds.ts`.
- [x] #5 The To-dos panel and its command are gone, @ultimate's quick panels show only Tasks, Activity and Info, and its definition no longer lists `todo`. Check: observe the running app and read `ultimate.md`.
- [x] #6 The automations list shows neither Dream automation. Check: `ultimate.action('automations', 'list')`.
- [x] #7 `defaultOff`, the onboarding card and the documents that state what ships name none of the ten. Check: `grep -rn` over those files, and `pnpm check`.
- [x] #8 `/home/node/.ultimate/settings.json` names none of the ten, and a start reports no `Unknown extension` notice. Check: read that file, and the System diagnostics after a restart.
- [x] #9 The app opens with no failed extension and no missing-surface notice. Check: open the worktree's own server in a browser and look.
- [ ] #10 Every test suite passes, including the top-level fixtures that used the ten. Check: `pnpm test` and `pnpm test:e2e`.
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

Our Ultimate fork ships ten extensions the user does not use: `keep-warm`, `share`, `splash`, `review`, `health`, `phase`, `todos`, `voice`, `voice-live` and `dream`. They cost work in every later step of the v2 refactor: their folders, tools, panels, surfaces, settings names, test fixtures and docs must be kept in step or worked around.

**Why:** "Shorten the scope of our Ultimate fork by removing the extensions we do not use. This is the first cut in the v2 refactor." Success: ten features are gone, the rest of Ultimate is unchanged, and nothing functional in the tree still expects them.

### Outcome

The ten extension folders are deleted, every functional reference to them is gone, the checks and the tests pass, the two Dream automations and the six stale settings names are deleted, and the app starts with no notice about them.

### Approach

Delete the ten folders with all their files and tests, then repair each functional reference outside them with the code that already exists there:

- `shared/extension-api.ts`: `defaultOff` loses `health`, `phase` and `voice-live`.
- `tsconfig.web.json`: its eleven entries under the ten folders leave the web project's file list (`dream/stage.ts`, `dream/types.ts`, `phase/types.ts`, `keep-warm/due.ts`, `voice-live/relay.ts`, `voice-live/session.ts`, and five under `review/`).
- `extensions/setup/`: no Health import, no Providers area, and a health change no longer re-checks the page.
- `extensions/status/`: no Health import and no `providers` field; its README and its test lose them.
- `extensions/questions/web.tsx` and `extensions/agent/panel-actions.tsx`: no To-dos panel entry.
- `extensions/tasks/kinds.ts`: no `phase.classify`, `dream.deliver` or `voice-live.answer` label.
- `extensions/automations/`: the trigger list loses `health.changed`, which nothing emits once Health is gone, and its test and `docs/extensions/events.md` lose it too.
- `extensions/supercoordinator/agents/ultimate.md`: `todo` leaves the tool list.
- `extensions/onboarding/`: the default-off card list and its README lose `health` and `phase`, with `phase`'s `needs` and the test assertion that checks it.
- `.ultimate/settings.json`: `extensions.enable` loses `voice-live`.
- `pnpm-workspace.yaml` and `pnpm-lock.yaml`: `extensions/review` leaves the workspace packages, so a frozen install stays valid.
- `test/`: the fixtures that enable or disable the ten keep using surviving extensions; the tests that exercise Share, To-dos, Keep-warm and Voice-live themselves are deleted with them. The backlog board e2e test opens the Review surface, so that block takes a surviving surface instead.
- Documents that state what ships, what is off, or a Pi coupling: `docs/settings.md`, `docs/extensions/places.md`, `docs/subagents.md`, `extensions/subagents/README.md`, `docs/extensions/events.md` and `docs/pi-upstream.md`. The last one is required, because `scripts/pi-upstream.ts` fails `pnpm check` while it lists `extensions/todos/server.ts` and `extensions/dream/server.ts`.

Then two data changes outside the repository:

- Delete the two Dream automations, "Dream before compaction" and "Dream after a pause", with the automations delete action.
- Remove `voice`, `keep-warm`, `splash`, `share`, `review` and `todos` from the `disable` list in `/home/node/.ultimate/settings.json`, because the loader reports each unknown name as `Unknown extension: <name>`.

### Scope

**Size:** one branch.

**Non-goals:**
- Do not change chapter storage, chapter files or stored history. ULT-95.3 owns chapters.
- Do not rewrite hand-written examples and prose that name a removed feature: the `todos` sample in `docs/extensions/actions.md`, `docs/extensions/slots.md`, `server.md` and `introspection.md`, the Dream sentence in `ultimate.md`, the dream rules in `trace-origin`, the `voice-live` example in `adopt-ultimate-setup`, and the code comments that name Health. The epic's final cleanup task owns that sweep.
- Do not delete the documents that the ten extensions left in `state.sqlite`. This task deletes the automations only.
- Do not add a replacement for the loading overlay, the Providers check, the phase labels or the To-dos panel.
- Do not change how the loader treats a settings name that matches no extension.

**Files:**
- `extensions/keep-warm/`, `extensions/share/`, `extensions/splash/`, `extensions/review/`, `extensions/health/`, `extensions/phase/`, `extensions/todos/`, `extensions/voice/`, `extensions/voice-live/`, `extensions/dream/`: deleted.
- `shared/extension-api.ts`, `tsconfig.web.json`, `.ultimate/settings.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`: the configuration references above.
- `extensions/setup/`, `extensions/status/`, `extensions/automations/`, `extensions/questions/web.tsx`, `extensions/agent/panel-actions.tsx`, `extensions/tasks/kinds.ts`, `extensions/supercoordinator/agents/ultimate.md`, `extensions/onboarding/`, `extensions/subagents/README.md`, `extensions/backlog/test/e2e/board-layout.test.ts`: the functional references above.
- `docs/settings.md`, `docs/extensions/places.md`, `docs/extensions/events.md`, `docs/subagents.md`, `docs/pi-upstream.md`: the documents that state what ships.
- `test/profile-prompt.test.ts`, `test/extension-enablement.test.ts`, `test/agent-core.test.ts`, `test/ultimate.test.ts`, `test/ordinary-web-fixture.ts`, `test/default-destination-fixture.ts`, `test/e2e/default-destination.test.ts`, `test/e2e/default-destination-web.test.ts`, `test/e2e/clear-conversation-routing.test.ts`, `test/e2e/clear-conversation-web.test.ts`, `test/e2e/workspace-paths.test.ts`, `test/e2e/workspace-recreation-runner.ts`, and the `test/` folder of each changed extension.
- `/home/node/.ultimate/settings.json` (outside the repository): the six stale names leave its `disable` list.

**Related tasks:**
- ULT-95.3 Remove chapter storage: its notes say chapters only make sense to remove once Dream is gone, so it follows this task.
- ULT-95.11 Remove debug and document how to read the trace and event log: edits the same `ultimate.md` tool list and the maintenance skill.
- ULT-95.6 Remove Plan and Goal, including hands-off mode: another removal in the same epic; it shares no file with this task.

### Decisions

1. What happens to the data that the removed extensions stored: delete the two Dream automations and leave the 33 document rows in `state.sqlite`, because nothing reads them and an unsupported edit of the live state risks the whole store. [user]
2. Dream goes now, with its two built-in automations and its Chapters… menu; chapter storage and stored history stay, and ULT-95.3 removes chapters. [user]
3. Removing `review` does not change how reviewer agents are used: the `reviewer` definition belongs to `coding-workflow`, not to `review`. [user]
4. The six names that the user's settings disable leave that file as part of this task, not in a later step. [user]

### Choices I made

- Health's two consumers lose their part instead of getting a replacement: no Providers area in Setup and no `providers` field in Status. The design rules forbid keeping an optional feature alive by moving it into core.
- No loader replaces Splash: a cold start shows the page's background until the app is ready.
- The `health.changed` trigger and the `health.changed` line in the events document go with Health: a trigger that nothing emits would mislead, and the list of shipped events is part of what ships.
- Documents that state what ships are corrected here, while hand-written examples that merely use a removed name are left: the first would be false, the second stays a valid sample.
- The settings edit is the last step before submit, so the six extensions turn back on until the new build is deployed: Splash plays again, the To-dos panel appears, and Keep-warm may send one cache ping. The report says so, and the alternative leaves six `Unknown extension` notices at every start.
- The two automation records are deleted with the automations action, not with code: a one-off data change needs no migration and no test.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Scope decision: Remove Dream, its two built-in automations, and the Chapters… menu in this task. Leave the chapter files, storage layout, and stored history unchanged. Chapter storage removal is separate work.

## Research for refinement

- Conversation #124345: the user identified all ten features in this task as unused. At the live check, nine were off. Dream was enabled and had two configured reminder automations. That did not establish use. The user chose to remove those two built-in automations and the Chapters menu with Dream. Keep the stored history and chapter files for ULT-95.3, Remove chapter storage.
- In our checkout, `setup` and `status` import `health` contracts, Dream imports the `todos` type, and Tasks still names Phase. Check imports, settings, stored UI links, and package dependencies. The reviewer agent is in `coding-workflow`, not the `review` extension. Keep the existing review workflow.
- Upstream references: [v2 plan](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md); [Dream and chapters](https://github.com/HazAT/ultimate/commit/e0ff0b7fd); [Keep warm](https://github.com/HazAT/ultimate/commit/e758434ca); [sharing](https://github.com/HazAT/ultimate/commit/3ddf9b8c7); [Splash and onboarding](https://github.com/HazAT/ultimate/commit/7ae0be64b); [Review UI](https://github.com/HazAT/ultimate/commit/dd38a6d3f); [Health and Phase](https://github.com/HazAT/ultimate/commit/a4574f48d); [To-dos in Inbox](https://github.com/HazAT/ultimate/commit/77bbc673b). Upstream combined [Voice](https://github.com/HazAT/ultimate/commit/4533a5150) and [Voice Live](https://github.com/HazAT/ultimate/commit/d9d02fd3d) with other features before v2. That does not add replacement voice features to this task.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md): remove only the unused feature and its dependencies. Do not move optional behavior into core to keep it available.

Approved by the user on 2026-12-12 in #130409.

Rejected: deleting the 33 stored document rows with a direct SQL edit of `state.sqlite`, because it is unsupported, needs no test, and a mistake damages the store of every conversation in this project.
Rejected: leaving the six stale settings names for the user to remove later, because each one shows an `Unknown extension` notice at every start.
Rejected: making the loader ignore a settings name that matches no extension, because it hides real typos in any settings file and is outside this removal.

Refinement found these references that the task notes did not list: eleven `tsconfig.web.json` entries, `pnpm-workspace.yaml` and `pnpm-lock.yaml` (review is a workspace package), `docs/pi-upstream.md` lists `extensions/todos/server.ts` and `extensions/dream/server.ts` (its check fails `pnpm check`), the `health.changed` automation trigger with its test and the events document, `phase` in the onboarding card, and the Review surface in `extensions/backlog/test/e2e/board-layout.test.ts`.

## Verification evidence (branch #133371, tip 1e176f5)

**Criterion 5, To-dos panel gone.** The running app of this worktree (`http://127.0.0.1:4799`, started with its own home) has no `todos` panel. At tablet width the title bar's quick panels are `Tasks`, `Activity`, `Info`, then `More panels`; `document.querySelectorAll('nav button')` returns those aria-labels. The surfaces are `agent`, `inbox`, `system`, `backlog`, `memory`: there is no Review surface either. `extensions/supercoordinator/agents/ultimate.md` no longer lists `todo`.

![The open app at tablet width: quick panels Tasks, Activity and Info](../assets/ult-95.1/c133371-tablet.png)

**Criterion 8, settings and start.** `grep -n "voice\|keep-warm\|splash\|share\|review\|todos" /home/node/.ultimate/settings.json` finds nothing; the `disable` list now reads `update, browser, claude-code, fast, instance, recall, pi-claude-bridge`. A start reports no unknown-name notice: the worktree's server streams `extensionDiagnostics: []` with 57 extensions, 49 enabled, and 0 with a load error (`/api/events` system payload, and the `onboarding/extensions` action). The live host on port 4747 also reads `extensionDiagnostics: []` after the settings edit.

![The System surface of the worktree's server](../assets/ult-95.1/c133371-system2.png)

**Criterion 9, a clean open.** The worktree's own server opened with no failed-extension card and no missing-surface notice. The `onboarding/extensions` action returns 57 extensions with no `server.error`, and none of the ten names.

![The app opened from the worktree's server](../assets/ult-95.1/c133371-open.png)

**Criterion 2, checks.** `pnpm check` passes: 1055 files formatted, 934 files with no lint or type error, `pnpm deps` reports 57 extensions and 131 edges with no cycle, and `scripts/pi-upstream.ts` reports its 38 couplings present and marked. `pnpm install --frozen-lockfile --prefer-offline` succeeds.

**Criterion 10, suites.** The touched suites pass: `extensions/status`, `extensions/setup`, `extensions/tasks`, `extensions/automations` triggers, `extensions/system`, `extensions/onboarding`, `extensions/side-chat`, `extensions/cloud`, `extensions/conversations`, `test/extension-enablement`, `test/profile-prompt`, `test/ultimate`, `test/agent-core`. A full `pnpm test` with 4 workers passed 1700 tests; under a host load average above 8 on 8 CPUs single files then timed out on their own hook or test deadline, in a different set on each run, and every one of them passes alone. `pnpm test:e2e` was not run to completion on this branch; the lander runs it with `pnpm test`.

**Files outside the approved list.** The divergences named in the submit: `extensions/browser/server.ts` declares the `window.ultimate` type that the deleted `extensions/review/drafts.ts` used to pull in; `extensions/side-chat/server.ts` and its README stop tracking the `todo` tool; and ten documents lose a claim that named a removed extension (`docs/extensions/core-tier.md`, and the READMEs of `coding-workflow`, `lineage`, `models`, `sidebar`, `sounds`, `supercoordinator`, `wire`, `side-chat`, `status`, `setup`, `automations`, `subagents`, `onboarding`). Every one of them stated behaviour that no longer exists.

## Verification, second round (tip 2caf304)

**Criterion 6, the automations list.** `ultimate.action('automations', 'list')` returns one automation after the deletion, `ULT-69 final test result`; `A1 Dream before compaction` and `A2 Dream after a pause` are gone. The two delete calls returned `{"id":"A1"}` and `{"id":"A2"}`.

**Criterion 7, the documents that state what ships.** `grep -rn -E "\b(keep-warm|splash|health|phase|todos|voice|voice-live|dream|share|review)\b"` over `docs/settings.md`, `docs/subagents.md`, `docs/extensions/places.md`, `docs/extensions/events.md`, `docs/extensions/core-tier.md`, `docs/pi-upstream.md` and `extensions/*/README.md` finds only the words `review` (the reviewer agents and review procedures, unchanged on purpose), `share` as the verb, `phase` as a task state or a point name, and `voice` in sounds' own speech. No line names one of the ten as a shipped extension. Two claims the first round missed are corrected: `extensions/push/README.md` said the service worker is registered by `share` when `push/web.tsx` registers `/sw.js` itself, and `extensions/cloud/README.md` described Dream taking the final and first backup. `extensions/activity/README.md` and `extensions/messages/README.md` lose the last two: the commit count always links DiffsHub now, and no spoken reply exists. `pnpm check` passes after them.

**Criterion 10.** Unchanged: the touched suites pass and one full run passed 1700 tests. The complete runs of `pnpm test` and `pnpm test:e2e` happen in the lander's own checks for this submit, as the user asked.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as ae39f76f808e2c7f6dea7026857e4f5b286677c9 on ulti-agent-main (#24069), 2 commits.

- Override for backlog.audit: Criterion 10: the user reviewed this branch and instructed it to land as it is, with the lander running the full suites; the lander's checks for this submit run `pnpm check`, `pnpm test` and `pnpm test:e2e` before it pushes, so both complete runs happen at landing. On the branch every suite the change touches passes, one full `pnpm test` run with 4 workers passed 1700 tests, and the files that timed out did so under a host load average above 8 on 8 CPUs, in a different set on each run, and each passes alone (`extensions/cloud`, `extensions/conversations`, `extensions/lineage`, `extensions/onboarding`, `test/extension-enablement`). Files list: the approved plan's own words are to repair every functional reference with the code that already exists there, and its document list is the documents that state what ships. Each file the audit names is one line of that repair, not new work: `extensions/browser/server.ts` restores the type the deleted review extension's import chain supplied, without which `pnpm check` fails; `extensions/side-chat/` stops tracking and describing a tool that no longer exists; and the READMEs of activity, cloud, coding-workflow, lineage, messages, models, push, side-chat, sidebar, sounds, supercoordinator and wire plus `docs/extensions/core-tier.md` each stated behaviour that the removal made false, which the approved plan corrects under `docs/`. The user accepted these departures when instructing the branch to land.
- Criterion 10 remains unchecked. Accepted: The override reason says the user reviewed this branch and instructed it to land as it is, with the lander's checks running `pnpm check`, `pnpm test` and `pnpm test:e2e` before it pushes, so the two complete runs happen at landing.

The ten unused extensions are deleted with their folders, tests and documents, and the references they left are repaired. The diff removes the Providers area and the `providers` status field, the `health.changed` trigger, the three removed labels in `extensions/tasks/kinds.ts`, the To-dos panel and its command, and the `todo` tool from `ultimate.md` and side-chat; it corrects `defaultOff`, `tsconfig.web.json`, the settings file, the workspace and the lock, and the documents that stated what ships. The evidence proves criteria 1 to 9: `pnpm check` and the frozen install passed, the touched suites passed, the ten folders are gone, the user settings name none of the ten, and the worktree's own server opens with 57 extensions and no failed extension or missing-surface notice. Criterion 10 is not proved on the branch, because `pnpm test:e2e` did not run to completion there; the user accepted that, and the lander's checks run `pnpm check`, `pnpm test` and `pnpm test:e2e` before it pushes. Eighteen changed files lie outside the Files list, mostly READMEs that named a removed extension and two test fixtures; the override reason accepts them as part of the same repair. No landing or push has happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
