---
id: ULT-195
title: Guide agents on configuring environment variables for skills and tools
status: Done
assignee: []
created_date: '2026-12-23T17:50:12Z'
updated_date: '2026-12-23T19:02:19Z'
labels:
  - docs
  - tools
milestone: m-4
dependencies: []
type: feature
ordinal: 235000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I mean we already have guidance about other features of Ultimate, so I would think that we would need some kind of guidance, even if it's in one of the skills, about how to manage environment variables. So for example, I have one agent that wants to add a variable to work with a skill, it needs to know that this feature exists and where to add it."

Ultimate now loads env files into the server process environment at startup and reloads them live (ULT-191.1 and ULT-191.2). The behavior is documented in `docs/settings.md`, `docs/running.md` and `docs/architecture/core-and-extensions.md`, but no prompt section, `AGENTS.md` file or skill tells an agent that the feature exists or where to put a variable.

A direct attempt earlier added a skill and README edit without a task; both that commit and its revert were removed from the history. This task is the place to decide the guidance and its placement in refinement.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The system prompt's `environment` section names the user env file under the user home and the project env file under the shared workspace, not under the conversation's working directory. Check: one fast test of the rendered `environment` section for a conversation in another folder asserts both computed paths appear and that folder's `.ultimate/env` does not.
- [x] #2 The section states that the project env file applies only when the project is trusted, refers secrets through the Secrets panel as `${SECRET_NAME}`, says direct `PATH` is blocked, names `PATH_PREPEND` and `PATH_APPEND`, and links the installed `docs/settings.md#environment-files`. Check: one fast test of the rendered `environment` section asserts those facts.
- [x] #3 The existing `environment` assertions for the server process environment sentence, effective working directory, shared workspace and installed application stay true. Check: the existing prompt assertions for those facts pass unchanged before and after the change.
- [x] #4 `extensions/prompt/README.md` describes the env-file pointer in the `environment` section and names `docs/settings.md#environment-files` as the full reference. Check: read `extensions/prompt/README.md`; it states that the section names the env files and points to `docs/settings.md#environment-files`.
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

Ultimate loads `~/.ultimate/env` and a trusted `<project>/.ultimate/env` into the server process environment at startup and reloads them live. `docs/settings.md#environment-files` holds the full rules. No system prompt text tells an agent that the feature exists or where to put a value.

**Why:** The user's words: "I mean we already have guidance about other features of Ultimate, so I would think that we would need some kind of guidance, even if it's in one of the skills, about how to manage environment variables. So for example, I have one agent that wants to add a variable to work with a skill, it needs to know that this feature exists and where to add it." Success: an agent that needs a value for a skill, tool, command or extension knows where the env files are and what to do for a secret and for `PATH`.

### Outcome

Every agent's system prompt names the two env files, the Secrets panel reference, the `PATH` keys and the installed env reference, without carrying the full rules.

### Approach

Append one fixed paragraph to the `environment` section in the core `prompt` extension (`extensions/prompt/server.ts`). The section is in every prompt because `prompt` is core tier. The paragraph is:

```
Environment files: put values for skills, tools, commands and extensions in <userHome>/.ultimate/env (every project) or <projectRoot>/.ultimate/env (only when the project is trusted). For a secret, add it in the Secrets panel (⌘K → Secrets) and reference it as ${SECRET_NAME} in a value. Direct PATH is blocked; use PATH_PREPEND or PATH_APPEND. Full reference: <ultimateRoot>/docs/settings.md#environment-files.
```

`<userHome>`, `<projectRoot>` and `<ultimateRoot>` are the host's user home, shared workspace and installed application paths. The text is the same on every turn, so the prompt stays cached. The trust rule uses fixed words and does not read the current trust state. All other rules remain in `docs/settings.md#environment-files`. Add one sentence to `extensions/prompt/README.md` that describes this pointer.

### Scope

**Size:** small change.

**Non-goals:**
- Do not add the env-file syntax, `${NAME}` resolution order, full blocklist, notices, reload behavior or restart behavior to the system prompt.
- Do not add a skill, a new extension or a `self` guidance entry.
- Do not change how env files load, reload, apply trust or report notices.
- Do not change the existing `environment` facts.

