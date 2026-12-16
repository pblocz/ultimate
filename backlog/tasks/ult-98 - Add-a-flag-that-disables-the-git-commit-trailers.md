---
id: ULT-98
title: Add a flag that disables the git commit trailers
status: To refine
assignee: []
created_date: '2026-12-12T13:53:01Z'
updated_date: '2026-12-16T21:12:49Z'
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

Refinement in progress, #263399. Refinement review resolved (draft fixes):
- Evidence gap: criteria 2 and 3 could pass before the change. Fixed: criterion 1 now also asserts the commit-log hook stays installed, and criterion 2 uses one test that prepares a call with the setting absent and with it false, so the pair fails if the flag is ignored.
- Evidence gap: criterion 4 named one of two lander merge messages. Fixed: criterion 3 names both merge messages and requires a fast test of both.
- Evidence gap: criterion 5 could break if the flag field is required. Fixed: Approach states an existing landing that does not name the flag keeps today's trailer; criterion 4 checks the existing fast test unchanged.
- Evidence gap: criterion 6 lacked the trust-gated project read and the non-boolean case. Fixed: criterion 5 reads the project value through `host.projectSettings()`; a non-boolean value counts as unset in its layer, falls through to the other layer, and reports one notice.
- Evidence gap: criterion 7 named no observed value. Fixed: criterion 6 lists the statements to observe in each file.
- Documentation gap: `AGENTS.md` missing from Files. Fixed: added `AGENTS.md` to Files and to criterion 6.
- Documentation gap: the landings view with the trailer off had no document. Fixed: added `extensions/source-git/README.md` and the comment in `extensions/source-git/landings.ts` to Files and to criterion 6.
- Documentation gap: `extensions/coding-tools/README.md` not in Files. Fixed: added it to Files.
- Gap: the flag for a landing in another repository. Answered by `docs/settings.md` ('The project's settings guide every branch: a folder's own `.ultimate/` is never read.') and the `folders` schema, which holds only `isolates` and `lander`: the user settings and the project's `.ultimate/settings.json` govern every landing of the project, and a `folders` entry cannot set the key. Recorded as a choice and a non-goal.
- Gap: an unreadable settings file. Answered by the existing readers (`defaultDestination`, `sidebar.recentConversations`): a missing or invalid settings file counts as unset (on), and a bad settings file never fails a `bash` call. Recorded as a choice.
- Gap: a non-boolean project value. Minor, settled: it counts as unset in its layer and falls through to the user value, with the notice.

Refinement in progress, #263399. Draft fix: criterion 6 now also observes `extensions/coding-tools/README.md` for the asynchronous prepare step, so every file in the Files list that carries documentation has a check.
<!-- SECTION:NOTES:END -->
