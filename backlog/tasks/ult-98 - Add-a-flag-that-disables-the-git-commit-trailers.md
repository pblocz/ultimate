---
id: ULT-98
title: Add a flag that disables the git commit trailers
status: Done
assignee: []
created_date: '2026-12-12T13:53:01Z'
updated_date: '2026-12-16T22:24:06Z'
labels:
  - project-git
milestone: m-1
dependencies: []
type: feature
ordinal: 124000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asked for a flag that turns off the `Ultimate-Conversation` commit trailer.

Today there is no such setting. The trailer is added by config-based Git hooks that the project-git extension installs for every bash call (`extensions/project-git/bash.ts`). The only way to stop it is `extensions.disable: ["project-git"]`, which also removes the Git state chip and the Git panel, because one extension provides all three. Upstream keeps the same mechanism inside `coding-tools`, which is a core-tier extension, so it cannot be disabled at all.

The user's words: "add a task to create a flag that disabled the trailers, the git commit trailers".
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 With `commitTrailers` set to `false`, a `bash` call installs no hook that adds the `Ultimate-Conversation` trailer, and its commit-log hooks stay installed. Check: one fast test in `extensions/project-git/`: prepare a call with the flag off; the prepared environment holds no `prepare-commit-msg` hook command with `Ultimate-Conversation`, and still holds the `post-commit` hook command that logs the commit.
- [x] #2 With `commitTrailers` absent, a `bash` call installs the hook that writes `Ultimate-Conversation: <conversation id>`. Check: the same fast test in `extensions/project-git/` prepares a call with the setting absent and with it `false`; the `prepare-commit-msg` hook that writes `Ultimate-Conversation: <conversation id>` is present only when the setting is absent.
- [x] #3 With `commitTrailers` set to `false`, the lander's two merge commit messages carry no `Ultimate-Conversation` trailer: the merge on the target and the merge with a moved target. Check: one fast test in `extensions/workspaces/`: the lander's merge messages for a landing have no trailer with the flag off.
- [x] #4 With `commitTrailers` absent, a landing merge commit message keeps the `Ultimate-Conversation` trailer. Check: the existing fast test in `extensions/workspaces/` that expects `Merge main into <tip>\n\nUltimate-Conversation: 7` passes unchanged.
- [x] #5 The setting resolves from `~/.ultimate/settings.json` and the trusted project's `.ultimate/settings.json` through `host.projectSettings()`, with the project value over the user value, on when neither sets it, and each read sees a changed file. Check: one fast test in `test/` over the shared reader with real settings files and the real `projectSettings` read: user `false` with no project value gives off; project `true` over user `false` gives on; project `false` over user `true` gives off; an untrusted project's value is ignored; no value gives on; a value that is not a boolean counts as unset in its layer, falls through to the other, and reports one notice; a rewritten settings file gives its new value on the next read.
- [x] #6 The documentation explains the setting and its result: `docs/settings.md` names `commitTrailers`, says it is on unless `false`, and says the trusted project's value overrides the user's; `extensions/project-git/README.md` names `commitTrailers` and says `false` removes the trailer from bash commits and lander merges while the commit events, the Git chip and the Git panel stay; `extensions/source-git/README.md` says the landings view names the common lander merge by its `from #N into` subject and lists a target-moved merge as its own row when the trailer is off; `extensions/source-git/landings.ts` says the same in its comment; `extensions/coding-tools/README.md` says a provider's prepare step may be asynchronous; `AGENTS.md` names `commitTrailers` where it says commits carry the trailer. Check: observation of those statements in the six files.
- [x] #7 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Ultimate adds `Ultimate-Conversation: <id>` to commits it makes. Two places do this: the `prepare-commit-msg` hook that `extensions/project-git/bash.ts` installs on each `bash` call, and the merge commit messages that the lander writes in `extensions/workspaces/lander.ts`. A repository with a fixed commit format cannot accept that extra trailer. Today the only way to stop it is `extensions.disable: ["project-git"]`, which also removes the Git state chip and the Git panel.

**Why:** "add a task to create a flag that disabled the trailers, the git commit trailers". The user works on external projects with strict commit formats that cannot accept extra information in their commits.

### Outcome

A setting named `commitTrailers` turns off every `Ultimate-Conversation` trailer that Ultimate adds, on commits made through `bash` and on the lander's merge commits. The commit events, the Git state chip and the Git panel stay on. A change to the setting applies to the next `bash` call and the next landing, with no restart.

