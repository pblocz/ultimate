---
id: ULT-31
title: Move the ledger skill into the backlog extension and document its capabilities
status: Done
assignee: []
created_date: '2026-12-06T13:11:25Z'
updated_date: '2026-12-13T23:06:37Z'
labels:
  - backlog
  - docs
milestone: m-0
dependencies:
  - ULT-30
  - ULT-34.2
priority: medium
type: feature
ordinal: 31000
complexity: 2
effort: 2
uncertainty: 3
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "update the ledger skill with the capabilities of the extension and move it to the backlog extension itself if it is not". The skill is not in the extension: it is the project skill /workspace/.ultimate/skills/ledger/SKILL.md, and it tells agents to run the Backlog CLI directly. ULT-10's notes name this gap as a follow-up. The extension's skills live in extensions/backlog/skills/<name>/SKILL.md, and a trusted project skill overrides an extension skill of the same name, so the move also needs the project copy removed or renamed. The skill must name the tool and its read capability (ULT-30), the read actions, the location action, and the commit that each write makes.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
ULT-34.2 rewrites this skill's content first; this task then moves it (#17425).

Scope change decided by the user in #19026: ULT-34.2 now rewrites the ledger skill and moves it into extensions/backlog/skills/ledger/ in one task. This task keeps only the documentation of the tool's read capability (ULT-30), the location action and the commit that each write makes.

## Triage 2026-12-09, checked at ae51a8d6

Origin: #17103, "Ok, lets create a few dedicated tasks for this: 1. extend the tool to do read also. we can keep both paths, action and tool 2. update the ledger skill with the capabilities of the extension and move it to the backlog extension itself if it is not 3. Add a warning guard on the backlog cli tool", and "why would we not centralize this in the tool that is already there". Created in e04fea332. Siblings: ULT-30, ULT-32.

Record: type feature; no criteria and no plan; no open points.

Estimate: complexity 2, effort 2, uncertainty 3; one branch.
- One owner folder, extensions/backlog: the skill file extensions/backlog/skills/ledger/SKILL.md, and the extension README that already holds most of the wanted documentation. Three claims are false today, and the dependency ULT-30 is not Done.

Claims tested:
- "The skill is not in the extension: it is the project skill /workspace/.ultimate/skills/ledger/SKILL.md": false. Evidence: `git ls-files extensions/backlog/skills/ledger/SKILL.md` lists the file; `ls /workspace/.ultimate/skills/ledger` prints "No such file or directory"; the project copy was deleted in /repo commit 2e41a11 "Use the extension ledger skill for this project".
- "it tells agents to run the Backlog CLI directly": false today. Evidence: `grep -n CLI extensions/backlog/skills/ledger/SKILL.md` prints one line only, 23: "Do not edit ledger files by hand. If a write is not supported, check the project instructions before you use the CLI."; line 15 reads with the board and task actions.
- "so the move also needs the project copy removed or renamed": false today. The project copy is already removed (2e41a11), and the move landed in ULT-34.2 (commit 62a318d91 added extensions/backlog/skills/ledger/SKILL.md).
- "The skill must name ... the location action, and the commit that each write makes": holds. Evidence: `grep -n location extensions/backlog/skills/ledger/SKILL.md` prints nothing, while extensions/backlog/README.md:67 and :90 already document the location action and the commit each write makes.
- "ULT-10's notes name this gap as a follow-up": holds. ULT-10's notes say "Follow-ups, not in this task: the ledger skill still tells agents to call the backlog CLI directly and does not name the backlog tool".
- "a trusted project skill overrides an extension skill of the same name": not tested, because the project copy no longer exists and the rule changes no remaining work.
- Title: verdict 1. The move in the title already landed in ULT-34.2, so the title claims more than the scope that the notes keep.

Paths checked: extensions/backlog/skills/ledger/SKILL.md, extensions/backlog/server.ts, extensions/backlog/refs.ts, extensions/backlog/README.md.

Context:
- Today: the ledger skill lives in the extension and names the backlog tool for writes and the board and task actions for reads. The tool takes create, edit and close only (WRITE_ACTIONS, extensions/backlog/server.ts:679). Each write commits in the checkout that holds the ledger and returns the commit (server.ts:656, :663). The location action returns ledger, checkout and branch (extensions/backlog/refs.ts:118).
- ULT-34.2 (Done, 14/14 criteria) leaves this work to this task: "Do not add ULT-30 tool reads or the location and commit details reserved for ULT-31."
- Decided: "ULT-34.2 now rewrites the ledger skill and moves it into extensions/backlog/skills/ledger/ in one task. This task keeps only the documentation of the tool's read capability (ULT-30), the location action and the commit that each write makes." (notes, scope change in #19026).
- ULT-30 (To refine) is not satisfied, so the tool has no read action to document today.
- related: ULT-34.2, the same file extensions/backlog/skills/ledger/SKILL.md, and the rewrite that landed there.
- related: ULT-30, the tool read capability that this task must document; its description says "A guard on bash follows in ULT-31", but that guard is ULT-32.
- related: ULT-75, the triage pass that names the stale claim in this task.
- Milestone: m-0 "Backlog extension"; it fits, because ULT-30, ULT-32 and ULT-34.x in it share the owner folder extensions/backlog.

Questions for the user:
- Must the ledger skill itself name the location action and the commit that each write makes, when extensions/backlog/README.md already documents both at lines 67 and 90, because the facts do not settle whether the skill must repeat them.

Not checked: no claim was left untested except the skill-precedence claim above.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The ledger skill lives in the extension and names what the extension can do. The move landed with ULT-34.2 (`62a318d91`), and the project copy was removed in `/repo` commit `2e41a11`. The skill names the `backlog` tool with `create`, `edit` and `close`, the `board` and `task` reads, the `location` read, and the commit that each write makes; the last two came in `5ef0c6e89`. `extensions/backlog/README.md` documents the read actions, the location action and the commit of each write. `pnpm check` passes: 959 files, no warnings, lint errors or type errors.
<!-- SECTION:FINAL_SUMMARY:END -->
