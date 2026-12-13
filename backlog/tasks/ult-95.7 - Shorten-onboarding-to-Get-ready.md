---
id: ULT-95.7
title: Shorten onboarding to Get ready
status: Done
assignee: []
created_date: '2026-12-12T01:58:53Z'
updated_date: '2026-12-13T11:29:12Z'
labels: []
milestone: m-7
dependencies:
  - ULT-95.10
parent_task_id: ULT-95
type: task
ordinal: 118000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Keep Get ready for provider login and model selection. Keep project trust and extension controls. Remove the automatic coding tour, Start here, the manual walkthrough, and the coding setup cards. Do not require Git or an automatic agent turn to finish first run. Keep normal agent help and worktree behavior outside onboarding.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Get ready keeps its two steps and its Continue, with no extension list. Check: a preview observation on a private preview without a completed first run, in a browser with `navigator.webdriver` false.
- [x] #2 Continue finishes the first run with no input: it writes `firstRunDone: true`, no conversation gains an entry, and @ultimate's conversation opens with focus in its composer. Check: the same preview; read `~/.ultimate/onboarding.json` and compare each conversation's newest entry before and after Continue.
- [x] #3 The onboarding extension registers no coding-onboarding surface: no `start`, `walkthrough`, `help`, `dismiss`, `choose` or `applyFirstRun` action and no `setup` tool. Check: one fast test in `extensions/onboarding/` that reads the registered actions and tools.
- [x] #4 `status` returns `firstRun`, `off`, `project` and `adds`, and no first-run extension lists. Check: one fast test in `extensions/onboarding/` on the `status` result.
- [x] #5 The project decision and the extension switches keep their server behavior. Check: the tests in `extensions/onboarding/test/trust.test.ts` and the switch assertions in `extensions/onboarding/test/onboarding.test.ts` pass with their assertions unchanged.
- [x] #6 The Extensions panel still changes the project decision and a switch, and both persist. Check: a preview observation: change the project decision and flip one switch, reload, and both reads return the new values.
- [x] #7 The undecided-project reminder shows while a project with its own `.ultimate/` has no decision, also when an old dismissed record exists; it is hidden once the project is decided and for a project without `.ultimate/`. Check: one web test in `extensions/onboarding/test/web/` rendering the status-line component for those four states.
- [x] #8 The **project setup** link opens the Extensions panel and sends nothing to @ultimate. Check: a preview observation on an undecided project with onboarding and @ultimate active; click the link, the panel opens, and @ultimate's conversation holds no new entry.
- [x] #9 **About this setup** shows the project's chips and README in place in the panel, without asking @ultimate. Check: a preview observation with a known `.ultimate/README.md` text: the click expands the known chip and text in place, @ultimate's conversation holds no new entry, and the user approves the screenshot at desktop width.
- [x] #10 No facet renders the setup flow: the coding workflow's facet has no Start here composer, no setup card and no walkthrough command, and the onboarding facet registers no `setup` tool renderer. Check: one web test in `extensions/coding-workflow/test/web/` that reads both facets' registered contributions.
- [x] #11 A stored `onboarding.choice` entry still shows its recorded summary and no setup control. Check: one web test in `extensions/onboarding/test/web/` that renders that entry through the onboarding facet's registered renderer.
- [x] #12 @ultimate's instructions tell it to read the project on the first input: they name `README.md`, `AGENTS.md`, one `project-overview` memory, and `.ultimate/settings.json` only when the user wants it. Check: one test that captures @ultimate's prompt on its first input from the scripted fixture and asserts that text.
- [x] #13 @ultimate's tools name no `setup`, and the host's skill list with the coding workflow enabled names none of `how-ultimate-works`, `integrate-ultimate`, `adopt-ultimate-setup`. Check: one test that asserts the definition's tool names and the discovered skills.
- [x] #14 `workspaces` registers no `setupGit` action and its service has no `setupGit`. Check: one test in `extensions/workspaces/` that lists the registered actions and the service members.
- [x] #15 The guides state the shortened first run, where project trust and the switches live, and the first-input reading. Check: read `AGENTS.md`, `README.md`, `docs/settings.md` and the three extension READMEs for those three statements, and search them for `onboarding.start`, `walkthrough`, `Start here`, `setup card`, `setupGit`, the `setup` tool and the three skill names; a reference to preserved history is not a stale instruction.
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
# Shorten onboarding to Get ready