### Approach

A shared reader resolves `commitTrailers` from `~/.ultimate/settings.json` and from the trusted project's `.ultimate/settings.json`, with the project value over the user value and on when neither sets it. It reads the settings files when called, so a change applies without a restart. The project's settings govern every landing of the project, including a landing in a repository named in `folders`; a `folders` entry holds only `isolates` and `lander` and cannot set this key (`docs/settings.md`: "The project's settings guide every branch: a folder's own `.ultimate/` is never read.").

`extensions/project-git/bash.ts` reads the value when it prepares each `bash` call and installs the `prepare-commit-msg` hook only when the value is on; the commit-log hooks stay installed either way. The two lander merge messages in `extensions/workspaces/lander.ts` add the trailer only when the value is on, and an existing landing that does not name the flag keeps today's trailer. `BashInstrumentationService.prepare` in `extensions/coding-tools/api.ts` may return a promise, as Pi's `BashPrepare` already allows, so the bash hook can read the current setting for its call. The setting is a top-level boolean:

```json
{ "commitTrailers": false }
```

### Scope

**Size:** one branch, `extensions/project-git`, `extensions/workspaces`, `lib`, `extensions/coding-tools/api.ts`, and the docs.

**Non-goals:**
- Do not change the `coding-tools.committed` event or its commit-log hooks.
- Do not add a control to the Settings page or the Git panel.
- Do not change commits made outside the `bash` tool and the lander.
- Do not change the landings code; do not add another source for it to name a merge.
- Do not let a `folders` entry set `commitTrailers`.
- Do not check the Git version here. ULT-99 installs Git 2.54, which config hooks need.

**Files:**
- `extensions/project-git/`: the bash hook install, its settings and its README.
- `extensions/workspaces/`: the two lander merge messages and reading the user settings.
- `extensions/coding-tools/api.ts`: the `prepare` return type of `BashInstrumentationService`.
- `extensions/coding-tools/README.md`: the prepare step allows a promise.
- `lib/commit-trailers.ts` (new): the shared reader of `commitTrailers` for both extensions.
- `docs/settings.md`: the `commitTrailers` key.
- `extensions/source-git/README.md`: the landings view when the trailer is off.
- `extensions/source-git/landings.ts`: the comment on how a commit names its conversation.
- `AGENTS.md`: the trailer sentence names the switch.

**Related tasks:**
- ULT-99 Install Git 2.54 or newer in the base Docker image: the config hooks need Git 2.54. No order requirement: the setting and its fast tests work on the Git 2.39 in the image.

### Decisions

1. Which commits lose the trailer: all `Ultimate-Conversation` trailers, both the `bash` hook and the two lander merge messages. The landings view reads the `from #N into` subject of the common merge and lists a target-moved merge as its own row. [user]
2. Where the setting lives: in `~/.ultimate/settings.json` and the trusted project's `.ultimate/settings.json`, with the project value over the user value. [user]

### Choices I made

- The key is `commitTrailers`, a boolean, on unless `false`. `trackedRepos` is the other top-level key of `project-git`, and the project docs call the value a trailer.
- A value that is not a boolean counts as unset in its layer, falls through to the other layer, and reports one notice.
- A missing, unreadable or invalid settings file counts as unset (on), like `defaultDestination` and `sidebar.recentConversations`: a bad settings file never fails a `bash` call.
- The `coding-tools.committed` events stay on: the flag names trailers, and the events write nothing into the repository.
- No UI control: the setting is edited in `settings.json`, like `trackedRepos`.
- The shared reader lives in `lib/commit-trailers.ts`: two extensions read the same setting, and the lander honors it also when `project-git` is disabled.
- A `folders` entry cannot set `commitTrailers`: the project's settings guide every landing of the project, as `docs/settings.md` states, and the `folders` schema holds only `isolates` and `lander`.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #263399. Decision [user]: the flag stops all `Ultimate-Conversation` trailers, in both places: the bash hook in `extensions/project-git/bash.ts` and the two lander merge messages in `extensions/workspaces/lander.ts`. Accepted consequence: `extensions/source-git/landings.ts` reads the `from #N into` subject for the common lander merge and shows a target-moved merge as its own row once its trailer is gone.

