---
id: ULT-143
title: Read a user setting that the project overrides through one shared helper
status: Done
assignee: []
created_date: '2026-12-17T00:34:05Z'
updated_date: '2026-12-17T03:05:16Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A key that both layers set takes the project value over the user value, with source `project`. Check: one fast test in `test/` calls the shared helper with a valid project value and a valid user value; the result is the project value with source `project` and no notice.
- [x] #2 A rejected project value counts as unset in its layer: the user value applies and one notice names the project layer. Check: one fast test in `test/` calls the helper with a project value the parse function rejects and a valid user value; the result is the user value with source `user`, and one notice names the project layer and the bad value.
- [x] #3 With the opt-out option, a rejected project value stops at that layer and the user value does not apply. Check: one fast test in `test/` calls the helper with the opt-out, a rejected project value and a valid user value; the result names the project layer and holds no valid value.
- [x] #4 The same rejected value reports one notice, and a different rejected value reports a new notice. Check: one fast test in `test/` reads the same bad value twice and a second bad value once; the notices are the first message once, then the second message once.
- [x] #5 A rejected user value with no valid project value leaves the key without a value and reports one notice naming the user layer. Check: one fast test in `test/` calls the helper with no project value and a user value the parse function rejects; the result holds no value and one notice names the user layer.
- [x] #6 `diagrams.mermaid`: a rejected project value is ignored in its layer and a valid user value applies. Check: one fast test in `extensions/diagrams/` with project `"svg"` and user `"text"` returns `"text"` and one notice names the project layer.
- [x] #7 `sidebar.recentConversations`: a rejected project value is ignored in its layer and a valid user value applies. Check: one fast test in `extensions/sidebar/` with project `-2` and user `3` returns `3` and one notice names the project layer.
- [x] #8 `fastModels`: a rejected project value is ignored in its layer and a valid user list applies. Check: one fast test in `extensions/fast/` with a project list that names another provider and a valid user list returns the user's models and one notice names the project layer.
- [x] #9 The `fast` status reports the project as the source only while the project value applies, and `set` writes the user's list when the user value applies. Check: one fast test in `extensions/fast/`: a rejected project value with a valid user value gives `project: false`, and `set` writes the user's list. The valid project case stays covered by the existing test.
- [x] #10 `summaryModel`: a rejected value in either layer is ignored in its layer; a valid value from the other layer or the default summary model applies, instead of summaries off, with one notice naming the rejected layer. Check: fast tests in `extensions/conversations/` over the three cases: a rejected project value with a user value gives the user's model; a rejected project value with no user value gives the default family model; a rejected user value with no project value gives the default family model. Each reports one notice naming the rejected layer.
- [x] #11 `summaryModelStatus` keeps the rejected value and its layer with the effective model, and the setup check shows the `Summary model` warning row: the summary names the rejected value and its layer, and the impact names the model that runs. Check: one fast test in `extensions/setup/`: a rejected project `summaryModel` with a usable model gives a `Summary model` warning whose summary names the rejected value and the project layer, and whose impact names the model that runs.
- [x] #12 `commitTrailers` keeps its fallback: a rejected project value falls through to the user value with one notice, and with no valid value the trailer is on. Check: the existing fast test assertions for these results pass on the base revision and after the change.
- [x] #13 `defaultDestination` keeps its opt-out: a rejected project value reports one notice and returns no destination, even when the user sets a valid one. Check: the existing fast test assertions for these results pass on the base revision and after the change, with any host stub the helper's signature needs.
- [x] #14 `instance.model` keeps its opt-out: a rejected project value throws `Invalid instance.model`, and the user value does not apply. Check: the existing fast test assertion for this result passes on the base revision and after the change, with any host stub the helper's signature needs.
- [x] #15 Each of the seven keys reads through the one helper; no reader reads the user settings file for its own key. Check: `grep -n "readSettings(" lib/commit-trailers.ts extensions/conversations/summary-model.ts extensions/fast/server.ts extensions/subagents/destinations.ts extensions/diagrams/server.ts extensions/sidebar/server.ts extensions/instance/server.ts` prints nothing.
- [x] #16 `docs/settings.md` states the layered read as the default way to implement a project override, allows another pattern, and lists the other settings patterns in use today. Check: read the new section; it states the default and the opt-out, says another pattern is allowed, and lists the other patterns with an example of each: merge by a rule (`extensions.enable` and `extensions.disable` with `packages`, `mcpServers`, `modelFamilies`), one-layer keys (user only and project only), and settings in other files (Pi's `compaction` settings, `model-families.json`).
- [x] #17 `docs/architecture/patterns.md` names the pattern, and `patterns.md` and `docs/architecture/core-and-extensions.md` state the updated `lib/` helper rule. Check: read the pattern entry (when to use it, when not to use it, the example and the reason for the opt-out) and the rule in both docs: a `lib/` helper keeps process state in the host resource.
- [x] #18 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Seven places read one setting that both the user's settings file and the trusted project's settings file can set. Each place copies the same read: it reads the project layer, then the user layer, and keeps its own record of reported notices. The copies do not share one rule for a value that the key's owner rejects.

