---
id: ULT-182
title: One web search extension with several providers
status: To refine
assignee: []
created_date: '2026-12-19T20:56:03Z'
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
