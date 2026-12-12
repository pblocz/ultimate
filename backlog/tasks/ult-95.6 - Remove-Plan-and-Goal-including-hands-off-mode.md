---
id: ULT-95.6
title: Remove Plan and Goal, including hands-off mode
status: To implement
assignee: []
created_date: '2026-12-12T01:56:30Z'
updated_date: '2026-12-12T12:05:36Z'
labels: []
milestone: m-7
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 117000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Remove the separate `plan` and `goal` extensions and their tools. Remove Go hands-off, its reminders and reports for new work, and the associated controls. Keep Backlog and the active task as the record of work. Do not merge Plan into Goal, introduce a replacement ledger, or delete existing conversation history.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `pnpm check` passes, with no `extensions/plan` or `extensions/goal` folder and no entry for them in `docs/pi-upstream.md`. Check: `pnpm check`, and the tool list of a fresh server printed in the report, which holds neither tool.
- [ ] #2 The UI shows no Goal or Plan control: no Cmd+K Go hands-off, no Hands-off status mark, no plan pill on the Agent surface and no task chip in the Tasks view. Check: the worktree's own server in a browser, at desktop width and at 390 px.
- [ ] #3 An old conversation that holds `plan` calls and `goal.started`, `goal.report` and `goal.note` entries still opens: the calls show as tool cards, the entries as unknown-entry blocks, and nothing fails to render. Check: a seeded conversation on the worktree's own server.
- [ ] #4 No text names the removed shapes: no `plan` or `goal` tool reference, no hands-off line, no `goal.` entry kind and no `conversations.task` or `conversations.epic` point, outside the records under `backlog/` and `plans/` and outside the ordinary word "plan". Check: a search of `AGENTS.md`, `README.md`, `docs/`, `extensions/`, `web/` and `.ultimate/`.
- [ ] #5 `pnpm test` and `pnpm test:e2e` pass. Check: both commands.
- [ ] #6 `docs/architecture/core-and-extensions.md` states that Backlog is the only record of work, and why. Check: read the page.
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

The fork records work in three places. The Backlog ledger holds the real task. The Plan extension holds its own epics and tasks behind a `plan` tool, with a prompt section, a panel on the Agent surface and a task chip in the In-flight and Tasks rows. The Goal extension holds hands-off goals behind a `goal` tool, with Cmd+K **Go hands-off**, two cards, a status-line mark and an automation that wakes the conversation every 30 minutes. An agent can write the same work twice, and hands-off mode lets @ultimate decide for the user.

**Why:** ULT-95, v2 refactor, reduces the fork to what we use. In conversation #124345 the user chose to remove Plan and Goal together, including hands-off mode, and to keep Backlog and the active task as the record of work.

### Outcome

Ultimate has one ledger: Backlog with the active task. There is no `plan` or `goal` tool, no hands-off command or mark, no plan panel or task chip, and no goal reminder.

### Approach

Delete `extensions/plan` and `extensions/goal` with their tests and READMEs. Then remove each thing that points at them.

```mermaid
flowchart LR
  plan["Plan extension"]
  goal["Goal extension"]
  section["plan prompt section"]
  points["conversations.task and conversations.epic"]
  rows["In-flight rows, Tasks view"]
  surface["Agent surface: plan pill and panel"]
  controls["Go hands-off, Hands-off mark, two cards"]
  auto["goal reminder automation"]

  plan --> section
  plan --> points
  points --> rows
  plan --> surface
  goal --> controls
  goal --> auto
```

- `conversations` declares the `conversations.task` and `conversations.epic` points only for Plan. Remove the points, the three `Provided` uses in `coding-workflow` with `EpicLine` and the chip in the Tasks view, and the `Provided` use in `subagents`.
- `tasks/kinds.ts` loses its two goal task labels; `sounds` loses the `plan` tool sound; the automations test's `wants` list loses `goal`.
- The supercoordinator definition and the two coding-workflow skills stop naming `goal` and `plan`.
- `docs/pi-upstream.md` loses the two entries, which `pnpm check` requires. The other docs, examples, the Documents tab's empty-state sentence and the project skill stop naming the removed features.
- A test that used Plan or Goal as a sample extension, or as its subject, changes with the removal.

