---
id: ULT-212
title: Remove installation-specific startup script references from the browser skill
status: To refine
assignee: []
created_date: '2026-12-30T13:47:01Z'
labels:
  - browser
  - docs
milestone: m-4
dependencies: []
ordinal: 265000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The public Ultimate repository has nothing about startup scripts, but the built-in browser extension names a startup script of one installation. `extensions/browser/README.md` line 5 and `extensions/browser/skills/drive-browser/SKILL.md` lines 19, 20 and 80 name `/shared/startup/70-install-playwright-cli.sh`; line 80 says "Run `bash /shared/startup/70-install-playwright-cli.sh`" when `playwright-cli` is missing.

The user's words (#391900, card 3979): "Wait, is this in the built-in agent? If so we must remove it as the public repo does not have anything about startup script". Found during the refinement of ULT-208.3 "Default sudo rules"; the user chose a separate ledger idea (card 3983).
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
