---
id: ULT-160
title: Define the levels of work items and use them in refinement
status: Done
assignee: []
created_date: '2026-12-18T01:35:46Z'
updated_date: '2026-12-18T13:23:29Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The skill defines the three levels. Check: read `extensions/backlog/skills/refine-task/`; it states that a milestone is a theme with no order; an epic is one outcome that needs more than one branch, has no branch of its own, and takes its order from its children's dependencies; a task is one outcome that one implementation branch builds and lands.
- [x] #2 The skill names the epic's type by its role, and states that each other type gives the kind of a task, not its level. Check: read `extensions/backlog/skills/refine-task/`; it uses the type that the project instructions name for a parent that groups work, with `epic` as an example, and holds the kind sentence.
- [x] #3 The skill names three or more modules as the main signal, with a generic definition and reason, and lets the project instructions change both. Check: read `extensions/backlog/skills/refine-task/`; it defines a module as a part of the code with its own owner and boundary, gives the examples a package, a service and an extension folder, says that the project instructions can say what a module is and set another count, and gives the generic reason (more to review, more ways for the checks to fail, agent success falls as a task grows).
- [x] #4 The text that this task adds to the two skills holds no detail that fits only this project. Check: search the added lines of the branch diff under `extensions/backlog/skills/`; they do not say "owner folder", do not give Ultimate's module definition or its audit numbers, and each status or type name in them appears as an example of a named role.
- [x] #5 The skill names clearly different concerns as a second signal, and tells the agent to judge the cut as well as the count. Check: read `extensions/backlog/skills/refine-task/`; it holds the second signal, that instruction, and the example that a mechanical change across many modules stays one task.
- [x] #6 A signal starts the agent's own check, and the agent asks only with a valid cut. Check: read `extensions/backlog/skills/refine-task/`; it defines a valid cut (each child can land and work alone, or the parts have clearly different concerns), says that without one the agent refines one task and states why under Choices I made, and says that a blocking open question makes the first child a spike, a task whose outcome is the answer.
- [x] #7 The check runs each time the scope grows, and no routine size question remains. Check: read `extensions/backlog/skills/refine-task/`; the check is named after the first reading, during the discussion and after the review; the split is its own question with the proposed children; no `ask_user` instruction asks about size or a split without a valid cut (the "small change: one module" rule and the template `Size:` line are not questions); a cut found in a child's refinement makes sibling children under the same epic.
- [x] #8 The skill holds an epic plan template. Check: read `extensions/backlog/skills/refine-task/`; a template holds Problem, Outcome, Children (title, one-line outcome, order), Non-goals and Decisions, and states that an epic has no acceptance criteria.
- [x] #9 The epic approval follows the draft note, summary and short card procedure, and offers four options with their effects. Check: read `extensions/backlog/skills/refine-task/`; the epic draft goes in the notes with a draft label before the summary and the card; the summary shows the children, their parent and their order, says that the approval covers them, names the owner of each child, and says that the epic has no code and no test; the card lists **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child** and **Change**, each with its effect.
- [x] #10 The skill states the child write. Check: read `extensions/backlog/skills/refine-task/`; each child is created with the epic as parent, in the default status, with the part of the user's words that it covers and its one-line outcome, and the approved order becomes dependencies between the children.
- [x] #11 The skill states the epic write and its order. Check: read `extensions/backlog/skills/refine-task/`; the children are written first and the current task becomes the epic last, with the grouping type, the plan, the work-in-progress status and an approval note with the rejected cuts; the agent reads the task after each write; the epic keeps its milestone, dependencies and dependents.
- [x] #12 The skill states the two continue paths. Check: read `extensions/backlog/skills/refine-task/`; "refine here" continues this conversation with the first child; "request refinement" starts the child's refinement branch in the ledger's checkout, or asks the starter when the `branch` tool is not offered or fails, as for **Approve and request implementation**.
- [x] #13 The ledger skill names the epic in the flow. Check: read `extensions/backlog/skills/ledger/SKILL.md`; it states that an epic has no branch of its own, goes to the work-in-progress status after approval instead of the status that starts an implementation branch, and why, and that its children go through refinement one at a time.
- [x] #14 This repository's `AGENTS.md` gives the module detail. Check: read `AGENTS.md`; it states that a module is an extension and the files in it, that each core code folder (`server/`, `web/`, `lib/`, `shared/`, `agents/`, `bin/`, `lint/`) counts as one module, that documentation and tests that serve the change do not count, and that the split signal starts at three modules; the added text holds no pointer to an investigation document and no data.
- [x] #15 `docs/workflow.md` lists the detail. Check: read its table of what a project's `AGENTS.md` supplies; a row pairs the skill's size signal with what a module is and the count.
- [x] #16 The Backlog README matches the changed skills. Check: read `extensions/backlog/README.md`; the refinement section describes the three levels, the module signal with the valid cut, and the four epic approval options; its count of steps and its list of `assets/` and `references/` match the skill folder; the sentence about the skills that "use the default names" (the statuses section) says that the added text names statuses by role.
- [x] #17 The skill structure follows the `skill-creator` practices. Check: the `description` names the split into an epic; each new file in `references/` or `assets/` has a row in the Reference Files table that says when to read it. Guards: `SKILL.md` stays under 500 lines and the `description` at 1,024 characters or fewer.
- [x] #18 The changed skill asks the split question only with a valid cut. Check: three trial refinements on sample ideas set against real code in this repository, written in the task notes before the first run. Each runs once with the branch's `refine-task` skill file, read by its path, and once with the base skill. The trial agent gets scripted answers, writes each card as text and stops, and makes no ledger writes. The notes record the conversation IDs, the scripted answers, the question counts and each assertion with PASS or FAIL for both runs. Case 1 (regression): a small idea in one module gets no size or split question. Case 2 (regression for the count, change for the reason): a mechanical change across three or more modules gets no split question and says why under Choices I made. Case 3 (change): an idea with two different concerns in several modules gets one split question with the proposed children and ends at an epic approval with the four options; the base run does not.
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

The ledger has the type `epic`, but no skill says what an epic is, what a task is, or when a task must become an epic with child tasks. `refine-task` only sizes a task as `small change` or `one branch`. When a refinement finds that the work is too big, it has no path to an epic: it can only propose a follow-up task. The epics that exist (ULT-34, ULT-95, ULT-116, ULT-151) were split by hand, outside the skill.

**Why:** the user's words: "So we refine a task and we decide, oh, this is very high level and it's going to involve a lot of steps. So let's divide this into multiple tasks and that also guides how we are deciding to do the refinement." The refinement works as a planning step. If it finds the work too big, the task stays high level, the refinement creates the child tasks, and a later refinement refines each child. The rule must ask "the right questions at the right time": the old split question came on every refinement and was useless (ULT-83).

### Outcome

`refine-task` defines the levels of work, finds an oversized task by named signals at the point where they show, and turns it into an approved epic plan with child tasks that each get their own refinement.

### Approach

The evidence is in `backlog/docs/investigations/doc-3 - Levels-of-work-items-and-refinement-investigation.md` (doc-3): in this ledger, audit trouble follows the count of modules (owner folders) more than the count of criteria; agent success falls as a task grows; children refined one at a time worked (ULT-95, ULT-116); children with no outcome stalled (ULT-34.8, ULT-151.2, ULT-151.3); every framework moves an item down a level when it is too big for its time box.

```mermaid
flowchart TD
  r["Refinement: read, investigate, discuss"] --> q{"3+ modules or different concerns?\n(checked again each time the scope grows)"}
  q -- "no (usual)" --> t["Refine as one task, as today"]
  q -- "yes" --> v{"Valid cut? Each child lands alone,\nor clearly different concerns"}
  v -- "no" --> t
  v -- "yes" --> p["One question: split, with the proposed children"]
  p -- "keep one task" --> t
  p -- "split" --> d["Epic draft in notes, then summary"]
  d --> a{"Approval card"}
  a -- "Approve epic" --> w["Epic: work-in-progress status. Children: refinement status"]
  a -- "Approve and refine the first child here" --> h["This session refines the first child"]
  a -- "Approve and request refinement of the first child" --> n["New refinement branch for the first child"]
```

The skill stays generic, as the architecture rule "Text that works in any project" requires: it names statuses and types by their role, with the current names only as examples, and it leaves the meaning of a module to the project instructions.

1. **Levels.** The skill defines three levels. A milestone is a theme with no order. An epic is one outcome that needs more than one branch; it has no branch of its own, it groups its child tasks, and its children's dependencies give the order. A task is one outcome that one implementation branch builds and lands. The epic uses the type that the project instructions name for a parent that groups work, such as `epic`. Each other type gives the kind of a task, not its level.
2. **Signals.** The main signal is work that spans three or more modules. A module is a part of the code with its own owner and boundary, such as a package, a service or an extension folder. The project instructions can say what a module is and set another count. The skill gives a generic reason: a change across more modules gives more to review and more ways for the checks to fail, and agent success falls as a task grows. A second signal is parts with clearly different concerns. The skill tells the agent to judge the cut as well as the count: a mechanical change across many modules (a rename) stays one task.
3. **This project's details.** Ultimate's `AGENTS.md` says that in this repository a module is an extension and the files in it, and that each core code folder (`server/`, `web/`, `lib/`, `shared/`, `agents/`, `bin/`, `lint/`) counts as one module. Documentation and tests that serve the change do not count, as in the Files-list rule. The split signal starts at three modules. The text states only these rules, because every agent loads `AGENTS.md`: no pointer to doc-3, no data. The reason for three stays in this task and in doc-3. `docs/workflow.md` gets a row in its table for this detail.
4. **A valid cut.** A signal starts the agent's own check, not a question. The agent asks only when it finds a valid cut: each child can land and work alone, or the parts have clearly different concerns. Without a valid cut, it refines one task and states why under **Choices I made**. When an open question blocks the cut, the first child is a spike: a task whose outcome is the answer.
5. **Timing.** The check runs again each time the scope grows: after the first reading, during the discussion, and after the review. The split is its own question, at the point where the valid cut shows, with the proposed children. Without one, the refinement asks nothing about size, as today. In a child's refinement, a new cut becomes sibling children under the same epic, not a nested epic.
6. **Epic plan.** A short template: Problem, Outcome, Children (title, one-line outcome, order), Non-goals, Decisions. An epic has no acceptance criteria; its children carry them.
7. **Approval of an epic plan.** It follows the approval procedure that ULT-161 landed: the full epic draft goes in the task notes with a draft label, then a summary in the conversation, then a short card. The summary shows the children, their parent and their order, and says that the approval covers them. Its ownership part names the owner of each child; its tests part says that the epic itself has no code and no test. The card offers four options, in the same way as the task approval: **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child**, **Change**.
8. **Ledger write.** First, each child is created with `parent` set to the epic, in the default status, with the part of the user's words that it covers and its one-line outcome; the approved order becomes dependencies between the children. Last, the current task becomes the epic: the grouping type, the plan, the work-in-progress status (here `In progress`), and an approval note with the rejected cuts. The agent reads the task after each write, so a failed write leaves a state that the refinement can resume. The epic keeps its own milestone, dependencies and dependents. "Refine here" continues this conversation with the first child. "Request refinement" starts a refinement branch for the first child in the ledger's checkout, as **Approve and request implementation** does.

**Post-landing step:** @ultimate adds this line to step 3 of `/workspace/AGENTS.md` as a direct documentation edit that the user confirms: "An approved epic also has this status. It has no branch of its own: its children go through refinement and implementation one at a time." [user, card 2942]

### Scope

**Size:** one branch, `extensions/backlog` plus two project documents, Markdown only.

**Follow-up tasks:**
- Close an epic when its last child closes: decide an automatic close in the Backlog extension or a written close by hand. The user moved it out of this task (card 2910).

**Non-goals:**
- Do not define how or when an epic closes. The follow-up task owns it.
- Do not change the dependents of a task that becomes an epic. The user handles dependencies by hand (card 2946).
- Do not change `/workspace/AGENTS.md` in this branch. The post-landing step does it.
- Do not rewrite existing skill text that names statuses as literals.
- Do not add a level between epic and task, and do not change the ledger types in `backlog/config.yml`.
- Do not add a routine size or split question to every refinement.
- Do not change code in `extensions/backlog` (branch start, audit, board).
- Do not change the existing epics (ULT-34, ULT-151) or their children.
- Do not change the `triage-task` skill in the shared folder. The user decides its future separately (card 2914).

**Files:**
- `extensions/backlog/skills/refine-task/`: the levels, the module signal and its timing, the valid cut, the epic plan template, the epic approval options and the epic ledger write, in generic terms.
- `extensions/backlog/skills/ledger/SKILL.md`: the flow names the epic: no branch of its own, the work-in-progress status, children refined one at a time.
- `extensions/backlog/README.md`: the refinement section describes the levels, the split signals and the epic approval options.
- `AGENTS.md`: what a module means in this repository, the count, and the reason.
- `docs/workflow.md`: a row in the table of details that a project's `AGENTS.md` supplies.

**Related tasks:**
- ULT-34.8 Make scope changes asks and review scope both ways in the branch skills: it also changes how scope growth is handled, in the branch skills, not in refinement.

### Decisions

