---
id: ULT-18
title: Check the repository's prose with open-source linters
status: Done
assignee: []
created_date: '2026-12-05T23:09:34Z'
updated_date: '2026-12-06T01:34:55Z'
labels:
  - tooling
  - docs
dependencies: []
priority: medium
ordinal: 18000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I do not care about who wrote the text, I care about Is this text any good?" and then: they want free, open-source tools that work on Linux in this container, for the repository's own prose.

What I tested in the container on /repo (README.md 169 lines, CONTEXT.md 40, AGENTS.md 25, docs/*.md 1094) on 2026-12-05:
- Vale 3.30.0 (MIT, static Linux binary): 3 doc files in 1.25 s. Five stacked packs (Microsoft, Google, proselint, write-good, alex) gave 1014 alerts with duplicate checks. A house-only profile (Vale.Spelling, Flesch-Kincaid grade 9, 25-word sentence limit) gave 23 alerts: 18 spelling, 4 long sentences, 1 readability.
- harper-cli 3.3.0 (Apache-2.0, prebuilt linux-gnu): 3 files in 1.9 s, 134 lints with --format json (title case 63, spelling 26, passed/past 23, Oxford comma 4).
- retext 9 with retext-readability and retext-simplify (MIT, npx): one file in 0.12 s, 9 messages across 7 readability formulas.
Measured noise to design around: Microsoft.Contractions and Google.Contractions duplicate each other (98 each); write-good.E-Prime flags every "to be" (185), which contradicts STE; alex flags period/failed/execution/remains as profane in technical text; textlint-rule-terminology wants "Readme"; Harper defaults to title case; Vale ignores [*.md] sections when given an absolute path, so it must run from the repo root with relative paths.

The repository has no CI and no script folder, so the check must be a small shell script plus a docs page. Deployed options that need an absent runtime: LanguageTool needs a JRE, python tools (proselint standalone, textstat, the spaCy STE checker) need python3, and neither is installed.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 data/agents/server/workspace/prose-check/ holds a Vale 3.30.0 configuration, three House rules and a project vocabulary, committed in the repository.
- [x] #2 The default profile checks 25-word sentences; an .instruction.md path checks 20-word instructions; the filler rule covers three phrases.
- [x] #3 The configuration returns JSON for a file list and for stdin, and an empty object when there are no findings.
- [x] #4 A reviewer rubric covers the rules that no linter checks, with a JSON output contract.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Decision (2026-12-05, branch #10934 with sol on the design family): keep Vale 3.30.0 with a small project style. Drop harper-cli, textlint and retext from the workflow, and keep webSTE100 as a reference only. No ledger hook, no second linter, no blocking gate.

Measured, after the branch corrected two of my numbers: Vale gives 29 findings before the vocabulary and 15 after (6 length, 4 spelling, 3 term case, 2 readability). retext-readability compares nok/7 >= threshold, so 0.72 means at least 6 of 7 algorithms, not 5.

Vale 3.30.0 is a single static binary and is not on PATH. Until a startup script or a pinned install puts it in a permanent place, the delivered configuration cannot run from a caller.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The reusable prose check landed at data/agents/server/workspace/prose-check/ in commit 5d1c344 of the outer repository: .vale.ini, styles/House/{SentenceLength,InstructionLength,Filler}.yml, styles/config/vocabularies/Project/accept.txt, a usage README and reviewer-rubric.md.

Verified against the pinned engine in six runs on 2026-12-05. A file list over README, CONTEXT, AGENTS, docs and plans gives 182 JSON findings. A clean stdout sentence gives {}. A 26-word sentence gives one House.SentenceLength. A 26-word instruction under --path=steps.instruction.md gives one House.InstructionLength, which proves the profile switch. A filler phrase gives one House.Filler. Project names (Codemode, tailnet, pblocz) give {}.

The decision kept Vale only. harper-cli (165 findings, about 10 useful, 3 to 4 s), textlint (218 on docs, about 2 useful) and retext (352 at default) are dropped. webSTE100 ste-checker stays a reference for its DRIFT and MULTI_ACTION ideas, not a dependency, because its synonym groups would merge distinctions this codebase relies on (configuration/setting, delete/remove).

Not included, by decision: no caller, no tool, no hook. The vale binary is not on PATH, so a caller needs it installed first. Integration with the backlog extension is ULT-22.
<!-- SECTION:FINAL_SUMMARY:END -->