Stored data stays. Every stored document remains, including `ultimate.plan`, `ultimate.plan.tasks`, `ultimate.plan.receipt`, `plan.started` and `goal`, and nothing reads them after this. An old `plan` call still shows a tool card; an old `goal.started`, `goal.report` or `goal.note` entry shows as the unknown-entry block.

### Scope

**Size:** one branch.

**Non-goals:**

- Do not merge Plan into Goal, and do not build a replacement ledger.
- Do not delete stored history: conversation entries, the stored documents and their rows stay.
- Do not write a migration. No goal is open in this installation; a stale `Goal reminder, goal N` automation is deleted by the user in the Automations panel.
- Do not remove another extension. ULT-95.1, Remove unused extensions, owns `todos`, `keep-warm`, `dream` and the others; ULT-95.11, Remove debug, owns `debug`.
- Do not change Backlog, its workflow, or the `task` setting that links a branch to a task.
- Do not change how the Documents tab works; only its empty-state example sentence changes.
- Do not change the parent repository `/repo`: this branch runs in a worktree of `/repo/src`, so it cannot. The files there that still name Plan and Goal, and the new text for them, are in the notes.

**Files:**

- `extensions/plan/`, `extensions/goal/`: deleted, with their tests and READMEs.
- `extensions/conversations/ui.tsx`, `extensions/conversations/README.md`: the two points.
- `extensions/tasks/web.tsx`, `extensions/tasks/kinds.ts`, `extensions/tasks/README.md`, `extensions/tasks/test/web/tasks-rows.test.ts`: the chip, the goal task labels and the test mock.
- `extensions/coding-workflow/rows.tsx`, `extensions/coding-workflow/sidebar.tsx`, `extensions/coding-workflow/README.md`, `extensions/coding-workflow/skills/branch-work/SKILL.md`, `extensions/coding-workflow/skills/how-ultimate-works/SKILL.md`: the three `Provided` uses, `EpicLine` and its use in the sidebar row, the plan chip sentences, the `plan` guidance and the hands-off line.
- `extensions/subagents/web.tsx`, `extensions/subagents/messages.tsx`, `extensions/subagents/README.md`: the `Provided` use and the plan chip sentence.
- `extensions/supercoordinator/agents/ultimate.md`: the `goal` tool in the list and the `goal.note` rule.
- `extensions/sounds/agents.ts`: the `plan` tool sound.
- `extensions/documents/web.tsx`: the empty-state example sentence.
- `extensions/automations/README.md`, `extensions/automations/test/automations-scripts.test.ts`, `extensions/README.md`, `extensions/lineage/README.md`, `extensions/self/skills/write-extension/SKILL.md`: the sentences, the `wants` list and the examples that name the removed features.
- `AGENTS.md`, `README.md`, `docs/pi-upstream.md`, `docs/settings.md`, `docs/extensions/core-tier.md`, `docs/extensions/documents.md`, `docs/architecture/core-and-extensions.md`, `web/src/sdk/types.ts`: the same, plus the record of the lasting decision in the architecture page.
- `.ultimate/skills/trace-origin/SKILL.md`: the line about a goal decision.
- Tests that use Plan or Goal: `test/extension-enablement.test.ts`, `test/profile-prompt.test.ts`, `test/lint-api.test.ts`, `test/web/registry.test.ts`, `test/e2e/default-destination.test.ts`, `test/e2e/workspace-recreation-runner.ts`, `extensions/codemode/test/codemode.test.ts`, `extensions/lineage/test/lineage.test.ts` with `lineage-fixture.ts` and `test/e2e/lineage-catchup.test.ts`, `extensions/onboarding/test/onboarding.test.ts` and `onboarding-flow.test.ts`, `extensions/automations/test/e2e/schedule-only.test.ts`.

**Related tasks:**

- ULT-95.1, Remove unused extensions: it removes `todos`, `keep-warm` and `dream`, so it edits the same test files (`test/e2e/default-destination.test.ts`, `test/profile-prompt.test.ts`, the automations e2e). Either can go first.
- ULT-95.4, Make automations a generic trigger and action extension: it waits for this task, because the goal reminder is a built-in automation it would otherwise have to handle.

