---
id: ULT-124
title: Let @ultimate inherit every tool and deny only the workflow tools
status: Done
assignee: []
created_date: '2026-12-14T12:30:34Z'
updated_date: '2026-12-14T14:38:15Z'
labels: []
milestone: m-4
dependencies: []
ordinal: 156000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
### Problem

The user: remove the `tools` list from the shipped `@ultimate` definition and add `denyTools` for `workspace`, `conclude` and `subagent`, "the things that might conflict with the workflow".

`@ultimate` (`extensions/supercoordinator/agents/ultimate.md`) has an allow list of tools, so it does not get a tool that a new extension adds. That is how it missed the `backlog` tool. A definition with no `tools` list already inherits every tool, and `denyTools` already removes tools (`lib/agents.ts`). Claude Code and GitHub Copilot use the same model.

A definition with no list cannot load a deferred tool today. The model gets a deferred tool (`branch`, `compact`, `remember`, `conclude`) only when the definition names it, and a base definition cannot use `addTools`, because that field marks an overlay. Without a fix, `@ultimate` would lose `branch`, `compact` and `remember`.

This task replaces ULT-17, "Let an agent be open or closed to extension tools", and ULT-122, "Add an open or closed switch to the Agents panel". The user chose this approach in #207312.

### Outcome

`@ultimate` has no `tools` list. It gets every tool of the enabled extensions except `workspace`, `conclude` and `subagent`, and it loads the deferred tools `branch`, `compact` and `remember`. A new extension tool reaches `@ultimate` with no edit to its definition.

### Approach

- A definition gets a new optional field, `deferredTools`: the deferred tools that it loads. It uses the path in `lib/agents.ts` that overlays already use to load deferred tools for a definition with no list.
- When the definition also has a `tools` list, the `deferredTools` names join that list. An overlay's `deferredTools` joins the base's list, as `denyTools` does.
- The `@ultimate` file drops `tools`, and adds `deferredTools: [branch, compact, remember]` and `denyTools: [workspace, conclude, subagent]`.
- The serializer and the save action keep `deferredTools`, so a save from the Agents panel does not drop it. The panel gets no new field.
- Check when the running `@ultimate` conversation receives the new tool set, and report it.

### Scope

**Non-goals:**
- No panel field for `deferredTools`.
- No change to the other shipped definitions.
- No edit to the user's overlay `~/.ultimate/agents/ultimate.md`, where `addTools: [ddgs_search, ddgs_extract, backlog]` becomes redundant.
- No change to what `deferred` means.
- ULT-123, "Make the branch start apply the coordinator definition's tools list", stays separate.

**Files:**
- `lib/agents.ts`
- `extensions/supercoordinator/agents/ultimate.md`
- `extensions/subagents/`: `server.ts`, `definitions.tsx`, `refs.ts` if the save type needs it, `README.md`, tests
- `docs/subagents.md`
- `test/ultimate.test.ts`
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A definition with no `tools` list and `deferredTools: [x]` offers every parent tool that `denyTools` does not remove, loads the deferred tool `x`, and does not load a deferred tool that it does not name. Check: a fast test of `definitionAgent`.
- [x] #2 With a `tools` list, a name in `deferredTools` is offered and loaded, as when `tools` names it. An overlay's `deferredTools` joins the base's list. Check: fast tests.
- [x] #3 A `deferredTools` value that is not a list of names fails to parse, with a message that names the field. Check: a fast test.
- [x] #4 The shipped `@ultimate` file has no `tools` list. The standing `@ultimate` offers `backlog`, `branch`, `compact` and `remember`, and does not offer `workspace`, `conclude` or `subagent`. Check: `pnpm test --run test/ultimate.test.ts`, with the assertion changed to match.
- [x] #5 A save from the Agents panel keeps `deferredTools`, and a reread shows the same list. Check: a fast test under `extensions/subagents/test/`.
- [x] #6 `extensions/subagents/README.md` and `docs/subagents.md` describe `deferredTools`. Check: read both documents.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in #207312, with the user's confirmed exception: no refinement branch and no refinement review (answer to message 2250).