Draft choice [agent, proposed]: the `coding-tools.committed` events stay on when trailers are off, because the task names only trailers and the events change no commit.

Refinement in progress, #263399. Decision [user]: the flag is read from user settings `~/.ultimate/settings.json` and from the trusted project's `.ultimate/settings.json`, with the project value over the user value. The user explained the purpose: external projects with strict commit formats must not get extra commit content. Draft choice [agent, proposed]: key `commitTrailers`, a boolean with default on (absent or invalid counts as unset), reported with a notice once when not a boolean.

Refinement in progress, #263399. Refinement review resolved (draft fixes):
- Evidence gap: criteria 2 and 3 could pass before the change. Fixed: criterion 1 now also asserts the commit-log hook stays installed, and criterion 2 uses one test that prepares a call with the setting absent and with it false, so the pair fails if the flag is ignored.
- Evidence gap: criterion 4 named one of two lander merge messages. Fixed: criterion 3 names both merge messages and requires a fast test of both.
- Evidence gap: criterion 5 could break if the flag field is required. Fixed: Approach states an existing landing that does not name the flag keeps today's trailer; criterion 4 checks the existing fast test unchanged.
- Evidence gap: criterion 6 lacked the trust-gated project read and the non-boolean case. Fixed: criterion 5 reads the project value through `host.projectSettings()`; a non-boolean value counts as unset in its layer, falls through to the other layer, and reports one notice.
- Evidence gap: criterion 7 named no observed value. Fixed: criterion 6 lists the statements to observe in each file.
- Documentation gap: `AGENTS.md` missing from Files. Fixed: added `AGENTS.md` to Files and to criterion 6.
- Documentation gap: the landings view with the trailer off had no document. Fixed: added `extensions/source-git/README.md` and the comment in `extensions/source-git/landings.ts` to Files and to criterion 6.
- Documentation gap: `extensions/coding-tools/README.md` not in Files. Fixed: added it to Files.
- Gap: the flag for a landing in another repository. Answered by `docs/settings.md` ('The project's settings guide every branch: a folder's own `.ultimate/` is never read.') and the `folders` schema, which holds only `isolates` and `lander`: the user settings and the project's `.ultimate/settings.json` govern every landing of the project, and a `folders` entry cannot set the key. Recorded as a choice and a non-goal.
- Gap: an unreadable settings file. Answered by the existing readers (`defaultDestination`, `sidebar.recentConversations`): a missing or invalid settings file counts as unset (on), and a bad settings file never fails a `bash` call. Recorded as a choice.
- Gap: a non-boolean project value. Minor, settled: it counts as unset in its layer and falls through to the user value, with the notice.

Refinement in progress, #263399. Draft fix: criterion 6 now also observes `extensions/coding-tools/README.md` for the asynchronous prepare step, so every file in the Files list that carries documentation has a check.

Approved by the user on 2026-12-16 in #263399.

Rejected: Agent commits only: the lander merge commits would keep the trailer, and repositories with strict commit formats must have no Ultimate-Conversation trailer.
Rejected: Project settings only: a user could not set a personal default for all projects.
Rejected: User settings only: a project could not set its own value over the user's.

Refinement review report (from the refinement-review subagent, on the approved draft):
- Evidence gap: criteria 2 and 3 could pass before the change. Fixed: criterion 1 also asserts the commit-log hook stays installed, and criterion 2 uses one test that prepares a call with the setting absent and with it false.
- Evidence gap: criterion 4 named only one of the two lander merge messages. Fixed: criterion 3 names both the merge on the target and the merge with a moved target.
- Evidence gap: criterion 5 could break if the flag field were required. Fixed: the Approach states an existing landing that does not name the flag keeps today's trailer, and criterion 4 checks the existing fast test unchanged.
- Evidence gap: criterion 6 lacked the trust-gated project read and the non-boolean value. Fixed: criterion 5 reads the project value through host.projectSettings(), and a non-boolean value counts as unset in its layer, falls through to the other layer, and reports one notice.
- Evidence gap: criterion 7 named no value to observe. Fixed: criterion 6 lists the statements to observe in each of the six files.
- Documentation gap: AGENTS.md missing from Files. Fixed: added AGENTS.md to Files and criterion 6.
- Documentation gap: the landings view with the trailer off had no document. Fixed: added extensions/source-git/README.md and the comment in extensions/source-git/landings.ts to Files and criterion 6.
- Documentation gap: extensions/coding-tools/README.md not in Files. Fixed: added it to Files and criterion 6.
- Gap: which setting governs a landing in another repository from folders. Answered by docs/settings.md ("The project's settings guide every branch: a folder's own .ultimate/ is never read.") and the folders schema in lib/folders-settings.ts, which holds only isolates and lander: the user settings and the project's .ultimate/settings.json govern every landing of the project, and a folders entry cannot set the key. Recorded in the Approach, Non-goals and Choices I made.
- Gap: an unreadable settings file. Answered by the existing readers (defaultDestination, sidebar.recentConversations): it counts as unset (on), and a bad settings file never fails a bash call. Recorded as a choice.
- Gap: a non-boolean project value. Minor, settled: it counts as unset in its layer and falls through to the user layer, with one notice. Recorded in criterion 5.
- Gap: the lander host has no userHome field. Answered: add userHome to its Pick<ExtensionHost, ...> in extensions/workspaces/workspaces.ts; the Files entry extensions/workspaces/ covers it.
- Too much: none. Post-landing checks: none.

