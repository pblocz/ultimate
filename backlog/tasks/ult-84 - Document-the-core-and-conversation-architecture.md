---
id: ULT-84
title: Document the core and conversation architecture
status: Done
assignee: []
created_date: '2026-12-11T00:34:20Z'
updated_date: '2026-12-13T23:06:38Z'
labels: []
milestone: m-1
dependencies: []
ordinal: 99000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user said, “we could just do docs/architecture/ and document the architecture design itself there” and “we won't use ADRs.” After the documentation pass, the user asked to do the two proposed pages: `docs/architecture/core-and-extensions.md` and `docs/architecture/conversations-and-branches.md` in the Ultimate source repository. Use the earlier plans and completed tasks to explain the current design and its reasons, rather than copy the implementation plans. Source: #97055.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The two pages the task asked for exist in the source repository and explain the design with its reasons. `docs/architecture/core-and-extensions.md` covers what each layer owns, why the dependency points to the core, the agentic and the coding flow, one record of work, one database per project home, and where helpers belong. `docs/architecture/conversations-and-branches.md` covers who owns each part, how a branch starts, why the boundaries matter, and one path for every conversation. Both landed in `549df892f`, and ULT-116.1 later added the rule that the agentic flow never depends on the coding flow. No code change was part of this work.
<!-- SECTION:FINAL_SUMMARY:END -->