**Files:**
- `extensions/prompt/`: `server.ts` adds the paragraph to the `environment` section; `README.md` describes the pointer.

### Decisions

1. Placement: a fixed paragraph in the core `prompt` extension's `environment` section, with the installed `docs/settings.md#environment-files` as the full reference. The user chose this after an Opus 5.5 review. Rejected: a skill in `self`, because `self` is optional and an agent does not open a skill it does not know exists. [user]
2. Content: keep the prompt text minimal because it loads in every prompt. Drop live reload and restart, the skill/extension reading rule and the other details that the docs hold. [user]
3. The paragraph names the files to use and omits the sentence "A project root `.env` is not read." [user]
4. The lasting placement rule is recorded in `docs/architecture/patterns.md` under "Text that models read". Committed on this refinement branch as `88d926dbc`. [user]

### Choices I made

- Render the actual paths from `host.userHome`, `host.projectRoot` and `host.ultimateRoot`, not `~` or placeholder names. Reason: the user env file follows the configured user home, and a conversation in another checkout must see the shared workspace's file.
- Append the paragraph to the existing `environment` section instead of adding a new section key. Reason: it is one more fixed fact about the process environment.
- Keep the paragraph for every agent, including an agent with no file reader. Reason: the text is short and stays fixed for prompt caching.
- Cover the paragraph with a fast test of the rendered `environment` section. Reason: it proves the computed paths without a server start.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #361012: The user chose the placement: a short always-on paragraph in the core `prompt` extension's `environment` section (`extensions/prompt/server.ts`), with the installed `docs/settings.md#environment-files` as the full reference. The user asked for an Opus 5.5 review first; it recommended this placement over a skill in `self` (optional, so disabling `self` would remove the guidance while env files still load; an agent that does not know the feature exists will not open a skill), a pointer plus a skill, an existing skill, a new guidance-only extension, the `secrets` section, docs only, or the repository `AGENTS.md`. The paragraph has fixed text and computed paths so the prompt stays cached.

Refinement in progress, #361012: Correction from the user on the prompt text. The draft paragraph had too much detail because the text loads in every prompt: drop live reload and restart behavior, the skill/extension reading rule, and other details that the installed `docs/settings.md#environment-files` already holds. The paragraph should stay minimal: say that the environment files exist, give the path caveats (trusted project file, project root `.env` not read, PATH keys), add a short note about Secrets, and point to the documentation for the rest.

Refinement in progress, #361012: The user corrected the prompt text again: remove the "A project root `.env` is not read." sentence completely; the paragraph already names the files to use. Final prompt text has five sentences: the two env files with the trust condition, the Secrets panel `${SECRET_NAME}` reference, the blocked direct `PATH` with `PATH_PREPEND` and `PATH_APPEND`, and the installed `docs/settings.md#environment-files` link.

Refinement in progress, #361012: Independent refinement review of Draft 1 (refinement-review agent). Evidence gaps: 0. The review confirmed `host.userHome` and `host.projectRoot` match `server/harness.ts`, the anchor exists, the text stays cacheable, and criteria 1 and 2 use the direct section render boundary.
- Minor 1, fixed in the draft: criterion 2 names the facts to assert (trust words, `${SECRET_NAME}`, `PATH_PREPEND`, `PATH_APPEND`, joined `docs/settings.md#environment-files` path) so surviving string mutants are visible in the mutation run.
- Minor 2, no change: the paragraph stays in the section for an agent with no file reader; the user chose a fixed short text for prompt caching.
- Too much 1, fixed in the draft: removed the test file name from Choices and from criteria 1 and 2; they now say "a fast test of the rendered `environment` section".
- Documentation gap 1 (the user): propose a lasting rule in `docs/architecture/patterns.md` under "Text that models read" that a core feature every agent must know gets a short pointer in an always-on core prompt section, with the rules in the installed docs.

Refinement in progress, #361012: Documentation gap 1 resolved. The user agreed to add the lasting rule to `docs/architecture/patterns.md` under "Text that models read": a core feature every agent must know about gets a short pointer in an always-on core prompt section that names the feature, where to set or read its value, the installed documentation for the full rules, and does not rely on a skill in an optional extension. Committed on this refinement branch as `88d926dbc` (only `docs/architecture/patterns.md`). The branch will land it when refinement finishes.