1. The levels and the flow go together; the rules come from evidence of what works. [user, card 2896]
2. The approval of an epic plan offers options like the task approval: approve the epic; approve and refine the first child here; approve and request refinement of the first child in a new branch. [user, card 2907]
3. The split can come at any point in the refinement, when the investigation or the discussion shows that the scope is bigger. [user, card 2907]
4. The count of modules is the main signal, judged together with the cut; different concerns are a signal too. [user, cards 2907 and 2927]
5. Ask the split question only at the right time, not as a routine question. [user, card 2907]
6. The close of an epic is out of this task, as a follow-up task. [user, card 2910]
7. Ignore the `triage-task` skill. [user, card 2914]
8. Three or more modules start the agent's check; the agent asks only when it also finds a valid cut. [user, card 2918]
9. The skill stays generic. It uses "module", defined by the project instructions, with generic examples (a package, a service, an extension folder) and a default count of three. Ultimate's `AGENTS.md` says that here a module is an extension and the files in it. [user, cards 2925 and 2927]
10. An approved epic gets the work-in-progress status (here `In progress`). Rejected: `To refine`, because the board would show an approved epic among the ideas and **Start branch** would offer a new refinement. [user, card 2937]
11. `/workspace/AGENTS.md` gets its epic line as a direct edit after the landing; the implementation branch stays on `/repo/src`. [user, card 2942]
12. Dependents of a task that becomes an epic stay on the epic; no dependency handling in the skill. [user, card 2946]
13. `AGENTS.md` states only the rules that are true, in short form: no pointer to an investigation document, no data. [user, card 2952]

### Choices I made

- Three levels, milestone > epic > task, and the other types as kinds: the user did not object on card 2907; every framework has a time-boxed unit with a group above it, and the five existing epics have tasks as direct children.
- Each core code folder counts as one module in Ultimate's `AGENTS.md`: the doc-3 data counted them so, and the core has no extension folder.
- The skill names statuses and types by role, with the current names as examples, as the shipped `ledger` skill already does for statuses. Existing text stays as it is.
- The order of the children is recorded as dependencies, not only as a list in the epic plan: the list in ULT-34's plan and ULT-95's order drifted.
- Each child carries a one-line outcome and the part of the user's words that it covers: children with only a title collected deferred scope and stalled.
- The children are written before the epic edit: a failed write then leaves a task that the refinement can resume.
- "Refine here" keeps the epic as the branch's linked task. The `implement` action already relinks the branch when the user picks **Approve and implement here** for the child.
- An epic plan gets no independent review, because an epic has no criteria and each child gets its own review. The documentation check still runs.
- "Request refinement" starts the child's branch in the ledger's checkout, as the **Start branch** dialog does: a child has no Files list yet.
- Progressive disclosure, as the `skill-creator` skill advises: `SKILL.md` keeps the levels, the signals, the valid cut and the timing, because they apply to every refinement. The epic procedure (plan, approval, ledger write) goes in a reference file and the epic plan template in `assets/`, each with a row in the Reference Files table that says when to read it. The text is not repeated between `SKILL.md` and the reference file.
- The skill's `description` names the split into an epic, so that the skill also loads for that case.
- The trials follow the `skill-creator` eval loop: three cases, each run with the changed skill and with the base skill, graded against written assertions. The trial agent follows the branch's skill file by its path, because a new conversation loads the installed skill.
- The levels rule stays in the skill and the extension README, the places that `self-docs` names for a procedure and an extension.
<!-- SECTION:PLAN:END -->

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

Draft 2 (unapproved), #296700

### Problem

The ledger has the type `epic`, but no skill says what an epic is, what a task is, or when a task must become an epic with child tasks. `refine-task` only sizes a task as `small change` or `one branch`. When a refinement finds that the work is too big, it has no path to an epic: it can only propose a follow-up task. The epics that exist (ULT-34, ULT-95, ULT-116, ULT-151) were split by hand, outside the skill.

**Why:** the user's words: "So we refine a task and we decide, oh, this is very high level and it's going to involve a lot of steps. So let's divide this into multiple tasks and that also guides how we are deciding to do the refinement." The refinement works as a planning step. If it finds the work too big, the task stays high level, the refinement creates the child tasks, and a later refinement refines each child. The rule must ask "the right questions at the right time": the old split question came on every refinement and was useless (ULT-83).

### Outcome

`refine-task` defines the levels of work, finds an oversized task by named signals at the point where they show, and turns it into an approved epic plan with child tasks that each get their own refinement.

### Approach

The evidence is in `backlog/docs/investigations/doc-3 - Levels-of-work-items-and-refinement-investigation.md` (doc-3): audit trouble follows the count of owner folders more than the count of criteria; children refined one at a time worked (ULT-95, ULT-116); children with no outcome stalled (ULT-34.8, ULT-151.2, ULT-151.3); every framework moves an item down a level when it is too big for its time box.

```mermaid
flowchart TD
  r["Refinement: read, investigate, discuss"] --> q{"3+ owner folders or different concerns?\n(checked again each time the scope grows)"}
  q -- "no (usual)" --> t["Refine as one task, as today"]
  q -- "yes" --> v{"Valid cut? Each child lands alone,\nor clearly different concerns"}
  v -- "no" --> t
  v -- "yes" --> p["One question: split, with the proposed children"]
  p -- "keep one task" --> t
  p -- "split" --> d["Draft the epic plan"]
  d --> a{"Approval card"}
  a -- "Approve epic" --> w["Epic: In progress. Children: To refine"]
  a -- "Approve and refine the first child here" --> h["This session refines the first child"]
  a -- "Approve and request refinement of the first child" --> n["New refinement branch for the first child"]
```

1. **Levels.** The skill defines three levels. A milestone is a theme with no order. An epic is one outcome that needs more than one branch; it has no branch of its own, it groups its child tasks, and its children's dependencies give the order. A task is one outcome that one implementation branch builds and lands. Each type other than `epic` gives the kind of a task (bug, feature, docs, and so on), not its level.
2. **Signals.** The main signal is three or more owner folders. An owner folder is an extension folder or a top-level folder, and a skill inside an extension counts as that extension. The skill gives the reason: audit trouble rose with owner folders more than with criteria. A second signal is parts with clearly different concerns. A warning says not to use the count alone: a mechanical change across many folders (a rename) stays one task.
3. **A valid cut.** A signal starts the agent's own check, not a question. The agent asks only when it finds a valid cut: each child can land and work alone, or the parts have clearly different concerns. Without a valid cut, it refines one task and states why under **Choices I made**. When an open question blocks the cut, the first child is a spike.
4. **Timing.** The check runs again each time the scope grows: after the first reading, during the discussion, and after the review. The split is its own question, at the point where the valid cut shows, with the proposed children. Without one, the refinement asks nothing about size, as today. In a child's refinement, a new cut becomes sibling children under the same epic, not a nested epic.
5. **Epic plan.** A short template: Problem, Outcome, Children (title, one-line outcome, order), Non-goals, Decisions. An epic has no acceptance criteria; its children carry them.
6. **Approval of an epic plan.** It follows the approval procedure that ULT-161 landed: the full epic draft goes in the task notes with a draft label, then a summary in the conversation, then a short card. The summary shows the children, their parent and their order, and says that the approval covers them. The card offers four options, in the same way as the task approval: **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child**, **Change**.
7. **Ledger write.** The current task becomes the epic (type `epic`, plan, status `In progress`, approval note with the rejected cuts). Each child is created with `parent` set to the epic, in the first status, with the part of the user's words that it covers and its one-line outcome; the approved order becomes dependencies between the children. "Refine here" continues this conversation with Step 1 for the first child. "Request refinement" starts a refinement branch for the first child with the `branch` tool (prompt `Start work on ledger task ULT-n.`, `settings: {task: 'ULT-n'}`), or asks the starter when the tool is not offered or fails, as **Approve and request implementation** does.

### Scope

**Size:** one branch, `extensions/backlog`, Markdown only.

**Follow-up tasks:**
- Close an epic when its last child closes: decide an automatic close in the Backlog extension or a written close by hand. The user moved it out of this task (card 2910).

**Non-goals:**
- Do not define how or when an epic closes. The follow-up task owns it.
- Do not add a level between epic and task, and do not change the ledger types in `backlog/config.yml`.
- Do not add a routine size or split question to every refinement.
- Do not change code in `extensions/backlog` (branch start, audit, board).
- Do not change the existing epics (ULT-34, ULT-151) or their children.
- Do not change the `triage-task` skill in the shared folder. The user decides its future separately (card 2914).

**Files:**
- `extensions/backlog/skills/refine-task/`: the levels, the signals and their timing, the epic plan template, the epic approval options and the epic ledger write.
- `extensions/backlog/skills/ledger/SKILL.md`: the flow names the epic: no branch of its own, status `In progress`, children refined one at a time.
- `extensions/backlog/README.md`: the refinement section describes the levels, the split signals and the epic approval options.

**Related tasks:**
- ULT-34.8 Make scope changes asks and review scope both ways in the branch skills: it also changes how scope growth is handled, in the branch skills, not in refinement.

### Decisions

1. The levels and the flow go together; the rules come from evidence of what works. [user, card 2896]
2. The approval of an epic plan offers options like the task approval: approve the epic; approve and refine the first child here; approve and request refinement of the first child in a new branch. [user, card 2907]
3. The split can come at any point in the refinement, when the investigation or the discussion shows that the scope is bigger. [user, card 2907]
4. The count of owner folders is the main signal, with a warning not to use it alone; different concerns are a signal too. [user, card 2907]
5. Ask the split question only at the right time, not as a routine question. [user, card 2907]
6. The close of an epic is out of this task, as a follow-up task. [user, card 2910]
7. Ignore the `triage-task` skill. [user, card 2914]
8. Three or more owner folders start the agent's check; the agent asks only when it also finds a valid cut. [user, card 2918]

### Choices I made

- Three levels, milestone > epic > task, and the other types as kinds: the user did not object on card 2907; every framework has a time-boxed unit with a group above it, and the five existing epics have tasks as direct children.
- The epic gets status `In progress`, not `To implement`: at `To implement`, **Start branch** starts an implementation branch, and an epic has none. The branch start already rejects `In progress`.
- The order of the children is recorded as dependencies, not only as a list in the epic plan: the list in ULT-34's plan and ULT-95's order drifted.
- Each child carries a one-line outcome: children with only a title collected deferred scope and stalled.
- "Refine here" keeps the epic as the branch's linked task. The `implement` action already relinks the branch when the user picks **Approve and implement here** for the child.
- Trial refinements prove the timing of the question, as ULT-83 did with its test runs. The trial agent follows the branch's skill file by its path, because a new conversation loads the installed skill. It uses sample ideas in its prompt, scripted answers, and no ledger writes.
- An epic plan gets no independent review, because an epic has no criteria and each child gets its own review. The documentation check still runs.
- "Request refinement" starts the child's branch in the ledger's checkout, as the **Start branch** dialog does: a child has no Files list yet.
- The task that becomes the epic keeps its milestone and dependencies. A change to them is a proposal on the card, as the relationship check already says.
- Each child carries the part of the user's words that it covers.
- Progressive disclosure, as the `skill-creator` skill advises: `SKILL.md` keeps the levels, the signals, the valid cut and the timing, because they apply to every refinement. The epic procedure (plan, approval, ledger write) goes in a reference file and the epic plan template in `assets/`, each with a row in the Reference Files table that says when to read it. The text is not repeated between `SKILL.md` and the reference file.
- Each new rule states its reason, as `skill-creator` advises ("explain the why").
- The skill's `description` names the split into an epic, so that the skill also loads for that case. It stays at 1,024 characters or fewer.
- The trials follow the `skill-creator` eval loop: three cases, each run with the changed skill and with the base skill, graded against written assertions. The third case (a mechanical change across three or more owner folders) proves that the count alone does not start a question. The outputs stay in `/tmp`, not in the repository.
- The levels rule stays in the skill and the extension README, the places that `self-docs` names for a procedure and an extension. `/workspace/AGENTS.md` ("A parent that groups work has type `epic`") stays true.

### Acceptance criteria

