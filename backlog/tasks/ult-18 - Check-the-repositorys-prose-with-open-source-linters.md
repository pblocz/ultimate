---
id: ULT-18
title: Check the repository's prose with open-source linters
status: To Do
assignee: []
created_date: '2026-12-05T23:09:34Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
<!-- DOD:END -->