Draft 2 (unapproved), #361012

# Guide agents on configuring environment variables for skills and tools

### Problem

Ultimate loads `~/.ultimate/env` and a trusted `<project>/.ultimate/env` into the server process environment at startup and reloads them live. `docs/settings.md#environment-files` holds the full rules. No system prompt text tells an agent that the feature exists or where to put a value.

**Why:** The user's words: "I mean we already have guidance about other features of Ultimate, so I would think that we would need some kind of guidance, even if it's in one of the skills, about how to manage environment variables. So for example, I have one agent that wants to add a variable to work with a skill, it needs to know that this feature exists and where to add it." Success: an agent that needs a value for a skill, tool, command or extension knows where the env files are and what to do for a secret and for `PATH`.

### Outcome

Every agent's system prompt names the two env files, the Secrets panel reference, the `PATH` keys and the installed env reference, without carrying the full rules.

### Approach

Append one fixed paragraph to the `environment` section in the core `prompt` extension (`extensions/prompt/server.ts`). The section is in every prompt because `prompt` is core tier. The paragraph is:

```
Environment files: put values for skills, tools, commands and extensions in <userHome>/.ultimate/env (every project) or <projectRoot>/.ultimate/env (only when the project is trusted). For a secret, add it in the Secrets panel (⌘K → Secrets) and reference it as ${SECRET_NAME} in a value. Direct PATH is blocked; use PATH_PREPEND or PATH_APPEND. Full reference: <ultimateRoot>/docs/settings.md#environment-files.
```

`<userHome>`, `<projectRoot>` and `<ultimateRoot>` are the host's user home, shared workspace and installed application paths. The text is the same on every turn, so the prompt stays cached. The trust rule uses fixed words and does not read the current trust state. All other rules remain in `docs/settings.md#environment-files`. Add one sentence to `extensions/prompt/README.md` that describes this pointer.

### Scope

**Size:** small change.

**Non-goals:**
- Do not add the env-file syntax, `${NAME}` resolution order, full blocklist, notices, reload behavior or restart behavior to the system prompt.
- Do not add a skill, a new extension or a `self` guidance entry.
- Do not change how env files load, reload, apply trust or report notices.
- Do not change the existing `environment` facts.

**Files:**
- `extensions/prompt/`: `server.ts` adds the paragraph to the `environment` section; `README.md` describes the pointer.

### Decisions

1. Placement: a fixed paragraph in the core `prompt` extension's `environment` section, with the installed `docs/settings.md#environment-files` as the full reference. The user chose this after an Opus 5.5 review. Rejected: a skill in `self`, because `self` is optional and an agent does not open a skill it does not know exists. [user]
2. Content: keep the prompt text minimal because it loads in every prompt. Drop live reload and restart, the skill/extension reading rule and the other details that the docs hold. [user]
3. The paragraph names the files to use and omits the sentence "A project root `.env` is not read." [user]
4. The lasting placement rule is recorded in `docs/architecture/patterns.md` under "Text that models read". Committed on this refinement branch as `88d926dbc`. [user]

### Choices I made

- Render the actual paths from `host.userHome`, `host.projectRoot` and `host.ultimateRoot`, not `~` or placeholder names. Reason: the user env file follows the configured user home, and a conversation in another checkout must see the shared workspace's file.
- Append the paragraph to the existing `environment` section instead of adding a new section key. Reason: it is one more fixed fact about the process environment.
- Keep the paragraph for every agent, including an agent with no file reader. Reason: the text is short and stays fixed for prompt caching.
- Cover the paragraph with a fast test of the rendered `environment` section. Reason: it proves the computed paths without a server start.

### Acceptance criteria