**Why:** "Do we have a standard way to define settings for the user and the project? I think we have done this pattern of a setting for the global user gets overridden by the project setting, but I think this has been more case by case rather than standardized. I think we have just copied the button in lots of places. Is this right?" Success: one helper in `lib/settings.ts` reads a key from both layers, reports one notice, and the rule is written in the docs.

### Outcome

One helper in `lib/settings.ts` reads a key that the user and the trusted project can both set. It is the default pattern: the project value applies over the user value, a rejected value is ignored in its layer with one notice, and the user value applies. A key that needs another behavior can opt out.

### Approach

The change adds a general helper to `lib/settings.ts`. The helper takes the host, the key, a parse function from the extension that owns the key, and an option that stops at the layer that sets the key instead of falling back. It reads the project layer, then the user layer. Each extension keeps its parse function; it rejects a wrong type and a value of the right type with unknown content, for example `diagrams.mermaid: "svg"` or `summaryModel: "not a model"`.

When a layer sets the key, the helper calls the parse function. A rejected value counts as unset in its layer and reports one notice that names the layer, the key, the value and what the key expects. The standard result goes on to the user layer, and the caller uses its own default when neither layer has a valid value. With the opt-out option, the layer that sets the key decides: the result names that layer, the user layer does not apply, and the caller applies its own outcome.

The helper keeps the set of messages it reported in the host's resource, so it reports each distinct message once while the server runs. A different rejected value reports a new notice. `docs/architecture/patterns.md` and `docs/architecture/core-and-extensions.md` change their rule on `lib/` helpers to match: a general helper keeps process state in the host resource.

The seven keys:

- `commitTrailers`, `diagrams.mermaid`, `sidebar.recentConversations` and `fastModels` use the standard fallback to the user layer and keep their current defaults.
- `summaryModel` uses the standard fallback. Its parse moves to the read, and a rejected value no longer turns summaries off: with no valid user value the default summary model (the families model) applies. `SummaryModelStatus` keeps the rejected value and its layer in addition to the effective value and source, so the setup check still warns.
- `defaultDestination` uses the opt-out: a rejected value reports one notice and returns no destination, so work never routes to another recipient.
- `instance.model` uses the opt-out: a rejected value throws its current `Invalid instance.model` error, and the user value does not apply.

The `fast` status reports `project: true` only while the project value applies, and its `set` action refuses only then. The setup check keeps its `Summary model` warning row for a rejected value: it names the rejected value, its layer and the model that runs instead.

