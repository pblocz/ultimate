---
id: ULT-95.1
title: Remove unused extensions
status: To refine
assignee: []
created_date: '2026-12-12T00:12:12Z'
updated_date: '2026-12-12T01:19:43Z'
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

## Research for refinement

- Conversation #124345: the user identified all ten features in this task as unused. At the live check, nine were off. Dream was enabled and had two configured reminder automations. That did not establish use. The user chose to remove those two built-in automations and the Chapters menu with Dream. Keep the stored history and chapter files for ULT-95.3, Remove chapter storage.
- In our checkout, `setup` and `status` import `health` contracts, Dream imports the `todos` type, and Tasks still names Phase. Check imports, settings, stored UI links, and package dependencies. The reviewer agent is in `coding-workflow`, not the `review` extension. Keep the existing review workflow.
- Upstream references: [v2 plan](https://github.com/HazAT/ultimate/blob/48cbf49d9/docs/distilled.md); [Dream and chapters](https://github.com/HazAT/ultimate/commit/e0ff0b7fd); [Keep warm](https://github.com/HazAT/ultimate/commit/e758434ca); [sharing](https://github.com/HazAT/ultimate/commit/3ddf9b8c7); [Splash and onboarding](https://github.com/HazAT/ultimate/commit/7ae0be64b); [Review UI](https://github.com/HazAT/ultimate/commit/dd38a6d3f); [Health and Phase](https://github.com/HazAT/ultimate/commit/a4574f48d); [To-dos in Inbox](https://github.com/HazAT/ultimate/commit/77bbc673b). Upstream combined [Voice](https://github.com/HazAT/ultimate/commit/4533a5150) and [Voice Live](https://github.com/HazAT/ultimate/commit/d9d02fd3d) with other features before v2. That does not add replacement voice features to this task.
- Apply [Core and extensions](../../docs/architecture/core-and-extensions.md): remove only the unused feature and its dependencies. Do not move optional behavior into core to keep it available.
<!-- SECTION:NOTES:END -->
