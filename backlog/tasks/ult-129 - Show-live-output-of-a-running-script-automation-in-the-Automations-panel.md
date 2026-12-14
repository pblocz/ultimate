---
id: ULT-129
title: Show live output of a running script automation in the Automations panel
status: To refine
assignee: []
created_date: '2026-12-14T19:05:40Z'
labels: []
dependencies: []
ordinal: 161000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words in conversation #221342: "It seems that is also a bad precedent that the output of the script is only captured at the end. It should be captured, it should be basically stream live. Right now I can see there is actually no live output on the task itself."

Follow-up to ULT-128 (A server restart breaks a running script automation), which makes the command write its output straight to `output.log` during the run. This task adds the live view: the Automations panel reads the tail of `output.log` while a run is running and refreshes it, so a running run shows output before it ends. Split from ULT-128 by user decision.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