## Problem

First run does more than prepare the machine. Get ready's Continue starts @ultimate and submits an `onboarding.start` input; @ultimate then runs the five-beat `how-ultimate-works` tour and shows three setup cards one at a time: extensions, project and Git. Two more entry points reach the same flow: the Start here card above @ultimate's composer, and ⌘K **Walk me through Ultimate**. The status line adds **project setup** and **set up git** links, which ask @ultimate for help through a fourth action.

The stored history of this installation holds no `onboarding.start` entry, no `walkthrough.start` entry, no `onboarding.choice` entry and no `setup` tool call. First run also needs @ultimate's model to finish, so a machine without a login on that model cannot complete it at all.

## Outcome

First run ends at Get ready: a login, a model and the `firstRunDone` marker. Nothing is sent to @ultimate. Project trust, the extension switches and ⌘K Get ready… stay where they are, and @ultimate learns the project on the user's own first input instead of in a tour.

## Approach

The coding onboarding already sits in `coding-workflow` behind three points, so the core `onboarding` extension keeps its generic parts and drops every coding part with its points.

```mermaid
flowchart LR
  subgraph onboarding["onboarding (core)"]
    g["Get ready: login and model"]
    p["Extensions: project trust, switches"]
    r["status line: project setup"]
  end
  subgraph cw["coding-workflow"]
    t["tour, Start here, setup cards, help"]
  end
  r --> p
  g --> d["firstRunDone"]
  u["user's first input"] --> m["@ultimate reads the project, writes one memory"]
```

`onboarding` keeps Get ready, the Extensions panel with the project decision and the switches, the `status`, `firstRunDone`, `decide`, `setExtension`, `adoptProjectSetup`, `details` and `extensions` actions, the `onboarding: false` setting and the `onboarding.json` marker. It loses the `setup` tool and its renderer, the `choose` and `applyFirstRun` actions, `start`, `walkthrough`, `help` and `dismiss`, the `onboarding.starts` document and its dismissal, the `onboarding.workflow` API, the `onboarding.setup-workflow` and `onboarding.setup-card` web points, and the Start here card, the setup-card renderer and the first-run extension choices in the setup card.

The panel's **About this setup** expands in place, showing the chips and the README that the project card showed. The **project setup** reminder in the status line shows while the project is undecided and opens the Extensions panel, as it already does when onboarding is off.

`coding-workflow` loses its onboarding server and web facets, its `onboarding.start` and `walkthrough.start` entry renderers, the walkthrough command and the three onboarding skills. `workspaces` loses `setupGit`, which only the Git card called. @ultimate's definition loses `setup` from its tools and gains one paragraph: on the first input in a project, read `README.md`, `AGENTS.md` and the repository, write one `project-overview` memory, and offer `.ultimate/settings.json` only when the user wants it.

If ULT-95.10 Consolidate configuration into one Settings page has landed first, the Extensions section of the Settings page is the surface named here, and the same parts go from it.

## Scope

**Size:** one branch, two extensions and the persona; about 2500 lines removed, a few hundred added in docs and tests.

**Related tasks:**
- ULT-95.10 Consolidate configuration into one Settings page: it absorbs the Extensions panel this task edits. This task's dependency on it is recorded; both touch the panel and onboarding's web facet.

**Non-goals:**
- Do not change what Get ready asks, recommends or saves; do not change ⌘K **Get ready…** or `onboarding: false`.
- Do not change the project decision, `adoptProjectSetup`, `setExtension`, the switches or the extension details.
- Do not change how a branch runs without Git: the lander, the shared-folder note and the isolation reason stay.
- Do not migrate stored history. Old `onboarding.start`, `walkthrough.start` and `onboarding.choice` entries stay as records; no new entry kind is added.
- Do not change the project memory, `remember`, the memory review or @ultimate's other standing behavior.
- Do not add a replacement Git setup path.
- Do not change the parent repository's `docs/agent-core.md`, which describes the old split. This branch works in the `src` submodule; the parent checkout records that update after this lands.

