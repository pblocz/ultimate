---
id: ULT-98
title: Add a flag that disables the git commit trailers
status: To refine
assignee: []
created_date: '2026-12-12T13:53:01Z'
updated_date: '2026-12-16T21:05:09Z'
labels:
  - project-git
dependencies: []
type: feature
ordinal: 124000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user asked for a flag that turns off the `Ultimate-Conversation` commit trailer.

Today there is no such setting. The trailer is added by config-based Git hooks that the project-git extension installs for every bash call (`extensions/project-git/bash.ts`). The only way to stop it is `extensions.disable: ["project-git"]`, which also removes the Git state chip and the Git panel, because one extension provides all three. Upstream keeps the same mechanism inside `coding-tools`, which is a core-tier extension, so it cannot be disabled at all.

The user's words: "add a task to create a flag that disabled the trailers, the git commit trailers".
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
Refinement in progress, #263399. Decision [user]: the flag stops all `Ultimate-Conversation` trailers, in both places: the bash hook in `extensions/project-git/bash.ts` and the two lander merge messages in `extensions/workspaces/lander.ts`. Accepted consequence: `extensions/source-git/landings.ts` reads the `from #N into` subject for the common lander merge and shows a target-moved merge as its own row once its trailer is gone.

Draft choice [agent, proposed]: the `coding-tools.committed` events stay on when trailers are off, because the task names only trailers and the events change no commit.

Refinement in progress, #263399. Decision [user]: the flag is read from user settings `~/.ultimate/settings.json` and from the trusted project's `.ultimate/settings.json`, with the project value over the user value. The user explained the purpose: external projects with strict commit formats must not get extra commit content. Draft choice [agent, proposed]: key `commitTrailers`, a boolean with default on (absent or invalid counts as unset), reported with a notice once when not a boolean.
<!-- SECTION:NOTES:END -->