User decisions:
- Remove the `tools` list from `@ultimate` and deny `workspace`, `conclude` and `subagent` (answer to message 2243).
- A new field names the deferred tools that a definition loads, in addition to `denyTools`; its name is `deferredTools` (answer to message 2250).

Approved by the user on the approval card in #207312 (answer to message 2252).

### Evidence, branch ultimate/2d418b-214237 (f2fa1e333..8f46f37d2)

The merged main commit f2fa1e333 ("docs: document how definitions load deferred tools", from #207312) is an ancestor of the branch tip, so the README and server.md edits build on it.

Acceptance criteria:
1. `extensions/subagents/test/deferred-tools.test.ts`, "enables every inherited tool and loads only the deferred tools a definition without a tools list names": `definitionAgent` with no `tools` list and `deferredTools: [branch]` enables every parent tool that `denyTools` does not remove, loads `branch` only, and loads nothing without the field. Failing run before lib/agents.ts changed: the case failed on the missing load. Also proven at a real agent by `extensions/subagents/test/standing.test.ts`, "offers a deferred tool a definition without a tools list names, and one it does not name stays unloaded": at the base the definition fails to parse ("Unknown standing agent @x"); after, it offers every root tool plus `t`, and loads none without the field.
2. `extensions/subagents/test/deferred-tools.test.ts`, "enables and loads a named deferred tool with a tools list, as listing it there does": `deferredTools: [remember]` with `tools: [read]` behaves as `tools: [read, remember]`, grant included. "adds an overlay deferred tool to the base list": an overlay's list joins the base's, deduped, with and without a base `tools` list; an overlay that names none leaves the base's list alone (kills the lib/agents.ts:385 mutant). Failing run: the first case failed on the missing load.
3. `extensions/subagents/test/deferred-tools.test.ts`, "refuses a deferredTools value that is not a list of names": `parseDefinition` and `parseOverlay` throw "deferredTools must be a list of tool names" for a string, mixed list, null and map. Failing run at the base: "Unknown field: deferredTools".
4. `test/ultimate.test.ts`, "ships a resident Ultimate definition that inherits every tool but the workflow ones": the file has no `tools` list; the standing agent offers `backlog`, `branch`, `compact` and `remember`, not `workspace`, `conclude` or `subagent`, and the offered set equals the root's tools plus the named deferred tools minus the denied ones. Failing run with the old `ultimate.md` content in place: "expected [ 'read', 'bash', 'codemode', … ] to be undefined".
5. `extensions/subagents/test/subagents.test.ts`, "keeps the deferred tools a definition or an overlay names when its form is saved": a panel save, which sends no `deferredTools`, keeps the list in the whole-file override, in the overlay's own additions, and keeps `deferredTools: []` as the same empty list. Failing run before the fix: the empty-list block lost the field.
6. Read `extensions/subagents/README.md`, `docs/subagents.md` and `docs/extensions/server.md`: the `deferredTools` field, its join with `tools`, an overlay's part in it, and which definition loads a deferred tool are described.

Checks: `pnpm check` passes. `pnpm test --run extensions/subagents/ test/ultimate.test.ts test/agent-message-grant.test.ts` passes 114 tests. Mutation: `pnpm test:mutation --mutate <changed lines> --testFiles extensions/subagents/test/deferred-tools.test.ts,extensions/subagents/test/standing.test.ts,extensions/subagents/test/subagents.test.ts,extensions/subagents/test/agents-deny-tools.test.ts,test/ultimate.test.ts,test/agent-message-grant.test.ts,test/ordinary-definition.test.ts --ignoreStatic` gave 44 killed, 4 survived, 0 no coverage. The four survivors are the `list ?? ["Stryker was here"]` fallbacks at lib/agents.ts:248-250 and 766: equivalent, because the injected name is no registered tool, so no definition is offered or loaded differently.

When the running @ultimate conversation receives the new tool set: at the next call to the standing service (a session open, an extension reload, an @ultimate message delivery, or the standing/openCoordinator action), not on a typed input, which refreshes its instructions only (`extensions/prompt/server.ts`; `openStanding` in `extensions/subagents/server.ts` applies `definitionAgent`). This installation reads `/opt/ultimate`, which still holds the old file, so the running @ultimate gets it after the host takes the landed source.

### Drift from the approved plan

- `docs/extensions/server.md` is outside the Files list. The user approved it in #207312 ("let the implementation fix the rest"), and f2fa1e333 added its "Deferred tools" section.
- `extensions/subagents/refs.ts` gained `deferredTools` in the `Definition` read type only, not in the web save type: the panel has no control for it and the server carries it from discovery, so no panel field was added (a non-goal).
- `extensions/subagents/definitions.tsx` is unchanged for the same reason.
- The new tests live in `extensions/subagents/test/` (deferred-tools.test.ts, standing.test.ts) instead of a new file under the top-level `test/`, matching the Files list and `agents-deny-tools.test.ts`'s precedent for lib/agents.ts tests.

### Review

Review, #215269, range f2fa1e333..8416073d2: NEEDS CHANGES
- [P2] A panel save can drop a valid list, `extensions/subagents/server.ts:605`, `lib/agents.ts:643,768-770`: fixed in 8f46f37d2. A named list is kept when empty, and the save test shows `deferredTools: []` in the file and on the reread.
- [P2] The `lib/agents.ts:385` survivor is not equivalent, `lib/agents.ts:385,544-560`: fixed in 8f46f37d2. A base with `deferredTools: [branch]` and an overlay that names none is a discovery case; the mutant is killed in the new mutation run.
- [P2] The record does not prove the expected failures for criteria 1, 2 and 4, `test/deferred-tools.test.ts`, `test/ultimate.test.ts`: fixed in 8f46f37d2. The failing-run record separates the two `definitionAgent` cases from the overlay and parse cases, and two captured base failures are quoted.
- [P2] Two files are outside the approved Files list, `test/deferred-tools.test.ts`, `docs/extensions/server.md`: fixed in 8f46f37d2 for the test, moved to `extensions/subagents/test/deferred-tools.test.ts`; user decision for `docs/extensions/server.md`, approved in #207312 and recorded under Drift.
- [P3] Tests and docs mix enabled and offered tools, `test/deferred-tools.test.ts`, `test/ultimate.test.ts`, `extensions/subagents/README.md`: fixed in 8f46f37d2. The helpers are `enabled` and `loaded`, the offered set is proven at a real agent, and the documents say an overlay's `addTools` and `deferredTools` both load a deferred tool.
Decisions: the user approved `docs/extensions/server.md` as a changed file in #207312.

### Corrections to the evidence above

This replaces the earlier sentence about when the running @ultimate conversation receives the new tool set. A session open or extension reload does NOT reconfigure it: @ultimate is an on-demand resident (`onDemand: (resident) => resident === name` in `extensions/supercoordinator/server.ts:26`), the extension open skips on-demand residents (`extensions/subagents/server.ts:1006`), and the supercoordinator's open and close only call `refreshStanding`, which is `pruneRetired`. The reliable triggers are a call to the standing service: the `standing` or `openCoordinator` action (**Talk to @ultimate**, the sidebar entry), or an `@ultimate` message delivery (`extensions/messages/delivery.ts`, `addresses.ts`).

The mutation totals of the middle round (65 killed, 5 without coverage) describe the body before 471c8821a. Its five uncovered mutants sat in a `readFile` ENOENT handler that 471c8821a deletes, so they no longer exist; the current run of `lib/agents.ts:765-768` is 8 killed, 0 survived, 0 without coverage.

### Review follow-up

Review follow-up, #215269, range 8416073d2..8f46f37d2: NEEDS CHANGES
- [P2] An overlay still loses an explicit empty list, `lib/agents.ts:766-768`: fixed in 471c8821a. saveOverlay names the form's list minus the base's, an empty list included, and the save test now has four overlay cases: base `[branch]` with `[remember]`, base none with `[remember]`, base none with `[]`, and a new overlay over a base that names names one, which writes `deferredTools: []`.
- [P2] The four surviving mutations are not equivalent, `lib/agents.ts:248-250,766`: fixed in 471c8821a. `definitionAgent` checks membership per name with no fallback arrays, and the save uses no fallback list; the run of `lib/agents.ts:765-768` is 8 killed, 0 survived, and the `names` checks kept 0 survivors.
- [P2] Criterion 2 lacks a failing result for the overlay merge assertion, `extensions/subagents/test/deferred-tools.test.ts:107-112`: fixed in 471c8821a's record. With the merge block removed and both files parsing, the case failed on the merged list (`['branch']` instead of `['branch', 'remember']`).
- [P3] The docs still contradict the overlay rules, `docs/extensions/server.md:14-17`, `extensions/subagents/README.md:93-95`: fixed in 471c8821a. Both name `deferredTools` and an overlay's `addTools` together.
- [P3] A generic session open or extension reload does not refresh @ultimate, task notes: fixed above, with the reliable triggers named.
Decisions: none new. The empty list now survives on the overlay path.

Review follow-up, #215269, range 8f46f37d2..471c8821a: APPROVED, no blocking findings.
- [P3] The server docs still named only `deferredTools` for a definition without a `tools` list, `docs/extensions/server.md:16-17`: fixed in b89c3abcb. The redundant sentence is deleted; the paragraph names `deferredTools`, `tools` when it has that list, and an overlay's `addTools` or `deferredTools`.

Final rounds: #215269 approved f2fa1e333..471c8821a after the second follow-up, and the last commit b89c3abcb only removes the redundant doc sentence. Evidence in the commit messages: 119 fast tests and `pnpm check` pass; mutation 8 killed, 0 survived, 0 without coverage on `lib/agents.ts:765-768`, with 0 survivors on the other changed lines.

Review follow-up, #215269, range 471c8821a..b89c3abcb: APPROVED. Total reviewed: f2fa1e333..b89c3abcb, which is the submitted tip. The [P3] finding of the previous round is fixed in b89c3abcb; no blocking or non-blocking findings remain, and no unapproved decisions appeared.

### Landing failures

- Audit #216886: passed with one finding, `extensions/subagents/definitions.tsx` listed but unchanged. That is the recorded drift: the panel needs no change, because the server carries `deferredTools` from discovery.
- Lander check 1, `pnpm test --maxWorkers 4 --hookTimeout 15000`: `test/profile-prompt.test.ts` > "gives the standing agent no setup tool and the host no coding onboarding skills" failed, because the assertion read the `tools` list that this task removes. Fixed in 68489856c: the test now checks that the definition names no `setup` tool and that the root agent offers none to inherit, the stronger claim the old assertion stood for. `test/profile-prompt.test.ts` is outside the Files list; the definition change is what breaks it. Failing run and passing run are in the commit message.

The last reviewed tip before these commits is b89c3abcb (APPROVED, #215269). 68489856c changes a test only, which follows from the approved definition change; the code under test does not change.

User decision, answer to message 2272 in #214237: the branch may change `test/profile-prompt.test.ts`, which is outside this task's Files list, to read a definition that has no `tools` list. The change is one assertion block (commit 68489856c): it checks that the shipped definition names no `setup` tool and that the root agent has no `setup` tool to inherit.

Review follow-up, #215269, range b89c3abcb..68489856c: APPROVED after the recorded user decision, total reviewed f2fa1e333..68489856c. Its P2 scope finding on `test/profile-prompt.test.ts` is cleared by the user's approval (message 2272, #214237), recorded above. No findings remain.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-14T14:20:35Z

---

Landing audit #216886 checked b89c3ab: blocked.
- Criterion 1: met. extensions/subagents/test/deferred-tools.test.ts, case 'enables every inherited tool and loads only the deferred tools a definition without a tools list names': every parent tool the deny list keeps, `branch` alone loaded, and nothing loaded without the field. Commit 8f46f37d2 quotes the failing run of the two definitionAgent cases.
- Criterion 2: met. The same file, cases 'enables and loads a named deferred tool with a tools list, as listing it there does' and 'adds an overlay deferred tool to the base list'. Commit 471c8821a quotes the failing merge assertion and the passing run of 119 tests.
- Criterion 3: met. The case 'refuses a deferredTools value that is not a list of names' throws `deferredTools must be a list of tool names` for parseDefinition and for parseOverlay.
- Criterion 4: met. extensions/supercoordinator/agents/ultimate.md has no `tools` list, and test/ultimate.test.ts asserts `backlog`, `branch`, `compact` and `remember` are offered and `workspace`, `conclude` and `subagent` are not. Commit 8f46f37d2 quotes the failing run against the old ultimate.md.
- Criterion 5: met. extensions/subagents/test/subagents.test.ts, case 'keeps the deferred tools a definition or an overlay names when its form is saved': the save keeps the list in the file and on the reread, `deferredTools: []` included.
- Criterion 6: met. extensions/subagents/README.md has a `deferredTools` bullet with the join with `tools` and an overlay's `addTools` or `deferredTools`. docs/subagents.md states the same rules.
- Criterion 7 (not in the task): unmet. The reviewed ranges end at 471c8821a, and commit b89c3abcb changes docs/extensions/server.md after that tip. No Review section covers the submitted tip b89c3abc.

---

author: landing-audit
created: 2026-12-14T14:34:17Z

---

Landing audit #216886 checked 6848985: passed.
- Criterion 1: met. My verdict on commit b89c3ab: extensions/subagents/test/deferred-tools.test.ts, case 'enables every inherited tool and loads only the deferred tools a definition without a tools list names', with the failing run quoted in 8f46f37d2. The only commit since, 68489856c, touches test/profile-prompt.test.ts alone.
- Criterion 2: met. My verdict on commit b89c3ab: the cases 'enables and loads a named deferred tool with a tools list, as listing it there does' and 'adds an overlay deferred tool to the base list', with the failing merge assertion quoted in 471c8821a. 68489856c does not change those tests.
- Criterion 3: met. My verdict on commit b89c3ab: the case 'refuses a deferredTools value that is not a list of names' throws `deferredTools must be a list of tool names`. 68489856c does not change that test.
- Criterion 4: met. My verdict on commit b89c3ab: ultimate.md has no `tools` list, and test/ultimate.test.ts asserts the offered and denied names. 68489856c leaves both files alone.
- Criterion 5: met. My verdict on commit b89c3ab: extensions/subagents/test/subagents.test.ts, case 'keeps the deferred tools a definition or an overlay names when its form is saved', keeps the list in the file and on the reread. 68489856c does not change that test.
- Criterion 6: met. My verdict on commit b89c3ab: extensions/subagents/README.md and docs/subagents.md describe `deferredTools`, its join with `tools`, and an overlay's `addTools` or `deferredTools`. 68489856c changes neither document.
- Criterion 7 (not in the task): met. Checked again: a new commit and a new Review section change what it rests on. 'Review follow-up, #215269, range b89c3abcb..68489856c: APPROVED after the recorded user decision, total reviewed f2fa1e333..68489856c', which is the submitted tip. Its one P2, the file outside the Files list, carries the user decision recorded in the notes: the user's answer to message 2272 in #214237.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 34b1865f73af4a53e6b3a0c35e33d1eb055a6811 on ulti-agent-main (#24069), 6 commits.

The branch adds the `deferredTools` field: a definition without a `tools` list loads the deferred tools it names, an overlay's list joins the base's, and an Agent save keeps the list, an explicit empty list included. The shipped `@ultimate` file drops its `tools` list, loads `branch`, `compact` and `remember`, and denies `workspace`, `conclude` and `subagent`, so it now offers `backlog`. The lander's full fast suite caught one test that read the removed list, and commit 68489856c fixes it with the user's approval. Fast tests and `pnpm check` pass, and code review #215269 approved the full range up to the submitted tip. The landing has not happened yet, and the running `@ultimate` conversation receives the new tool set only at its next call to the standing service.
<!-- SECTION:FINAL_SUMMARY:END -->