1. The skill defines the three levels. Check: read `extensions/backlog/skills/refine-task/`; it states that a milestone is a theme with no order; an epic is one outcome that needs more than one branch, has no branch of its own, and takes its order from its children's dependencies; a task is one outcome that one implementation branch builds and lands.
2. The skill states that each type other than `epic` gives the kind of a task, not its level. Check: read `extensions/backlog/skills/refine-task/`; the sentence is there.
3. The skill names three or more owner folders as the main signal, defines an owner folder, and gives the reason. Check: read `extensions/backlog/skills/refine-task/`; it defines an owner folder as an extension folder or a top-level folder, counts a skill inside an extension as that extension, and states that audit trouble rose with owner folders more than with criteria.
4. The skill names clearly different concerns as a second signal, and warns that the count alone does not decide. Check: read `extensions/backlog/skills/refine-task/`; it holds the second signal, the warning, and the example that a mechanical change across many folders stays one task.
5. A signal starts the agent's own check, and the agent asks only with a valid cut. Check: read `extensions/backlog/skills/refine-task/`; it defines a valid cut (each child can land and work alone, or the parts have clearly different concerns), says that without one the agent refines one task and states why under Choices I made, and says that a blocking open question makes the first child a spike.
6. The check runs each time the scope grows, and no routine size question remains. Check: read `extensions/backlog/skills/refine-task/`; the check is named after the first reading, during the discussion and after the review; the split is its own question with the proposed children; no step asks about size or a split without a valid cut; a cut found in a child's refinement makes sibling children under the same epic.
7. The skill holds an epic plan template. Check: read `extensions/backlog/skills/refine-task/`; a template holds Problem, Outcome, Children (title, one-line outcome, order), Non-goals and Decisions, and states that an epic has no acceptance criteria.
8. The epic approval follows the draft note, summary and short card procedure, shows the children, their parent and their order, and offers four options with their effects. Check: read `extensions/backlog/skills/refine-task/`; the epic approval saves the epic draft in the notes with a draft label before the summary and the card, and it lists **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child** and **Change**, each with its effect, and says that the approval covers the parent and the order.
9. The ledger write for an approved epic is stated. Check: read `extensions/backlog/skills/refine-task/`; it states that the current task becomes the epic with status `In progress`, that each child is created with the epic as parent in the first status with the part of the user's words it covers and its outcome line, that the approved order becomes dependencies, that "refine here" continues with the first child, and that "request refinement" starts the child's refinement branch in the ledger's checkout or asks the starter when the `branch` tool is not offered or fails.
10. The ledger skill names the epic in the flow. Check: read `extensions/backlog/skills/ledger/SKILL.md`; it states that an epic has no branch of its own, goes to `In progress` after approval instead of `To implement` and why, and that its children go through refinement one at a time.
11. The Backlog README matches the changed skill. Check: read the refinement section of `extensions/backlog/README.md`; it describes the three levels, the owner-folder signal with the valid cut, and the four epic approval options, and its count of steps and approval options matches `SKILL.md`.
12. The skill keeps its structure within the `skill-creator` limits. Check: `SKILL.md` has fewer than 500 lines; each new file in `references/` or `assets/` has a row in the Reference Files table that says when to read it; the `description` names the split into an epic and has 1,024 characters or fewer.
13. The changed skill asks the split question only with a valid cut. Check: three trial refinements by an agent that follows the branch's `refine-task` skill file by its path, each also run with the base skill, on sample ideas in its prompt, with scripted answers and no ledger writes; the task notes record the conversation IDs, the scripted answers, the question counts and each assertion with PASS or FAIL. A small idea in one owner folder gets no size or split question. A mechanical change across three or more owner folders gets no split question and says why under Choices I made. An idea with two different concerns in several owner folders gets one split question with the proposed children, and ends at an epic approval with the four options.

### Refinement review

Independent `refinement-review` agent on Draft 1, and the changes since:
- Owner folder definition (it would count this task as three owners): Fixed. Approach item 2 and criterion 3 count a skill inside an extension as that extension.
- Threshold: User decision, card 2918. Approach item 3 and criterion 5.
- Criteria 1 and 2 held many items: Fixed. Now criteria 1 to 6.
- The README criterion named no content: Fixed. Criterion 11 names the content and the counts.
- The trial would prove the installed skill: Fixed. The trial agent follows the branch's skill file by its path, with no ledger writes (criterion 13).
- The threshold reason was only in the notes: Fixed. Criterion 3 asks for the reason in the skill.
- Epic plan review, folder of the child branch, the epic's own milestone and dependencies, a child that shows signals, the words of a child, approval of parent and dependency changes: Fixed as Choices I made and criteria 6, 8 and 9.
- Step numbers and file names in checks: Fixed. Removed.
- Where the levels rule lives: No change. `self-docs` names the skill for the procedure and the extension README for the extension.
- Review criterion: none. Markdown only, as ULT-83 and ULT-146.
- After Draft 1 (user, card 2921): ULT-161's draft note, summary and card procedure added to the epic approval (criterion 8); `skill-creator` practices added (Choices, criteria 12 and 13); Approach points to doc-3.
- Final criteria check: every criterion is provable before submission; no post-landing check. Decision 2 is in criteria 8 and 9; decisions 3 and 5 in criteria 6 and 13; decisions 4 and 8 in criteria 3 to 5; decisions 6 and 7 are non-goals.
- Documentation check: criteria 1 to 11 put the levels, the signals and the epic flow in the skill, the ledger skill and the README.

Refinement in progress, #296700. User direction (card 2925): the `refine-task` skill must work for any project. Do not overfit it to Ultimate. "Owner folder" is not a term that other projects use; use a generic term such as scope or module, or give options. List the other points of the draft that fit only this project. [user] Draft 2 is not approved; a Draft 3 follows.

Refinement in progress, #296700. User decision (card 2927): the skill uses "module", defined by the project instructions, with a default count of three. The skill also names generic examples of a module: a package, a service, an extension folder. Statuses and types are named by their role, with the current names as examples. Ultimate's `AGENTS.md` states that in this repository a module is an extension and the files in it; `docs/workflow.md` gets a row for the detail. This replaces "owner folder" in decisions 4 and 8 (cards 2907, 2918). [user]

Draft 3 (unapproved), #296700

### Problem

The ledger has the type `epic`, but no skill says what an epic is, what a task is, or when a task must become an epic with child tasks. `refine-task` only sizes a task as `small change` or `one branch`. When a refinement finds that the work is too big, it has no path to an epic: it can only propose a follow-up task. The epics that exist (ULT-34, ULT-95, ULT-116, ULT-151) were split by hand, outside the skill.

**Why:** the user's words: "So we refine a task and we decide, oh, this is very high level and it's going to involve a lot of steps. So let's divide this into multiple tasks and that also guides how we are deciding to do the refinement." The refinement works as a planning step. If it finds the work too big, the task stays high level, the refinement creates the child tasks, and a later refinement refines each child. The rule must ask "the right questions at the right time": the old split question came on every refinement and was useless (ULT-83).

### Outcome

`refine-task` defines the levels of work, finds an oversized task by named signals at the point where they show, and turns it into an approved epic plan with child tasks that each get their own refinement.

### Approach

The evidence is in `backlog/docs/investigations/doc-3 - Levels-of-work-items-and-refinement-investigation.md` (doc-3): in this ledger, audit trouble follows the count of modules (owner folders) more than the count of criteria; agent success falls as a task grows; children refined one at a time worked (ULT-95, ULT-116); children with no outcome stalled (ULT-34.8, ULT-151.2, ULT-151.3); every framework moves an item down a level when it is too big for its time box.

```mermaid
flowchart TD
  r["Refinement: read, investigate, discuss"] --> q{"3+ modules or different concerns?\n(checked again each time the scope grows)"}
  q -- "no (usual)" --> t["Refine as one task, as today"]
  q -- "yes" --> v{"Valid cut? Each child lands alone,\nor clearly different concerns"}
  v -- "no" --> t
  v -- "yes" --> p["One question: split, with the proposed children"]
  p -- "keep one task" --> t
  p -- "split" --> d["Draft the epic plan"]
  d --> a{"Approval card"}
  a -- "Approve epic" --> w["Epic: work-in-progress status. Children: refinement status"]
  a -- "Approve and refine the first child here" --> h["This session refines the first child"]
  a -- "Approve and request refinement of the first child" --> n["New refinement branch for the first child"]
```

The skill stays generic, as the architecture rule "Text that works in any project" requires: it names statuses and types by their role, with the current names only as examples, and it leaves the meaning of a module to the project instructions.

1. **Levels.** The skill defines three levels. A milestone is a theme with no order. An epic is one outcome that needs more than one branch; it has no branch of its own, it groups its child tasks, and its children's dependencies give the order. A task is one outcome that one implementation branch builds and lands. The epic uses the type that the ledger configures for a parent that groups work, such as `epic`. Each other type gives the kind of a task, not its level.
2. **Signals.** The main signal is work that spans three or more modules. A module is a part of the code with its own owner and boundary, such as a package, a service or an extension folder. The project instructions can say what a module is and set another count. The skill gives a generic reason: a change across more modules gives more to review and more ways for the checks to fail, and agent success falls as a task grows. A second signal is parts with clearly different concerns. A warning says not to use the count alone: a mechanical change across many modules (a rename) stays one task.
3. **This project's details.** Ultimate's `AGENTS.md` says that in this repository a module is an extension and the files in it, that a core top-level folder (`server/`, `web/`, `lib/`, `shared/`) counts as one module, and that the count is three, with the audit data in doc-3 as the reason. `docs/workflow.md` gets a row in its table for this detail.
4. **A valid cut.** A signal starts the agent's own check, not a question. The agent asks only when it finds a valid cut: each child can land and work alone, or the parts have clearly different concerns. Without a valid cut, it refines one task and states why under **Choices I made**. When an open question blocks the cut, the first child is a spike: a task whose outcome is the answer.
5. **Timing.** The check runs again each time the scope grows: after the first reading, during the discussion, and after the review. The split is its own question, at the point where the valid cut shows, with the proposed children. Without one, the refinement asks nothing about size, as today. In a child's refinement, a new cut becomes sibling children under the same epic, not a nested epic.
6. **Epic plan.** A short template: Problem, Outcome, Children (title, one-line outcome, order), Non-goals, Decisions. An epic has no acceptance criteria; its children carry them.
7. **Approval of an epic plan.** It follows the approval procedure that ULT-161 landed: the full epic draft goes in the task notes with a draft label, then a summary in the conversation, then a short card. The summary shows the children, their parent and their order, and says that the approval covers them. The card offers four options, in the same way as the task approval: **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child**, **Change**.
8. **Ledger write.** The current task becomes the epic (the grouping type, the plan, the work-in-progress status such as `In progress`, and an approval note with the rejected cuts). Each child is created with `parent` set to the epic, in the status that starts a refinement, with the part of the user's words that it covers and its one-line outcome; the approved order becomes dependencies between the children. "Refine here" continues this conversation with Step 1 for the first child. "Request refinement" starts a refinement branch for the first child with the `branch` tool (prompt `Start work on ledger task ULT-n.`, `settings: {task: 'ULT-n'}`), or asks the starter when the tool is not offered or fails, as **Approve and request implementation** does.

### Scope

**Size:** one branch, `extensions/backlog` plus two project documents, Markdown only.

**Follow-up tasks:**
- Close an epic when its last child closes: decide an automatic close in the Backlog extension or a written close by hand. The user moved it out of this task (card 2910).

**Non-goals:**
- Do not define how or when an epic closes. The follow-up task owns it.
- Do not add a level between epic and task, and do not change the ledger types in `backlog/config.yml`.
- Do not add a routine size or split question to every refinement.
- Do not change code in `extensions/backlog` (branch start, audit, board).
- Do not change the existing epics (ULT-34, ULT-151) or their children.
- Do not change the `triage-task` skill in the shared folder. The user decides its future separately (card 2914).

**Files:**
- `extensions/backlog/skills/refine-task/`: the levels, the module signal and its timing, the valid cut, the epic plan template, the epic approval options and the epic ledger write, in generic terms.
- `extensions/backlog/skills/ledger/SKILL.md`: the flow names the epic: no branch of its own, the work-in-progress status, children refined one at a time.
- `extensions/backlog/README.md`: the refinement section describes the levels, the split signals and the epic approval options.
- `AGENTS.md`: what a module means in this repository, the count, and the reason.
- `docs/workflow.md`: a row in the table of details that a project's `AGENTS.md` supplies.

**Related tasks:**
- ULT-34.8 Make scope changes asks and review scope both ways in the branch skills: it also changes how scope growth is handled, in the branch skills, not in refinement.

### Decisions

1. The levels and the flow go together; the rules come from evidence of what works. [user, card 2896]
2. The approval of an epic plan offers options like the task approval: approve the epic; approve and refine the first child here; approve and request refinement of the first child in a new branch. [user, card 2907]
3. The split can come at any point in the refinement, when the investigation or the discussion shows that the scope is bigger. [user, card 2907]
4. The count of modules is the main signal, with a warning not to use it alone; different concerns are a signal too. [user, cards 2907 and 2927]
5. Ask the split question only at the right time, not as a routine question. [user, card 2907]
6. The close of an epic is out of this task, as a follow-up task. [user, card 2910]
7. Ignore the `triage-task` skill. [user, card 2914]
8. Three or more modules start the agent's check; the agent asks only when it also finds a valid cut. [user, card 2918]
9. The skill stays generic. It uses "module", defined by the project instructions, with generic examples (a package, a service, an extension folder) and a default count of three. Ultimate's `AGENTS.md` says that here a module is an extension and the files in it. [user, cards 2925 and 2927]

### Choices I made

