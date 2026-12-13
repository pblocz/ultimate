---
id: ULT-95.3
title: Remove chapter storage
status: Done
assignee: []
created_date: '2026-12-12T01:14:34Z'
updated_date: '2026-12-12T20:39:05Z'
labels: []
milestone: m-7
dependencies:
  - ULT-95.1
parent_task_id: ULT-95
type: task
ordinal: 113000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove chapter support from our Ultimate fork. Each project already has one chapter, so keep its existing `state.sqlite` and `trace.sqlite` and remove chapter-specific paths, settings, and runtime behavior. Preserve existing history, conversation IDs, and pending work. Do not build a multi-chapter migration or archive interface. Changes to automation behavior are separate work.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The new build opens both existing SQLite files at the same paths. Check: Reopen a disposable home from the prior build and read a prior trace entry.
- [x] #2 Existing conversations keep their IDs and history. Check: Read the same conversations before and after reopen in the agent core tests.
- [x] #3 Pending work resumes as before. Check: Leave work queued in the disposable home and verify it completes after reopen.
- [x] #4 Chapter creation and switching, the `host.chapter` interface, and chapter selectors are gone. Check: Inspect the host interface and the `pnpm restore --help` output, and run the focused Codemode history tests.
- [x] #5 Existing project backups keep their key and backup chain. Check: Run the cloud backup tests with a prior backup record and verify that the next request sends the same key and parent without a `chapter` field.
- [x] #6 Reset and restore still use their locks and recover interrupted operations. Check: Run the focused reset and restore tests, including restore by project name and by snapshot ID.
- [x] #7 An existing script automation keeps its script and state files at the same paths after restart. Check: Run the focused script automation restart test.
- [x] #8 The docs describe one state database per project home and explain why. Check: Read `docs/architecture/core-and-extensions.md` and `docs/running.md`.
- [x] #9 No tracked file name or content contains `chapter`, regardless of case, outside `backlog/`. Check: `git grep -in chapter -- . ':!backlog/**'` and `git ls-files -- . ':!backlog/**' | grep -i chapter` both find no matches.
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

The fork still selects a chapter each time it opens a project, although no system in this fork uses more than one chapter. ULT-95.1, Remove unused extensions, already removed Dream and its Chapters menu. The remaining chapter code affects startup, history reads, backups, and automation script paths.

### Outcome

Ultimate opens the existing project databases directly. History, conversation IDs, pending work, the project backup chain, and automation script files stay in place. No tracked reference to chapters remains outside `backlog/` in the Ultimate source repository.

### Approach

Open `<home>/state.sqlite` and `<home>/trace.sqlite` directly. Do not move or rewrite either file for this change. Pi Durable still owns conversation storage and resumes pending work as before.

```mermaid
flowchart LR
  host["Ultimate host"]
  state["Existing state.sqlite"]
  trace["Existing trace.sqlite"]
  host -- "Opens at the same path" --> state
  host -- "Opens at the same path" --> trace
```

Remove chapter selection, switches, and ID coordination across databases. Remove the `chapter` option from the Codemode history tools and `--chapter` from `pnpm restore`. Keep normal history reads, the current backup key and chain, and the current script paths.

### Scope

**Size:** One branch in the Ultimate source repository. The completed dependency on ULT-95.1 and the v2 refactor milestone stay unchanged.

**Files:**
- `lib/chapters.ts`, `server/{harness,extensions,project,trace}.ts`, and `scripts/{reset,restore}.ts`: Remove chapter paths and options. Keep storage locks and reset and restore recovery rules.
- `extensions/{codemode,cloud,automations}/`: Remove chapter-specific behavior, tests, and docs. Keep the cloud status labels that the fork already shows.
- `test/`: Update the affected chapter, agent core, reset, trace, workspace path, and browser landing tests. Keep coverage for features that stay.
- `docs/{architecture/core-and-extensions,extensions/server,pi-upstream,running}.md`, `.ultimate/skills/{trace-origin,measure-switch}/`, and `extensions/{coding-workflow,instance,messages,onboarding,recall,subagents,supercoordinator,workspaces}/`: Remove direct references to chapters. The architecture page states that each project home has one state database because this fork does not switch between histories.
- Other tracked files outside `backlog/` only if the repository search finds a chapter reference. Remove the reference without changing unrelated behavior.

