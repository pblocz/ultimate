---
id: ULT-160
title: Define the levels of work items and use them in refinement
status: To refine
assignee: []
created_date: '2026-12-18T01:35:46Z'
updated_date: '2026-12-18T12:19:35Z'
labels:
  - ledger
  - skills
milestone: m-0
dependencies: []
type: enhancement
ordinal: 194000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I think we have not formalized a process to define an epic, a feature, etc. ... I was thinking that maybe we should look at the original investigation where we found those enterprise processes and frameworks and go back and how they define like epic feature task etc so we can use that as our own framework so maybe during refinement of a task right now we are kind of doing it in terms of sizing but just having a framework in front of it. So we refine a task and we decide, oh, this is very high level and it's going to involve a lot of steps. So let's divide this into multiple tasks and that also guides how we are deciding to do the refinement."

## Problem

The ledger configures these types: bug, feature, enhancement, task, chore, docs, spike, epic. No skill or document defines what each level means or when a task becomes an epic with child tasks. Today the `refine-task` skill sizes the work as `small change` or `one branch`, and it proposes a follow-up task when work does not fit. The choice of level, and the split into several tasks, has no framework.

## Source

`backlog/docs/investigations/doc-1 - Task-template-quality-investigation.md` (doc-1) gathered the frameworks for the parts of a ready task. It touches the levels of work in a few places only: story mapping (activity, task, story), the Jira hierarchy of epic, story and subtask, the Spec Kit layers (constitution, spec, plan, tasks), and the spike. It holds no definition of epic, feature or task.

Source conversation: #295807.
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
Checked the documentation of the parent repository on 2026-12-18 for a definition of the levels of work items. `/repo/docs/` (agent core, installation limits, mutation testing, nightly mutation, prompt context, reply clarity, skills and extensions), `/repo/src/docs/` (including `workflow.md` and the architecture pages) and `/repo/plans/` hold no definition of epic, feature or task, and no rule for the choice of type or for a split. The only rule is in `/workspace/AGENTS.md`: "A parent that groups work has type `epic`." The `triage-task` skill reads the children of an epic and the `branch-work` skill mentions an epic, but neither defines the levels.

Refinement in progress, #296700. User direction (card 2896): the levels and the flow go together. The task must say how the levels are used in refinement, based on evidence of what works and what does not, from the project's own investigation notes on the refinement process and from outside sources. The user's idea: a refinement starts as a planning step. If the refinement finds the work too big, the task stays high level, the refinement creates the child tasks, and a later refinement refines each child. The levels question (epic > task, three levels, or levels plus kind definitions) is open until the investigation reports.

