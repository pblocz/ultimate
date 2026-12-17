---
id: ULT-143
title: Read a user setting that the project overrides through one shared helper
status: To refine
assignee: []
created_date: '2026-12-17T00:34:05Z'
updated_date: '2026-12-17T01:35:51Z'
labels:
  - settings
  - refactor
dependencies: []
type: enhancement
ordinal: 176000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Do we have a standard way to define settings for the user and the project? I think we have done this pattern of a setting for the global user gets overridden by the project setting, but I think this has been more case by case rather than standardized. I think we have just copied the button in lots of places. Is this right?"

What exists today: `lib/settings.ts` only holds `userSettingsPath`, `readSettings` and `updateSettings`. There is no helper for a key in both layers and no list of keys, apart from `docs/settings.md`. `host.projectSettings()` returns an empty object until the project is trusted. There is no `host.userSettings()`.

Seven places read one key from the project layer, then from the user layer: `commitTrailers` (`lib/commit-trailers.ts`), `summaryModel` (`extensions/conversations/summary-model.ts`), `fastModels` (`extensions/fast/server.ts`), `defaultDestination` (`extensions/subagents/destinations.ts`), `diagrams.mermaid` (`extensions/diagrams/server.ts`), `sidebar.recentConversations` (`extensions/sidebar/server.ts`) and `instance.model` (`extensions/instance/server.ts`). Three other keys merge layers with their own rules: `modelFamilies`, `mcpServers` and `extensions.enable`/`extensions.disable`.

The copies behave differently: a bad value either counts as unset in its layer or uses the default, or throws. The notice is kept once in different ways. Some read on every call, and others set `reloadOnSettings = true`. On the UI side, only the Extensions panel writes the project settings file, with its own "this project / everywhere" switch, and the agent definition editor has a copy of the same switch (`Segmented`).

The direction the user agreed to: one shared helper in `lib/settings.ts` reads a key from the project layer and then from the user layer, returns the value and its source, and reports one notice. Each extension keeps its own parse function. The "do not fall back to the user value" behavior stays an option, because `defaultDestination` must not route to a different recipient. Record the rule in `docs/settings.md` and `docs/architecture/patterns.md`.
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
Refinement in progress, #267857. User decision on the bad-value rule: when the project layer sets a key and the owner's parse function rejects the value (wrong type or unknown content), the value counts as unset in its layer, one notice reports it, and the user layer applies. `defaultDestination` opts out and returns no destination. `instance.model` opts out and keeps its current error. This changes `diagrams.mermaid`, `sidebar.recentConversations`, `fastModels` and `summaryModel` to use a valid user value; with no user value they use their default (for `summaryModel`, the families model instead of turning summaries off). Each extension keeps its own parse function. Rejected: stop at the layer that sets the key (changes `commitTrailers` to the default); keep each key as today (two policies remain).

Refinement in progress, #267857. User decision on the UI copies: leave the two UI scope switches and the two `Segmented` controls out of this task. The task stays on the server-side settings helper and the docs; no follow-up task was requested.

Refinement in progress, #267857. Refinement review finding, evidence gap (minor), fixed by draft fix. Criteria 11, 12 and 13 asked for new regression tests though the behavior tests already exist (`commitTrailers`, `defaultDestination`, `instance.model`). Reworded them to check that the existing fast test assertions pass on the base revision and after the change. Criterion 9 mixed the already passing valid-project case with the new failing case; it now checks only the new case (rejected project value, user value applies, `project: false`, `set` writes the user's list) and names the existing test for the passing case. Refinement review finding, gap (minor), fixed by draft fix. Criterion 10 now covers a rejected `summaryModel` in either layer, since an invalid user value also changes behavior from summaries off to the default model.

Refinement in progress, #267857. Refinement review finding, gap (answered by `docs/extensions/server.md`), fixed by draft fix. `host.resource` is reload-stable and lives until server shutdown, so the notice rule is "once per process", not "once per facet load". Corrected in the draft and in Choices. Refinement review minor points settled as Choices: the helper takes a way to find the key in a layer because three keys are nested (`diagrams.mermaid`, `sidebar.recentConversations`, `instance.model`); a parse function can return a valid empty value (`instance.model: null`), which the helper keeps apart from a rejected value (`defaultDestination: null` is rejected). Refinement review "too much" findings fixed by draft fix: removed the list of host fields, the host resource and the module-level `Set` removal detail from Approach and Choices, and removed Decision 6 because it repeated the non-goal on the UI copies.

Refinement in progress, #267857. Refinement review finding, gap, user decision: keep the setup check's `Summary model` warning row for a rejected `summaryModel`. `SummaryModelStatus` keeps the rejected value and its layer in addition to the effective value and source, and the setup check warns with the invalid value, its layer and the model that runs. The user also confirmed: the shared helper is the default pattern; a key that needs another behavior or only a subset can opt out and do something else, as `defaultDestination` and `instance.model` do.

Refinement in progress, #267857. Refinement review documentation gap, user decision: the helper in `lib/settings.ts` keeps the reported-message set in `host.resource`, and the rule that `lib/` holds stateless helpers changes in `docs/architecture/patterns.md` and `docs/architecture/core-and-extensions.md` (Where helpers belong) to say a `lib/` helper keeps process state in the host resource. The two docs join the Files list with the docs criterion.

Refinement in progress, #267857. Final criteria and documentation check on the revised draft. Criteria 6 to 11 use fast tests in each extension (no e2e, no full server start); criteria 12 to 14 use the existing fast tests for behavior that stays the same; criterion 15 is the removal grep; criteria 16 and 17 are the docs observation and the standard review record. Criterion 10 now names one fast test per summaryModel case, and criteria 13 and 14 note that the test host may need a stub for the helper's signature, with the assertions unchanged. Documentation check: the lasting decisions are the layered read rule (`docs/settings.md`), the pattern and the opt-out reason (`docs/architecture/patterns.md`), and the rule that a `lib/` helper keeps process state in the host resource (`docs/architecture/patterns.md` and `docs/architecture/core-and-extensions.md`). All three documents are in the Files list with criterion 16, because only the implementation makes their text true. No lasting decision needs a separate document.

Refinement in progress, #267857. User clarification on the docs before approval: the docs state the layered read through the helper as the default way to implement a setting that the project overrides, say another pattern is allowed when a key needs it, and list the other settings patterns in use today. Draft fix: `docs/settings.md` gets a section with the default and the list: merge by a rule (`extensions.enable` and `extensions.disable` with `packages`, `mcpServers`, `modelFamilies`); one-layer keys (user only: `onboarding`, `watchdog`, `cloud`, `telegram.allow`, `tailscale.allow`; project only: `app`, `backlog`, `isolates`, `lander`, `folders`, `trackedRepos`); settings in other files (Pi's `compaction` settings, `model-families.json`). `docs/architecture/patterns.md` adds the pattern entry with when to use and when not. Decision 2 now names the default and the list; the docs criterion splits into criterion 16 for `docs/settings.md` and criterion 17 for `docs/architecture/patterns.md` and the `lib/` helper rule. The review criterion becomes criterion 18.

Refinement in progress, #267857. Draft fix recorded for the user clarification: the Files line for `docs/settings.md` now names the list of the other settings patterns, and the merge non-goal names `packages` with `extensions.enable`/`extensions.disable`.
<!-- SECTION:NOTES:END -->
