---
id: ULT-8
title: Explore an automated workflow around ledger tasks
status: To refine
assignee: []
created_date: '2026-12-05T19:23:03Z'
updated_date: '2026-12-09T19:33:24Z'
labels:
  - ledger
  - automations
dependencies: []
priority: medium
ordinal: 8000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: explore potentially having some kind of automated workflow around tasks in the backlog. For example, when a task gets created, a conversation or an automation triggers, and it finds the dependencies, updates the milestones, explores the context of the task, and so on.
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
ULT-34 (scoped task workflow, #17425) is the first concrete part of this exploration: statuses, refinement, branch-task link and a landing audit.

## Triage 2026-12-09, checked at b41f31e2

Origin: #4643, "Add a task to explore potentially having some kind of automated workflow around tasks in the backlog. For example, when a task gets created, it will trigger, it will create a conversation and automatically or an automation and automatically find the like do the process or finding dependencies. updating milestones, exploring uh the context of it, etc.". Created in fd7ab8f00. Siblings: none.

Record: type none; no criteria and no plan; no open points.

Estimate: complexity 3, effort 3, uncertainty 3; likely split.
- The change spans two owner folders: `extensions/backlog` for the event and its emitter, `extensions/automations` for the trigger. The task names no path, so the area comes from the title and the origin. One point needs the user: what this task owns while ULT-56 and ULT-75 cover parts of the same pass.

Claims tested:
- "when a task gets created, a conversation or an automation triggers": holds. Evidence: `grep -rn "defineEvent" extensions/backlog/*.ts` prints nothing, and `extensions/automations/types.ts:40` fires an automation only from an `event` or from a schedule, which `types.ts:13-15` limits to `cron`, `at` and `every`.
- "it finds the dependencies, updates the milestones, explores the context of the task": holds, and only on request today. The user skill `/home/node/.ultimate/skills/triage-task/SKILL.md` does this pass when a person asks for it; nothing runs it when a task is created.
- "ULT-34 (scoped task workflow, #17425) is the first concrete part of this exploration: statuses, refinement, branch-task link and a landing audit": holds. Evidence: `backlog/config.yml` lists `To refine`, `To implement`, `In progress` and `Done`; `extensions/backlog/skills/refine-task/SKILL.md` and `extensions/backlog/audit.ts` exist; `extensions/backlog/server.ts:907` registers the branch `task` setting that links a branch to a task; `#17425` is readable.
- "explore potentially having some kind of automated workflow around tasks in the backlog": holds.
- Title: claims more than the description shows. The title says a whole automated workflow; the description gives one case, the creation of a task.

Paths checked: `extensions/backlog`, `extensions/automations`.

Context:
- Today: the ledger has the four statuses, a refinement skill, a branch link and a landing audit. The backlog extension emits no event, and the automations extension fires on a schedule or on an event from its list (`extensions/automations/form.tsx:29`). No public event names a created task, so the case in the description has no trigger today.
- ULT-75 (To refine) leaves the automation to this task: "The trigger: the user asks, or an automation runs it. ULT-8 explores the automation." The same note names it with ULT-56: "ULT-8, ULT-56 and ULT-67 already hold parts of this work."
- related: ULT-56, the same subject and a narrower outcome. It delivers the additive pre-refinement section, and its notes name the missing event in `extensions/backlog/refs.ts`.
- related: ULT-75, which shares `extensions/backlog` and asks for the whole-list pass; this task holds only the automation side.
- Milestone: none; m-0 fits, because it holds ULT-56 (same automated step on a new task), ULT-75 (same pass) and ULT-9, all in `extensions/backlog`.

Suggestions:
- milestone: m-0 "Backlog extension", because ULT-56, ULT-75 and ULT-9 in it share the owner folder `extensions/backlog` and the subject of this task.
- type: spike, because the task delivers an exploration and a decision, not a change.

Questions for the user:
- Does this task own the automation trigger and the workflow around it, or does it stay the umbrella for per-step tasks such as ULT-56 and ULT-75?, because the code shows no trigger and both tasks ask for parts of the same pass.

Not checked: no repro to run, because the task holds no cause claim. The workflow was not run in a live automation, because the trigger it needs does not exist. The automations panel was read in `form.tsx` only, not in the running UI.
<!-- SECTION:NOTES:END -->