Refinement in progress, #296700. Investigation results (subagents #298347, #298370, #298384):
- Earlier project evidence: ULT-83 (#96219) removed the routine split question by user decision; 19 of 505 old question cards were about cuts. The Opus review #99351 finding 4 proposed an epic plan approval with children refined later; the user chose follow-up tasks then. The old skill (before 21eb7425a) defined one branch as one outcome and one component.
- Ledger data (88 Done tasks with audit records): audit rounds track owner folders more than criteria (Spearman 0.44 against 0.20; mean rounds 1.7 for 2 or fewer owners, 2.1 for 3 to 6, 3.7 for 7 or more). Worst case ULT-95.4: 18 owners, 14 audit conversations, manual landing, post-landing fix. ULT-34.7 (44 criteria) and ULT-151.1 (33) landed clean. No branch ran out of context.
- Epics: children created with the user's words and refined one at a time worked (ULT-95, ULT-116). Children approved with the epic (ULT-64) worked best. Unrefined children collected deferred scope and stalled (ULT-34.8, ULT-151.2, ULT-151.3). Epic order drifted (ULT-34 plan, ULT-95.7). Epic status and close are manual: ULT-34 stays To refine with 13 of 14 children Done; ULT-95 and ULT-116 closed by hand 1.5 days and 9.5 hours after the last child.
- Outside sources: every framework moves an item down a level when it is too big for its time box (Jira, Azure Boards, SAFe, Scrum, Shape Up). Rolling wave planning, DEEP backlog, Cynefin splitting and Shape Up agree on late refinement of children; none measures it. METR: agent success falls steeply with task length. Anthropic's long-running harness: one feature per session was critical. SAFe and Azure keep kind and level as separate axes. No source gives a rule to close an epic.

Refinement in progress, #296700. User decisions (card 2907):
1. The approval of an epic plan offers options in the same way as the task approval: approve the epic; approve and refine the first child in this session; approve and request a refinement of the first child in a new branch, so that its investigation starts clean. [user]
2. The level decision is not one fixed check at the start. A refinement starts from an idea or a prompt. The investigation or the discussion can show later that the scope is bigger than it looked. The wording must allow the split at the point where the evidence shows it. [user]
3. The main signal is the count of owner folders (extensions and top-level folders) that the work touches. The rule warns not to use that count alone: two parts with very different concerns are separate tasks too. [user]
4. Ask the split question only when a signal shows, at the point where it shows. The old question came on every refinement and was not specific, so it was useless (ULT-83). [user]
These replace the proposal in the previous note that a split check runs once, at the start, and that the same session always refines the first child.

Refinement in progress, #296700. User decision (card 2910): the close of an epic is out of this task. It becomes a follow-up task (automatic close with the last child, or a close by hand with a written rule, to be decided there). Rejected for this task: an automatic close in the Backlog extension, and a ledger skill rule to close by hand. [user]

Refinement in progress, #296700. User decision (card 2914): ignore the `triage-task` skill in `/repo/data/shared/skills/`. It is outdated; the user decides later to remove or refactor it. No change and no follow-up task from this task. [user]

Refinement in progress, #296700. User decision (card 2918): three or more owner folders start the agent's own check. The agent asks the split question only when it also finds a valid cut: each child can land and work alone, or the parts have clearly different concerns. Without a valid cut, it refines one task and states why under Choices I made. An owner folder is an extension folder or a top-level folder; a skill inside an extension counts as that extension. [user]

Refinement review (#refinement-review subagent) resolved as draft fixes:
- Owner folder definition contradicted card 2907: fixed to extension or top-level folder.
- Threshold: user decision above.
- Criteria 1 and 2 bundled many items: split into separate criteria.
- Criterion 8 named no README content: now names the levels, signals, epic options and the step and option counts.
- Criterion 9 could not prove the changed skill before landing: the trial agent follows the branch's skill file by path, on two fixture ideas in its prompt, with scripted answers and no ledger writes.
- Threshold reason was only in the notes: a criterion now requires the reason in the skill.
- Epic plan review, request folder, epic's own milestone and dependencies, a child that shows signals, the child's words, and the approval covering parent and dependency changes: settled as choices in the draft.
- Too much detail: step numbers and the file name removed from the criteria checks.
- Where the levels rule lives: no change. The skill holds the procedure and the extension README holds what the extension does (self-docs); `/workspace/AGENTS.md` ("A parent that groups work has type epic") stays true.

Refinement in progress, #299524 (thread of #296700). The investigation is in `backlog/docs/investigations/doc-3 - Levels-of-work-items-and-refinement-investigation.md` (doc-3, commit 284b89929): the project's past refinement research, the ledger data on task size and epics, and the outside sources with their links. It holds no decision.

Refinement in progress, #296700. Draft fixes after the user's Change answer (card 2921):
- ULT-161 landed (185943a60): the approval now saves the full draft in the notes with a draft label, posts a summary, then a short card. This refinement follows it from Draft 2 on. The epic approval in the draft reuses the same procedure (Approach item 6, criterion 8).
- The `skill-creator` skill was read. The draft now follows it: progressive disclosure (epic procedure in a reference file, template in `assets/`, each with a Reference Files row, no repeated text), each rule states its reason, the `description` names the split into an epic, and the trials follow its eval loop with a base-skill comparison and graded assertions. New criterion 12 checks the structure limits; criterion 13 (was 12) adds a third trial case, a mechanical change across three or more owner folders. `quick_validate.py` cannot run here: the container has no `python3`, so criterion 12 is a read check.
- Approach points to doc-3 (`backlog/docs/investigations/doc-3 - Levels-of-work-items-and-refinement-investigation.md`), which thread #299524 wrote.
<!-- SECTION:NOTES:END -->