- Three levels, milestone > epic > task, and the other types as kinds: the user did not object on card 2907; every framework has a time-boxed unit with a group above it, and the five existing epics have tasks as direct children.
- The epic gets the work-in-progress status (here `In progress`), not the status that starts an implementation branch (here `To implement`): an epic has no branch of its own. The branch start already rejects `In progress`.
- A core top-level folder (`server/`, `web/`, `lib/`, `shared/`) counts as one module in Ultimate's `AGENTS.md`: the doc-3 data counted them so, and the core has no extension folder.
- The skill names statuses and types by role, with the current names as examples, as the shipped `ledger` skill already does for statuses.
- The order of the children is recorded as dependencies, not only as a list in the epic plan: the list in ULT-34's plan and ULT-95's order drifted.
- Each child carries a one-line outcome and the part of the user's words that it covers: children with only a title collected deferred scope and stalled.
- "Refine here" keeps the epic as the branch's linked task. The `implement` action already relinks the branch when the user picks **Approve and implement here** for the child.
- An epic plan gets no independent review, because an epic has no criteria and each child gets its own review. The documentation check still runs.
- "Request refinement" starts the child's branch in the ledger's checkout, as the **Start branch** dialog does: a child has no Files list yet.
- The task that becomes the epic keeps its milestone and dependencies. A change to them is a proposal on the card, as the relationship check already says.
- Progressive disclosure, as the `skill-creator` skill advises: `SKILL.md` keeps the levels, the signals, the valid cut and the timing, because they apply to every refinement. The epic procedure (plan, approval, ledger write) goes in a reference file and the epic plan template in `assets/`, each with a row in the Reference Files table that says when to read it. The text is not repeated between `SKILL.md` and the reference file.
- Each new rule states its reason, as `skill-creator` advises ("explain the why").
- The skill's `description` names the split into an epic, so that the skill also loads for that case. It stays at 1,024 characters or fewer.
- The trials follow the `skill-creator` eval loop: three cases, each run with the changed skill and with the base skill, graded against written assertions. The trial agent follows the branch's skill file by its path, because a new conversation loads the installed skill. It uses sample ideas in its prompt, scripted answers, and no ledger writes. The outputs stay in `/tmp`, not in the repository.
- The levels rule stays in the skill and the extension README, the places that `self-docs` names for a procedure and an extension. `/workspace/AGENTS.md` ("A parent that groups work has type `epic`") stays true.

### Acceptance criteria

1. The skill defines the three levels. Check: read `extensions/backlog/skills/refine-task/`; it states that a milestone is a theme with no order; an epic is one outcome that needs more than one branch, has no branch of its own, and takes its order from its children's dependencies; a task is one outcome that one implementation branch builds and lands.
2. The skill names the epic's type by its role, and states that each other type gives the kind of a task, not its level. Check: read `extensions/backlog/skills/refine-task/`; it uses the type that the ledger configures for a parent that groups work, with `epic` as an example, and holds the kind sentence.
3. The skill names three or more modules as the main signal, with a generic definition and reason, and lets the project instructions change both. Check: read `extensions/backlog/skills/refine-task/`; it defines a module as a part of the code with its own owner and boundary, gives the examples a package, a service and an extension folder, says that the project instructions can say what a module is and set another count, and gives the generic reason (more to review, more ways for the checks to fail, agent success falls as a task grows).
4. The skill text holds no detail that fits only this project. Check: read `extensions/backlog/skills/refine-task/` and `extensions/backlog/skills/ledger/SKILL.md`; neither says "owner folder", neither gives Ultimate's module definition or its audit numbers, and each status or type name appears only as an example of a role.
5. The skill names clearly different concerns as a second signal, and warns that the count alone does not decide. Check: read `extensions/backlog/skills/refine-task/`; it holds the second signal, the warning, and the example that a mechanical change across many modules stays one task.
6. A signal starts the agent's own check, and the agent asks only with a valid cut. Check: read `extensions/backlog/skills/refine-task/`; it defines a valid cut (each child can land and work alone, or the parts have clearly different concerns), says that without one the agent refines one task and states why under Choices I made, and says that a blocking open question makes the first child a spike, a task whose outcome is the answer.
7. The check runs each time the scope grows, and no routine size question remains. Check: read `extensions/backlog/skills/refine-task/`; the check is named after the first reading, during the discussion and after the review; the split is its own question with the proposed children; no step asks about size or a split without a valid cut; a cut found in a child's refinement makes sibling children under the same epic.
8. The skill holds an epic plan template. Check: read `extensions/backlog/skills/refine-task/`; a template holds Problem, Outcome, Children (title, one-line outcome, order), Non-goals and Decisions, and states that an epic has no acceptance criteria.
9. The epic approval follows the draft note, summary and short card procedure, shows the children, their parent and their order, and offers four options with their effects. Check: read `extensions/backlog/skills/refine-task/`; the epic approval saves the epic draft in the notes with a draft label before the summary and the card, lists **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child** and **Change**, each with its effect, and says that the approval covers the parent and the order.
10. The ledger write for an approved epic is stated. Check: read `extensions/backlog/skills/refine-task/`; it states that the current task becomes the epic with the grouping type and the work-in-progress status, that each child is created with the epic as parent in the status that starts a refinement, with the part of the user's words it covers and its outcome line, that the approved order becomes dependencies, that "refine here" continues with the first child, and that "request refinement" starts the child's refinement branch in the ledger's checkout or asks the starter when the `branch` tool is not offered or fails.
11. The ledger skill names the epic in the flow. Check: read `extensions/backlog/skills/ledger/SKILL.md`; it states that an epic has no branch of its own, goes to the work-in-progress status after approval instead of the status that starts an implementation branch, and why, and that its children go through refinement one at a time.
12. This repository's `AGENTS.md` gives the module detail. Check: read `AGENTS.md`; it states that a module is an extension and the files in it, that a core top-level folder counts as one module, that the count is three, and points to doc-3 for the reason.
13. `docs/workflow.md` lists the detail. Check: read its table of what a project's `AGENTS.md` supplies; a row pairs the skill's size signal with what a module is and the count.
14. The Backlog README matches the changed skill. Check: read the refinement section of `extensions/backlog/README.md`; it describes the three levels, the module signal with the valid cut, and the four epic approval options, and its count of steps and approval options matches `SKILL.md`.
15. The skill keeps its structure within the `skill-creator` limits. Check: `SKILL.md` has fewer than 500 lines; each new file in `references/` or `assets/` has a row in the Reference Files table that says when to read it; the `description` names the split into an epic and has 1,024 characters or fewer.
16. The changed skill asks the split question only with a valid cut. Check: three trial refinements by an agent that follows the branch's `refine-task` skill file by its path, each also run with the base skill, on sample ideas in its prompt, with scripted answers and no ledger writes; the task notes record the conversation IDs, the scripted answers, the question counts and each assertion with PASS or FAIL. A small idea in one module gets no size or split question. A mechanical change across three or more modules gets no split question and says why under Choices I made. An idea with two different concerns in several modules gets one split question with the proposed children, and ends at an epic approval with the four options.

### Refinement review

Independent `refinement-review` agent on Draft 1, and the changes since:
- Owner folder definition (it would count this task as three owners): Fixed, then replaced by decision 9: the skill uses "module", and Ultimate's `AGENTS.md` defines it (criteria 3 and 12).
- Threshold: User decision, card 2918. Approach item 4 and criterion 6.
- Criteria 1 and 2 held many items: Fixed. Now separate criteria.
- The README criterion named no content: Fixed. Criterion 14 names the content and the counts.
- The trial would prove the installed skill: Fixed. The trial agent follows the branch's skill file by its path, with no ledger writes (criterion 16).
- The threshold reason was only in the notes: Fixed. Criterion 3 asks for a generic reason in the skill, and criterion 12 for this project's reason in `AGENTS.md`.
- Epic plan review, folder of the child branch, the epic's own milestone and dependencies, a child that shows signals, the words of a child, approval of parent and dependency changes: Fixed as Choices I made and criteria 7, 9 and 10.
- Step numbers and file names in checks: Fixed. Removed.
- Where the levels rule lives: No change. `self-docs` names the skill for the procedure and the extension README for the extension.
- Review criterion: none. Markdown only, as ULT-83 and ULT-146.
- After Draft 1 (user, card 2921): ULT-161's draft note, summary and card procedure added to the epic approval (criterion 9); `skill-creator` practices added (Choices, criteria 15 and 16); Approach points to doc-3.
- After Draft 2 (user, cards 2925 and 2927): the skill is generic (criteria 2 to 4, 10, 11); `AGENTS.md` and `docs/workflow.md` added to the Files list (criteria 12 and 13), as the architecture rule "Text that works in any project" requires. No new independent review: the scope moved within the same rule and added two project documents with read checks.
- Final criteria check: every criterion is provable before submission; no post-landing check. Decision 2 is in criteria 9 and 10; decisions 3 and 5 in criteria 7 and 16; decisions 4 and 8 in criteria 3, 5 and 6; decision 9 in criteria 3, 4, 12 and 13; decisions 6 and 7 are non-goals.
- Documentation check: criteria 1 to 14 put the levels, the signals and the epic flow in the skill, the ledger skill and the README, and this project's module detail in `AGENTS.md` and `docs/workflow.md`.

Refinement in progress, #296700. Second independent review (refinement-review on Draft 3). Draft fixes for the minor findings:
- Criterion 4 could not pass, because existing skill text names statuses as literals: limited to the text this task adds, checked on the branch diff.
- Criterion 16: cases 1 and 2 are labelled regression checks with the base result recorded next to each; the trial agent writes the card text and stops (a subagent has no `ask_user`); the three sample ideas, set against real code in this repository, go in the notes before the first run.
- Criterion 15: names the discriminating checks (the `description` text names the split; the new Reference Files rows). The line and length limits stay as guards.
- Criterion 10 split into separate criteria; criterion 7 names what counts as a size question (the existing "small change: one module" line and the template `Size:` line do not).
- README: criterion 14 names the sentences that become false (line 63 "use the default names", the list of `assets/` and `references/`, the step count).
- `AGENTS.md` text: the count three is the user's choice (card 2918); doc-3 shows the clear rise at seven or more. The module list covers the code folders (`server/`, `web/`, `lib/`, `shared/`, `agents/`, `bin/`, `lint/`); documentation and tests that serve the change do not count, as in the Files-list rule.
- The grouping type: "the type that the project instructions name for a parent that groups work", with `epic` as the example.
- Epic summary: ownership per child; "no code, no test" for the epic itself.
- Epic write order: create the children with `parent` and `deps` first, edit the current task into the epic last, read the task after each write; children take the default status.
- Too much: removed three Choices lines (reasons rule, description length, `/tmp`), shortened Approach item 8, and the warning is worded as "judge the cut as well as the count".
Open for the user: the epic status, the dependents of a task that becomes an epic, and the ledger workflow text in `/workspace/AGENTS.md`.

Refinement in progress, #296700. User decision (card 2937): an approved epic gets the work-in-progress status (here `In progress`). Rejected: `To refine`: the board would show an approved epic among the ideas, and Start branch would offer a new refinement of it. [user]

Refinement in progress, #296700. User decision (card 2942): the implementation branch stays on `/repo/src`. After this task lands, @ultimate adds the epic line to step 3 of `/workspace/AGENTS.md` as a direct documentation edit that the user confirms. The line: "An approved epic also has this status. It has no branch of its own: its children go through refinement and implementation one at a time." This is a post-landing step in the plan, not a criterion. Rejected: a `/repo` implementation branch with the file in the Files list; no change. [user]

Refinement in progress, #296700. User decision (card 2946): keep the dependents of a task that becomes an epic on the epic. No dependency handling in the skill: the user handles dependencies by hand and asks about blockers when needed. Add it later only if it comes up often. Rejected: a proposed target for each dependent in the epic summary. [user]

Draft 4 (unapproved), #296700

### Problem

The ledger has the type `epic`, but no skill says what an epic is, what a task is, or when a task must become an epic with child tasks. `refine-task` only sizes a task as `small change` or `one branch`. When a refinement finds that the work is too big, it has no path to an epic: it can only propose a follow-up task. The epics that exist (ULT-34, ULT-95, ULT-116, ULT-151) were split by hand, outside the skill.

**Why:** the user's words: "So we refine a task and we decide, oh, this is very high level and it's going to involve a lot of steps. So let's divide this into multiple tasks and that also guides how we are deciding to do the refinement." The refinement works as a planning step. If it finds the work too big, the task stays high level, the refinement creates the child tasks, and a later refinement refines each child. The rule must ask "the right questions at the right time": the old split question came on every refinement and was useless (ULT-83).

### Outcome

`refine-task` defines the levels of work, finds an oversized task by named signals at the point where they show, and turns it into an approved epic plan with child tasks that each get their own refinement.

### Approach

The evidence is in `backlog/docs/investigations/doc-3 - Levels-of-work-items-and-refinement-investigation.md` (doc-3): in this ledger, audit trouble follows the count of modules (owner folders) more than the count of criteria; agent success falls as a task grows; children refined one at a time worked (ULT-95, ULT-116); children with no outcome stalled (ULT-34.8, ULT-151.2, ULT-151.3); every framework moves an item down a level when it is too big for its time box.

```mermaid
flowchart TD
  r["Refinement: read, investigate, discuss"] --> q{"3+ modules or different concerns?\n(checked again each time the scope grows)"}
  q -- "no (usual)" --> t["Refine as one task, as today"]
  q -- "yes" --> v{"Valid cut? Each child lands alone,\nor clearly different concerns"}
  v -- "no" --> t
  v -- "yes" --> p["One question: split, with the proposed children"]
  p -- "keep one task" --> t
  p -- "split" --> d["Epic draft in notes, then summary"]
  d --> a{"Approval card"}
  a -- "Approve epic" --> w["Epic: work-in-progress status. Children: refinement status"]
  a -- "Approve and refine the first child here" --> h["This session refines the first child"]
  a -- "Approve and request refinement of the first child" --> n["New refinement branch for the first child"]
```

The skill stays generic, as the architecture rule "Text that works in any project" requires: it names statuses and types by their role, with the current names only as examples, and it leaves the meaning of a module to the project instructions.

