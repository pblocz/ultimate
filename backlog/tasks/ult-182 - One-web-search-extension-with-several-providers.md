---
id: ULT-182
title: One web search extension with several providers
status: To refine
assignee: []
created_date: '2026-12-19T20:56:03Z'
updated_date: '2026-12-19T22:58:40Z'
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

Refinement in progress, #336382. Decision (user): the extension tries providers in priority order until one call succeeds. The setting `webSearch.providers` lists provider IDs in order; without the setting the list is `["searxng"]`. A provider ID that is not registered counts as a failure. For extract, the extension skips providers without extract support. When all providers fail, the tool error names each provider and its error. The tools have no provider argument. Decision (user): this task changes only the new built-in extension. It does not change the `ddgs-search` user extension in `ulti-agent`; that change becomes a follow-up task. This replaces the earlier note that the branch starts on `/repo`: the implementation branch starts on `/repo/src` only. Size check after this answer: one module (`extensions/web-search`), one concern; no split is needed.

Refinement in progress, #336382. Decision (user): this task adds both `web_search` and `web_extract` to the new extension; extraction is an optional provider operation. A fast test can register a fake provider with extract to prove the path. The user then asked to look at a built-in Node extraction option (library research) before settling whether the extension also ships a built-in extraction provider; that point is still open. Research so far: `defuddle` + `linkedom` works on real pages; OpenClaw (Node, MIT) uses `@mozilla/readability` + `linkedom` in its `web-readability` plugin and keeps `web_fetch` separate from search providers.

Refinement in progress, #336382. Decision (user): the extension also ships a built-in extraction provider with ID `readability`. It uses `@mozilla/readability` 0.6.0, `linkedom` 0.18.15 and `turndown` 7.2.5 as dependencies. It fetches the URL with Node `fetch`, extracts the article with Readability, and converts it to Markdown with Turndown. The default `webSearch.providers` list is `["searxng", "readability"]` in this task, so `web_extract` works with the built-in extension alone. A later DDGS provider can sit before `readability` in the list. Maturity check (recorded for the decision): Readability 19.6M downloads/month, linkedom 44.5M, turndown 79.3M; OpenClaw uses Readability with linkedom in its built-in `web-readability` plugin and keeps `web_fetch` separate from search providers; `defuddle` was rejected for its younger status and more dependencies; `ddg-kit` is archived and was withdrawn.
<!-- SECTION:NOTES:END -->
