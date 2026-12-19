---
id: ULT-182
title: One web search extension with several providers
status: To refine
assignee: []
created_date: '2026-12-19T20:56:03Z'
updated_date: '2026-12-19T22:08:51Z'
labels: []
dependencies: []
ordinal: 219000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I want to create a single web search plugin where we can potentially have multiple providers to power it, for example searxng, the ddgs, etc."

Today web search comes from two tools, `ddgs_search` and `ddgs_extract`. The user extension `ddgs-search` in `data/shared/extensions/ddgs-search` (mounted at `/shared/extensions/ddgs-search`) provides them. It runs the DDGS Python library through `pythonia` and reads the setting `ddgsSearch.python`. It also has the `ddgs-web-search` skill for the DDGS command.

A SearXNG service runs in `docker-compose-server.yml` at `http://searxng:8080` (`SEARXNG_BASE_URL`), with its settings in `data/agents/server/workspace/searxng/settings.yml`. No Ultimate extension calls it today.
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
Refinement in progress, #336382. Decision (user): the web search extension is a built-in extension in Ultimate's source (`src/`, repository `/repo/src`), not a user extension. It is a general extension that owns the search tools and a provider contract, so other extensions can supply providers. SearXNG is a built-in provider inside the extension. The current user extension `ddgs-search` in `data/shared/extensions/ddgs-search` (repository `/repo`) changes to register DDGS as a provider instead of supplying its own tools. Reason: the user wants one general extension where other extensions provide other providers. Size check after this answer: the work spans two modules (built-in `extensions/web-search` and user extension `ddgs-search`) and two repositories (`/repo/src` and `/repo`); the implementation branch starts on `/repo`.
<!-- SECTION:NOTES:END -->