`docs/settings.md` adds a section on the settings layers. It states the shared helper as the default way to implement a setting that the user sets and a project overrides, says that a key that needs another behavior can use another pattern, and lists the settings patterns in use today: keys that merge the layers by a rule (`extensions.enable` and `extensions.disable` with `packages`, `mcpServers`, `modelFamilies`), keys that only one layer reads (user only: `onboarding`, `watchdog`, `cloud`, `telegram.allow` and `tailscale.allow`; project only: `app`, `backlog`, `isolates`, `lander`, `folders` and `trackedRepos`), and settings that other files hold (Pi's `compaction` settings in `~/.pi/agent/settings.json` and `<project>/.pi/settings.json`, and `~/.ultimate/model-families.json` for `modelFamilies`). `docs/architecture/patterns.md` adds the pattern with when to use it, when not to use it, the example, the reason for the opt-out and the updated `lib/` helper rule.

### Scope

**Size:** one branch: one helper, seven readers, the summary status and setup row, and the docs.

**Non-goals:**
- Do not change keys that merge layers by their own rules: `modelFamilies`, `mcpServers`, `extensions.enable` and `extensions.disable` (with `packages`).
- Do not change keys that only one layer reads, such as `onboarding`, `watchdog`, `telegram`, `cloud`, `app`, `backlog`, `isolates`, `lander` and `folders`.
- Do not add a settings schema or a central list of keys.
- Do not share the two UI scope switches or the two `Segmented` controls.

**Files:**
- `lib/settings.ts`: the shared helper for a key that both layers set.
- `lib/commit-trailers.ts`: `commitTrailers` reads through the helper.
- `extensions/diagrams/server.ts`: `diagrams.mermaid` reads through the helper.
- `extensions/sidebar/server.ts`: `sidebar.recentConversations` reads through the helper.
- `extensions/fast/server.ts`: `fastModels` reads through the helper.
- `extensions/conversations/summary-model.ts`: `summaryModel` reads through the helper; the status keeps the rejected value and its layer.
- `extensions/setup/server.ts`: the `Summary model` warning row for a rejected value.
- `extensions/subagents/destinations.ts`: `defaultDestination` reads through the helper with the opt-out.
- `extensions/instance/server.ts`: `instance.model` reads through the helper with the opt-out.
- `docs/settings.md`: the layered read rule as the default, and the list of the other settings patterns in use today.
- `docs/architecture/patterns.md`: the pattern, the reason for the opt-out, and the updated helper rule.
- `docs/architecture/core-and-extensions.md`: the updated helper rule (Where helpers belong).

### Decisions

1. A value that the owner's parse rejects counts as unset in its layer: one notice reports it, and the user layer applies. [user]
2. The shared helper is the default way to implement a setting that the user sets and a project overrides. A key that needs another behavior, or only a part of the pattern, can use another pattern or opt out, as `defaultDestination` and `instance.model` do. The docs list the other settings patterns in use today. [user]
3. `defaultDestination` does not fall back to the user value: a rejected value reports one notice and returns no destination. [user]
4. `instance.model` does not fall back and keeps its current `Invalid instance.model` error. [user]
5. `diagrams.mermaid`, `sidebar.recentConversations`, `fastModels` and `summaryModel` change to let a valid user value apply; with no valid user value they use their default. [user]
6. Each extension keeps its own parse function; there is no settings schema and no central list of keys. [user]
7. The setup check keeps its `Summary model` warning row for a rejected `summaryModel`: the row names the rejected value, its layer and the model that runs instead. [user]
8. The helper keeps the set of reported messages in `host.resource`, and the rule on `lib/` helpers in `patterns.md` and `core-and-extensions.md` changes to allow that. [user]

### Choices I made

- When neither layer has a valid value, each key uses its current default. For `summaryModel`, the families model applies instead of summaries off.
- The same rejected value is reported once while the server runs, and a different rejected value reports a new notice. A settings reload does not report the same message again.
- A notice names the layer, the key, the bad value and what the key expects, and says the layer's value is ignored. Each parse function supplies the expected-value text.
- The helper takes a way to find the key in a layer, because three keys are nested: `diagrams.mermaid`, `sidebar.recentConversations` and `instance.model`.
- A parse function can return a valid empty value (`instance.model: null`), which the helper keeps apart from a rejected value (`defaultDestination: null` is rejected).
- `fastModels` reports `project: true` only while the project value applies, and its `set` action refuses only then.
- `instance.model` reports no notice; its thrown error is the report.
- `summaryModel`'s parse moves to the read, so its status action returns the effective value and source and the read reports the notice.
- When the rejected value leaves no usable model (the effective model is also unavailable), the setup row uses the existing unavailable wording.
<!-- SECTION:PLAN:END -->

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

Approved by the user on 2026-12-17 in #267857.

Rejected: stop at the project layer: a rejected project value would use the default, and `commitTrailers` would change from the user value to `true`.
Rejected: keep each key's current bad-value behavior: two policies would stay and `commitTrailers` would be the only key that falls back.
Rejected: add a settings schema or a central key list: each extension keeps its own parse function.
Rejected: remove the setup check warning row for a rejected `summaryModel`: the user keeps the `Summary model` warning row.
Rejected: keep the helper stateless and pass the reported-message set from each caller: the helper keeps the set in `host.resource` and the two architecture docs change their `lib/` helper rule.
Rejected: share the two UI scope switches or the two `Segmented` controls in this task, or open a follow-up task: the UI copies stay out of scope.

Refinement review report (shown with the approved draft):
- Evidence gap (minor), fixed: criteria 12 to 14 check the existing fast test assertions on the base revision and after the change instead of asking for new regression tests; criterion 9 checks only the new rejected-project case, because the valid-project case already passes.
- Documentation gap (user): the rule that `lib/` holds stateless helpers. Decision: keep the reported-message set in `host.resource` and change the rule in `docs/architecture/patterns.md` and `docs/architecture/core-and-extensions.md`. Result: both docs in Files, criterion 17.
- Gap (user): the setup check's invalid `summaryModel` row. Decision: keep the warning row. Result: Approach, `extensions/setup/server.ts` in Files, Decision 7, criterion 11.
- Gap (answered by `docs/extensions/server.md`), fixed: a reported message is reported once while the server runs, not once per facet load. Result: Choices and criterion 4.
- Minor gaps settled as Choices: the helper finds a nested key (`diagrams.mermaid`, `sidebar.recentConversations`, `instance.model`); a valid empty value (`instance.model: null`) stays apart from a rejected value.
- Too much, removed: the host field list, the module-level `Set` detail and the duplicate decision on the UI non-goal.
- Final check, fixed: criterion 10 covers a rejected user `summaryModel` too, because an invalid user value now uses the default family model instead of turning summaries off.
- User clarification, applied: `docs/settings.md` states the layered read as the default, open to another pattern, and lists the other settings patterns in use today. Result: criteria 16 and 17.
- Documentation check: the lasting decisions are in `docs/settings.md`, `docs/architecture/patterns.md` and `docs/architecture/core-and-extensions.md`; all three are in Files with criteria 16 and 17 because only the implementation makes their text true.

Implementation on ultimate/2d418b-271987, commit 1497f6b59 (no drift from the Files list; test files added or updated with the code).

Evidence by criterion:
1-5, helper: `test/layered-setting.test.ts` (8 tests) covers project over user with no notice, rejected project falls to user with one notice naming layer and value, stopAtRejected holds no value and names project, same vs different rejected value notices, rejected user leaves no value, project-only rejected names project, quiet reports no notice, and a valid null stays separate from a rejected value. Failing run before implementation: 15 failed / 52 passed in the affected suite; final run: 74 passed / 9 files.
6, diagrams: `extensions/diagrams/test/diagrams.test.ts` project `"svg"` with user `"text"` returns `"text"` and one notice naming project and `"svg"`.
7, sidebar: `extensions/sidebar/test/sidebar.test.ts` project `-2` with user `3` returns `3` and one notice naming project and `-2`.
8, fastModels: `extensions/fast/test/fast.test.ts` rejected project list (other provider and non-string) applies user list with one notice naming project.
9, fast status/set: `extensions/fast/test/fast.test.ts` rejected project with user list gives `project: false` and `set` writes the user list; existing valid project refusal still passes.
10, summaryModel: `extensions/conversations/test/summary-model.test.ts` three cases (rejected project + user model; rejected project + default family model; rejected user + default family model) each report one notice naming the rejected layer; also rejected value kept with unavailable and default fallback, and preview path.
11, setup: `extensions/setup/test/setup.test.ts` rejected project `summaryModel` gives `Summary model` warning naming `"not a model"` and `project settings`; impact names `openai-codex/gpt-6-luna`; unavailable case keeps existing unavailable wording.
12, commitTrailers: `test/commit-trailers.test.ts` passes on base 4ccab7145 and after (existing fallback, one notice, default on; notice text and resource key updated for the helper).
13, defaultDestination: `extensions/subagents/test/destinations.test.ts` passes on base and after (opt-out, one notice, no destination); host stub has resource; added check for missing coordinatorName and exact notice naming key/layer/value.
14, instance.model: `test/preview-model.test.ts` passes on base and after (rejected project throws `Invalid instance.model` without user fallback); host stub has notice/resource; added invalid value list, non-object values, and no-notice assertion.
15: `grep -n "readSettings("` over the seven reader files printed nothing.
16-17: docs/settings.md has `## Settings layers` with default, opt-out, another-pattern allowance, and the three other patterns; docs/architecture/patterns.md has `### Layered setting` and updated `lib/` helper rule; docs/architecture/core-and-extensions.md updates the Where helpers belong rule to keep process state in host.resource.
18: review pending.

Checks: `pnpm exec vp check --no-fmt <changed files>` passed. Mutation on changed ranges with the covering fast tests: 273 killed, 0 timeout, 2 equivalent survivors on extensions/instance/server.ts (57 key string under quiet, 60 typeof object on JSON values); both applied by hand and test/preview-model.test.ts passed. Stale dialogs.tsx entry in the incremental report is from an interim edit not in this diff.

Review, #271991, range 4ccab7145b2bb9b15ec0622e19556b965bd465a6..1497f6b59c665b8d9ef88bd094c6c64fe22744e3: APPROVED
- [P3] Setup unavailable wording drops rejected value, extensions/setup/server.ts: no change: the task's Choices require the existing unavailable wording when the rejected value leaves no usable model, and a test pins it.
- [P3] summaryModelStatus crashes on a malformed ULTIMATE_MODEL with whitespace, extensions/conversations/summary-model.ts: no change: only an invalid preview environment value triggers it; previewModel validation is outside this task.
- [P3] commitTrailers notice text and resource key changed, test/commit-trailers.test.ts: no change: the new shared notice format is required by criteria 2 and 4; the behavior assertions pass on base and after.
Decisions: none

Review follow-up, #272969, range 1497f6b59c665b8d9ef88bd094c6c64fe22744e3..308c80804: APPROVED
- Formatting-only commit 308c80804 after the lander check reported unformatted files. No new finding; the three P3 findings and the quiet-option note remain as recorded. Reviewer 272969 confirms the whole reviewed range is 4ccab7145..308c80804.
- Correction: the first Review entry named #271991; the reviewer conversation is #272969.
- Re-verified after formatting: pnpm exec vp check --no-fmt on changed files passed; 9 affected test files passed (74 tests); mutation on the new changed-line ranges: 273 killed, 2 equivalent survivors at extensions/instance/server.ts lines 57 and 60, no new survivor or no-coverage in the branch diff.
Decisions: none

Review follow-up, #272969, range 308c80804..06559cae3: APPROVED
- Test-only commit 06559cae3 adds host.resource stubs to the remaining SummaryHost fixtures (conversations-summary.test.ts, conversations-usage.test.ts, test/e2e/summary-routing.test.ts) after the full lander type check failed. No source change; no new finding; earlier P3 findings unchanged.
- Verified: pnpm exec vp check --no-fmt over the repo passed; conversations-summary.test.ts 45 passed, conversations-usage.test.ts 4 passed; vp fmt --check on changed files passed. Reviewer 272969 covers 4ccab7145..06559cae3.
Decisions: none

Review follow-up, #272969, range 06559cae3..f64cdffc0: APPROVED
- Test-only commit f64cdffc0 changes the memory no-summary-model fixture from an invalid summaryModel to the valid unavailable model `unavailable/test`, because decision 5 and criterion 10 make an invalid summaryModel fall back to the default family model. No production change; no new finding; earlier P3 findings unchanged.
- Verified: pnpm test extensions/memory/test/memory.test.ts 14 passed; vp fmt --check and vp check --no-fmt on the file passed. Reviewer 272969 covers 4ccab7145..f64cdffc0.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-17T02:41:29Z

---

Landing audit #273070 checked 1497f6b: passed.
- Criterion 1: met. test/layered-setting.test.ts asserts a valid project value over a valid user value gives value 2 and source 'project' with notices []. Commit message records 74 passed.
- Criterion 2: met. test/layered-setting.test.ts asserts a rejected project value with user value 3 gives value 3, source 'user', and one notice 'Invalid limit "bad" in project settings: ...'.
- Criterion 3: met. test/layered-setting.test.ts asserts stopAtRejected gives source 'project', value undefined, and one notice naming the project layer.
- Criterion 4: met. test/layered-setting.test.ts reads the same bad value twice and then a different bad value, and asserts the first notice once, then the second notice once.
- Criterion 5: met. test/layered-setting.test.ts asserts a rejected user value with no project value gives value undefined, source 'user' and one notice naming user settings.
- Criterion 6: met. extensions/diagrams/test/diagrams.test.ts writes project "svg" with user "text" and asserts "text" and one notice naming project settings and "svg".
- Criterion 7: met. extensions/sidebar/test/sidebar.test.ts sets project -2 with user 3 and asserts 3 and one notice naming project settings and -2.
- Criterion 8: met. extensions/fast/test/fast.test.ts asserts a project list from another provider and a non-string list give the user's model set and one notice naming project settings.
- Criterion 9: met. extensions/fast/test/fast.test.ts asserts a rejected project value with user list gives status project: false, set writes the user file, and the existing valid-project refusal test stays.
- Criterion 10: met. extensions/conversations/test/summary-model.test.ts has three tests: rejected project with user model, rejected project with default family model, and rejected user with default family model; each reports one notice naming the rejected layer.
- Criterion 11: met. extensions/setup/test/setup.test.ts asserts a rejected project summaryModel gives a Summary model warning whose summary names "not a model" and project settings, and whose impact names openai-codex/gpt-6-luna.
- Criterion 12: met. Commit message records pnpm test test/commit-trailers.test.ts on base 4ccab7145 and in the final suite (74 passed); the diff keeps the fallback, one-notice and default-on assertions and updates only the notice text and resource key.
- Criterion 13: met. Commit message records extensions/subagents/test/destinations.test.ts passing on base 4ccab7145 and after; the test host now has the resource stub and the opt-out assertions stay.
- Criterion 14: met. Commit message records test/preview-model.test.ts passing on base 4ccab7145 and after; the test asserts a rejected project value throws Invalid instance.model with no user fallback, with the notice and resource stub added to the host.
- Criterion 15: met. grep -n "readSettings(" over the seven reader files printed nothing (exit 1).
- Criterion 16: met. docs/settings.md adds ## Settings layers with the layered read as the default, another-pattern allowance, the stopAtRejected and quiet options, and the three other patterns with their named examples.
- Criterion 17: met. docs/architecture/patterns.md adds ### Layered setting with use, do not use, opt-out reason, example and mechanism, and updates the helpers rule; docs/architecture/core-and-extensions.md updates Where helpers belong to say a general helper keeps process state in host.resource.
- Criterion 18: met. The task notes hold Review #271991, range 4ccab7145..1497f6b59, which ends at the submitted tip; its three findings are P3 with recorded no-change reasons.

---

author: landing-audit
created: 2026-12-17T02:43:31Z

---

Landing audit #273070 checked 308c808: passed.
- Criterion 1: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only reformat the same lines and change nothing test/layered-setting.test.ts rests on.
- Criterion 2: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only reformat lib/settings.ts and the tests and change nothing this notice test rests on.
- Criterion 3: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only reformat lib/settings.ts and the tests and change nothing this stopAtRejected test rests on.
- Criterion 4: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only reformat the same lines and change nothing the notice-deduplication test rests on.
- Criterion 5: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only reformat the same lines and change nothing the rejected-user test rests on.
- Criterion 6: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 change no file in extensions/diagrams/.
- Criterion 7: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 change no file in extensions/sidebar/.
- Criterion 8: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only reformat extensions/fast/server.ts and change no statement this test rests on.
- Criterion 9: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only reformat extensions/fast/server.ts and change nothing the fast status and set tests rest on.
- Criterion 10: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only reformat the host type lines in extensions/conversations/summary-model.ts and change nothing the three summaryModel tests rest on.
- Criterion 11: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only reformat a string line in extensions/setup/test/setup.test.ts and change no assertion.
- Criterion 12: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 change no commit-trailers file or test.
- Criterion 13: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 change no destinations file or test.
- Criterion 14: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only reformat one line in extensions/instance/server.ts and change no parse or behavior the test rests on.
- Criterion 15: met. Audit #273070 checked commit 1497f6b. The grep -n "readSettings(" over the seven reader files still prints nothing at 308c80804.
- Criterion 16: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 change no file in docs/settings.md.
- Criterion 17: met. Audit #273070 checked commit 1497f6b. Commits 1497f6b..308c80804 only realign the table columns in docs/architecture/patterns.md and change no rule text or docs/architecture/core-and-extensions.md.
- Criterion 18: met. The task notes hold Review follow-up #272969, range 1497f6b59..308c80804, which ends at the submitted tip and confirms the whole reviewed range is 4ccab7145..308c80804. It adds no finding and keeps the three P3 findings with reasons.

---

author: landing-audit
created: 2026-12-17T02:46:13Z

---

Landing audit #273070 checked 06559ca: passed.
- Criterion 1: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca add test stubs only and change nothing test/layered-setting.test.ts rests on.
- Criterion 2: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca add test stubs only and change nothing the notice test rests on.
- Criterion 3: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca add test stubs only and change nothing the stopAtRejected test rests on.
- Criterion 4: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca add test stubs only and change nothing the notice-deduplication test rests on.
- Criterion 5: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca add test stubs only and change nothing the rejected-user test rests on.
- Criterion 6: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no file in extensions/diagrams/.
- Criterion 7: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no file in extensions/sidebar/.
- Criterion 8: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no file in extensions/fast/.
- Criterion 9: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no file in extensions/fast/.
- Criterion 10: met. Audit #273070 checked commit 308c808. Commit 06559ca adds resource stubs to other conversations test files and changes nothing in extensions/conversations/test/summary-model.test.ts or its source.
- Criterion 11: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no file in extensions/setup/.
- Criterion 12: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no commit-trailers file or test.
- Criterion 13: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no destinations file or test.
- Criterion 14: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no instance or preview-model file.
- Criterion 15: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no reader file, so the grep result still holds.
- Criterion 16: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no file in docs/settings.md.
- Criterion 17: met. Audit #273070 checked commit 308c808. Commits 308c808..06559ca change no architecture doc.
- Criterion 18: met. The task notes hold Review follow-up #272969, range 308c80804..06559cae3, which ends at the submitted tip. It adds no finding and keeps the three P3 findings with reasons.

---

author: landing-audit
created: 2026-12-17T02:59:02Z

---

Landing audit #273070 checked f64cdff: passed.
- Criterion 1: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes only extensions/memory/test/memory.test.ts and nothing test/layered-setting.test.ts rests on.
- Criterion 2: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes a memory test fixture only and nothing the notice test rests on.
- Criterion 3: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes a memory test fixture only and nothing the stopAtRejected test rests on.
- Criterion 4: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes a memory test fixture only and nothing the notice-deduplication test rests on.
- Criterion 5: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes a memory test fixture only and nothing the rejected-user test rests on.
- Criterion 6: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no file in extensions/diagrams/.
- Criterion 7: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no file in extensions/sidebar/.
- Criterion 8: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no file in extensions/fast/.
- Criterion 9: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no file in extensions/fast/.
- Criterion 10: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes only extensions/memory/test/memory.test.ts; the three summaryModel tests and their source are unchanged.
- Criterion 11: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no file in extensions/setup/.
- Criterion 12: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no commit-trailers file or test.
- Criterion 13: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no destinations file or test.
- Criterion 14: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no instance or preview-model file.
- Criterion 15: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no reader file, so the grep result still holds.
- Criterion 16: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no file in docs/settings.md.
- Criterion 17: met. Audit #273070 checked commit 06559ca. Commit f64cdffc0 changes no architecture doc.
- Criterion 18: met. The task notes hold Review follow-up #272969, range 06559cae3..f64cdffc0, which ends at the submitted tip. It adds no finding and keeps the three P3 findings with reasons.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as bd90178044fc964d4f85296baf093d3a2e22da90 on ulti-agent-main (#24069), 5 commits.

Commit f64cdffc0 changes the memory no-summary-model test fixture to the valid unavailable model unavailable/test, matching the new rule that an invalid summaryModel falls back to the default family model. The evidence for criteria 1 to 17 from the earlier audits still applies: fast tests prove the layered setting helper, the seven readers, the fast status and set action, the setup Summary model warning and the existing behavior of commitTrailers, defaultDestination and instance.model, and the three docs state the new rules. The Review follow-up from #272969 covers the range to f64cdffc0, and the findings are P3 with reasons. No landing or push has happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
