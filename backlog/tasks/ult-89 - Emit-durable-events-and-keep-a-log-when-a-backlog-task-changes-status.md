---
id: ULT-89
title: Emit durable events and keep a log when a backlog task changes status
status: To refine
assignee: []
created_date: '2026-12-11T10:21:11Z'
labels:
  - ledger
  - automations
milestone: m-0
dependencies: []
type: feature
ordinal: 104000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create a task for emitting events, durable events, for the backlog when the backlog changes, for example from To refine and the other states. Detecting the change is also important. The reason for this is to be able to react when things happen. So for example, an event once something goes into To refine, an event once something is in Done, but also for example to show somewhere the log of what has been happening in the backlog, for example the log of things getting done. Some of this might be able to be got with Git or with events, so I think part of this should be finding out the best approach."

So the work covers three things: notice a task status change, emit it as a durable event that an automation or an agent can react to, and show the log of those changes somewhere. The last one may come from Git history or from the events instead, and the task must find out which.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