**Files:**
- `extensions/onboarding/`: `server.ts`, `refs.ts`, `api.ts`, `points.tsx`, `ui.tsx`, `web.tsx`, `pages.tsx`, `parts.tsx`, `panel.tsx`, `setup-link.tsx`, `choices.tsx`, `onboarded.ts`, `README.md` and `test/`.
- `extensions/coding-workflow/`: `onboarding.ts`, `onboarding.tsx`, `web.tsx`, `server.ts`, `README.md`, `skills/how-ultimate-works/`, `skills/integrate-ultimate/`, `skills/adopt-ultimate-setup/` and `test/`.
- `extensions/workspaces/`: `api.ts`, `server.ts`, `README.md` and its `setupGit` test.
- `extensions/setup/server.ts`: the two impact lines that name the `integrate-ultimate` skill.
- `extensions/lineage/README.md`: the two lines that describe the first memories as written during onboarding.
- `extensions/supercoordinator/agents/ultimate.md`.
- `extensions/side-chat/server.ts` and `extensions/side-chat/README.md`: the `setup` tool leaves the tracked persistent actions and the guide.
- `extensions/README.md`: the coding workflow overview names the coding onboarding.
- `extensions/messages/README.md`: compact mode lists the setup cards.
- `.ultimate/README.md`: the line that offers the `adopt-ultimate-setup` tour.
- `AGENTS.md`, `README.md`.
- `docs/settings.md`, `docs/extensions/core-tier.md`, `docs/extensions/renderers.md`.
- `test/profile-prompt.test.ts`, and the test fixtures that seed an onboarding start.

## Decisions

1. The project reading moves to @ultimate's definition on the user's first input: read `README.md`, `AGENTS.md` and the repository, write one `project-overview` memory, offer `.ultimate/settings.json` only when the user wants it. [user]
2. `integrate-ultimate` and `adopt-ultimate-setup` go with the tour, and the @ultimate sentence that names `integrate-ultimate` goes. [user]

## Choices I made

- `workspaces.setupGit` goes with the Git card: the card was its only caller, and the epic removes an unused feature with its dependencies.
- The **project setup** reminder no longer has a dismiss: it shows while the project is undecided, and a stored dismissal no longer hides it. Start here owned the dismiss and `help` owned the @ultimate round trip.
- **About this setup** expands in place instead of a dialog: the panel already holds the decision, and the expansion shows the same chips and README as the card.
- Get ready's Continue opens @ultimate's conversation, empty, when a standing @ultimate exists, and otherwise leaves the view where it is. First-run completion does not depend on that switch.
- A stored `onboarding.choice` entry keeps its plain renderer; stored start and walkthrough entries render as ordinary records. No migration.
- The setup card's extension choices go: the Extensions surface is the only place to turn on a default-off extension, and the docs say so.
- `applyFirstRun` goes with those checkboxes: the retired `choose` action was its only caller.

**Files added with the user's approval (#176671, message 2018, answer 1a):** `extensions/side-chat/test/side-chat.test.ts` loses `setup` from the list of tools that lock a side chat's Discard button, because the `setup` tool is removed; `test/web/landing.test.ts` loses its test of `onboarded()`, the helper this task deletes. Both changes follow from the approved removal and add no behaviour.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-13 in #174980.

Rejected: pure removal with nothing reading the project at first contact, because a new project then starts with an empty memory and nothing learns the project. The user chose the definition paragraph instead.
Rejected: filing the first-input project reading as its own task, because the reading belongs to the same removal that takes the tour away.
Rejected: keeping `integrate-ultimate` and `adopt-ultimate-setup` with rewritten trigger text, because that leaves three onboarding skills in a fork that shortens onboarding.

