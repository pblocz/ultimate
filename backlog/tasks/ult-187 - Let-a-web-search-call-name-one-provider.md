---
id: ULT-187
title: Let a web search call name one provider
status: To refine
assignee: []
created_date: '2026-12-20T14:26:34Z'
updated_date: '2026-12-20T14:56:54Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #343524. Decision (user): a way to list providers belongs in this task, as a `list` action only on the `web-search` extension, callable from codemode as `ultimate.action('web-search', 'list')`. It adds no tool schema. Agents without codemode cannot list providers directly and learn registered IDs and operations from the error of a failed call that names an unknown provider. Rejected: a third `web_providers` tool, because it adds a tool schema to every agent's tool list; no listing in this task, because the user wants the capability here.

Refinement in progress, #343524. Decision (user): when a call names `provider`, only that provider runs, with no fallback to `webSearch.providers`. It runs even if `webSearch.providers` does not list it, because it is registered. If it lacks the operation or fails, the call fails with a clear error. Rejected: named provider first then the configured order (a preference, not an override, and the output carries no provider name so the agent could not tell another provider answered); only that provider when `webSearch.providers` lists it (the setting stays a priority list, not an allowlist). When `provider` is omitted, the walk is unchanged. The user then raised showing which provider replied; open question.

Refinement in progress, #343524. Decision (user): the reply provider shows in both tools' text output on every call, including a call that omits `provider` and falls back. `web_search` returns a JSON object `{"provider": "<id>", "results": [...]}` instead of a bare array. `web_extract` starts with a line `Provider: <id>` followed by a blank line and the Markdown. Rejected: a transcript-only renderer with unchanged output (the agent would still not see the provider); no output change (default ordered calls stay silent); a follow-up task (the user included it here). This changes the output format of both tools; the tool descriptions, README and tests change with it.

Refinement in progress, #343524. Independent `refinement-review` findings on Draft 1, all resolved as draft fixes by the agent (not user decisions):
- Criteria 4-6 checked one tool. Fixed: criteria 4, 5 and 6 now require the error and no-fallback rule on both tools, and criterion 5 checks exact ID matching (case and surrounding spaces count as unregistered).
- Criterion 9 did not prove the action is exported for agent calls. Fixed: criterion 9 now asserts the extension `actions` export holds `list` with the `web-search`/`list` action ref and calls the handler on the fixture host.
- Criterion 10 had no extract walk regression. Fixed: criterion 10 now keeps the existing extract skipped-provider and no-provider tests and adds an extract fallback test where a throwing extract provider hands the call to the next one.
- Docs claims made false. Fixed: criterion 11 now requires `extensions/web-search/README.md` to remove the claim that neither tool takes a provider argument, and `docs/settings.md` to correct the claim that both settings keys are read on each tool call.
- Pattern not named. Fixed: Approach now names the existing kind registry pattern for providers and the action pattern for `list`, with no ownership or dependency change.
- Post-landing check: none required.
Documentation check: no lasting rule-9 decision outlives the task; the two documents that the change makes false (`extensions/web-search/README.md`, `docs/settings.md`) are in Files and covered by criterion 11. `docs/extensions/registries.md` and `docs/architecture/patterns.md` stay true.
<!-- SECTION:NOTES:END -->
