---
id: ULT-59
title: Let an automation start its work in a chosen folder
status: To refine
assignee: []
created_date: '2026-12-07T02:27:30Z'
updated_date: '2026-12-09T19:57:29Z'
labels:
  - automations
  - workspaces
milestone: m-1
dependencies:
  - ULT-46
priority: medium
type: feature
ordinal: 70000
complexity: 3
effort: 3
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "There is also automations that can start tasks, like Dream and other. Right now we are not using anything, but I can see the need for an automation to start in a specific folder." and "create a follow-up task to add this feature to automations".

What exists:
- An automation does not start a branch itself. Each fire starts a prompt run, a child conversation. Its `cwd` is the `cwd` of the conversation that owns the automation, else the project root (`extensions/automations/scheduler.ts:76`). `automation create` has no folder field.
- A prompt run can call the `branch` tool with `path` when its agent has the tool.

ULT-46 adds the folder pick at the start of a branch in the composer Branch mode (`startBranch` takes `path`, and a `branchFolders` action lists the folders). This task brings a folder choice to automations.

Captured in #39793 with the user's approval (messages 560, 566). Refine this task before implementation.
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
## Triage 2026-12-09, checked at b7587a56

Origin: #39793, "There is also automations that can start tasks, like Dream and other. Right now we are not using anything, but I can see the need for an automation to start in a specific folder." Created in e2a9db818. Siblings: none.

Record: type feature; no criteria and no plan; no open points.

Estimate: complexity 3, effort 3, uncertainty 3; one branch.
- The change stays in `extensions/automations`: the record in `types.ts`, the tool in `server.ts`, the panel in `form.tsx`, the run in `scheduler.ts`, and their tests. That is one owner folder with 5 or more files. The false `cwd` claim is one point for the user.

Claims tested:
- "Its `cwd` is the `cwd` of the conversation that owns the automation, else the project root (`extensions/automations/scheduler.ts:76`)": false. Evidence: `sed -n '17,20p' extensions/automations/scheduler.ts` prints `conversationId: ROOT_CONVERSATION_ID` in the run task's owner, `grep 'ROOT_CONVERSATION_ID =' node_modules/@earendil-works/pi-durable/dist/types.js` prints `1`, and line 76 reads `AgentDoc` at `runtime.conversationId`. Every run takes the `cwd` of conversation #1, not the `cwd` of the conversation that created the automation.
- "`automation create` has no folder field.": holds. Evidence: `CreateArgs` (`types.ts:84-111`) has no folder, cwd or path key.
- "An automation does not start a branch itself.": holds. Evidence: `grep -rn 'branch' extensions/automations/*.ts*` prints only `target: 'Target branch'` (`triggers.ts:23`) and the `lineage.branched` event (`triggers.ts:49`), no start.
- "A prompt run can call the `branch` tool with `path` when its agent has the tool.": holds. Evidence: the child's `excludeTools` removes only `automation` and `subagent` (`scheduler.ts:71-72`), and `branchTool` takes `path` (`extensions/coding-workflow/branch.ts:257,263`).
- "`startBranch` takes `path`, and a `branchFolders` action lists the folders.": holds. Evidence: `StartBranchAction` has `path?: string` (`extensions/coding-workflow/refs.ts:47`), read at `start.ts:80-85`; `branchFolders` is an action at `start.ts:61` over `branch.ts:86`.
- Title: claims more than the description shows. The title covers every automation, the description covers prompt runs only, and a script automation starts at `host.projectRoot` or in its own state folder (`supervisor.ts:507`).

Paths checked: `extensions/automations/scheduler.ts`, `extensions/automations/types.ts`, `extensions/coding-workflow/start.ts`, `extensions/coding-workflow/refs.ts`, `extensions/coding-workflow/branch.ts`.

Context:
- Today: a fire runs a task on conversation #1 and creates a child conversation with that conversation's `cwd`, else the project root (`scheduler.ts:76`), on the root agent's tools minus `automation` and `subagent` (`scheduler.ts:57-72`). A script automation's watcher conversation and process start at `host.projectRoot` (`supervisor.ts:280,507`). No record, tool or panel field names a folder (`types.ts:27-111`).
- ULT-46 (Done) names this task as its follow-up: "Follow-up tasks from this refinement: ULT-59 (folder choice for automations, depends on ULT-46)". The dependency is satisfied.
- related: ULT-46, the folder a branch starts in and the `path` of `startBranch`.
- related: ULT-21, the `extensions/automations` folder and where a script starts, with a different outcome.
- related: ULT-7 (Done), the folder a branch works in, with a different outcome.
- Milestone: m-1 "Decoupling coding and Git workflows"; it fits, because its description names the one-folder coupling and it holds ULT-7 and ULT-46, the folder picks for a branch.

Questions for the user:
- Does the chosen folder belong to the automation, so every fire uses it, or can one fire name its own folder? because the record is per automation (`types.ts:27-82`) and the run input is per fire (`scheduler.ts:44-48`), so the code allows either.
- Does the folder apply to a script automation too, or to a prompt run only? because the title covers every automation and the description names prompt runs only.
- Must the pick offer the folders of the project `folders` setting, as `branchFolders` does (`branch.ts:86-99`), so a folder outside the project needs that setting first? because a `path` outside the project is refused today (`branch.ts:77`).

Not checked: I did not run a fire, because a repro needs the harness and a model, so the `cwd` line is read from the code. I did not run the automations test suite.
<!-- SECTION:NOTES:END -->