## Refinement review

Two passes of the `refinement-review` subagent. Each finding, its result, and the reason:

- The first run had one check for two results: fixed. Criterion 1 now checks the unchanged dialog, criterion 2 the Continue result.
- A registry test cannot prove that Start here, the setup card and the command are gone: fixed. Criterion 10 reads both facets' contributions, and `applyFirstRun` joined the removed actions in criterion 3.
- Criterion 3 and 4 shared a test: fixed, `status` has its own test in criterion 4.
- `trust.test.ts` does not call the switch action: fixed. Criterion 5 also names the switch assertions in `onboarding.test.ts`.
- Those tests pass with the controls missing from the panel: fixed. Criterion 6 changes the decision and a switch in a preview and reads both after a reload.
- The reminder check missed the dismissed-record state: fixed. Criterion 7 covers four states.
- The old link already opens the panel when onboarding is off: fixed. Criterion 8 names onboarding and @ultimate active.
- A screenshot cannot prove that the click sent nothing: fixed. Criterion 9 also reads @ultimate's conversation.
- The choice renderer's owner was unclear: fixed. Criterion 11 renders through the onboarding facet's renderer; the core transcript draws the other stored entries, not our facets.
- The definition's instructions are not returned by the `definitions` action: fixed. Criterion 12 captures @ultimate's first prompt.
- A prompt check misses discovered skills, and `userActions` does not register an action: fixed. Criteria 13 and 14.
- The documentation search missed the `setup` tool and the skill names: fixed. Criterion 15.
- Which surface holds the project controls after ULT-95.10: no change. The Approach names the Settings page's Extensions section as the surface when that task landed first.
- Files outside the list keep stale instructions: fixed. `extensions/setup/server.ts`, `extensions/lineage/README.md`, `.ultimate/README.md`, `extensions/README.md`, `extensions/messages/README.md`, `extensions/side-chat/server.ts` and its README joined the Files list.
- What Continue opens without a standing @ultimate: no change. It leaves the view where it is and still records the run; it is a choice in the plan.
- The parent repository's `docs/agent-core.md`: no change. It is a non-goal; the parent checkout records it after this lands.

## Implementation, #176671

Every criterion, with the evidence it names:

