---
id: ULT-186
title: Make ddgs-search a provider of the web-search extension
status: To refine
assignee: []
created_date: '2026-12-20T02:57:07Z'
labels: []
milestone: m-4
dependencies: []
ordinal: 223000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up to ULT-182, "One web search extension with several providers". The user asked for a follow-up task for the DDGS provider update.

Today web search has two places. The built-in extension `extensions/web-search` supplies the `web_search` and `web_extract` tools with the built-in providers `searxng` and `readability`, and it lets another extension register a provider through `WebSearchApi` (`extensions/web-search/api.ts`). The user extension `ddgs-search` at `data/shared/extensions/ddgs-search` (mounted at `/shared/extensions/ddgs-search`) still supplies its own tools `ddgs_search` and `ddgs_extract` through the DDGS Python library, with the setting `ddgsSearch.python`, the `ddgs-web-search` skill and its status-line item.

The follow-up recorded in the notes of ULT-182: register DDGS as a provider of `web-search` with search and extract, remove the tools `ddgs_search` and `ddgs_extract` from `ddgs-search`, and update its README, skill and tests.

`ddgs-search` is in the parent repository `/repo`, not in `/repo/src`. An implementation branch for this work starts on `/repo`.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