1. The system prompt's `environment` section names the user env file under the user home and the project env file under the shared workspace, not under the conversation's working directory. Check: one fast test of the rendered `environment` section for a conversation in another folder asserts both computed paths appear and that folder's `.ultimate/env` does not.
2. The section states that the project env file applies only when the project is trusted, refers secrets through the Secrets panel as `${SECRET_NAME}`, says direct `PATH` is blocked, names `PATH_PREPEND` and `PATH_APPEND`, and links the installed `docs/settings.md#environment-files`. Check: one fast test of the rendered `environment` section asserts those facts.
3. The existing `environment` assertions for the server process environment sentence, effective working directory, shared workspace and installed application stay true. Check: the existing prompt assertions for those facts pass unchanged before and after the change.
4. `extensions/prompt/README.md` describes the env-file pointer in the `environment` section and names `docs/settings.md#environment-files` as the full reference. Check: read `extensions/prompt/README.md`; it states that the section names the env files and points to `docs/settings.md#environment-files`.
5. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review of Draft 1 by the `refinement-review` agent, #361012.

- Evidence gap: none.
- Documentation gap 1 (the user): fixed. The user agreed to add the lasting rule to `docs/architecture/patterns.md` under "Text that models read". Committed as `88d926dbc` on this refinement branch.
- Minor 1 (criterion 2 test assertions): fixed. Criterion 2 names the facts to assert so any surviving string mutant is visible in the mutation run.
- Minor 2 (agents with no file reader): no change. The paragraph stays fixed and short for prompt caching; recorded in Choices I made.
- Too much 1 (test file name): fixed. Removed the test file name from Choices and from criteria 1 and 2; they name the rendered `environment` section instead.

Approved by the user on 2026-12-23 in #361012. Approved draft: Draft 2 (unapproved), #361012.

Rejected: a new skill in `self`, because `self` is optional and an agent does not open a skill it does not know exists. Rejected: a separate pointer plus a skill, an existing skill, a docs-only approach, a new guidance-only extension, the `secrets` section, and the repository `AGENTS.md`, because the guidance belongs with the always-on core that owns the env layer, and every agent must see it.