1. Preview observation. A scratch server of this checkout (`node bin/ultimate.ts --port 4799` over a fresh `ULTIMATE_HOME`/`ULTIMATE_USER_HOME`), Chromium driven with `--disable-blink-features=AutomationControlled`, page reports `navigator.webdriver === false`. Get ready showed the title, "Two steps and Ultimate can start working in this folder.", the rows "Connect a model provider" (Manage) and "Choose a model" (gpt-6-astra, 272k context, Change), and Continue. No extension list, no other page. Screenshot `/tmp/playwright-cli/c176671-get-ready.png`.
2. Same preview, Continue clicked. `<home>/user/.ultimate/onboarding.json` holds `{"firstRunDone": true}`. Newest entry per conversation, read through `api.history(id, 1000000)` for ids 1..70 before and after: 1, 26 and 44 held none before and after; @ultimate's new conversation 56 holds none; the keeper conversation gained only the event records `event.subagents.started` (the standing conversation, created by opening it) and `event.ui.navigated` (the move). No conversation received a user or assistant entry, and nothing was submitted to @ultimate. Focus after Continue: `document.activeElement.id === "composer-input"` in conversation 56. The criterion's wording "no conversation gains an entry" holds for conversation entries; the keeper's event log does record the creation and the move, which opening the conversation cannot avoid.
3. `extensions/onboarding/test/onboarding.test.ts > registers no coding onboarding: no setup flow action and no setup tool`: `onboarding({}).tools` is `[]`, and `Object.keys(actions)` is the seven generic actions (adoptProjectSetup, decide, details, extensions, firstRunDone, setExtension, status).
4. `extensions/onboarding/test/onboarding.test.ts > shows an undecided project's setup...`: the status object equals `{ firstRun, off, project, adds }` and `Object.keys(status)` equals that list, so the first-run extension lists are gone.
5. `extensions/onboarding/test/trust.test.ts` (3 tests) and the switch assertions of `extensions/onboarding/test/web/onboarding.test.ts` pass with their assertions unchanged.
6. Preview. Extensions panel: the `sounds` switch went `aria-checked` false to true, then "This project's setup" was chosen. After a reload, the panel's own actions read `status.project.decision === true` and `extensions` reports `sounds.enabled === true`.
7. `extensions/onboarding/test/web/onboarding-statusline.test.ts`: an undecided project with `.ultimate/` shows "project setup" (rendered with an old dismissal record in the store); a decided project either way shows nothing; a project without `.ultimate/` shows nothing.
8. Preview, project undecided, onboarding and @ultimate active: clicking the status line's **project setup** opened the Extensions panel ("Changes apply" present) and @ultimate's conversation 56 stayed at 0 entries.
9. Preview: clicking **About this setup** expanded in place, showing the chips (coordinator, reviewer-architecture, reviewer-correctness, reviewer-simplicity, assess-outside-pr, measure-switch, preview-demo, trace-origin) and, behind **What's in it**, the project's `.ultimate/README.md` text ("This is Ultimate's own repository..." and "Ultimate plans, delegates, checks its"); conversation 56 stayed at 0 entries. Screenshot `/tmp/playwright-cli/c176671-about-desktop.png` at 1280x720, sent to the user for approval in this branch.
10. `extensions/coding-workflow/test/web/onboarding-removed.test.ts`: the coding workflow facet has no composer, no commands, no entries, no status-line item and provides neither `onboarding.setup-workflow` nor `onboarding.setup-card`; the onboarding facet registers no tool renderer.
11. `extensions/onboarding/test/web/setup-choice.test.ts`: a stored `onboarding.choice` entry rendered through the facet's registered renderer shows "Setup choice", the card and its summary, and no `<button`.
12. `extensions/onboarding/test/onboarding-flow.test.ts > reads the project on the first input, writes one memory, and starts no setup flow`: the system prompt captured on @ultimate's first input contains the definition paragraph ("On the first input in a project, read its `README.md`, its `AGENTS.md` when it has one, and its repository layout, then write one `project-overview` memory...") and `project-overview`, and not `onboarding.choice`. The scripted model read README.md and AGENTS.md, wrote one memory (keys equal `['project-overview']`), and the keeper stayed empty.
13. `test/profile-prompt.test.ts > gives the standing agent no setup tool and the host no coding onboarding skills`: the `ultimate` definition's tools exclude `setup`, and the discovered skills exclude how-ultimate-works, integrate-ultimate and adopt-ultimate-setup while keeping maintain-ultimate and ui-preview-round.
14. `extensions/workspaces/test/registry.test.ts`: `Object.keys(actions)` has no `setupGit`, and the service `workspaceExtension` registers has no `setupGit` member while holding create, discard, doc, get, git, land, registerGate, release and submitting.
15. Read `AGENTS.md`, `README.md`, `docs/settings.md`, `docs/extensions/core-tier.md`, `docs/extensions/renderers.md`, `extensions/onboarding/README.md`, `extensions/coding-workflow/README.md` and `extensions/workspaces/README.md`: each states the shortened first run, where project trust and the switches live, and the first-input reading. A repository search for `onboarding.start`, `walkthrough`, `Start here`, `setup card`, `setupGit`, `onboarding.workflow`, `onboarding.setup-workflow`, `onboarding.setup-card`, `onboarding.starts`, the `setup` tool and the three skill names leaves only preserved-history mentions and tests that assert the removal.

Checks: `pnpm check` passes (format, lint, types, `node scripts/deps.ts` with `onboarding* -> models secrets subagents` and no cycles, `node scripts/pi-upstream.ts`). `pnpm test extensions/onboarding/` 17 passed, `extensions/workspaces/ extensions/coding-workflow/` 59 passed, `extensions/side-chat/` 25 passed, `test/profile-prompt.test.ts` 12 passed, `test/ultimate.test.ts` 17 passed alone (38s). The full `pnpm test` run has one failure: `test/ultimate.test.ts > refreshes primary instructions without resetting a chosen model or tool subset` hits its 30s limit while the whole suite runs in parallel (load average 12.5 on 8 cores, the suite takes 284s here); the same test passes in its own file run. It is unchanged by this task.

