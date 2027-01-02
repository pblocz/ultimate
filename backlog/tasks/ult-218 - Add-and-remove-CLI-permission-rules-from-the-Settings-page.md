---
id: ULT-218
title: Add and remove CLI permission rules from the Settings page
status: To refine
assignee: []
created_date: '2027-01-01T23:48:32Z'
updated_date: '2027-01-02T17:28:31Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #413724. The user accepted the normal path and the mocks (message 4103, "Seems fine"). The normal path copies the Environment variables section (extensions/env/web.tsx):
- Only the User and Project groups get controls. Extension rules and built-in rules come from code, so those groups stay read-only, with the label `read-only`.
- The User group always shows. The Project group shows while the project is trusted, also when it is empty. While the project is not trusted, the section shows the env-style line with Open Extensions.
- Each editable group has Add in its header. The Add form has a pattern, an allow/soft/hard switch and an optional message, then Save and Cancel. Errors show inline. The form refuses an empty pattern and a pattern that the file already holds.
- Each editable row has Remove, with a confirm step "Remove this rule?" and focus on Cancel. One form or confirm step can be open at a time.
- The new add and remove actions are user-only (userActions), so an agent cannot add an allow rule through them.
- Invalid entries stay hidden, and the page gives no control for them.
- The bottom text drops "Edit the rules in the settings files."
Mocks (MOCK, not approved, attached with the draft): A normal state, B Add form (desktop and phone), C project not trusted with the Remove confirm step.

Refinement in progress, #413724. The user's decision (message 4106, option a): Add refuses a banned pattern, or a pattern that is broader than a banned one (isBannedPattern), at the allow and soft levels, and accepts it at the hard level. The form shows an inline error. The hand edit of the settings file stays the one way to allow a banned pattern. Reason: a rule from the page is a permanent rule, so the ban keeps its meaning ("a permanent rule cannot save"), and a hard rule only makes a command stricter.
<!-- SECTION:NOTES:END -->
