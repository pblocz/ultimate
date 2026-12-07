---
id: ULT-59
title: Let an automation start its work in a chosen folder
status: To refine
assignee: []
created_date: '2026-12-07T02:27:30Z'
labels:
  - automations
  - workspaces
milestone: m-1
dependencies:
  - ULT-46
priority: medium
type: feature
ordinal: 70000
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
