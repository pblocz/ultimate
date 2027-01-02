---
id: ULT-212
title: Remove installation-specific startup script references from the browser skill
status: To refine
assignee: []
created_date: '2026-12-30T13:47:01Z'
updated_date: '2027-01-02T13:33:16Z'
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

Refinement in progress, #411647. Draft 1 (unapproved), #411647.

### Problem

The built-in `browser` extension names one installation's startup script. Its `README.md` and its `skills/drive-browser/SKILL.md` tell an agent to run `bash /shared/startup/70-install-playwright-cli.sh` when `playwright-cli` is missing. They also say that the startup script installs `playwright-cli` and its Chromium, and links the config as `~/.playwright/cli.config.json`. The public Ultimate repository has no startup scripts, so a user outside this container gets an instruction that cannot work.

**Why:** In the user's words (#391900, card 3979): "Wait, is this in the built-in agent? If so we must remove it as the public repo does not have anything about startup script". Success: the extension text names no startup script, and the missing-CLI path gives the package's own install commands.

### Outcome

`extensions/browser/README.md` and `extensions/browser/skills/drive-browser/SKILL.md` describe `playwright-cli` without any startup script. When `playwright-cli` is missing, the skill gives `npm install -g @playwright/cli` and `playwright-cli install-browser chromium`.

### Approach

Edit the two Markdown files in place. No code changes.

- In `extensions/browser/README.md`, keep the sentence that `skills/drive-browser/assets/cli.config.json` configures `playwright-cli`. Remove the clause about `data/shared/startup/70-install-playwright-cli.sh` and the `~/.playwright/cli.config.json` link.
- In `extensions/browser/skills/drive-browser/SKILL.md` Configuration section, replace the startup script bullet with the two install commands: `npm install -g @playwright/cli` and `playwright-cli install-browser chromium`.
- In the same section, remove the sentence that the startup script links the config as `~/.playwright/cli.config.json`. Keep the config path and the list of settings.
- In the Error handling table, change the `playwright-cli: command not found` row to give the same two install commands instead of `bash /shared/startup/70-install-playwright-cli.sh`.

### Scope

**Size:** small change.

**Non-goals:**
- Do not change `extensions/browser/skills/drive-browser/assets/cli.config.json` or `driven.js`.
- Do not change the container's startup script `/repo/data/shared/startup/70-install-playwright-cli.sh`; it is outside the Ultimate repository.
- Do not change other container-specific paths or wording in the extension, such as `/opt/ultimate/...` and "this container".
- Do not change `verify-ui` or other skills.

**Files:**
- `extensions/browser/README.md`: remove the startup script clause.
- `extensions/browser/skills/drive-browser/SKILL.md`: replace the startup script references with the install commands.

### Decisions

1. When `playwright-cli` is missing, the skill gives the package's install commands instead of a startup script: `npm install -g @playwright/cli` and `playwright-cli install-browser chromium`. [user, card 4051]

### Choices I made

- `README.md` keeps its configuration sentence and drops only the startup script clause: the removed clause is an installation detail, not a property of the extension.
- `SKILL.md` drops the sentence that the config is linked as `~/.playwright/cli.config.json`: a public installation has no script that creates the link, and the skill already passes `--config` on `open`.
- No diagram: the change is text in two Markdown files, with no structure or order to show.
- The independent refinement review is skipped: the change touches no code and no test. See the review report below.

### Acceptance criteria

1. No file in `extensions/browser/` names a startup script or `/shared/startup`. Check: `rg -n "startup|70-install-playwright|data/shared" extensions/browser` prints nothing.
2. `SKILL.md` gives the two install commands `npm install -g @playwright/cli` and `playwright-cli install-browser chromium` in its Configuration section and in the `playwright-cli: command not found` error row. Check: read the Configuration list and that error row; both hold the two commands.
3. `SKILL.md` does not claim that the config is linked as `~/.playwright/cli.config.json`. Check: `rg -n "cli.config.json" extensions/browser/skills/drive-browser/SKILL.md` shows the config path in the Configuration section and the `open` command, with no `~/.playwright/cli.config.json`.
4. `README.md` still says that `skills/drive-browser/assets/cli.config.json` configures `playwright-cli`, and names no startup script. Check: read `extensions/browser/README.md`; the sentence holds the config path and no `startup` text.
5. The built-in browser extension still loads the `drive-browser` skill. Check: `pnpm test test/skills.test.ts` passes, including the case that loads the skill from `extensions/browser/skills/drive-browser/SKILL.md`.

### Refinement review

The independent review (`refinement-review` subagent) is skipped: the task changes no code and no test, only a README and a skill text. I checked the draft against the three questions myself.

- Would each check tell the approved behavior apart from its absence? Yes. Criteria 1 to 4 observe the exact text: no startup reference, both install commands in the Configuration section and the error row, no claim of a `~/.playwright/cli.config.json` link, and the README sentence kept. Criterion 5 runs the existing skill-loading test.
- Can the branch obtain the evidence before submission? Yes. `rg`, reading the two files, and `pnpm test test/skills.test.ts`.
- Is each test a fast test at the smallest boundary that can prove it? Criterion 5 is an existing fast test in `test/skills.test.ts`; no e2e test is needed. Criteria 1 to 4 are document observations, as the template allows for a document.

Findings: none.

### Documentation check

A skill text and a README change. No lasting design decision is added or changed, and no document becomes false: `docs/architecture/core-and-extensions.md` already states that a skill states a rule in generic terms, and this change removes one installation-specific reference from that text. No document needs a change.
<!-- SECTION:NOTES:END -->
