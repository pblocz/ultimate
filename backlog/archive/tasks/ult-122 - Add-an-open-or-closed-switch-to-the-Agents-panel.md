---
id: ULT-122
title: Add an open or closed switch to the Agents panel
status: To refine
assignee: []
created_date: '2026-12-14T02:00:01Z'
updated_date: '2026-12-14T12:30:40Z'
labels: []
milestone: m-4
dependencies:
  - ULT-17
priority: medium
ordinal: 154000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "Add an open or closed switch to the Agents panel, beside the tools field, in the shape of the standing-agent switch, with a preview round. It needs the `open` field from ULT-17."

The panel writes a definition file from a fixed field list, so today a save keeps the stored `open` value but shows no control for it. The switch makes an agent open or closed without editing YAML, and it follows the shape of the standing-agent switch in `extensions/subagents/fields.tsx`.

With **inherit all** on, the switch should be disabled with the reason: that definition already receives every tool, so the field would add nothing.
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
User decision in #207312 (answer to message 2243): archived, because ULT-124 replaced ULT-17 and the `open` field is not built.
<!-- SECTION:NOTES:END -->