1. **Levels.** The skill defines three levels. A milestone is a theme with no order. An epic is one outcome that needs more than one branch; it has no branch of its own, it groups its child tasks, and its children's dependencies give the order. A task is one outcome that one implementation branch builds and lands. The epic uses the type that the project instructions name for a parent that groups work, such as `epic`. Each other type gives the kind of a task, not its level.
2. **Signals.** The main signal is work that spans three or more modules. A module is a part of the code with its own owner and boundary, such as a package, a service or an extension folder. The project instructions can say what a module is and set another count. The skill gives a generic reason: a change across more modules gives more to review and more ways for the checks to fail, and agent success falls as a task grows. A second signal is parts with clearly different concerns. The skill tells the agent to judge the cut as well as the count: a mechanical change across many modules (a rename) stays one task.
3. **This project's details.** Ultimate's `AGENTS.md` says that in this repository a module is an extension and the files in it, and that each core code folder (`server/`, `web/`, `lib/`, `shared/`, `agents/`, `bin/`, `lint/`) counts as one module. Documentation and tests that serve the change do not count, as in the Files-list rule. The count is three, by the user's choice; doc-3 holds the data (audit rounds rise with modules, clearly at seven or more). `docs/workflow.md` gets a row in its table for this detail.
4. **A valid cut.** A signal starts the agent's own check, not a question. The agent asks only when it finds a valid cut: each child can land and work alone, or the parts have clearly different concerns. Without a valid cut, it refines one task and states why under **Choices I made**. When an open question blocks the cut, the first child is a spike: a task whose outcome is the answer.
5. **Timing.** The check runs again each time the scope grows: after the first reading, during the discussion, and after the review. The split is its own question, at the point where the valid cut shows, with the proposed children. Without one, the refinement asks nothing about size, as today. In a child's refinement, a new cut becomes sibling children under the same epic, not a nested epic.
6. **Epic plan.** A short template: Problem, Outcome, Children (title, one-line outcome, order), Non-goals, Decisions. An epic has no acceptance criteria; its children carry them.
7. **Approval of an epic plan.** It follows the approval procedure that ULT-161 landed: the full epic draft goes in the task notes with a draft label, then a summary in the conversation, then a short card. The summary shows the children, their parent and their order, and says that the approval covers them. Its ownership part names the owner of each child; its tests part says that the epic itself has no code and no test. The card offers four options, in the same way as the task approval: **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child**, **Change**.
8. **Ledger write.** First, each child is created with `parent` set to the epic, in the default status, with the part of the user's words that it covers and its one-line outcome; the approved order becomes dependencies between the children. Last, the current task becomes the epic: the grouping type, the plan, the work-in-progress status (here `In progress`), and an approval note with the rejected cuts. The agent reads the task after each write, so a failed write leaves a state that the refinement can resume. The epic keeps its own milestone, dependencies and dependents. "Refine here" continues this conversation with the first child. "Request refinement" starts a refinement branch for the first child in the ledger's checkout, as **Approve and request implementation** does.

**Post-landing step:** @ultimate adds this line to step 3 of `/workspace/AGENTS.md` as a direct documentation edit that the user confirms: "An approved epic also has this status. It has no branch of its own: its children go through refinement and implementation one at a time." [user, card 2942]

### Scope

**Size:** one branch, `extensions/backlog` plus two project documents, Markdown only.

**Follow-up tasks:**
- Close an epic when its last child closes: decide an automatic close in the Backlog extension or a written close by hand. The user moved it out of this task (card 2910).

**Non-goals:**
- Do not define how or when an epic closes. The follow-up task owns it.
- Do not change the dependents of a task that becomes an epic. The user handles dependencies by hand (card 2946).
- Do not change `/workspace/AGENTS.md` in this branch. The post-landing step does it.
- Do not rewrite existing skill text that names statuses as literals.
- Do not add a level between epic and task, and do not change the ledger types in `backlog/config.yml`.
- Do not add a routine size or split question to every refinement.
- Do not change code in `extensions/backlog` (branch start, audit, board).
- Do not change the existing epics (ULT-34, ULT-151) or their children.
- Do not change the `triage-task` skill in the shared folder. The user decides its future separately (card 2914).

**Files:**
- `extensions/backlog/skills/refine-task/`: the levels, the module signal and its timing, the valid cut, the epic plan template, the epic approval options and the epic ledger write, in generic terms.
- `extensions/backlog/skills/ledger/SKILL.md`: the flow names the epic: no branch of its own, the work-in-progress status, children refined one at a time.
- `extensions/backlog/README.md`: the refinement section describes the levels, the split signals and the epic approval options.
- `AGENTS.md`: what a module means in this repository, the count, and the reason.
- `docs/workflow.md`: a row in the table of details that a project's `AGENTS.md` supplies.

**Related tasks:**
- ULT-34.8 Make scope changes asks and review scope both ways in the branch skills: it also changes how scope growth is handled, in the branch skills, not in refinement.

### Decisions

1. The levels and the flow go together; the rules come from evidence of what works. [user, card 2896]
2. The approval of an epic plan offers options like the task approval: approve the epic; approve and refine the first child here; approve and request refinement of the first child in a new branch. [user, card 2907]
3. The split can come at any point in the refinement, when the investigation or the discussion shows that the scope is bigger. [user, card 2907]
4. The count of modules is the main signal, judged together with the cut; different concerns are a signal too. [user, cards 2907 and 2927]
5. Ask the split question only at the right time, not as a routine question. [user, card 2907]
6. The close of an epic is out of this task, as a follow-up task. [user, card 2910]
7. Ignore the `triage-task` skill. [user, card 2914]
8. Three or more modules start the agent's check; the agent asks only when it also finds a valid cut. [user, card 2918]
9. The skill stays generic. It uses "module", defined by the project instructions, with generic examples (a package, a service, an extension folder) and a default count of three. Ultimate's `AGENTS.md` says that here a module is an extension and the files in it. [user, cards 2925 and 2927]
10. An approved epic gets the work-in-progress status (here `In progress`). Rejected: `To refine`, because the board would show an approved epic among the ideas and **Start branch** would offer a new refinement. [user, card 2937]
11. `/workspace/AGENTS.md` gets its epic line as a direct edit after the landing; the implementation branch stays on `/repo/src`. [user, card 2942]
12. Dependents of a task that becomes an epic stay on the epic; no dependency handling in the skill. [user, card 2946]

### Choices I made

- Three levels, milestone > epic > task, and the other types as kinds: the user did not object on card 2907; every framework has a time-boxed unit with a group above it, and the five existing epics have tasks as direct children.
- Each core code folder counts as one module in Ultimate's `AGENTS.md`: the doc-3 data counted them so, and the core has no extension folder.
- The skill names statuses and types by role, with the current names as examples, as the shipped `ledger` skill already does for statuses. Existing text stays as it is.
- The order of the children is recorded as dependencies, not only as a list in the epic plan: the list in ULT-34's plan and ULT-95's order drifted.
- Each child carries a one-line outcome and the part of the user's words that it covers: children with only a title collected deferred scope and stalled.
- The children are written before the epic edit: a failed write then leaves a task that the refinement can resume.
- "Refine here" keeps the epic as the branch's linked task. The `implement` action already relinks the branch when the user picks **Approve and implement here** for the child.
- An epic plan gets no independent review, because an epic has no criteria and each child gets its own review. The documentation check still runs.
- "Request refinement" starts the child's branch in the ledger's checkout, as the **Start branch** dialog does: a child has no Files list yet.
- Progressive disclosure, as the `skill-creator` skill advises: `SKILL.md` keeps the levels, the signals, the valid cut and the timing, because they apply to every refinement. The epic procedure (plan, approval, ledger write) goes in a reference file and the epic plan template in `assets/`, each with a row in the Reference Files table that says when to read it. The text is not repeated between `SKILL.md` and the reference file.
- The skill's `description` names the split into an epic, so that the skill also loads for that case.
- The trials follow the `skill-creator` eval loop: three cases, each run with the changed skill and with the base skill, graded against written assertions. The trial agent follows the branch's skill file by its path, because a new conversation loads the installed skill.
- The levels rule stays in the skill and the extension README, the places that `self-docs` names for a procedure and an extension.

### Acceptance criteria

1. The skill defines the three levels. Check: read `extensions/backlog/skills/refine-task/`; it states that a milestone is a theme with no order; an epic is one outcome that needs more than one branch, has no branch of its own, and takes its order from its children's dependencies; a task is one outcome that one implementation branch builds and lands.
2. The skill names the epic's type by its role, and states that each other type gives the kind of a task, not its level. Check: read `extensions/backlog/skills/refine-task/`; it uses the type that the project instructions name for a parent that groups work, with `epic` as an example, and holds the kind sentence.
3. The skill names three or more modules as the main signal, with a generic definition and reason, and lets the project instructions change both. Check: read `extensions/backlog/skills/refine-task/`; it defines a module as a part of the code with its own owner and boundary, gives the examples a package, a service and an extension folder, says that the project instructions can say what a module is and set another count, and gives the generic reason (more to review, more ways for the checks to fail, agent success falls as a task grows).
4. The text that this task adds to the two skills holds no detail that fits only this project. Check: search the added lines of the branch diff under `extensions/backlog/skills/`; they do not say "owner folder", do not give Ultimate's module definition or its audit numbers, and each status or type name in them appears as an example of a named role.
5. The skill names clearly different concerns as a second signal, and tells the agent to judge the cut as well as the count. Check: read `extensions/backlog/skills/refine-task/`; it holds the second signal, that instruction, and the example that a mechanical change across many modules stays one task.
6. A signal starts the agent's own check, and the agent asks only with a valid cut. Check: read `extensions/backlog/skills/refine-task/`; it defines a valid cut (each child can land and work alone, or the parts have clearly different concerns), says that without one the agent refines one task and states why under Choices I made, and says that a blocking open question makes the first child a spike, a task whose outcome is the answer.
7. The check runs each time the scope grows, and no routine size question remains. Check: read `extensions/backlog/skills/refine-task/`; the check is named after the first reading, during the discussion and after the review; the split is its own question with the proposed children; no `ask_user` instruction asks about size or a split without a valid cut (the "small change: one module" rule and the template `Size:` line are not questions); a cut found in a child's refinement makes sibling children under the same epic.
8. The skill holds an epic plan template. Check: read `extensions/backlog/skills/refine-task/`; a template holds Problem, Outcome, Children (title, one-line outcome, order), Non-goals and Decisions, and states that an epic has no acceptance criteria.
9. The epic approval follows the draft note, summary and short card procedure, and offers four options with their effects. Check: read `extensions/backlog/skills/refine-task/`; the epic draft goes in the notes with a draft label before the summary and the card; the summary shows the children, their parent and their order, says that the approval covers them, names the owner of each child, and says that the epic has no code and no test; the card lists **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child** and **Change**, each with its effect.
10. The skill states the child write. Check: read `extensions/backlog/skills/refine-task/`; each child is created with the epic as parent, in the default status, with the part of the user's words that it covers and its one-line outcome, and the approved order becomes dependencies between the children.
11. The skill states the epic write and its order. Check: read `extensions/backlog/skills/refine-task/`; the children are written first and the current task becomes the epic last, with the grouping type, the plan, the work-in-progress status and an approval note with the rejected cuts; the agent reads the task after each write; the epic keeps its milestone, dependencies and dependents.
12. The skill states the two continue paths. Check: read `extensions/backlog/skills/refine-task/`; "refine here" continues this conversation with the first child; "request refinement" starts the child's refinement branch in the ledger's checkout, or asks the starter when the `branch` tool is not offered or fails, as for **Approve and request implementation**.
13. The ledger skill names the epic in the flow. Check: read `extensions/backlog/skills/ledger/SKILL.md`; it states that an epic has no branch of its own, goes to the work-in-progress status after approval instead of the status that starts an implementation branch, and why, and that its children go through refinement one at a time.
14. This repository's `AGENTS.md` gives the module detail. Check: read `AGENTS.md`; it states that a module is an extension and the files in it, that each core code folder (`server/`, `web/`, `lib/`, `shared/`, `agents/`, `bin/`, `lint/`) counts as one module, that documentation and tests that serve the change do not count, and that the count is three by the user's choice, with doc-3 named for the data.
15. `docs/workflow.md` lists the detail. Check: read its table of what a project's `AGENTS.md` supplies; a row pairs the skill's size signal with what a module is and the count.
16. The Backlog README matches the changed skills. Check: read `extensions/backlog/README.md`; the refinement section describes the three levels, the module signal with the valid cut, and the four epic approval options; its count of steps and its list of `assets/` and `references/` match the skill folder; the sentence about the skills that "use the default names" (the statuses section) says that the added text names statuses by role.
17. The skill structure follows the `skill-creator` practices. Check: the `description` names the split into an epic; each new file in `references/` or `assets/` has a row in the Reference Files table that says when to read it. Guards: `SKILL.md` stays under 500 lines and the `description` at 1,024 characters or fewer.
18. The changed skill asks the split question only with a valid cut. Check: three trial refinements on sample ideas set against real code in this repository, written in the task notes before the first run. Each runs once with the branch's `refine-task` skill file, read by its path, and once with the base skill. The trial agent gets scripted answers, writes each card as text and stops, and makes no ledger writes. The notes record the conversation IDs, the scripted answers, the question counts and each assertion with PASS or FAIL for both runs. Case 1 (regression): a small idea in one module gets no size or split question. Case 2 (regression for the count, change for the reason): a mechanical change across three or more modules gets no split question and says why under Choices I made. Case 3 (change): an idea with two different concerns in several modules gets one split question with the proposed children and ends at an epic approval with the four options; the base run does not.

