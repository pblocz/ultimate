---
id: ULT-218
title: Add and remove CLI permission rules from the Settings page
status: To refine
assignee: []
created_date: '2027-01-01T23:48:32Z'
labels:
  - ui
  - security
milestone: m-9
dependencies: []
type: feature
ordinal: 271000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (conversation #413385):

"lets create a task to add controls to remove a rule and to add a rule, similar to secrets, env vars, etc"

The problem, checked in conversation #413385:
- The **CLI permissions** section of the Settings page (`extensions/cli-permissions/web.tsx` in Ultimate's source) only lists the rules by source (Project, User, Extensions, Built-in) and the banned patterns.
- The only control is **End** on an active 1-hour allowance. A rule row has no button to change or remove it.
- The section tells the user: "Edit the rules in the settings files." A rule is removed or added by hand in `cliPermissions` of `~/.ultimate/settings.json` or `<project>/.ultimate/settings.json`.
- The user wants controls in the page to add and remove a rule, in the same way the UI adds and removes secrets and environment variables.

Open questions for refinement:
- Which rule groups the controls apply to: only User and Project file rules, or also rules from extensions and built-in rules.
- How a rule is added: its pattern, its level (allow, soft, hard), its optional message, and the banned-pattern check.
- What trust of the project requires before the page writes the project file.
- Whether the page shows or handles disabled or invalid entries.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
