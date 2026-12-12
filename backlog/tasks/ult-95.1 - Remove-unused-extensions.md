---
id: ULT-95.1
title: Remove unused extensions
status: To refine
assignee: []
created_date: '2026-12-12T00:12:12Z'
updated_date: '2026-12-12T01:12:23Z'
labels: []
milestone: m-1
dependencies: []
parent_task_id: ULT-95
type: task
ordinal: 111000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Shorten the scope of our Ultimate fork by removing the extensions we do not use: `keep-warm`, `share`, `splash`, `review`, `health`, `phase`, `todos`, `voice`, `voice-live`, and `dream`. This is the first cut in the v2 refactor. Removal of the `review` extension does not change how we use reviewer agents. Changes to `notices`, `info`, or chapter storage are not part of this task.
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
Scope decision: Remove Dream, its two built-in automations, and the Chapters… menu in this task. Leave the chapter files, storage layout, and stored history unchanged. Chapter storage removal is separate work.
<!-- SECTION:NOTES:END -->
