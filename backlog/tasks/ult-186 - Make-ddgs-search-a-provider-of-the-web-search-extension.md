---
id: ULT-186
title: Make ddgs-search a provider of the web-search extension
status: To refine
assignee: []
created_date: '2026-12-20T02:57:07Z'
updated_date: '2026-12-20T03:11:32Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #341910. Decision (user): the `ddgs` provider enters the order only in this container, before `readability`: `data/agents/server/ultimate/settings.json` sets `webSearch.providers` to `["searxng", "ddgs", "readability"]`. The built-in default stays `["searxng", "readability"]`. Reason: the default of the built-in extension names only built-in providers; this installation opts in to the user extension. Size check after this answer: the work spans two modules in `/repo` (the user extension `data/shared/extensions/ddgs-search` and the container settings and overlay under `data/agents/server/ultimate/`) and one doc line in `/repo/src/extensions/browser/skills/drive-browser/SKILL.md`. All parts serve one concern: move DDGS from its own tools to a provider of `web-search`. There is no valid cut: the settings entry and the doc corrections depend on the provider registration and the tool removal that must land together. One task, one branch on `/repo`.

Refinement in progress, #341910. Decision (user): this task updates both files outside `ddgs-search` that the tool removal makes false. It deletes `data/agents/server/ultimate/agents/ultimate.md`, because `@ultimate` inherits every tool since ULT-124 and the overlay's `addTools` names and text become false. It changes `ddgs_extract` to `web_extract` in `/repo/src/extensions/browser/skills/drive-browser/SKILL.md`. The branch stays on `/repo`, which includes `/repo/src` as a submodule and can land both. Recorded choices: provider ID `ddgs`; the extension keeps the Python bridge, the `ddgsSearch.python` setting, the status-line item and the `ddgs-web-search` skill; it gets `WebSearchApi` with `host.need` and registers the provider in `host.onOpen`, removes it in `host.onClose`; the provider registers even while `ddgs` is missing, and a call then throws the existing clear error so the provider walk tries the next provider; search maps DDGS `title`, `href` and `body` to `{ title, url, snippet }`; extract calls DDGS with `text_markdown`.
<!-- SECTION:NOTES:END -->
