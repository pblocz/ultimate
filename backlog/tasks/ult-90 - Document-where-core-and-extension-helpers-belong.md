---
id: ULT-90
title: Document where core and extension helpers belong
status: To refine
assignee: []
created_date: '2026-12-11T11:59:25Z'
labels: []
milestone: m-1
dependencies: []
type: docs
ordinal: 105000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user wants the design docs to state that general utilities and helpers for core behavior can live in `lib/`, but a helper for behavior that an extension owns stays in that extension, even when others use it. In the user's words: “I think general utilities and Core behavior behavior should be could be in leap. That's for me the separation” and “do not put that extension specific helper in core but put it on the extension itself.” The user asked to make the proposed documentation changes and cite ULT-82, Render Markdown in the ask_user card instead of raw text, and ULT-28, Show the Git state of a checkout in a status line chip. The proposal also aligns the extension guide, contract guide, AGENTS.md, and the wording of the lint message. Discussion: #115103.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
