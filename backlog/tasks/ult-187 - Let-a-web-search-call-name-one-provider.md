---
id: ULT-187
title: Let a web search call name one provider
status: To refine
assignee: []
created_date: '2026-12-20T14:26:34Z'
labels: []
milestone: m-4
dependencies: []
ordinal: 224000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "lets add a task and refine it to add a provider parameter on both, and maybe a way to list providers, so the tools can use it as an override."

Today the `web_search` and `web_extract` tools in `extensions/web-search/server.ts` take no provider argument: `web_search` takes `query` and optional `maxResults`, and `web_extract` takes `url`. Each call walks the ordered list `webSearch.providers` (default `["searxng", "readability"]`) and the first provider that supports the operation and succeeds wins. The order is one setting for the host and the trusted project, not per call or per agent. The extension has no actions, and `WebSearchService` in `extensions/web-search/api.ts` offers only `register(id, provider)`. So no tool call and no extension can ask for one named provider today.

The idea: an optional `provider` parameter on both tools as an override, and possibly a way to list the registered providers with the operations each one supports.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