Documentation check: docs/settings.md, extensions/project-git/README.md, extensions/source-git/README.md, extensions/source-git/landings.ts, extensions/coding-tools/README.md and AGENTS.md are in the Files list with criterion 6. None can be true before the implementation, so the refinement branch lands no document.

Milestone: m-1 "Decoupling coding and Git workflows" added with the user's approval on the approval card. No dependency change. No follow-up task.

Implementation in commit 0abe6f5a9 (range 0c7c64eb..0abe6f5a9).

Acceptance criteria evidence:
1. Pass: extensions/project-git/test/bash.test.ts "installs the trailer hook only while commitTrailers is on, and keeps the commit-log hooks" prepares a call through trackBashCommits with settings {commitTrailers:false}. It asserts no prepare-commit-msg event and no command containing Ultimate-Conversation, and that post-commit still contains ULTIMATE_COMMIT_LOG with the other commit-log hooks. Failing before the change on base 0c7c64e: "expected true to be false"; passing after.
2. Pass: the same test prepares with the setting absent and with it false. The prepare-commit-msg command "git interpret-trailers --in-place --if-exists doNothing --trailer \"Ultimate-Conversation: 7\" \"$1\" #" is present only when absent; the hook list has post-applypatch, post-commit, post-merge, post-rewrite in both.
3. Pass: extensions/workspaces/test/lander.test.ts "writes no Ultimate-Conversation trailer on the lander merges when commitTrailers is off" runs the lander land phase with host.projectSettings {commitTrailers:false} and a target that moved after the branch fork and again during checks (queue off). It asserts main is "Merge main into <tip7>" and main^1 is "Merge <tip7> from #7 into main", with no trailer; it also asserts landingMergeMessage and arrivedMergeMessage keep the trailer with the setting on. Failing before the change: the old lander wrote "Merge main into <tip7>\n\nUltimate-Conversation: 7"; passing after.
4. Pass: the unchanged test "lands on a moved target with the queue off, without a new attempt" expecting "Merge main into <tip7>\n\nUltimate-Conversation: 7" passed on base 0c7c64e (18 tests) and after the change (19 tests).
5. Pass: test/commit-trailers.test.ts "resolves commitTrailers from the user and the trusted project settings and rereads changed files" uses real settings files, the real projectSettings read and ProjectTrustStore. It asserts on with no value and an invalid file; user false off; untrusted project false ignored over user true; trusted project false over user true off; project true over user false on; invalid project value falls through to user false with one notice; a rewritten project file gives false then true; an invalid user value falls through to on with one notice; the resource key is commitTrailers.reported. Result passed.
6. Observed in the six files: docs/settings.md names commitTrailers, on unless false, trusted project over user, not-boolean ignored in its layer with one notice, commit events/chip/panel stay, read per call and landing; extensions/project-git/README.md names commitTrailers and says false removes the trailer from bash commits and lander merges while commit events, Git state chip and Git panel stay; extensions/source-git/README.md and extensions/source-git/landings.ts say the landings view names the common lander merge by its from #N into subject and lists a target-moved merge as its own row with the trailer off; extensions/coding-tools/README.md says the prepare step may be asynchronous; AGENTS.md names commitTrailers where it says commits carry the trailer.
7. Pending code review.

