---
id: ULT-116
title: 'Give each extension one concern: split the agentic flow from the coding flow'
status: Done
assignee: []
created_date: '2026-12-13T19:20:52Z'
updated_date: '2026-12-16T09:20:56Z'
labels:
  - lineage
  - coding-workflow
  - architecture
milestone: m-8
dependencies: []
type: epic
ordinal: 142000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#189577): "it seems between lineage and the coding workflow it's a bit overcomplicated. Rather than having a single owner that owns the branching behavior, it seems that we have divided it into multiple ones." And: "If we had to split this into agentic code flow and coding flow, where would each extension sit and what would be the one single scope concern of each extension? To me that's what we should try to aim to. And if we need to move code from one place to another, refactor extensions to make sense with it or even fuse extensions if there is a big overlap on what they do, that's what we should do."

What exists (research in #189577, at 95216dd73):
- The branch start is split. `lineage` forks (`LineageApi.branch`). `coding-workflow` composes the coordinator, the folder, the starter and the isolation twice: `branchTool` in `branch.ts` and the user-only `startBranch` in `start.ts`. No other extension can call the full start.
- `lineage` holds five concerns: branches, notes (`note`, `notify`), compaction (`compact`), the project memory (`memory`, `remember`), and the landing history (landing notes, `recent`, GitHub compare links).
- Three dependencies go from the agentic flow to the coding flow: `lineage` imports `SubmissionLanded` from `workspaces` and `githubRepo` from the `project-git` support package; `supercoordinator` imports `BranchStarter` from `coding-workflow`; `watchdog` reads the lander queue and the `workspaces.branches` point.
- `coding-workflow` fills `messages.workflow`, which gives @ultimate its rights.
- Upstream (HazAT/ultimate at 750de979) has two owners: `lineage` forks and isolates, and the `branch` tool lives in `messages`.

Decisions of the user (#189577):
1. Rule: the coding flow depends on the agentic flow, and the agentic flow never depends on the coding flow. Document this rule explicitly in the design documents.
2. Extract the project memory out of `lineage` into a `memory` extension. The proposal fuses `recall` into it.
3. `coding-workflow` keeps its name.
4. `lineage` stays optional.

Target map, as proposed in #189577:
- Agentic flow: `conversations` (+ `compact`), `subagents`, `messages` (+ `note`, `notify`), `questions`, `lineage` (branches only: the one full start, the `branch` tool, `startBranch`, `conclude`, the branch points, the branch rows), `memory`, `threads` (ULT-95.2, forks through `lineage`), `supercoordinator` (+ `messages.workflow`), `automations`, `watchdog`.
- Coding flow: `workspaces` (+ landing history, lander row, Landed section; fills a `lineage` branch-work point), `project-git`, `backlog`, `coding-workflow` reduced to coding agents, coding skills and prompt rules.
- Isolation stays behind the shared point `ultimate.persona-application` in `shared/`, filled by `workspaces`.

```mermaid
flowchart TB
  subgraph AG["Agentic flow"]
    CORE["core: conversations, subagents, messages"]
    questions
    lineage
    memory
    threads
    supercoordinator
    automations
    watchdog
  end
  subgraph CO["Coding flow"]
    coding["coding-workflow (reduced)"]
    workspaces
    projectgit["project-git"]
    backlog
  end
  questions --> CORE
  lineage --> CORE
  memory --> CORE
  threads --> lineage
  supercoordinator --> lineage
  supercoordinator --> CORE
  automations --> CORE
  watchdog --> lineage
  watchdog --> CORE
  workspaces --> lineage
  workspaces --> CORE
  projectgit --> lineage
  projectgit --> workspaces
  backlog --> lineage
  backlog --> workspaces
  backlog --> CORE
```

Open candidates, not decided: fuse `questions` into `messages`; remove the `board.route` drain if it is dead code.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Epic closed after its subtasks. All 6 subtasks have status Done: ULT-116.1 to ULT-116.6. The other task in milestone m-8 is also Done: ULT-134. All 8 tasks of milestone m-8 are Done.
<!-- SECTION:FINAL_SUMMARY:END -->