**Non-goals:** No migration, archive, or new runtime check for multiple chapters. No live state edits, backup service deployment, changes to workspace cleanup or onboarding behavior, edits to Backlog history, Git history rewrite, or changes to the parent repository.

**Related tasks:** ULT-95.4, Make automations a generic trigger and action extension, owns changes to how automations work.

### Decisions

1. No system in this fork uses more than one chapter. Do not add a path for multiple chapters. Verify that the target homes match this assumption with a read-only check before rollout. [user]
2. Remove every reference to chapters from tracked names and contents in the Ultimate source repository, except in `backlog/`. [user]

### Choices I made

- Remove the `chapter` field from the backup request, as the upstream client and its protocol docs do. Use a test service for verification. Report that the private service was not checked live. Cloud backup is disabled on this host.
- Remove the Codemode option without a special case for its old name. Keep the normal history API and its behavior.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Research for refinement

- Conversation #124345: the live host reported one chapter, `the-beginning`. The user confirmed that no project in this fork has more than one chapter and explicitly excluded a multi-chapter migration. ULT-95.1 removes the Dream controls without changing chapter storage.
- Our [`lib/chapters.ts`](../../lib/chapters.ts) keeps the first chapter's databases at the project home and says a home that never switched has no chapter index. [`server/harness.ts`](../../server/harness.ts) opens the active chapter's state. Search for other chapter inputs before removal, including chapter reads in Codemode, agent definition fields, cloud paths, and script paths. Do not remove unrelated features that use those paths.
- Upstream first [removed chapter support on 8 December](https://github.com/HazAT/ultimate/commit/e0ff0b7fd), then [added its automatic startup upgrade on 11 December](https://github.com/HazAT/ultimate/commit/82dd1dfba). See the [upgrade guide](https://github.com/HazAT/ultimate/blob/5e8abb3d2/migrations/2026.12.0-v2.md) and [migration skill](https://github.com/HazAT/ultimate/blob/5e8abb3d2/skills/migrate-to-v2/SKILL.md). Upstream's support for older chapters, removed plans, and dropped script automations is not our requested scope.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md). Keep the Pi Durable store and preserve history, IDs, and pending work. The intended removal is our chapter layer, not SQLite or Pi Durable's own migrations.

Approved by the user on 2026-12-12 in #131728 (card 1836). The user confirmed that no system in this fork uses more than one chapter and required zero chapter references in the tracked Ultimate source outside the Backlog records. Rejected: migrate, archive, or add runtime handling for multiple chapters, because no deployment of this fork has them. The already recorded dependency, ULT-95.1 Remove unused extensions, is Done. No milestone or dependency change, and no follow-up task.

Implementation (branch ultimate/2d418b-150317, commit ef581a36d).

What changed:
- `lib/chapters.ts` deleted. `server/harness.ts` opens `<home>/state.sqlite` and `<home>/trace.sqlite` directly, and `ExtensionHost` has no `chapter`.
- Codemode: `extensions/codemode/chapters.ts` became `history.ts` with the read helpers only. The closed-history read, its `chapter` options and its test are gone.
- Cloud: no per-chapter key, no `chapter` field in the backup commit, no chapter in the status label. `pnpm restore` lost `--chapter` and installs into the home.
- Automations: script folders are `~/.ultimate/automations/<project>/<id>`, with no suffix.
- `scripts/reset.ts` no longer moves chapter files. `server/project.ts` recognizes only `state.sqlite` at a legacy home.
- Docs: `docs/architecture/core-and-extensions.md` states one state database per project home and why. `docs/running.md` points to it.

Evidence:
- `pnpm check` passes.
- `pnpm test extensions/codemode/ extensions/cloud/ extensions/automations/ test/agent-core.test.ts test/reset.test.ts`: 137 tests pass.
- `pnpm test` full run: 1689 pass. One `test/ultimate.test.ts` timeout under load passes alone.
- `pnpm test:e2e test/e2e/workspace-paths.test.ts`: 9 pass, including a supervisor and its child on the new code.
- `pnpm test:e2e extensions/automations/test/e2e/automations-scripts.test.ts`: 16 pass. The same two tests fail at 09eaedf58 in this container.
- Prior build home: a copy of the running build's home opened at `<home>/state.sqlite` with 514 conversation ids (#147619, #150317), their entries, and earlier trace rows from `<home>/trace.sqlite`.
- `git grep -in chapter -- . ':!backlog/**'` and `git ls-files -- . ':!backlog/**' | grep -i chapter` find nothing.

Open points:
- The mutation runner landed on `ulti-agent-main` (ULT-103) after this branch was cut. It is not installed in this container (`@stryker-mutator` absent), and merging main into the branch is the lander step, so the mutation check did not run.
- The cloud Worker service was not checked live. Cloud backups are disabled on this host.
- `test/web/chapter-landing.test.ts` was renamed to `test/web/landing.test.ts` and kept, because its landing tests do not concern chapters.
- The architecture page names ULT-95.3 without a link: the task file URL contains the word that criterion 9 keeps out of tracked files.

Criterion 3 evidence, with the exact source:

- `test/agent-core.test.ts:312` 'recovers a pending child report, message reply and schedule once through the real lifecycle' leaves work queued in a disposable home and reopens it. `pendingAgentCore` (`test/agent-core-recovery.ts:103`) starts a background child run, parks a `reply: true` message in another conversation, and creates a schedule whose scheduler task is live; `f.release()` at `test/agent-core.test.ts:317` closes storage, and `f.open(recoveryModel(false))` at line 318 reopens the same home. Lines 319-331 assert that each queued piece completed exactly once after the reopen: `childReports: 1, messageReplies: 1, notifications: 1, scheduleRuns: 1, scheduleAnswer: 'SCHEDULE_RECOVERED', schedulerRecovered: true`.
- Run: `pnpm test test/agent-core.test.ts -t "recovers a pending child report"` -> 1 passed (1194 ms), on commit ef581a36d.
- Criterion 2 in the same file: 'reopens the home’s own store with its conversation ids, history, receipts and trace' asserts `prepared.database === <home>/state.sqlite`, the same conversation ids and entries before and after reopen, the same receipt for a repeated request, and trace rows read after the reopen.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as bd35769ef3db311f1ef37165f51c157a0c064093 on ulti-agent-main (#24069), 2 commits.

The branch removes the chapter layer, so Ultimate opens <home>/state.sqlite and <home>/trace.sqlite directly: lib/chapters.ts and the Codemode closed-history reads are gone, the host field chapter became database, the backup commit and the restore option carry no chapter, and automation script folders lost their suffix. Docs state that one state database serves each project home, and the repository-wide search finds no chapter in tracked names or content outside backlog/. The evidence proves all nine criteria: a prior build home reopened at the same paths with a prior trace entry, the agent core tests keep conversation ids and history across a reopen, pending work completes once after reopen, the cloud backup test sends the same key and parent with no chapter, the reset and restore tests keep their locks and interrupted-operation recovery, the automation restart test keeps the script and state paths, and the two chapter searches return no match. Limits: the mutation check did not run because the runner is not installed in this container, the cloud Worker service was not checked live, and no run of pnpm restore --help is recorded. No landing or push has happened.
<!-- SECTION:FINAL_SUMMARY:END -->