## Drift from the approved plan

- `setup-link.tsx` is deleted: the reminder is now a button in `web.tsx`, because it only opens the panel. `choices.tsx` keeps only `switchScope` (its `extensionOptions` and `offered` went with the first-run checkboxes). The chips moved from `pages.tsx` into `panel.tsx` as `ProjectContents`, since About this setup is their only user.
- `onboarding/api.ts` is the core-tier marker alone, and `onboarding/ui.tsx` exports only `ExtensionDetails` (`mcp` uses it). `onboarded.ts` is deleted, so `test/web/landing.test.ts` lost its `onboarded` test: a file outside the plan's list, which only tested the removed helper.
- `ChoiceEntry` (the `onboarding.choice` entry definition) is deleted: nothing writes one any more, and the kind stays a string in the facet's renderer.
- Continue opens @ultimate through the coordinator's open action, which creates the standing conversation when the machine has none yet. On a fresh machine the conversation does not exist before a click, so criterion 2's "opens @ultimate's conversation" needed that creation. Without a standing coordinator the view stays where it is, as the plan says, and the run is recorded either way.
- Tests outside the plan's file list that changed for the same removal: `extensions/side-chat/test/side-chat.test.ts` (its tracked-tool list drops `setup`), `test/web/landing.test.ts` (above), plus three new fast tests for criteria 3, 4, 7, 10, 11 and 14.
- `extensions/coding-workflow/test/web/onboarding-removed.test.ts` mocks `@/sdk`, `@/sdk/client` and `@/sdk/reads`, because the real client reads `location` outside a browser.

Mutation, commit 8970e2ead: `pnpm test:mutation --mutate extensions/onboarding/server.ts --testFiles extensions/onboarding/test/onboarding.test.ts`, incremental on, 4m46s: 177 killed, 71 survived, 4 no coverage, 0 timeout, 0 error, score 70.24%. Every survivor sits in code this branch kept unchanged (agent and skill discovery in `adds()`, `declared()`, the extension README sentence and the message string literals of `extensions()` and `details()`). Five survivors are reported on the changed `userActions` line with `coveredBy: []` although all nine tests ran; setting `userActions` to `[]` by hand fails the test that asserts it, so the runner records no coverage for that module-level constant. Nothing else in the branch changes a source file outside markdown.