Checks:
- Failing run before change: pnpm test --run test/commit-trailers.test.ts extensions/project-git/test/bash.test.ts extensions/workspaces/test/lander.test.ts: commit-trailers failed to load (missing ../lib/commit-trailers.ts); bash test failed "expected true to be false"; lander test failed with the trailer present.
- Passing run: same command, 3 files / 21 tests passed; pnpm test --run extensions/project-git/ extensions/workspaces/ test/commit-trailers.test.ts passed 31 files / 182 tests; pnpm exec vp check --no-fmt on the changed paths passed.
- Mutation: stryker on the changed line ranges with test/commit-trailers.test.ts, extensions/project-git/test/bash.test.ts, extensions/workspaces/test/lander.test.ts: final 41 killed, 0 survived, 0 no coverage, 0 timeout (100%); first run had 2 survivors in lib/commit-trailers.ts, fixed in the tests. Ignored static mutant lib/commit-trailers.ts:5 (StringLiteral 'commitTrailers') covered by test/commit-trailers.test.ts.

Drift: none.

Criterion 7 evidence: code review recorded below; tip submitted is 6df748aba.

Review, #267167, range 0c7c64eb5c96ea1d8921d9fe46efc30a704d938c..0abe6f5a9: APPROVED
- [P3] Swallowed settings error has no reason comment, lib/commit-trailers.ts:41: fixed in 6df748aba
- [P3] prompt README does not mention the target-moved merge row when trailers are off, extensions/prompt/README.md:66: no change: the existing sentence stays true and criterion 6 names only the six observed files
- [P3] Monolithic lander test fixture uses internal memo key, extensions/workspaces/test/lander.test.ts:348-456: no change: it drives the real land phase and checks the real merge messages
Decisions: none

Review follow-up, #267167, range 0abe6f5a9..6df748aba: APPROVED
- [P3] Swallowed settings error has no reason comment, lib/commit-trailers.ts:41: fixed in 6df748aba; reviewer confirmed the comment is the only change in the range
New findings: none. Reviews now cover 0c7c64eb5c96ea1d8921d9fe46efc30a704d938c..6df748aba.

Review follow-up, #267167, range 6df748aba..bcd16f2f0: APPROVED
- Formatting only after the first submit failed the lander's pnpm check on four files; vp check --fix changed no behavior. Reviewer confirmed the earlier P3 comment stays fixed. New findings: none.
Reviews now cover 0c7c64eb5c96ea1d8921d9fe46efc30a704d938c..bcd16f2f0. Criterion 7 still met at the submitted tip bcd16f2f0.
Submission 266379-6df748a-mxqowvvo was not landed at the lander's pnpm check: formatting issues in extensions/project-git/bash.ts, extensions/workspaces/test/lander.test.ts, lib/commit-trailers.ts and test/commit-trailers.test.ts. Fixed in bcd16f2f0; vp check passed on the four files, the three fast tests passed (21 tests), and the mutation rerun passed (41 killed, 0 survived, 100%).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-16T22:17:30Z

---

Landing audit #267297 checked 6df748a: passed.
- Criterion 1: met. Commit 0abe6f5a9 adds the fast test in `extensions/project-git/test/bash.test.ts`. It prepares a call with `commitTrailers` false and asserts no `prepare-commit-msg` hook and no command with `Ultimate-Conversation`, and that `post-commit` still holds `ULTIMATE_COMMIT_LOG`. The commit message records the test passing and the failing run before the change.
- Criterion 2: met. The same fast test in `extensions/project-git/test/bash.test.ts` prepares one call with the setting absent and one with it false. It asserts the `prepare-commit-msg` command with `Ultimate-Conversation: 7` is present only when the setting is absent. Commit 0abe6f5a9 records the test passing.
- Criterion 3: met. Commit 0abe6f5a9 adds the fast test in `extensions/workspaces/test/lander.test.ts` that runs the land phase with `projectSettings {commitTrailers:false}` and a moved target. It asserts `main` is `Merge main into <tip7>` and `main^1` is `Merge <tip7> from #7 into main`, with no trailer. The commit message records the failing run before the change and the passing run after it.
- Criterion 4: met. The existing test `lands on a moved target with the queue off, without a new attempt` keeps the unchanged expectation `Merge main into <tip7>\n\nUltimate-Conversation: 7`. The diff of `extensions/workspaces/test/lander.test.ts` only adds imports and a new test, and the commit message records 18 tests on the base and 19 tests passing after the change.
- Criterion 5: met. Commit 0abe6f5a9 adds `test/commit-trailers.test.ts`, which uses real settings files, the real `projectSettings` read and `ProjectTrustStore`. It asserts user false alone, untrusted project ignored, project true over user false, project false over user true, no value as on, a non-boolean value falling through with one notice, and a rewritten file giving its new value. The commit message records it passing.
- Criterion 6: met. In the diff of 0abe6f5a9: `docs/settings.md` names `commitTrailers`, on unless `false`, with the trusted project over the user; `extensions/project-git/README.md` names it and keeps the commit events, chip and panel; `extensions/source-git/README.md` and `extensions/source-git/landings.ts` state the `from #N into` subject and the target-moved row; `extensions/coding-tools/README.md` states the asynchronous prepare step; `AGENTS.md` names `commitTrailers` in the trailer sentence.
- Criterion 7: met. The Review section `Review, #267167, range 0c7c64eb..0abe6f5a9` and the follow-up `range 0abe6f5a9..6df748aba` end at the submitted tip 6df748aba. The record lists only P3 findings, and each gives a result.