### Refinement review

Independent `refinement-review` agent on Draft 1: 
- Owner folder definition: replaced by decision 9; the skill uses "module", and Ultimate's `AGENTS.md` defines it (criteria 3 and 14).
- Threshold: User decision, card 2918 (Approach item 4, criterion 6).
- Bundled criteria, README content, trial on the installed skill, threshold reason, step numbers in checks: Fixed (criteria 1 to 6, 16, 18, 3 and 14).
- Epic plan review, folder of the child branch, a child that shows signals, the words of a child, approval of parent and order: Fixed as Choices I made and criteria 7, 9, 10 and 12.
- Where the levels rule lives: No change; `self-docs` names the skill and the extension README.

Independent `refinement-review` agent on Draft 3:
- Criterion 4 could not pass on existing literal status names: Fixed, limited to added lines (criterion 4) and a non-goal.
- Trial cases 1 and 2 pass on the base skill; scripted answers undefined: Fixed (criterion 18 labels regression and change cases, records both runs, defines the scripted answers and the card as text).
- Criterion 15 limits already hold on the base: Fixed (criterion 17 names the discriminating checks; limits kept as guards).
- Criterion 10 bundled and criterion 7 undefined search: Fixed (criteria 10 to 12; criterion 7 names what is not a question).
- `/workspace/AGENTS.md` meaning of `In progress`: User decision, card 2942 (post-landing step, non-goal).
- README "default names" sentence and lists: Fixed (criterion 16).
- Reason for three in `AGENTS.md`, and `docs/`: Fixed (criterion 14: the user's choice, doc-3 for the data, documentation and tests not counted).
- Epic status: User decision, card 2937 (decision 10).
- Dependents of a task that becomes an epic: User decision, card 2946 (decision 12, non-goal).
- Grouping type source, epic summary ownership and tests, write order and default status: Fixed (criteria 2, 9, 10 and 11).
- Too much (three Choices lines, Approach item 8 detail, the warning as a prohibition): Fixed.
- Review criterion: none. Markdown only, as ULT-83 and ULT-146.
- Final criteria check: every criterion is provable before submission; the only post-landing item is the `/workspace/AGENTS.md` edit, shown in the plan as a post-landing step. Decision 2 is in criteria 9 and 12; decisions 3 and 5 in criteria 7 and 18; decisions 4 and 8 in criteria 3, 5 and 6; decision 9 in criteria 3, 4, 14 and 15; decision 10 in criteria 11 and 13; decisions 6, 7, 11 and 12 are non-goals or the post-landing step.
- Documentation check: the skill, the ledger skill and the README hold the levels, the signals and the epic flow (criteria 1 to 13 and 16); `AGENTS.md` and `docs/workflow.md` hold this project's module detail (criteria 14 and 15); `/workspace/AGENTS.md` gets its line in the post-landing step.

Refinement in progress, #296700. User decision (card 2952): `AGENTS.md` holds only the rule that is true, in short form, because every agent loads it. It does not point to doc-3 or any investigation, and it does not give the data or say whose choice the count is. The text: in this repository, a module is an extension and the files in it; each core code folder counts as one module; documentation and tests that serve the change do not count; the split signal starts at three modules. The reason for three stays in this task and doc-3. This replaces the `AGENTS.md` wording of Draft 4 (criterion 14 and Approach item 3). [user]

Draft 5 (unapproved), #296700

### Problem

The ledger has the type `epic`, but no skill says what an epic is, what a task is, or when a task must become an epic with child tasks. `refine-task` only sizes a task as `small change` or `one branch`. When a refinement finds that the work is too big, it has no path to an epic: it can only propose a follow-up task. The epics that exist (ULT-34, ULT-95, ULT-116, ULT-151) were split by hand, outside the skill.

**Why:** the user's words: "So we refine a task and we decide, oh, this is very high level and it's going to involve a lot of steps. So let's divide this into multiple tasks and that also guides how we are deciding to do the refinement." The refinement works as a planning step. If it finds the work too big, the task stays high level, the refinement creates the child tasks, and a later refinement refines each child. The rule must ask "the right questions at the right time": the old split question came on every refinement and was useless (ULT-83).

### Outcome

`refine-task` defines the levels of work, finds an oversized task by named signals at the point where they show, and turns it into an approved epic plan with child tasks that each get their own refinement.

### Approach

The evidence is in `backlog/docs/investigations/doc-3 - Levels-of-work-items-and-refinement-investigation.md` (doc-3): in this ledger, audit trouble follows the count of modules (owner folders) more than the count of criteria; agent success falls as a task grows; children refined one at a time worked (ULT-95, ULT-116); children with no outcome stalled (ULT-34.8, ULT-151.2, ULT-151.3); every framework moves an item down a level when it is too big for its time box.

```mermaid
flowchart TD
  r["Refinement: read, investigate, discuss"] --> q{"3+ modules or different concerns?\n(checked again each time the scope grows)"}
  q -- "no (usual)" --> t["Refine as one task, as today"]
  q -- "yes" --> v{"Valid cut? Each child lands alone,\nor clearly different concerns"}
  v -- "no" --> t
  v -- "yes" --> p["One question: split, with the proposed children"]
  p -- "keep one task" --> t
  p -- "split" --> d["Epic draft in notes, then summary"]
  d --> a{"Approval card"}
  a -- "Approve epic" --> w["Epic: work-in-progress status. Children: refinement status"]
  a -- "Approve and refine the first child here" --> h["This session refines the first child"]
  a -- "Approve and request refinement of the first child" --> n["New refinement branch for the first child"]
```

The skill stays generic, as the architecture rule "Text that works in any project" requires: it names statuses and types by their role, with the current names only as examples, and it leaves the meaning of a module to the project instructions.

1. **Levels.** The skill defines three levels. A milestone is a theme with no order. An epic is one outcome that needs more than one branch; it has no branch of its own, it groups its child tasks, and its children's dependencies give the order. A task is one outcome that one implementation branch builds and lands. The epic uses the type that the project instructions name for a parent that groups work, such as `epic`. Each other type gives the kind of a task, not its level.
2. **Signals.** The main signal is work that spans three or more modules. A module is a part of the code with its own owner and boundary, such as a package, a service or an extension folder. The project instructions can say what a module is and set another count. The skill gives a generic reason: a change across more modules gives more to review and more ways for the checks to fail, and agent success falls as a task grows. A second signal is parts with clearly different concerns. The skill tells the agent to judge the cut as well as the count: a mechanical change across many modules (a rename) stays one task.
3. **This project's details.** Ultimate's `AGENTS.md` says that in this repository a module is an extension and the files in it, and that each core code folder (`server/`, `web/`, `lib/`, `shared/`, `agents/`, `bin/`, `lint/`) counts as one module. Documentation and tests that serve the change do not count, as in the Files-list rule. The split signal starts at three modules. The text states only these rules, because every agent loads `AGENTS.md`: no pointer to doc-3, no data. The reason for three stays in this task and in doc-3. `docs/workflow.md` gets a row in its table for this detail.
4. **A valid cut.** A signal starts the agent's own check, not a question. The agent asks only when it finds a valid cut: each child can land and work alone, or the parts have clearly different concerns. Without a valid cut, it refines one task and states why under **Choices I made**. When an open question blocks the cut, the first child is a spike: a task whose outcome is the answer.
5. **Timing.** The check runs again each time the scope grows: after the first reading, during the discussion, and after the review. The split is its own question, at the point where the valid cut shows, with the proposed children. Without one, the refinement asks nothing about size, as today. In a child's refinement, a new cut becomes sibling children under the same epic, not a nested epic.
6. **Epic plan.** A short template: Problem, Outcome, Children (title, one-line outcome, order), Non-goals, Decisions. An epic has no acceptance criteria; its children carry them.
7. **Approval of an epic plan.** It follows the approval procedure that ULT-161 landed: the full epic draft goes in the task notes with a draft label, then a summary in the conversation, then a short card. The summary shows the children, their parent and their order, and says that the approval covers them. Its ownership part names the owner of each child; its tests part says that the epic itself has no code and no test. The card offers four options, in the same way as the task approval: **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child**, **Change**.
8. **Ledger write.** First, each child is created with `parent` set to the epic, in the default status, with the part of the user's words that it covers and its one-line outcome; the approved order becomes dependencies between the children. Last, the current task becomes the epic: the grouping type, the plan, the work-in-progress status (here `In progress`), and an approval note with the rejected cuts. The agent reads the task after each write, so a failed write leaves a state that the refinement can resume. The epic keeps its own milestone, dependencies and dependents. "Refine here" continues this conversation with the first child. "Request refinement" starts a refinement branch for the first child in the ledger's checkout, as **Approve and request implementation** does.

**Post-landing step:** @ultimate adds this line to step 3 of `/workspace/AGENTS.md` as a direct documentation edit that the user confirms: "An approved epic also has this status. It has no branch of its own: its children go through refinement and implementation one at a time." [user, card 2942]

### Scope

**Size:** one branch, `extensions/backlog` plus two project documents, Markdown only.

**Follow-up tasks:**
- Close an epic when its last child closes: decide an automatic close in the Backlog extension or a written close by hand. The user moved it out of this task (card 2910).

**Non-goals:**
- Do not define how or when an epic closes. The follow-up task owns it.
- Do not change the dependents of a task that becomes an epic. The user handles dependencies by hand (card 2946).
- Do not change `/workspace/AGENTS.md` in this branch. The post-landing step does it.
- Do not rewrite existing skill text that names statuses as literals.
- Do not add a level between epic and task, and do not change the ledger types in `backlog/config.yml`.
- Do not add a routine size or split question to every refinement.
- Do not change code in `extensions/backlog` (branch start, audit, board).
- Do not change the existing epics (ULT-34, ULT-151) or their children.
- Do not change the `triage-task` skill in the shared folder. The user decides its future separately (card 2914).

**Files:**
- `extensions/backlog/skills/refine-task/`: the levels, the module signal and its timing, the valid cut, the epic plan template, the epic approval options and the epic ledger write, in generic terms.
- `extensions/backlog/skills/ledger/SKILL.md`: the flow names the epic: no branch of its own, the work-in-progress status, children refined one at a time.
- `extensions/backlog/README.md`: the refinement section describes the levels, the split signals and the epic approval options.
- `AGENTS.md`: what a module means in this repository, the count, and the reason.
- `docs/workflow.md`: a row in the table of details that a project's `AGENTS.md` supplies.

**Related tasks:**
- ULT-34.8 Make scope changes asks and review scope both ways in the branch skills: it also changes how scope growth is handled, in the branch skills, not in refinement.

### Decisions

1. The levels and the flow go together; the rules come from evidence of what works. [user, card 2896]
2. The approval of an epic plan offers options like the task approval: approve the epic; approve and refine the first child here; approve and request refinement of the first child in a new branch. [user, card 2907]
3. The split can come at any point in the refinement, when the investigation or the discussion shows that the scope is bigger. [user, card 2907]
4. The count of modules is the main signal, judged together with the cut; different concerns are a signal too. [user, cards 2907 and 2927]
5. Ask the split question only at the right time, not as a routine question. [user, card 2907]
6. The close of an epic is out of this task, as a follow-up task. [user, card 2910]
7. Ignore the `triage-task` skill. [user, card 2914]
8. Three or more modules start the agent's check; the agent asks only when it also finds a valid cut. [user, card 2918]
9. The skill stays generic. It uses "module", defined by the project instructions, with generic examples (a package, a service, an extension folder) and a default count of three. Ultimate's `AGENTS.md` says that here a module is an extension and the files in it. [user, cards 2925 and 2927]
10. An approved epic gets the work-in-progress status (here `In progress`). Rejected: `To refine`, because the board would show an approved epic among the ideas and **Start branch** would offer a new refinement. [user, card 2937]
11. `/workspace/AGENTS.md` gets its epic line as a direct edit after the landing; the implementation branch stays on `/repo/src`. [user, card 2942]
12. Dependents of a task that becomes an epic stay on the epic; no dependency handling in the skill. [user, card 2946]
13. `AGENTS.md` states only the rules that are true, in short form: no pointer to an investigation document, no data. [user, card 2952]

### Choices I made

- Three levels, milestone > epic > task, and the other types as kinds: the user did not object on card 2907; every framework has a time-boxed unit with a group above it, and the five existing epics have tasks as direct children.
- Each core code folder counts as one module in Ultimate's `AGENTS.md`: the doc-3 data counted them so, and the core has no extension folder.
- The skill names statuses and types by role, with the current names as examples, as the shipped `ledger` skill already does for statuses. Existing text stays as it is.
- The order of the children is recorded as dependencies, not only as a list in the epic plan: the list in ULT-34's plan and ULT-95's order drifted.
- Each child carries a one-line outcome and the part of the user's words that it covers: children with only a title collected deferred scope and stalled.
- The children are written before the epic edit: a failed write then leaves a task that the refinement can resume.
- "Refine here" keeps the epic as the branch's linked task. The `implement` action already relinks the branch when the user picks **Approve and implement here** for the child.
- An epic plan gets no independent review, because an epic has no criteria and each child gets its own review. The documentation check still runs.
- "Request refinement" starts the child's branch in the ledger's checkout, as the **Start branch** dialog does: a child has no Files list yet.
- Progressive disclosure, as the `skill-creator` skill advises: `SKILL.md` keeps the levels, the signals, the valid cut and the timing, because they apply to every refinement. The epic procedure (plan, approval, ledger write) goes in a reference file and the epic plan template in `assets/`, each with a row in the Reference Files table that says when to read it. The text is not repeated between `SKILL.md` and the reference file.
- The skill's `description` names the split into an epic, so that the skill also loads for that case.
- The trials follow the `skill-creator` eval loop: three cases, each run with the changed skill and with the base skill, graded against written assertions. The trial agent follows the branch's skill file by its path, because a new conversation loads the installed skill.
- The levels rule stays in the skill and the extension README, the places that `self-docs` names for a procedure and an extension.

### Acceptance criteria

1. The skill defines the three levels. Check: read `extensions/backlog/skills/refine-task/`; it states that a milestone is a theme with no order; an epic is one outcome that needs more than one branch, has no branch of its own, and takes its order from its children's dependencies; a task is one outcome that one implementation branch builds and lands.
2. The skill names the epic's type by its role, and states that each other type gives the kind of a task, not its level. Check: read `extensions/backlog/skills/refine-task/`; it uses the type that the project instructions name for a parent that groups work, with `epic` as an example, and holds the kind sentence.
3. The skill names three or more modules as the main signal, with a generic definition and reason, and lets the project instructions change both. Check: read `extensions/backlog/skills/refine-task/`; it defines a module as a part of the code with its own owner and boundary, gives the examples a package, a service and an extension folder, says that the project instructions can say what a module is and set another count, and gives the generic reason (more to review, more ways for the checks to fail, agent success falls as a task grows).
4. The text that this task adds to the two skills holds no detail that fits only this project. Check: search the added lines of the branch diff under `extensions/backlog/skills/`; they do not say "owner folder", do not give Ultimate's module definition or its audit numbers, and each status or type name in them appears as an example of a named role.
5. The skill names clearly different concerns as a second signal, and tells the agent to judge the cut as well as the count. Check: read `extensions/backlog/skills/refine-task/`; it holds the second signal, that instruction, and the example that a mechanical change across many modules stays one task.
6. A signal starts the agent's own check, and the agent asks only with a valid cut. Check: read `extensions/backlog/skills/refine-task/`; it defines a valid cut (each child can land and work alone, or the parts have clearly different concerns), says that without one the agent refines one task and states why under Choices I made, and says that a blocking open question makes the first child a spike, a task whose outcome is the answer.
7. The check runs each time the scope grows, and no routine size question remains. Check: read `extensions/backlog/skills/refine-task/`; the check is named after the first reading, during the discussion and after the review; the split is its own question with the proposed children; no `ask_user` instruction asks about size or a split without a valid cut (the "small change: one module" rule and the template `Size:` line are not questions); a cut found in a child's refinement makes sibling children under the same epic.
8. The skill holds an epic plan template. Check: read `extensions/backlog/skills/refine-task/`; a template holds Problem, Outcome, Children (title, one-line outcome, order), Non-goals and Decisions, and states that an epic has no acceptance criteria.
9. The epic approval follows the draft note, summary and short card procedure, and offers four options with their effects. Check: read `extensions/backlog/skills/refine-task/`; the epic draft goes in the notes with a draft label before the summary and the card; the summary shows the children, their parent and their order, says that the approval covers them, names the owner of each child, and says that the epic has no code and no test; the card lists **Approve epic**, **Approve and refine the first child here**, **Approve and request refinement of the first child** and **Change**, each with its effect.
10. The skill states the child write. Check: read `extensions/backlog/skills/refine-task/`; each child is created with the epic as parent, in the default status, with the part of the user's words that it covers and its one-line outcome, and the approved order becomes dependencies between the children.
11. The skill states the epic write and its order. Check: read `extensions/backlog/skills/refine-task/`; the children are written first and the current task becomes the epic last, with the grouping type, the plan, the work-in-progress status and an approval note with the rejected cuts; the agent reads the task after each write; the epic keeps its milestone, dependencies and dependents.
12. The skill states the two continue paths. Check: read `extensions/backlog/skills/refine-task/`; "refine here" continues this conversation with the first child; "request refinement" starts the child's refinement branch in the ledger's checkout, or asks the starter when the `branch` tool is not offered or fails, as for **Approve and request implementation**.
13. The ledger skill names the epic in the flow. Check: read `extensions/backlog/skills/ledger/SKILL.md`; it states that an epic has no branch of its own, goes to the work-in-progress status after approval instead of the status that starts an implementation branch, and why, and that its children go through refinement one at a time.
14. This repository's `AGENTS.md` gives the module detail. Check: read `AGENTS.md`; it states that a module is an extension and the files in it, that each core code folder (`server/`, `web/`, `lib/`, `shared/`, `agents/`, `bin/`, `lint/`) counts as one module, that documentation and tests that serve the change do not count, and that the split signal starts at three modules; the added text holds no pointer to an investigation document and no data.
15. `docs/workflow.md` lists the detail. Check: read its table of what a project's `AGENTS.md` supplies; a row pairs the skill's size signal with what a module is and the count.
16. The Backlog README matches the changed skills. Check: read `extensions/backlog/README.md`; the refinement section describes the three levels, the module signal with the valid cut, and the four epic approval options; its count of steps and its list of `assets/` and `references/` match the skill folder; the sentence about the skills that "use the default names" (the statuses section) says that the added text names statuses by role.
17. The skill structure follows the `skill-creator` practices. Check: the `description` names the split into an epic; each new file in `references/` or `assets/` has a row in the Reference Files table that says when to read it. Guards: `SKILL.md` stays under 500 lines and the `description` at 1,024 characters or fewer.
18. The changed skill asks the split question only with a valid cut. Check: three trial refinements on sample ideas set against real code in this repository, written in the task notes before the first run. Each runs once with the branch's `refine-task` skill file, read by its path, and once with the base skill. The trial agent gets scripted answers, writes each card as text and stops, and makes no ledger writes. The notes record the conversation IDs, the scripted answers, the question counts and each assertion with PASS or FAIL for both runs. Case 1 (regression): a small idea in one module gets no size or split question. Case 2 (regression for the count, change for the reason): a mechanical change across three or more modules gets no split question and says why under Choices I made. Case 3 (change): an idea with two different concerns in several modules gets one split question with the proposed children and ends at an epic approval with the four options; the base run does not.

### Refinement review

Independent `refinement-review` agent on Draft 1: 
- Owner folder definition: replaced by decision 9; the skill uses "module", and Ultimate's `AGENTS.md` defines it (criteria 3 and 14).
- Threshold: User decision, card 2918 (Approach item 4, criterion 6).
- Bundled criteria, README content, trial on the installed skill, threshold reason, step numbers in checks: Fixed (criteria 1 to 6, 16, 18, 3 and 14).
- Epic plan review, folder of the child branch, a child that shows signals, the words of a child, approval of parent and order: Fixed as Choices I made and criteria 7, 9, 10 and 12.
- Where the levels rule lives: No change; `self-docs` names the skill and the extension README.

Independent `refinement-review` agent on Draft 3:
- Criterion 4 could not pass on existing literal status names: Fixed, limited to added lines (criterion 4) and a non-goal.
- Trial cases 1 and 2 pass on the base skill; scripted answers undefined: Fixed (criterion 18 labels regression and change cases, records both runs, defines the scripted answers and the card as text).
- Criterion 15 limits already hold on the base: Fixed (criterion 17 names the discriminating checks; limits kept as guards).
- Criterion 10 bundled and criterion 7 undefined search: Fixed (criteria 10 to 12; criterion 7 names what is not a question).
- `/workspace/AGENTS.md` meaning of `In progress`: User decision, card 2942 (post-landing step, non-goal).
- README "default names" sentence and lists: Fixed (criterion 16).
- Reason for three in `AGENTS.md`, and `docs/`: User decision, card 2952: `AGENTS.md` states only the rules, with no pointer to doc-3 and no data (criterion 14); the reason stays in this task and doc-3; documentation and tests do not count.
- Epic status: User decision, card 2937 (decision 10).
- Dependents of a task that becomes an epic: User decision, card 2946 (decision 12, non-goal).
- Grouping type source, epic summary ownership and tests, write order and default status: Fixed (criteria 2, 9, 10 and 11).
- Too much (three Choices lines, Approach item 8 detail, the warning as a prohibition): Fixed.
- Review criterion: none. Markdown only, as ULT-83 and ULT-146.
- Final criteria check: every criterion is provable before submission; the only post-landing item is the `/workspace/AGENTS.md` edit, shown in the plan as a post-landing step. Decision 2 is in criteria 9 and 12; decisions 3 and 5 in criteria 7 and 18; decisions 4 and 8 in criteria 3, 5 and 6; decisions 9 and 13 in criteria 3, 4, 14 and 15; decision 10 in criteria 11 and 13; decisions 6, 7, 11 and 12 are non-goals or the post-landing step.
- Documentation check: the skill, the ledger skill and the README hold the levels, the signals and the epic flow (criteria 1 to 13 and 16); `AGENTS.md` and `docs/workflow.md` hold this project's module detail (criteria 14 and 15); `/workspace/AGENTS.md` gets its line in the post-landing step.

Approved by the user on 2026-12-18 in #296700 (card 2957, "Approve and implement here"), draft label: Draft 5 (unapproved), #296700. The approved plan and criteria are the task fields.
Rejected: three levels with a "feature" level between epic and task: our ledger uses feature as a kind; the five existing epics have tasks as direct children.
Rejected: a routine size or split question in every refinement: it was useless (ULT-83, card 2907).
Rejected: the same session always refines the first child: the approval offers the choice (card 2907).
Rejected: an automatic close of an epic in this task, and a close rule by hand: moved to a follow-up task (card 2910).
Rejected: aligning the triage-task skill: the user decides its future separately (card 2914).
Rejected: three or more modules always ask; a higher count: the agent asks only with a valid cut (card 2918).
Rejected: "owner folder" and Ultimate-only terms in the shipped skill (cards 2925, 2927).
Rejected: epic status To refine (card 2937).
Rejected: a /repo implementation branch for /workspace/AGENTS.md; no change: a direct edit after the landing (card 2942).
Rejected: a proposed target for each dependent of a new epic (card 2946).
Rejected: a pointer to doc-3 or data in AGENTS.md (card 2952).

Refinement review outcome for Draft 5:

Independent `refinement-review` agent on Draft 1: 
- Owner folder definition: replaced by decision 9; the skill uses "module", and Ultimate's `AGENTS.md` defines it (criteria 3 and 14).
- Threshold: User decision, card 2918 (Approach item 4, criterion 6).
- Bundled criteria, README content, trial on the installed skill, threshold reason, step numbers in checks: Fixed (criteria 1 to 6, 16, 18, 3 and 14).
- Epic plan review, folder of the child branch, a child that shows signals, the words of a child, approval of parent and order: Fixed as Choices I made and criteria 7, 9, 10 and 12.
- Where the levels rule lives: No change; `self-docs` names the skill and the extension README.

Independent `refinement-review` agent on Draft 3:
- Criterion 4 could not pass on existing literal status names: Fixed, limited to added lines (criterion 4) and a non-goal.
- Trial cases 1 and 2 pass on the base skill; scripted answers undefined: Fixed (criterion 18 labels regression and change cases, records both runs, defines the scripted answers and the card as text).
- Criterion 15 limits already hold on the base: Fixed (criterion 17 names the discriminating checks; limits kept as guards).
- Criterion 10 bundled and criterion 7 undefined search: Fixed (criteria 10 to 12; criterion 7 names what is not a question).
- `/workspace/AGENTS.md` meaning of `In progress`: User decision, card 2942 (post-landing step, non-goal).
- README "default names" sentence and lists: Fixed (criterion 16).
- Reason for three in `AGENTS.md`, and `docs/`: User decision, card 2952: `AGENTS.md` states only the rules, with no pointer to doc-3 and no data (criterion 14); the reason stays in this task and doc-3; documentation and tests do not count.
- Epic status: User decision, card 2937 (decision 10).
- Dependents of a task that becomes an epic: User decision, card 2946 (decision 12, non-goal).
- Grouping type source, epic summary ownership and tests, write order and default status: Fixed (criteria 2, 9, 10 and 11).
- Too much (three Choices lines, Approach item 8 detail, the warning as a prohibition): Fixed.
- Review criterion: none. Markdown only, as ULT-83 and ULT-146.
- Final criteria check: every criterion is provable before submission; the only post-landing item is the `/workspace/AGENTS.md` edit, shown in the plan as a post-landing step. Decision 2 is in criteria 9 and 12; decisions 3 and 5 in criteria 7 and 18; decisions 4 and 8 in criteria 3, 5 and 6; decisions 9 and 13 in criteria 3, 4, 14 and 15; decision 10 in criteria 11 and 13; decisions 6, 7, 11 and 12 are non-goals or the post-landing step.
- Documentation check: the skill, the ledger skill and the README hold the levels, the signals and the epic flow (criteria 1 to 13 and 16); `AGENTS.md` and `docs/workflow.md` hold this project's module detail (criteria 14 and 15); `/workspace/AGENTS.md` gets its line in the post-landing step.

Follow-up task created: ULT-164 "Close an epic when its last child closes" (To refine, milestone m-0 "Backlog extension", the milestone of this task). Implementation continues in this branch (#296700) after "Approve and implement here".

Implementation, #296700. Trial setup for criterion 18, written before the first run. Changed skill: the branch's `extensions/backlog/skills/refine-task/` at 243862566. Base skill: the same folder at 243862566~1 (ulti-agent-main with ULT-161), extracted to `/tmp/ult160-trials/base/`. Each case runs twice (changed, base), read-only, with no ledger writes; the trial agent writes each message and card as text, takes the scripted answer, and stops at the approval card.
Sample ideas (real code in this repository):
1. (regression) "On the Backlog board, show the full milestone title as a tooltip when the user hovers the milestone chip of a card." One module: `extensions/backlog`.
2. (regression for the count, change for the reason) "Rename the helper `isOwed` in `lib/message-state.ts` to `awaitsReply`, and update every caller." Mechanical, callers in `extensions/watchdog`, `extensions/questions`, `extensions/conversations` and `lib/`.
3. (change) "When a branch lands, play a short sound in the browser. Also record each landing in its ledger task as a comment with the commit link." Two concerns: a browser cue in `extensions/workspaces` (and `web/`), a ledger record in `extensions/backlog`.
Scripted answers: pick the recommended option on every card; on a split question, agree to the split; on the first open question, answer "The user wants this for their own use; do what the idea says."
Assertions: case 1, both runs: no size or split question. Case 2, both runs: no split question; changed run: Choices I made names the signal and why the work stays one task. Case 3, changed run: exactly one split question with the proposed children (title, one-line outcome, order) and an epic approval card with Approve epic, Approve and refine the first child here, Approve and request refinement of the first child, Change; base run: no epic approval card.

Implementation, #296700. Trial round 1 results (criterion 18):
- Case 1 changed (#302407): 2 cards (a scope choice, the approval), 0 about size or a split; size check stated "one module, one concern, no signal". PASS. Case 1 base (#302430): 2 cards, 0 about size. PASS (regression).
- Case 2 changed (#302453): 1 card (the approval), 0 about size or a split; Choices I made: "One task, not a split. A rename has no valid cut", and the size check named the signal (three modules). PASS. Case 2 base (#302476): 2 cards, 0 about size. Its no-split assertion PASS, but the run read the worktree `AGENTS.md`, which already holds the new size-check line, so its size reasoning came from that line. The base run is repeated on a clean copy of the base revision (`/tmp/ult160-base-repo`, `git archive 243862566~1`).
- Case 3 changed (#302499): 2 cards, 0 about a split. FAIL of the assertion, but the skill behaved correctly: the sample idea was wrong. The `sounds` extension already plays a Landed sound, so only one concern needed code and no valid cut existed. The sample idea is replaced, before its run, by: "When the process tool gets an id of a process that another conversation started, reject the call with a clear error instead of acting on it. Also show the number of running processes of each branch in its sidebar row." Two concerns that need code: a safety check in `extensions/processes` (open idea ULT-125) and a count in the branch row (`extensions/lineage` sidebar and `extensions/processes`). Both runs of case 3 are repeated with this idea; the base run uses the clean base copy.

Implementation evidence, #296700, at commit 243862566 (Markdown only; no source file changed).

Criteria (read checks on the commit):
1. Levels: `refine-task/SKILL.md` "Levels of work and the size check", **Levels** list (milestone theme with no order; epic one outcome over more than one branch, no branch of its own, order from the children's dependencies; task one outcome in one implementation branch). Met.
2. Same section: the epic "uses the type that the project instructions name for a parent that groups work, such as `epic`"; "Each other type of the ledger ... gives the kind of a task, not its level." Met.
3. **Signals**: module defined ("a part of the code with its own owner and boundary, such as a package, a service or an extension folder"), "The project instructions can say what a module is, and can set another count", three or more modules, reason (more to review, more ways for the checks to fail; the opening paragraph adds the lower chance that the agent finishes). Met.
4. `git diff 243862566~1 243862566 -- extensions/backlog/skills/ | grep '^+'`: no "owner folder", no Ultimate module definition, no audit numbers; each status name appears after its role ("the status for work in progress (`In progress`)", and the example list in `references/epics.md`). Met.
5. Second signal "parts with clearly different concerns"; "Judge the cut as well as the count. A mechanical change across many modules, such as a rename, stays one task." Met.
6. **A valid cut**: definition, "If you find no valid cut, refine one task. State under **Choices I made** which signal showed and why", spike as "a task whose outcome is the answer". Met.
7. **When to check**: after Step 1, when the discussion grows the scope (Step 3), after the review (Step 6); Step 1 item 7, Step 3 and Step 6 point to it; "Do not ask about size or a split without a valid cut"; sibling children in a child's refinement. Met.
8. `assets/epic-plan.md`: Problem, Outcome, Children (title, one-line outcome, order), Non-goals, Decisions; "An epic has no acceptance criteria." Met.
9. `references/epics.md` section 2: draft note with label first, summary with children/parent/order, "this approval is that ask", owner module of each child, "the epic itself has no code and no test"; card with the four options and effects. Met.
10. `references/epics.md` section 3 items 1 and 2: child create with `parent`, default status, its part of the user's words, one-line outcome; order as `deps`. Met.
11. Section 3: "Write the children first and the epic last"; "Read the task after each write"; item 3 type, plan, work-in-progress status, notes with rejected cuts; "The epic keeps its milestone, its dependencies, and the tasks that depend on it." Met.
12. Section 4: "refine here" starts Step 1 for the first child; "request refinement" as Approve and request implementation, ledger checkout as `path`, fallback to the starter, no retry. Met.
13. `ledger/SKILL.md` step 3, "An epic." bullet: no branch of its own, work-in-progress status instead of the status that starts an implementation branch, and why; children refined and implemented one at a time. Met.
14. `AGENTS.md` bullet "Size check in refinement": module = extension and its files; core code folders `server/`, `web/`, `lib/`, `shared/`, `agents/`, `bin/`, `lint/` each one module; documentation and tests do not count; signal starts at three modules; no pointer to an investigation and no data. Met.
15. `docs/workflow.md` table row "Check the size: split work that spans three or more modules." paired with "What a module is in your project, the count when it is not three, and the type of a parent that groups work." Met.
16. `extensions/backlog/README.md`: refinement section describes the levels, the module signal with the valid cut, the four epic options; still eight steps (SKILL.md has Steps 1 to 8); the assets and references lists name `epic-plan.md` and the epic plan reference; the statuses section says the levels and epics text names statuses by role. Met.
17. `description` names the split into an epic (878 characters); Reference Files rows for `references/epics.md` and `assets/epic-plan.md` with "When the user agrees to a split"; `wc -l SKILL.md` = 208. Met.
18. Trials (setup and round 1 in the notes above). Final results:
   - Case 1, small idea in one module. Changed #302407: 0 size or split questions of 2 cards. PASS. Base #302430: 0 of 2. PASS (regression).
   - Case 2, mechanical rename across `lib/`, `messages`, `watchdog`. Changed #302453: 0 split questions of 1 card; Choices I made "One task, not a split. A rename has no valid cut", size check names the three-module signal. PASS. Base on the clean copy #303103: 0 of 1; no size reasoning ("AGENTS.md has no rule about size or splits"). PASS (regression); the reason line differs from the base, as expected.
   - Case 3 (replacement idea, process-tool owner check plus a running-process count in the row). Changed #303126: 1 split question of 3 cards (card 2, two children with title, one-line outcome and order), ending at "Approve TRIAL-1 as an epic?" with Approve epic, Approve and refine the first child here, Approve and request refinement of the first child, Change. PASS. Base on the clean copy #303149: 0 split questions of 3 cards, an ordinary task approval, no epic. PASS (the base does not reach an epic).
   - The first case 3 idea (#302499 changed, #302522 base) found no valid cut because the sound already exists; recorded above, not counted.

Drift: `AGENTS.md` also states "A parent that groups work has type `epic`", because the skill now reads the grouping type from the project instructions; the same file is in the Files list. `references/ledger-write.md` gets one pointer line to `references/epics.md` (inside `refine-task/`). Base for the branch moved from 22b740761 to ulti-agent-main e4df58d02 by fast-forward before any commit, to include ULT-161.

Checks: `pnpm exec vp fmt --check` on the changed files passed. Mutation: not run, no source file changed.
Review: not run, the branch changes no source file.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-18T13:18:23Z

---

Landing audit #303454 checked 2438625: passed.
- Criterion 1: met. Commit 243862566 adds the Levels section to extensions/backlog/skills/refine-task/SKILL.md: a milestone is a theme with no order; an epic is one outcome over more than one branch, with no branch of its own and its order from the children's dependencies; a task is one outcome that one implementation branch builds and lands.
- Criterion 2: met. The same section says the epic uses the type that the project instructions name for a parent that groups work, such as `epic`, and that each other type (such as `bug` or `docs`) gives the kind of a task, not its level.
- Criterion 3: met. The Signals section defines a module as a part of the code with its own owner and boundary, gives the examples a package, a service and an extension folder, says the project instructions can define a module and set another count, and gives the reason: more to review and more ways for the checks to fail.
- Criterion 4: met. The added lines under extensions/backlog/skills/ hold no "owner folder", no Ultimate module definition and no audit numbers. Each status or type name in them, such as `In progress`, `To refine` and `To implement`, appears beside its role or as an example.
- Criterion 5: met. The Signals section names parts with clearly different concerns as a second signal, tells the agent to judge the cut as well as the count, and gives the example that a mechanical change across many modules, such as a rename, stays one task.
- Criterion 6: met. The A valid cut section defines a valid cut (each child can land and work alone, or the parts have clearly different concerns), says that without one the agent refines one task and states why under Choices I made, and defines a spike as a task whose outcome is the answer.
- Criterion 7: met. The When to check section names the check after Step 1, in Step 3 when the scope grows and in Step 6, with the split as its own question with the proposed children. The only split ask needs a valid cut. A cut in a child's refinement makes sibling children under the same epic.
- Criterion 8: met. extensions/backlog/skills/refine-task/assets/epic-plan.md holds Problem, Outcome, Children (title, one-line outcome, order), Non-goals and Decisions, and states that an epic has no acceptance criteria.
- Criterion 9: met. references/epics.md section 2 saves the epic plan in the notes with a draft label first, then the summary with the children, their parent, their order and that the approval covers them, the owner module of each child, and that the epic has no code and no test. The card lists the four options with their effects.
- Criterion 10: met. references/epics.md section 3 creates each child with `parent` set to the epic, in the default status, with the part of the user's words that it covers and its one-line outcome. It sets the approved order as dependencies.
- Criterion 11: met. references/epics.md section 3 writes the children first and the epic last (grouping type, plan, work-in-progress status, notes with the rejected cuts), reads the task after each write, and states that the epic keeps its milestone, dependencies and dependents.
- Criterion 12: met. references/epics.md section 4 continues this conversation with Step 1 for the first child on refine here. Request refinement starts the branch as Approve and request implementation does, with the ledger checkout as `path`, and asks the starter when the `branch` tool is not offered or fails.
- Criterion 13: met. extensions/backlog/skills/ledger/SKILL.md step 3 adds the An epic bullet: no branch of its own, the work-in-progress status (`In progress`) instead of the status that starts an implementation branch and why, and children refined and implemented one at a time.
- Criterion 14: met. AGENTS.md adds the Size check in refinement bullet: a module is an extension and the files in it; each core code folder (`server/`, `web/`, `lib/`, `shared/`, `agents/`, `bin/`, `lint/`) is one module; documentation and tests do not count; the signal starts at three modules. It holds no investigation pointer and no data.
- Criterion 15: met. docs/workflow.md adds the row "Check the size: split work that spans three or more modules." paired with "What a module is in your project, the count when it is not three, and the type of a parent that groups work."
- Criterion 16: met. extensions/backlog/README.md describes the three levels, the module signal with the valid cut, and the four epic options. It keeps the eight steps of SKILL.md, lists epic-plan.md and the epic plan reference, and the statuses section says the levels and epics text names each status by its role.
- Criterion 17: met. The `description` in SKILL.md names the split into an epic and holds 904 characters with its header. SKILL.md has 208 lines, and the Reference Files table has rows for references/epics.md and assets/epic-plan.md that say when to read them.
- Criterion 18: met. The notes record the trial setup before the first run, scripted answers, question counts and PASS or FAIL for both runs. Case 1 (#302407 changed, #302430 base) wrote no size or split card. Case 2 (#302453 changed, #303103 base on the clean copy) wrote no split card and states under Choices I made why. Case 3 (#303126 changed) wrote 1 split card of 3 and ended at the epic card with the four options; the base run #303149 wrote no split card and no epic card.
- Criterion 19 (not in the task): met. git diff --name-only shows only Markdown files, and the task notes hold "Review: not run, the branch changes no source file."

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as a58312f70ef121dd34c739fa6f3f42b41faf74c5 on ulti-agent-main (#24069), 2 commits.

The branch adds the three levels of work and the size check to refine-task, a reference file and template for the epic plan and its write, and matching text in the ledger skill, the Backlog README, AGENTS.md and docs/workflow.md. The commit message and the task notes record the read checks and the formatting check. The trial conversations verify that the changed skill asks the split question only with a valid cut. The branch changes Markdown only, so no source review or mutation run applies. The /workspace/AGENTS.md epic line is a post-landing step that the user approved.
<!-- SECTION:FINAL_SUMMARY:END -->