The landing audit of submission 176671-8970e2e-mxlqsmd6 (audit #179355) blocked on those two files. The user approved adding both to the Files list (#176671, message 2018, answer 1a), and the plan records them.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-13T11:13:19Z

---

Landing audit #179355 checked 8970e2e: blocked.
- Criterion 1: met. Task notes: a preview on the branch's own scratch server (port 4799, fresh home, navigator.webdriver false) showed the two steps, Continue and no extension list, with screenshot /tmp/playwright-cli/c176671-get-ready.png.
- Criterion 2: met. Same preview: ~/.ultimate/onboarding.json held {"firstRunDone": true}, no conversation gained a message entry before and after (the keeper gained only the event records of creating and opening @ultimate, which the criterion's own opening cannot avoid), and focus was on #composer-input in conversation 56.
- Criterion 3: met. extensions/onboarding/test/onboarding.test.ts > 'registers no coding onboarding' asserts an empty tool list and exactly the seven generic action names, so start, walkthrough, help, dismiss, choose and applyFirstRun are absent.
- Criterion 4: met. extensions/onboarding/test/onboarding.test.ts > 'shows an undecided project's setup' asserts the status object and Object.keys(status) equal firstRun, off, project, adds.
- Criterion 5: met. extensions/onboarding/test/trust.test.ts is unchanged in the branch and passes; the switchScope assertions in extensions/onboarding/test/web/onboarding.test.ts are unchanged, and the decide and setExtension assertions stay in both onboarding test files.
- Criterion 6: met. Task notes: the sounds switch went false to true and 'This project's setup' was chosen; after a reload status.project.decision was true and extensions reported sounds.enabled true.
- Criterion 7: met. extensions/onboarding/test/web/onboarding-statusline.test.ts renders the four states: undecided with .ultimate/ and a stored dismissal shows 'project setup'; decided true or false shows nothing; no .ultimate/ shows nothing.
- Criterion 8: met. Task notes: with onboarding and @ultimate active and the project undecided, clicking project setup opened the Extensions panel ('Changes apply' present) and @ultimate's conversation 56 stayed at 0 entries.
- Criterion 9: met. Task notes record the known chips and README text expanding in place with 0 new entries in conversation 56, and the user approved the 1280x720 screenshot in conversation #176671 ('1a. Approve as shown', message 2016).
- Criterion 10: met. extensions/coding-workflow/test/web/onboarding-removed.test.ts reads both facets: the coding workflow has no composer, no commands, no entries, no statusline.right and provides neither onboarding.setup-workflow nor onboarding.setup-card; the onboarding facet's tools are empty.
- Criterion 11: met. extensions/onboarding/test/web/setup-choice.test.ts renders a stored onboarding.choice entry through facet.entries['onboarding.choice'] and asserts 'Setup choice', the card and the summary, and no <button.
- Criterion 12: met. extensions/onboarding/test/onboarding-flow.test.ts captures prompts[0] on the first input and asserts the reading paragraph ('README.md', 'AGENTS.md', repository layout) and 'project-overview', and that no onboarding.choice reaches it; the scripted model read both files and wrote one memory.
- Criterion 13: met. test/profile-prompt.test.ts > 'gives the standing agent no setup tool and the host no coding onboarding skills' asserts the ultimate definition's tools exclude setup and the discovered skills exclude how-ultimate-works, integrate-ultimate and adopt-ultimate-setup while keeping maintain-ultimate and ui-preview-round.
- Criterion 14: met. extensions/workspaces/test/registry.test.ts asserts Object.keys(actions) has no setupGit and the registered workspace service has no setupGit member.
- Criterion 15: met. AGENTS.md, README.md, docs/settings.md and the onboarding, coding-workflow and workspaces READMEs state the shortened first run, where project trust and the switches live, and the first-input reading. A repository search for onboarding.start, walkthrough, Start here, setup card, setupGit, the setup points and the three skill names finds only tests that assert the removal, one code comment, one README line on preserved history, and the ledger.
- extensions/side-chat/test/side-chat.test.ts: extra file. The Files list names only extensions/side-chat/server.ts and extensions/side-chat/README.md for this extension, and no source shows the user approved this test change.
- test/web/landing.test.ts: extra file. The Files list names test/profile-prompt.test.ts and the fixtures that seed an onboarding start; this file tested onboarded(), and no source shows the user approved adding it.

---

author: landing-audit
created: 2026-12-13T11:17:32Z

---

Landing audit #179529 checked 8970e2e: technical error, no verdict.

---

author: landing-audit
created: 2026-12-13T11:19:48Z

---

Landing audit #179650 checked 8970e2e: passed.
- Criterion 1: met. Audit #179355 checked commit 8970e2e, which is this tip, with no commit since it. Its preview record shows the two steps and Continue with no extension list on a scratch server whose page reports navigator.webdriver false, with a screenshot.
- Criterion 2: met. Audit #179355, same commit: the preview read ~/.ultimate/onboarding.json as {"firstRunDone": true}, compared each conversation's newest entry before and after Continue with no message entry gained, and found focus on #composer-input in conversation 56.
- Criterion 3: met. Audit #179355, same commit: extensions/onboarding/test/onboarding.test.ts > 'registers no coding onboarding' asserts an empty tools list and exactly the seven generic action names.
- Criterion 4: met. Audit #179355, same commit: the status test asserts the object and Object.keys(status) equal firstRun, off, project and adds. I re-read it at this tip and it still holds.
- Criterion 5: met. Audit #179355, same commit: extensions/onboarding/test/trust.test.ts does not appear in the changed files and its three tests pass, and the switchScope assertions in extensions/onboarding/test/web/onboarding.test.ts are unchanged.
- Criterion 6: met. Audit #179355, same commit: the preview flipped the sounds switch and chose the project decision, and after a reload the panel read status.project.decision true and sounds.enabled true.
- Criterion 7: met. Audit #179355, same commit: extensions/onboarding/test/web/onboarding-statusline.test.ts renders the four states, undecided with a stored dismissal shows project setup, decided either way and no .ultimate/ show nothing.
- Criterion 8: met. Audit #179355, same commit: with onboarding and @ultimate active, clicking the project setup reminder opened the Extensions panel and conversation 56 stayed at 0 entries.
- Criterion 9: met. Audit #179355, same commit: the chips and the known README text expanded in place with 0 entries in conversation 56, and the user approved the 1280x720 screenshot in #176671, which I confirmed as entry 179339 ('1a. Approve as shown' to message 2016).
- Criterion 10: met. Audit #179355, same commit: extensions/coding-workflow/test/web/onboarding-removed.test.ts reads both facets and finds no composer, commands, entries or status-line item, neither setup web point, and an empty onboarding tool renderer list.
- Criterion 11: met. Audit #179355, same commit: extensions/onboarding/test/web/setup-choice.test.ts renders a stored onboarding.choice entry through the facet's registered renderer and asserts the summary and no button.
- Criterion 12: met. Audit #179355, same commit: extensions/onboarding/test/onboarding-flow.test.ts captures the prompt of @ultimate's first input and asserts the README.md, AGENTS.md and project-overview paragraph. The definition file it reads is unchanged since that audit.
- Criterion 13: met. Audit #179355, same commit: test/profile-prompt.test.ts asserts the ultimate definition's tools exclude setup and the discovered skills exclude the three onboarding skills while keeping maintain-ultimate and ui-preview-round.
- Criterion 14: met. Audit #179355, same commit: extensions/workspaces/test/registry.test.ts asserts no setupGit action and no setupGit member on the registered service. I re-read it at this tip and it still holds.
- Criterion 15: met. Audit #179355, same commit: AGENTS.md, README.md, docs/settings.md and the three extension READMEs state the shortened first run, the home of project trust and the switches, and the first-input reading, and the search finds only preserved-history mentions and removal tests. Those documents are unchanged since that audit.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 7a9234a1e0a6fd90749d3bd96581b643ecec9cdd on ulti-agent-main (#24069), 2 commits.

- Override for backlog.audit: User approved adding the two extra test files in conversation 176671 message 2018 answer 1a. The plan and the notes of ULT-95.7 record that approval. The side-chat test drops the name of the removed setup tool from its tracked-tool list, and the landing test drops its one test of the deleted onboarded helper. Neither adds behaviour.

First run is now Get ready alone: its two steps and Continue. Continue saves the model, writes firstRunDone, and opens @ultimate's empty conversation with focus in its composer without sending it anything. The coding tour, Start here, the setup cards, the walkthrough command, the setup tool, the choose and applyFirstRun actions and workspaces' setupGit are gone, and @ultimate now reads README.md, AGENTS.md and the layout into one project-overview memory on the user's first input. Preview observations on the branch's own scratch server recorded the two steps, the first-run marker, a quiet @ultimate conversation, the panel decision and switch persisting after a reload, and the approved About this setup screenshot. Fifteen fast tests and one repository search cover the removals, the docs and the new definition paragraph. Audit #179355 blocked on two test files outside the Files list; the plan now records the user's approval of both, and this audit passes with no extra files. Two limits remain: one unrelated test times out in the full fast suite under parallel load, and the mutation run keeps 71 survivors in unchanged code. No landing or push has happened.
<!-- SECTION:FINAL_SUMMARY:END -->