### Decisions

1. Remove Plan and Goal, including hands-off mode, and keep Backlog with the active task as the record of work. [user]
2. Do not merge them into one ledger, and do not add a replacement. [user]
3. The docs, skills and agent definitions that name Plan or Goal change in this task; the final cleanup task keeps only what remains. [user]
4. The two parent-repository files are recorded in the notes, and no follow-up task is filed. [user]
5. Old hands-off entries get no read-only card: the Goal shape goes completely, and the folded unknown-entry block shows them. [user]

### Choices I made

- Remove the `conversations.task` and `conversations.epic` points and their users: Plan was their only provider, so they would show nothing.
- Keep the lineage test that branches from a tally, without its plan seeding and its two plan assertions; delete only the two tests that prove an empty inherited plan. The hook stays covered by `test/pi-durable-input.test.ts` and the extensions that still use it.
- A test that used Plan or Goal as a sample extension takes an extension that this epic keeps and that runs offline, such as `automation` or `browser`. `todos`, `keep-warm`, `debug` and `dream` go in other tasks of this epic.
- The document examples in `extensions/README.md` and `docs/extensions/documents.md` point at `codemode`, the remaining extension with a document renderer.
- Record the lasting decision in one line of `docs/architecture/core-and-extensions.md`, where the project's rules put it.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Research for refinement

- Conversation #124345: the user chose to remove Plan and Goal, including hands-off mode, and keep Backlog and the active task. The history check found Plan work in an older landing-gates effort (#50356) and related reads, but no Goal run in the sample. Do not treat this as proof that no old records exist.
- Our [`plan`](../../extensions/plan/README.md) has its own epic and task ledger. Our [`goal`](../../extensions/goal/README.md) adds a separate hands-off mode, reminders, and final reports. Check prompt sections, commands, tools, task links, and reminder automations. Preserve old conversation records and the Backlog approval and landing workflow.
- Upstream [merged Plan and Goal](https://github.com/HazAT/ultimate/commit/c6b885b53) in [step 10 of its v2 plan](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md) and [kept hands-off mode](https://github.com/HazAT/ultimate/blob/5e8abb3d2/extensions/goal/README.md). Our change deliberately does not copy that replacement or its migration from open plans to goals.
- Related: ULT-20, Integrate Plannotator plan review with the plan extension, assumes `plan` remains. Review its relevance separately; no task was closed by this decision. Apply [Core and extensions](../../docs/architecture/core-and-extensions.md): remove feature-owned behavior, not the common agent runtime.

Approved by the user on 2026-12-12 in #130641.

Rejected: leave the doc, skill and agent-definition mentions to the final cleanup task the parent plan names: agents would keep instructions for a tool that no longer exists, and `pnpm check` fails on the two `docs/pi-upstream.md` entries.
Rejected: file a follow-up ledger task for the parent repository: the user chose to record the two paths and the new text in these notes instead.
Rejected: keep a read-only card for old goal entries in another extension, such as `messages`: the user chose to remove the Goal shape completely and accept the folded unknown-entry block.

## Parent repository: files that still name Plan and Goal

This branch cannot change `/repo`, a separate repository that holds `/repo/src` as a submodule.

- `/repo/data/agents/server/workspace/AGENTS.md`, section "Task records and plans", line 140: "Use `plan` only when the work needs tracked steps, several agents, or dependencies. If you use `plan`, put the ledger ID in the plan and the plan reference in the task. Track progress in `plan`, not in the ledger." Proposed text: "Use the task's `plan` field only when the work needs tracked steps, several agents, or dependencies, and refer to the task ID there. Track progress in the task's notes, and put the outcome in the ledger when you close the task."
- `/repo/docs/agent-core.md`, feature table, line 790: the row `| Goal decisions, reminders, and reports | [Goal](../src/extensions/goal/README.md) tool and contextual note. |` is deleted with the extension.

The other parent-repository mentions are records under `plans/` and `docs/reply-clarity-research.md`; they stay as written.
<!-- SECTION:NOTES:END -->
