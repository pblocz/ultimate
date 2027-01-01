---
id: ULT-212
title: Remove installation-specific startup script references from the browser skill
status: To refine
assignee: []
created_date: '2026-12-30T13:47:01Z'
updated_date: '2027-01-01T13:32:38Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #411647. User decision (card 4051): when `playwright-cli` is missing, the skill names the package's own install commands: `npm install -g @playwright/cli` and `playwright-cli install-browser chromium`. This replaces the startup script on `SKILL.md` line 19 and in the `playwright-cli: command not found` error row. The other references are removed: `README.md` line 5 drops the startup script clause, and `SKILL.md` line 20 drops the sentence that the startup script links `~/.playwright/cli.config.json`. Finding for a separate follow-up: the same skill and `cli.config.json` name the container path `/opt/ultimate/extensions/browser/skills/drive-browser/assets/...` and the skill calls its rules 'for this container'; this task covers only the startup script references.
<!-- SECTION:NOTES:END -->