---

author: landing-audit
created: 2026-12-16T22:19:09Z

---

Landing audit #267297 checked bcd16f2: passed.
- Criterion 1: met. Audit #267297 in this conversation checked commit 6df748a. The commits since it (`6df748a..bcd16f2f0`) reformat one line of `extensions/project-git/bash.ts` and do not change `extensions/project-git/test/bash.test.ts`; token comparison shows no semantic change. The fast test still prepares a call with `commitTrailers` false, asserts no `prepare-commit-msg` hook and no command with `Ultimate-Conversation`, and asserts `post-commit` keeps `ULTIMATE_COMMIT_LOG`.
- Criterion 2: met. Audit #267297 in this conversation checked commit 6df748a. The commits since it touch `extensions/project-git/bash.ts` by line wrapping only and do not change `extensions/project-git/test/bash.test.ts`. The same fast test still asserts the `Ultimate-Conversation: 7` hook command exists only when the setting is absent.
- Criterion 3: met. Audit #267297 in this conversation checked commit 6df748a. The commit since it collapses one arrow function body in the new lander test to a single line; token comparison shows identical content. The test still runs the land phase with `projectSettings {commitTrailers:false}` and a moved target, and asserts `main` and `main^1` carry no trailer.
- Criterion 4: met. Audit #267297 in this conversation checked commit 6df748a. `git diff 6df748a...bcd16f2f0` changes only the new test in `extensions/workspaces/test/lander.test.ts`, so the existing test that expects `Merge main into <tip7>\n\nUltimate-Conversation: 7` stays unchanged.
- Criterion 5: met. Audit #267297 in this conversation checked commit 6df748a. The commit since it wraps the expected notice array in `test/commit-trailers.test.ts` and joins one line in `lib/commit-trailers.ts`; token comparison shows no behavior change. The test still covers the user and trusted project layers, the untrusted project, the non-boolean value with one notice, and the rewritten file.
- Criterion 6: met. Audit #267297 in this conversation checked commit 6df748a. `git diff --name-only 6df748a...bcd16f2f0` lists no documentation file, so the six statements of `docs/settings.md`, `extensions/project-git/README.md`, `extensions/source-git/README.md`, `extensions/source-git/landings.ts`, `extensions/coding-tools/README.md` and `AGENTS.md` are the same.
- Criterion 7: met. The Review sections `Review, #267167, range 0c7c64eb..0abe6f5a9`, `Review follow-up, range 0abe6f5a9..6df748aba` and `Review follow-up, range 6df748aba..bcd16f2f0` end at the submitted tip bcd16f2f0. The record lists only P3 findings, and each gives a result.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 356250b4a0c2208539858d00b9fa000657cedf81 on ulti-agent-main (#24069), 4 commits.

The branch adds the `commitTrailers` setting, read by the shared reader in `lib/commit-trailers.ts`. With the setting off, the bash hook adds no `Ultimate-Conversation` trailer and the two lander merge messages omit it. The fast tests prove criteria 1 to 5, the six named files hold the statements of criterion 6, and the code review covers the new tip bcd16f2f0 for criterion 7. The new commit changes formatting only, and the changed files stay inside the areas of the Files list. The landing and the push have not happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