Refinement review (Draft 1 to Draft 2, #361012): Evidence gaps: none. Documentation gap 1 (the user): fixed by the user's agreement to add the lasting placement rule to `docs/architecture/patterns.md` under "Text that models read", committed as `88d926dbc` on this refinement branch. Minor 1 (criterion 2 assertions): fixed; criterion 2 names the facts to assert. Minor 2 (agents with no file reader): no change; the short fixed paragraph stays for prompt caching and is in Choices I made. Too much 1 (test file name): fixed; Choices and criteria 1 and 2 name the rendered `environment` section instead of a test file.

This refinement branch lands only `docs/architecture/patterns.md` in commit `88d926dbc` (the agreed lasting rule). The task's code changes follow in its implementation branch.

Implementation, #362018:

Commit `01777be37fbc9049829e6a5ee48b9f2225f10e62` ("Name the env files in the prompt environment section") on branch `ultimate/2d418b-362018`.

Files changed:
- `extensions/prompt/server.ts:420`: appended the fixed Environment files paragraph to the `environment` section, with computed paths from `host.userHome`, `host.projectRoot` and `host.ultimateRoot`, the trust wording, the Secrets panel `${SECRET_NAME}` reference, blocked direct `PATH` with `PATH_PREPEND`/`PATH_APPEND`, and the installed `docs/settings.md#environment-files` reference.
- `extensions/prompt/README.md`: describes the env-file pointer in the `environment` section and names `docs/settings.md#environment-files` as the full reference.
- `extensions/prompt/test/environment-section.test.ts`: new fast test of the rendered `environment` section at the extension boundary.

Acceptance evidence:
1. `extensions/prompt/test/environment-section.test.ts` "names the user home and shared workspace env files, not the working folder one" renders the section for `cwd=/home/test-user/another-checkout` and asserts `join(userHome, '.ultimate/env')` and `join(projectRoot, '.ultimate/env')` appear and `join(cwd, '.ultimate/env')` does not. Failed at base `766e109a3` (2 tests failed: expected `/home/test-user/.ultimate/env`, and expected `only when the project is trusted`); passed after the change.
2. Same file, "states trust, secrets, blocked PATH and the installed env reference" asserts `only when the project is trusted`, `Secrets panel (⌘K → Secrets)`, `${SECRET_NAME}`, `Direct PATH is blocked`, `PATH_PREPEND`, `PATH_APPEND` and `join(ultimateRoot, 'docs/settings.md') + '#environment-files'`. Passed after the change (3/3 in the file).
3. `pnpm test --run extensions/prompt/ test/prompt.test.ts test/profile-prompt.test.ts` passed (8 files, 32 tests); `pnpm test --run test/server.test.ts -t "names its own web URL in the prompt"` passed (1 test). Existing assertions for the effective working directory, shared workspace, installed application, server process environment sentence and UI line stayed unchanged and pass.
4. `extensions/prompt/README.md` was edited and read; it states that the section names the user and project env files and points to `docs/settings.md#environment-files` for the full rules.
5. Review recorded below.

Checks:
- Failing run (base `766e109a3` + new test): `pnpm test --run extensions/prompt/test/environment-section.test.ts` -> 2 failed.
- Passing run: `pnpm test --run extensions/prompt/ test/prompt.test.ts test/profile-prompt.test.ts` -> 8 files, 32 passed; targeted `test/server.test.ts` test -> 1 passed.
- `pnpm exec vp check --no-fmt extensions/prompt/server.ts extensions/prompt/test/environment-section.test.ts` -> pass (no lint errors, no type errors).
- Mutation: `pnpm test:mutation --mutate extensions/prompt/server.ts:420-420 --testFiles extensions/prompt/test/environment-section.test.ts,test/prompt.test.ts,test/profile-prompt.test.ts,test/server.test.ts` -> 6 killed, 0 survived, 100% score. A first run had one survivor: StringLiteral at `extensions/prompt/server.ts:420:202` (`''` fallback became `"Stryker was here!"`). Fixed by adding the fast test "leaves out the UI line when the host serves no web channel" in `extensions/prompt/test/environment-section.test.ts`; rerun killed it. Static mutants are ignored by `ignoreStatic: true`; the changed line has no static mutant.

Drift from the approved plan: none. The change matches the chosen placement, prompt text and files. One additional regression test in the task's test file covers the no-UI fallback that the mutation run exposed; tests serving the task need no scope approval.

Review, #362536, range 766e109a3..01777be37: APPROVED
- No findings (P0 to P3: none).
Decisions: none. Unapproved decisions: none. Divergence from the task: none.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-23T18:56:05Z

---

Landing audit #362630 checked 01777be: passed.
- Criterion 1: met. extensions/prompt/test/environment-section.test.ts renders the environment section for cwd=/home/test-user/another-checkout and asserts join(userHome, '.ultimate/env') and join(projectRoot, '.ultimate/env') appear and join(cwd, '.ultimate/env') does not. The commit message records that this test failed at base 766e109a3 and passed after the change.
- Criterion 2: met. The new test asserts 'only when the project is trusted', 'Secrets panel (⌘K → Secrets)', '${SECRET_NAME}', 'Direct PATH is blocked', PATH_PREPEND, PATH_APPEND and join(ultimateRoot, 'docs/settings.md') + '#environment-files'. The commit message records that it passed.
- Criterion 3: met. Commit 01777be37 does not change the existing assertions in test/prompt.test.ts and test/profile-prompt.test.ts. Its message records that pnpm test --run extensions/prompt/ test/prompt.test.ts test/profile-prompt.test.ts passed, 8 files and 32 tests.
- Criterion 4: met. extensions/prompt/README.md in commit 01777be37 states that the environment section names the user and project env files and points to docs/settings.md#environment-files for the full rules.
- Criterion 5: met. The task notes hold 'Review, #362536, range 766e109a3..01777be37: APPROVED' with no findings. The range ends at the submitted tip 01777be37.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 3684dd78a66cf2f1a803668762321f67c5af6f83 on ulti-agent-main (#24069), 2 commits.

The prompt's environment section now names the user home and shared workspace env files, the trust rule, the Secrets panel reference, the PATH keys and the installed env docs link. Extensions/prompt/README.md describes the pointer. Fast tests of the rendered section failed before the change and passed after it, and the existing prompt assertions pass. A recorded review by #362536 covers the tip with no findings.
<!-- SECTION:FINAL_SUMMARY:END -->
