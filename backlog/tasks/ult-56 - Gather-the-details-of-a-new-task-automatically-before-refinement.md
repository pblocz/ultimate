---
id: ULT-56
title: Gather the details of a new task automatically, before refinement
status: To refine
assignee: []
created_date: '2026-12-07T00:30:25Z'
labels:
  - ledger
  - workflow
  - automations
milestone: m-0
dependencies: []
ordinal: 67000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "The idea right now is that we have a refinement skill that is pretty thorough and it goes point by point on the open question refining the task. I want to do a pre-refinement step. That is an automated step. So basically when I create a task, it should go find, gather all the details about it, like code related, potential related tasks, potential questions, etc. and then record all this. This should be additive, so it should be added as its own custom section that is pre-refinement, so it can be refined and verified during the proper refinement."

## Problem

Refinement does the gathering and the deciding in the same step. The refinement branch reads the system and asks each open question to the user. The user wants a light step before it, so the facts are already on the task when the real refinement starts.

## What the user asked for

- An automated step that runs when a task is created.
- It finds the details of the task: related code, potentially related tasks, potential questions.
- It records them on the task.
- The record is additive: its own custom section, named pre-refinement.
- The proper refinement reads that section, refines it, and verifies it.

No acceptance criteria yet. This task is in `To refine`.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
