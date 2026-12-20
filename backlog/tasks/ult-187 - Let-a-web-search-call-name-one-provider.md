---
id: ULT-187
title: Let a web search call name one provider
status: Done
assignee: []
created_date: '2026-12-20T14:26:34Z'
updated_date: '2026-12-20T15:42:49Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Both tools accept an optional `provider` string parameter. The `provider` description says omitting it keeps the configured order, a supplied ID selects only that provider and points to the `web-search` `list` action; each tool description states its new output shape (`{ provider, results }` for `web_search`; a `Provider:` line before the Markdown for `web_extract`). Check: fast test in `extensions/web-search/` asserts each tool's registered schema has an optional `provider` string and that the descriptions contain these statements.
- [x] #2 `web_search` with `provider` calls only that provider and returns its results, even when `webSearch.providers` does not list it. Check: fast test with a project provider list naming another provider: both providers are registered, `web_search` with `provider` returns the named provider's results, and the other provider is not called.
- [x] #3 `web_extract` with `provider` calls only that provider and returns its Markdown, even when `webSearch.providers` does not list it. Check: fast test with another extract provider in the settings list: `web_extract` with `provider` returns the named provider's article, and the other provider is not called.
- [x] #4 On both tools, a named provider that throws fails the call with an error that names its ID and its error, and no other provider runs. Check: fast test for each tool with the named provider throwing and a second successful provider registered: the call rejects with an error containing the ID and the error message, and the second provider is not called.
- [x] #5 On both tools, an unregistered `provider` fails the call with an error that names the requested ID and lists the registered provider IDs with their operations, and runs no provider; an ID that differs only in case or surrounding spaces counts as unregistered. Check: fast test for each tool with a search-only provider and a provider with both operations registered: a call naming an unknown ID and a call naming a case or space variant reject with an error containing the requested ID and each registered ID with its operations, and no provider runs.
- [x] #6 On both tools, a registered `provider` that lacks the operation fails the call with an error that names the provider ID and the operation, and no other provider runs. Check: fast test: a search-only provider named on `web_extract` and an extract-only provider named on `web_search` each reject with an error naming the provider ID and the missing operation, and another registered provider that supports the operation is not called.
- [x] #7 On any successful `web_search` call, the output is the JSON object `{ provider, results }`, where `provider` is the ID of the provider that answered and `results` is the array of `{ title, url, snippet }`. Check: fast test: when the first provider in the order throws and the second answers, the parsed output has the second provider's ID and its results; an override call has the named provider's ID and its results.
- [x] #8 On any successful `web_extract` call, the output is `Provider: <id>`, a blank line, then the Markdown, with the ID of the provider that answered. Check: fast test: when the first provider in the order throws and the second returns `# Title` Markdown, the output is `Provider: <second>\n\n# Title`; an override call starts with its named provider's ID.
- [x] #9 The `list` action on `web-search` is exported for agent calls under the `web-search` extension and returns each registered provider as `{ id, operations }` sorted by ID, reading the live registry. Check: fast test asserts the extension's `actions` export holds `list` with the `web-search`/`list` action ref, and calls the handler on the fixture host: the built-in providers and a fake provider with both operations appear sorted with their operations; after registering another provider and removing the fake one, the next call reflects both changes.
- [x] #10 Without `provider`, the ordered walk is unchanged: `webSearch.providers` order applies, a throwing or unregistered ID hands the call to the next provider, a provider without the operation is skipped, and an empty result list stops the walk. Check: fast regression tests in `extensions/web-search/test/tools.test.ts`: the existing search order, fallback, skipped-provider, unregistered-ID and empty-result tests and the existing extract skipped-provider and no-provider tests pass after the change with only the new output-shape expectations; a new extract test has a throwing extract provider hand the call to the next extract provider. The output format changes, so these tests cannot run unchanged on the base revision.
- [x] #11 `extensions/web-search/README.md` documents the optional `provider` parameter on both tools, that only the named provider runs even when `webSearch.providers` omits it, both output formats, the `list` action with its `{ id, operations }` result, the unknown-provider error and the unsupported-operation error, and removes the claim that neither tool takes a provider argument; `docs/settings.md` states that `provider` overrides `webSearch.providers` and corrects the claim that both settings keys are read on each tool call. Check: read both documents; each item is present and the old claims are gone.
- [x] #12 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
### Problem

`web_search` and `web_extract` in `extensions/web-search/server.ts` take no provider argument. Each call walks `webSearch.providers` in order (default `["searxng", "readability"]`) and the first provider that supports the operation and succeeds answers. The tools return only the results, so neither the agent nor the transcript shows which provider answered. Providers register at runtime through `WebSearchApi.register(id, provider)` in `extensions/web-search/api.ts`, so a fixed tool description cannot list the registered provider IDs, and the extension has no action to list them.

**Why:** "lets add a task and refine it to add a provider parameter on both, and maybe a way to list providers, so the tools can use it as an override." Success: an agent can name one provider on a call, see which provider replied, and list the registered providers.

### Outcome

Both tools take an optional `provider` that forces that provider and return the ID of the provider that answered. The extension offers a `list` action with each registered provider's supported operations.

### Approach

`web_search` and `web_extract` get an optional `provider` string parameter. When it is given, only that provider runs: no fallback, and it runs whether or not `webSearch.providers` lists it, as long as it is registered and supports the operation. A registered provider that lacks the operation fails the call with an error that names the provider ID and the operation. An unregistered ID fails with an error that names the requested ID and lists the registered provider IDs with their operations. A provider that throws fails the call with an error that names the ID and its error. No other provider runs. When `provider` is omitted, the ordered walk is unchanged.

The ordered walk returns the ID of the provider that answered with the result, so both tools include it in their output on every call, including calls that name `provider`:

- `web_search` returns the JSON text `{"provider":"<id>","results":[...]}` instead of a bare results array.
- `web_extract` returns a first line `Provider: <id>`, a blank line, then the Markdown.

```mermaid
flowchart LR
  call["web_search / web_extract"] --> choice{"provider given?"}
  choice -- "yes" --> one["run only the named provider"]
  choice -- "no" --> walk["walk webSearch.providers in order"]
  one --> out["output includes the provider ID"]
  walk --> out
  one -- "unknown, unsupported or failed" --> err["error names the ID; unknown lists registered providers"]
```

The extension adds a `list` action with no arguments, callable from codemode as `ultimate.action('web-search', 'list')`. It reads the live provider registry and returns an array of `{ id, operations }` sorted by ID, where `operations` lists `"search"` and/or `"extract"`. The tools keep short descriptions and carry the agent guidance: the `provider` description says that omitting it keeps the configured order, that a supplied ID selects only that provider, and points to the `web-search` `list` action; both tool descriptions state their new output shape. The extension README and `docs/settings.md` document the full behavior. The extension adds no skill and no prompt section.

The work stays in the extension that owns the tools and the provider registry. It follows the existing kind registry pattern for providers and the action pattern for `list`; no ownership moves and no dependency changes.

### Scope

**Size:** one branch, `extensions/web-search` in `src`. One module.

**Tests:** fast tests in `extensions/web-search/` prove each criterion with the extension fixture and fake providers; no real network and no server start. No e2e test is planned.

**Non-goals:**

- Do not add a third tool to list providers. The listing is the `list` action only.
- Do not add a skill or a prompt section to tell agents how to use the tools.
- Do not change the `WebSearchApi.register(id, provider)` contract or its lifecycle rules.
- Do not change settings keys, their defaults, or how `webSearch.providers` and `webSearch.searxng.url` are read.
- Do not add UI, a settings page section, a tool renderer or a status-line item.
- Do not add search or extract parameters besides `provider`.
- Do not change provider behavior, limits or built-in provider implementations.
- Do not change the order walk when `provider` is omitted, except that the output now names the answering provider.

**Files:**

- `extensions/web-search/`: tools, provider walk, action, README and tests.
- `docs/settings.md`: `webSearch.providers` and the `provider` override on the tools.

### Decisions

1. A way to list providers is in this task, as a `list` action on the `web-search` extension only, callable from codemode as `ultimate.action('web-search', 'list')`. Rejected: a third `web_providers` tool, because it adds a tool schema to every agent's tool list; no listing in this task. [user]
2. When a call names `provider`, only that provider runs, with no fallback. It runs even if `webSearch.providers` does not list it. A provider that lacks the operation or fails fails the call with a clear error. Rejected: named provider first then the configured order, because a fallback could answer from another provider without telling the agent; only when `webSearch.providers` lists it, because the setting is a priority order, not an allowlist. [user]
3. Both tools show the reply's provider in their text output on every call: `web_search` returns a JSON object `{ provider, results }` instead of a bare array, and `web_extract` starts with a line `Provider: <id>` followed by a blank line and the Markdown. Rejected: a transcript-only renderer with unchanged output, because the agent would still not see the provider; no output change. [user]
4. Agents learn to use the tools from short tool descriptions, not from a skill or a prompt section: the `provider` description states that omission keeps the configured order, that a supplied ID selects only that provider, and points to `ultimate.action('web-search', 'list')` in codemode; both tool descriptions state their output shapes. Rejected: a skill shipped by the extension, because agents must load it before they know the override or the list action; a prompt section, because it costs tokens every turn; a separate skill update, because no web search skill exists (`ddgs-web-search` is the DDGS command-line skill). [user]

### Choices I made

- The `list` action result is an array of `{ id, operations }` sorted by ID, where `operations` lists `"search"` and/or `"extract"`; it reads the live registry, so a provider registered by another extension appears and a removed one disappears. Reason: stable output, and the registry is the source of truth.
- An unregistered `provider` fails with an error that names the requested ID and lists the registered provider IDs with their operations. Reason: the list action needs codemode; an agent without it still learns valid IDs from the error.
- A named provider that throws fails with an error that names its ID and its error, not the multi-provider failure text. Reason: only one provider was asked for.
- A provider ID matches exactly; an ID that differs only in spaces or case is unregistered. Reason: registration IDs are exact keys today.
- Provider IDs stay out of a fixed enum in the tool schema, because other extensions register and remove them at runtime.
- The extension README and `docs/settings.md` keep the full contract wording.
<!-- SECTION:PLAN:END -->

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

Draft 1 (unapproved), #343524

### Problem

`web_search` and `web_extract` in `extensions/web-search/server.ts` take no provider argument. Each call walks `webSearch.providers` in order (default `["searxng", "readability"]`) and the first provider that supports the operation and succeeds answers. The tools return only the results, so neither the agent nor the transcript shows which provider answered. Providers register at runtime through `WebSearchApi.register(id, provider)` in `extensions/web-search/api.ts`, so a fixed tool description cannot list the registered provider IDs, and the extension has no action to list them.

**Why:** "lets add a task and refine it to add a provider parameter on both, and maybe a way to list providers, so the tools can use it as an override." Success: an agent can name one provider on a call, see which provider replied, and list the registered providers.

### Outcome

Both tools take an optional `provider` that forces that provider and return the ID of the provider that answered. The extension offers a `list` action with each registered provider's supported operations.

### Approach

`web_search` and `web_extract` get an optional `provider` string parameter. When it is given, only that provider runs: no fallback, and it runs whether or not `webSearch.providers` lists it, as long as it is registered and supports the operation. A registered provider that lacks the operation fails the call with an error that names the provider ID and the operation. An unregistered ID fails with an error that names the requested ID and lists the registered provider IDs with their operations. A provider that throws fails the call with an error that names the ID and its error. No other provider runs. When `provider` is omitted, the ordered walk is unchanged.

The ordered walk returns the ID of the provider that answered with the result, so both tools include it in their output on every call, including calls that name `provider`:

- `web_search` returns the JSON text `{"provider":"<id>","results":[...]}` instead of a bare results array.
- `web_extract` returns a first line `Provider: <id>`, a blank line, then the Markdown.

```mermaid
flowchart LR
  call["web_search / web_extract"] --> choice{"provider given?"}
  choice -- "yes" --> one["run only the named provider"]
  choice -- "no" --> walk["walk webSearch.providers in order"]
  one --> out["output includes the provider ID"]
  walk --> out
  one -- "unknown, unsupported or failed" --> err["error names the ID; unknown lists registered providers"]
```

The extension adds a `list` action with no arguments, callable from codemode as `ultimate.action('web-search', 'list')`. It reads the live provider registry and returns an array of `{ id, operations }` sorted by ID, where `operations` lists `"search"` and/or `"extract"`. The `provider` description on both tools says it overrides `webSearch.providers` and points to the `web-search` `list` action for the registered IDs. The extension README and `docs/settings.md` document the new behavior.

The work stays in the extension that owns the tools and the provider registry. It follows the existing kind registry pattern for providers and the action pattern for `list`; no ownership moves and no dependency changes.

### Scope

**Size:** one branch, `extensions/web-search` in `src`. One module.

**Tests:** fast tests in `extensions/web-search/` prove each criterion with the extension fixture and fake providers; no real network and no server start. No e2e test is planned.

**Non-goals:**

- Do not add a third tool to list providers. The listing is the `list` action only.
- Do not change the `WebSearchApi.register(id, provider)` contract or its lifecycle rules.
- Do not change settings keys, their defaults, or how `webSearch.providers` and `webSearch.searxng.url` are read.
- Do not add UI, a settings page section, a tool renderer or a status-line item.
- Do not add search or extract parameters besides `provider`.
- Do not change provider behavior, limits or built-in provider implementations.
- Do not change the order walk when `provider` is omitted, except that the output now names the answering provider.

**Files:**

- `extensions/web-search/`: tools, provider walk, action, README and tests.
- `docs/settings.md`: `webSearch.providers` and the `provider` override on the tools.

### Decisions

1. A way to list providers is in this task, as a `list` action on the `web-search` extension only, callable from codemode as `ultimate.action('web-search', 'list')`. Rejected: a third `web_providers` tool, because it adds a tool schema to every agent's tool list; no listing in this task. [user]
2. When a call names `provider`, only that provider runs, with no fallback. It runs even if `webSearch.providers` does not list it. A provider that lacks the operation or fails fails the call with a clear error. Rejected: named provider first then the configured order, because a fallback could answer from another provider without telling the agent; only when `webSearch.providers` lists it, because the setting is a priority order, not an allowlist. [user]
3. Both tools show the reply's provider in their text output on every call: `web_search` returns a JSON object `{ provider, results }` instead of a bare array, and `web_extract` starts with a line `Provider: <id>` followed by a blank line and the Markdown. Rejected: a transcript-only renderer with unchanged output, because the agent would still not see the provider; no output change. [user]

### Choices I made

- The `list` action result is an array of `{ id, operations }` sorted by ID, where `operations` lists `"search"` and/or `"extract"`; it reads the live registry, so a provider registered by another extension appears and a removed one disappears. Reason: stable output, and the registry is the source of truth.
- An unregistered `provider` fails with an error that names the requested ID and lists the registered provider IDs with their operations. Reason: the list action needs codemode; an agent without it still learns valid IDs from the error.
- A named provider that throws fails with an error that names its ID and its error, not the multi-provider failure text. Reason: only one provider was asked for.
- A provider ID matches exactly; an ID that differs only in spaces or case is unregistered. Reason: registration IDs are exact keys today.
- The `provider` parameter description names the override and points to the `web-search` `list` action; both tool descriptions state their new output shape. Reason: the schema is what the model reads on every call.

### Acceptance criteria

1. Both tools accept an optional `provider` string parameter, the `provider` description says it overrides `webSearch.providers` and points to the `web-search` `list` action, and each tool description states its new output shape (`{ provider, results }` for `web_search`; a `Provider:` line before the Markdown for `web_extract`). Check: fast test in `extensions/web-search/` asserts each tool's registered schema has an optional `provider` string and that the descriptions contain these statements.
2. `web_search` with `provider` calls only that provider and returns its results, even when `webSearch.providers` does not list it. Check: fast test with a project provider list naming another provider: both providers are registered, `web_search` with `provider` returns the named provider's results, and the other provider is not called.
3. `web_extract` with `provider` calls only that provider and returns its Markdown, even when `webSearch.providers` does not list it. Check: fast test with another extract provider in the settings list: `web_extract` with `provider` returns the named provider's article, and the other provider is not called.
4. On both tools, a named provider that throws fails the call with an error that names its ID and its error, and no other provider runs. Check: fast test for each tool with the named provider throwing and a second successful provider registered: the call rejects with an error containing the ID and the error message, and the second provider is not called.
5. On both tools, an unregistered `provider` fails the call with an error that names the requested ID and lists the registered provider IDs with their operations, and runs no provider; an ID that differs only in case or surrounding spaces counts as unregistered. Check: fast test for each tool with a search-only provider and a provider with both operations registered: a call naming an unknown ID and a call naming a case or space variant reject with an error containing the requested ID and each registered ID with its operations, and no provider runs.
6. On both tools, a registered `provider` that lacks the operation fails the call with an error that names the provider ID and the operation, and no other provider runs. Check: fast test: a search-only provider named on `web_extract` and an extract-only provider named on `web_search` each reject with an error naming the provider ID and the missing operation, and another registered provider that supports the operation is not called.
7. On any successful `web_search` call, the output is the JSON object `{ provider, results }`, where `provider` is the ID of the provider that answered and `results` is the array of `{ title, url, snippet }`. Check: fast test: when the first provider in the order throws and the second answers, the parsed output has the second provider's ID and its results; an override call has the named provider's ID and its results.
8. On any successful `web_extract` call, the output is `Provider: <id>`, a blank line, then the Markdown, with the ID of the provider that answered. Check: fast test: when the first provider in the order throws and the second returns `# Title` Markdown, the output is `Provider: <second>\n\n# Title`; an override call starts with its named provider's ID.
9. The `list` action on `web-search` is exported for agent calls under the `web-search` extension and returns each registered provider as `{ id, operations }` sorted by ID, reading the live registry. Check: fast test asserts the extension's `actions` export holds `list` with the `web-search`/`list` action ref, and calls the handler on the fixture host: the built-in providers and a fake provider with both operations appear sorted with their operations; after registering another provider and removing the fake one, the next call reflects both changes.
10. Without `provider`, the ordered walk is unchanged: `webSearch.providers` order applies, a throwing or unregistered ID hands the call to the next provider, a provider without the operation is skipped, and an empty result list stops the walk. Check: fast regression tests in `extensions/web-search/test/tools.test.ts`: the existing search order, fallback, skipped-provider, unregistered-ID and empty-result tests and the existing extract skipped-provider and no-provider tests pass after the change with only the new output-shape expectations; a new extract test has a throwing extract provider hand the call to the next extract provider. The output format changes, so these tests cannot run unchanged on the base revision.
11. `extensions/web-search/README.md` documents the optional `provider` parameter on both tools, that only the named provider runs even when `webSearch.providers` omits it, both output formats, the `list` action with its `{ id, operations }` result, the unknown-provider error and the unsupported-operation error, and removes the claim that neither tool takes a provider argument; `docs/settings.md` states that `provider` overrides `webSearch.providers` and corrects the claim that both settings keys are read on each tool call. Check: read both documents; each item is present and the old claims are gone.
12. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent `refinement-review` run on Draft 1; findings resolved, all as draft fixes (none needed a user decision; none required a post-landing check; no excess detail found):
- Criteria 4-6 checked one tool. Fixed: criteria 4, 5 and 6 now require the error and no-fallback behavior on both tools.
- Criterion 9 did not prove the action is exported for agent calls. Fixed: criterion 9 now asserts the `actions` export holds `list` with the `web-search`/`list` action ref and calls the handler on the fixture host.
- Criterion 10 lacked an extract walk regression. Fixed: criterion 10 keeps the existing extract skipped-provider and no-provider tests and adds an extract fallback test.
- The exact ID matching choice had no check. Fixed: criterion 5 now checks that a case or space variant is treated as unregistered.
- Documentation claims made false: `extensions/web-search/README.md` says neither tool takes a provider argument, and `docs/settings.md` says both settings keys are read on every tool call. Fixed: criterion 11 requires both claims to be corrected or removed.
- The design pattern was not named. Fixed: Approach names the existing kind registry pattern for providers and the action pattern for `list`; no ownership or dependency change.
- Post-landing check: none required. All evidence is obtainable before submission.
- Excess detail: none found.

Documentation check: no lasting rule-9 decision outlives the task. The two documents that the change makes false (`extensions/web-search/README.md`, `docs/settings.md`) are in Files and covered by criterion 11. `docs/extensions/registries.md` (provider service unchanged) and `docs/architecture/patterns.md` stay true.

Refinement in progress, #343524. Decision (user): agents learn to use the web search tools from the tool descriptions, not from a skill and not from a prompt section. The tools keep short descriptions; the `provider` parameter description states that omitting it keeps the configured order, that a supplied ID selects only that provider, and points to `ultimate.action('web-search', 'list')` in codemode for a provider ID. Both tool descriptions state their new output shapes. The extension README keeps the full contract. Reason (Sol subagent research): tool instructions belong to the extension that owns the tool and the schema is read on every call (`docs/architecture/patterns.md` "Text that models read"); a skill needs a separate read step before the agent knows the override; a prompt section costs tokens every turn. Rejected: a new skill under `extensions/web-search/skills/`; a prompt section in the extension; a separate skill update (the `ddgs-web-search` skill is the DDGS command-line skill, not a web search tool skill).

Draft 2 (unapproved), #343524

This draft replaces Draft 1 (unapproved), #343524. The scope is the same; it adds the surface decision for agent guidance to Approach, criterion 1 and Non-goals, and restates the omission and selection rules in criterion 1.

### Problem

`web_search` and `web_extract` in `extensions/web-search/server.ts` take no provider argument. Each call walks `webSearch.providers` in order (default `["searxng", "readability"]`) and the first provider that supports the operation and succeeds answers. The tools return only the results, so neither the agent nor the transcript shows which provider answered. Providers register at runtime through `WebSearchApi.register(id, provider)` in `extensions/web-search/api.ts`, so a fixed tool description cannot list the registered provider IDs, and the extension has no action to list them.

**Why:** "lets add a task and refine it to add a provider parameter on both, and maybe a way to list providers, so the tools can use it as an override." Success: an agent can name one provider on a call, see which provider replied, and list the registered providers.

### Outcome

Both tools take an optional `provider` that forces that provider and return the ID of the provider that answered. The extension offers a `list` action with each registered provider's supported operations.

### Approach

`web_search` and `web_extract` get an optional `provider` string parameter. When it is given, only that provider runs: no fallback, and it runs whether or not `webSearch.providers` lists it, as long as it is registered and supports the operation. A registered provider that lacks the operation fails the call with an error that names the provider ID and the operation. An unregistered ID fails with an error that names the requested ID and lists the registered provider IDs with their operations. A provider that throws fails the call with an error that names the ID and its error. No other provider runs. When `provider` is omitted, the ordered walk is unchanged.

The ordered walk returns the ID of the provider that answered with the result, so both tools include it in their output on every call, including calls that name `provider`:

- `web_search` returns the JSON text `{"provider":"<id>","results":[...]}` instead of a bare results array.
- `web_extract` returns a first line `Provider: <id>`, a blank line, then the Markdown.

```mermaid
flowchart LR
  call["web_search / web_extract"] --> choice{"provider given?"}
  choice -- "yes" --> one["run only the named provider"]
  choice -- "no" --> walk["walk webSearch.providers in order"]
  one --> out["output includes the provider ID"]
  walk --> out
  one -- "unknown, unsupported or failed" --> err["error names the ID; unknown lists registered providers"]
```

The extension adds a `list` action with no arguments, callable from codemode as `ultimate.action('web-search', 'list')`. It reads the live provider registry and returns an array of `{ id, operations }` sorted by ID, where `operations` lists `"search"` and/or `"extract"`. The tools keep short descriptions and carry the agent guidance: the `provider` description says that omitting it keeps the configured order, that a supplied ID selects only that provider, and points to the `web-search` `list` action; both tool descriptions state their new output shape. The extension README and `docs/settings.md` document the full behavior. The extension adds no skill and no prompt section.

The work stays in the extension that owns the tools and the provider registry. It follows the existing kind registry pattern for providers and the action pattern for `list`; no ownership moves and no dependency changes.

### Scope

**Size:** one branch, `extensions/web-search` in `src`. One module.

**Tests:** fast tests in `extensions/web-search/` prove each criterion with the extension fixture and fake providers; no real network and no server start. No e2e test is planned.

**Non-goals:**

- Do not add a third tool to list providers. The listing is the `list` action only.
- Do not add a skill or a prompt section to tell agents how to use the tools.
- Do not change the `WebSearchApi.register(id, provider)` contract or its lifecycle rules.
- Do not change settings keys, their defaults, or how `webSearch.providers` and `webSearch.searxng.url` are read.
- Do not add UI, a settings page section, a tool renderer or a status-line item.
- Do not add search or extract parameters besides `provider`.
- Do not change provider behavior, limits or built-in provider implementations.
- Do not change the order walk when `provider` is omitted, except that the output now names the answering provider.

**Files:**

- `extensions/web-search/`: tools, provider walk, action, README and tests.
- `docs/settings.md`: `webSearch.providers` and the `provider` override on the tools.

### Decisions

1. A way to list providers is in this task, as a `list` action on the `web-search` extension only, callable from codemode as `ultimate.action('web-search', 'list')`. Rejected: a third `web_providers` tool, because it adds a tool schema to every agent's tool list; no listing in this task. [user]
2. When a call names `provider`, only that provider runs, with no fallback. It runs even if `webSearch.providers` does not list it. A provider that lacks the operation or fails fails the call with a clear error. Rejected: named provider first then the configured order, because a fallback could answer from another provider without telling the agent; only when `webSearch.providers` lists it, because the setting is a priority order, not an allowlist. [user]
3. Both tools show the reply's provider in their text output on every call: `web_search` returns a JSON object `{ provider, results }` instead of a bare array, and `web_extract` starts with a line `Provider: <id>` followed by a blank line and the Markdown. Rejected: a transcript-only renderer with unchanged output, because the agent would still not see the provider; no output change. [user]
4. Agents learn to use the tools from short tool descriptions, not from a skill or a prompt section: the `provider` description states that omission keeps the configured order, that a supplied ID selects only that provider, and points to `ultimate.action('web-search', 'list')` in codemode; both tool descriptions state their output shapes. Rejected: a skill shipped by the extension, because agents must load it before they know the override or the list action; a prompt section, because it costs tokens every turn; a separate skill update, because no web search skill exists (`ddgs-web-search` is the DDGS command-line skill). [user]

### Choices I made

- The `list` action result is an array of `{ id, operations }` sorted by ID, where `operations` lists `"search"` and/or `"extract"`; it reads the live registry, so a provider registered by another extension appears and a removed one disappears. Reason: stable output, and the registry is the source of truth.
- An unregistered `provider` fails with an error that names the requested ID and lists the registered provider IDs with their operations. Reason: the list action needs codemode; an agent without it still learns valid IDs from the error.
- A named provider that throws fails with an error that names its ID and its error, not the multi-provider failure text. Reason: only one provider was asked for.
- A provider ID matches exactly; an ID that differs only in spaces or case is unregistered. Reason: registration IDs are exact keys today.
- Provider IDs stay out of a fixed enum in the tool schema, because other extensions register and remove them at runtime.
- The extension README and `docs/settings.md` keep the full contract wording.

### Acceptance criteria

1. Both tools accept an optional `provider` string parameter. The `provider` description says omitting it keeps the configured order, a supplied ID selects only that provider and points to the `web-search` `list` action; each tool description states its new output shape (`{ provider, results }` for `web_search`; a `Provider:` line before the Markdown for `web_extract`). Check: fast test in `extensions/web-search/` asserts each tool's registered schema has an optional `provider` string and that the descriptions contain these statements.
2. `web_search` with `provider` calls only that provider and returns its results, even when `webSearch.providers` does not list it. Check: fast test with a project provider list naming another provider: both providers are registered, `web_search` with `provider` returns the named provider's results, and the other provider is not called.
3. `web_extract` with `provider` calls only that provider and returns its Markdown, even when `webSearch.providers` does not list it. Check: fast test with another extract provider in the settings list: `web_extract` with `provider` returns the named provider's article, and the other provider is not called.
4. On both tools, a named provider that throws fails the call with an error that names its ID and its error, and no other provider runs. Check: fast test for each tool with the named provider throwing and a second successful provider registered: the call rejects with an error containing the ID and the error message, and the second provider is not called.
5. On both tools, an unregistered `provider` fails the call with an error that names the requested ID and lists the registered provider IDs with their operations, and runs no provider; an ID that differs only in case or surrounding spaces counts as unregistered. Check: fast test for each tool with a search-only provider and a provider with both operations registered: a call naming an unknown ID and a call naming a case or space variant reject with an error containing the requested ID and each registered ID with its operations, and no provider runs.
6. On both tools, a registered `provider` that lacks the operation fails the call with an error that names the provider ID and the operation, and no other provider runs. Check: fast test: a search-only provider named on `web_extract` and an extract-only provider named on `web_search` each reject with an error naming the provider ID and the missing operation, and another registered provider that supports the operation is not called.
7. On any successful `web_search` call, the output is the JSON object `{ provider, results }`, where `provider` is the ID of the provider that answered and `results` is the array of `{ title, url, snippet }`. Check: fast test: when the first provider in the order throws and the second answers, the parsed output has the second provider's ID and its results; an override call has the named provider's ID and its results.
8. On any successful `web_extract` call, the output is `Provider: <id>`, a blank line, then the Markdown, with the ID of the provider that answered. Check: fast test: when the first provider in the order throws and the second returns `# Title` Markdown, the output is `Provider: <second>\n\n# Title`; an override call starts with its named provider's ID.
9. The `list` action on `web-search` is exported for agent calls under the `web-search` extension and returns each registered provider as `{ id, operations }` sorted by ID, reading the live registry. Check: fast test asserts the extension's `actions` export holds `list` with the `web-search`/`list` action ref, and calls the handler on the fixture host: the built-in providers and a fake provider with both operations appear sorted with their operations; after registering another provider and removing the fake one, the next call reflects both changes.
10. Without `provider`, the ordered walk is unchanged: `webSearch.providers` order applies, a throwing or unregistered ID hands the call to the next provider, a provider without the operation is skipped, and an empty result list stops the walk. Check: fast regression tests in `extensions/web-search/test/tools.test.ts`: the existing search order, fallback, skipped-provider, unregistered-ID and empty-result tests and the existing extract skipped-provider and no-provider tests pass after the change with only the new output-shape expectations; a new extract test has a throwing extract provider hand the call to the next extract provider. The output format changes, so these tests cannot run unchanged on the base revision.
11. `extensions/web-search/README.md` documents the optional `provider` parameter on both tools, that only the named provider runs even when `webSearch.providers` omits it, both output formats, the `list` action with its `{ id, operations }` result, the unknown-provider error and the unsupported-operation error, and removes the claim that neither tool takes a provider argument; `docs/settings.md` states that `provider` overrides `webSearch.providers` and corrects the claim that both settings keys are read on each tool call. Check: read both documents; each item is present and the old claims are gone.
12. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent `refinement-review` run on Draft 1; findings resolved, all as draft fixes (none needed a user decision; none required a post-landing check; no excess detail found):
- Criteria 4-6 checked one tool. Fixed: criteria 4, 5 and 6 now require the error and no-fallback behavior on both tools.
- Criterion 9 did not prove the action is exported for agent calls. Fixed: criterion 9 now asserts the `actions` export holds `list` with the `web-search`/`list` action ref and calls the handler on the fixture host.
- Criterion 10 lacked an extract walk regression. Fixed: criterion 10 keeps the existing extract skipped-provider and no-provider tests and adds an extract fallback test.
- The exact ID matching choice had no check. Fixed: criterion 5 now checks that a case or space variant is treated as unregistered.
- Documentation claims made false: `extensions/web-search/README.md` says neither tool takes a provider argument, and `docs/settings.md` says both settings keys are read on every tool call. Fixed: criterion 11 requires both claims to be corrected or removed.
- The design pattern was not named. Fixed: Approach names the existing kind registry pattern for providers and the action pattern for `list`; no ownership or dependency change.
- Post-landing check: none required. All evidence is obtainable before submission.
- Excess detail: none found.

Draft 2 keeps the reviewed scope and criteria. It adds the user's surface decision to Decision 4, Approach, criterion 1 and Non-goals; the earlier findings stay resolved.

Documentation check: no lasting rule-9 decision outlives the task. The two documents that the change makes false (`extensions/web-search/README.md`, `docs/settings.md`) are in Files and covered by criterion 11. `docs/extensions/registries.md` (provider service unchanged) and `docs/architecture/patterns.md` stay true.

Approved by the user on 2026-12-20 in #343524. Approved draft: Draft 2 (unapproved), #343524. The approved plan and criteria are the task fields, not the draft notes.

Rejected approaches:
- A third `web_providers` tool to list providers: it adds a tool schema to every agent's tool list; the user chose the `list` action only.
- Leaving the listing out of this task: the user wanted it here.
- Named provider first, then the configured order: a fallback could answer from another provider without telling the agent; the user chose only the named provider.
- Only the named provider when `webSearch.providers` lists it: the setting is a priority order, not an allowlist; the user chose any registered provider.
- A transcript-only provider renderer with unchanged output: the agent would still not see the provider; the user chose the provider in both tools' text output.
- No output change: ordered calls would stay silent about the provider; the user chose to show it.
- A skill shipped by the web-search extension: agents must load it before they know the override or the list action; the user chose tool descriptions.
- A prompt section in the extension: it costs tokens on every turn; the user chose tool descriptions.
- A separate update to the `ddgs-web-search` skill: it is the DDGS command-line skill, and no web search tool skill exists.

Refinement review outcome for Draft 2: the independent `refinement-review` ran on Draft 1 and its findings are resolved in the final criteria (criteria 1 to 11); Draft 2 keeps the reviewed scope and criteria and adds the user's surface decision to Decision 4, Approach, criterion 1 and Non-goals. The fixes were: criteria 4-6 now check both tools; criterion 5 checks exact ID matching; criterion 9 asserts the `actions` export with the `web-search`/`list` action ref; criterion 10 adds an extract fallback regression; criterion 11 requires correcting the false README and `docs/settings.md` claims; Approach names the kind registry and action patterns. No user decision came from the review. No post-landing check is required, and no excess detail was found. Documentation check: no lasting rule-9 decision outlives the task; `extensions/web-search/README.md` and `docs/settings.md` are in Files under criterion 11; `docs/extensions/registries.md` and `docs/architecture/patterns.md` stay true. No document landed from the refinement branch.

Implementation evidence, #344273, branch ultimate/2d418b-344273, tip b0dffa4e9ba309154d69d270c60011d577080e6f:

Acceptance criteria evidence (all fast tests in extensions/web-search/test/tools.test.ts unless named):
1. 'registers the web_search and web_extract tools with their schemas' and 'describes the provider override and both output shapes on the tool schemas' assert the optional provider string schemas and the description statements; passed.
2. 'searches only the named provider even when webSearch.providers omits it' asserts the named provider's results and that the other provider is not called; passed.
3. 'extracts only the named provider even when webSearch.providers omits it' asserts 'Provider: named\n\n# Named' and that the other provider is not called; passed.
4. 'fails web_search when the named provider throws and runs no other provider', 'fails web_extract when the named provider throws and runs no other provider' and 'fails web_search when the named provider throws synchronously' capture the rejection, assert an Error whose message names the ID and error, and assert the second provider is not called; passed.
5. 'fails web_search on an unregistered provider and lists registered providers with operations' and 'fails web_extract on an unregistered provider and lists registered providers with operations' assert the requested ID appears for 'missing', 'Both' and ' both ', assert the full sorted registered list with operations including 'empty (none)', and assert no provider ran; passed.
6. 'fails web_extract when the named provider is search-only and runs no other provider' and 'fails web_search when the named provider is extract-only and runs no other provider' assert the error names the ID and missing operation and assert no provider ran; passed.
7. 'names the answering provider in web_search output after a fallback and on an override' parses the output and asserts provider and results for fallback and override calls; passed.
8. 'hands web_extract to the next provider on a throw and names the answering provider' asserts 'Provider: second\n\n# Title' and the override output; passed.
9. 'exposes a list action that returns registered providers sorted by ID with their operations' asserts actions.list.ref is { extension: 'web-search', name: 'list' }, asserts the sorted list with a fake provider, then asserts the list after registering zeta and removing fake; registry.test.ts also invokes web-search/list through extensions.invoke and asserts the sorted result; passed.
10. Existing order, fallback, skipped-provider, unregistered-ID and empty-result search tests plus extract skipped-provider/no-provider tests pass with the new output-shape expectations, and the new extract fallback test above passes; 77 passed. These tests cannot run unchanged on 58186bdbd because both output shapes changed.
11. extensions/web-search/README.md and docs/settings.md read: both document the optional provider parameter on both tools, named-only execution when webSearch.providers omits it, both output formats, the list action with { id, operations }, the unknown-provider and unsupported-operation errors, and the provider override over webSearch.providers. 'Neither tool takes a provider argument' and 'Both keys are read on each tool call' are absent (grep returned nothing).
12. Pending: Review section will follow.

Drift from the approved plan: none in source scope. Tests added beyond the plan wording: the named sync-throw test, the no-registry unknown test, and schema/action assertions in registry.test.ts; all stay in extensions/web-search/test/.

Checks:
- Failing run: pnpm test --run extensions/web-search/test/tools.test.ts at 58186bdbd with the updated tests before the implementation: 29 failed, 24 passed.
- Passing run: pnpm test --run extensions/web-search/: 77 passed (5 files).
- pnpm exec vp check --no-fmt extensions/web-search: pass.
- Mutation: pnpm test:mutation:ranges 58186bdbd b0dffa4e9ba309154d69d270c60011d577080e6f changed ranges; pnpm test:mutation --mutate <those ranges> --testFiles extensions/web-search/test/tools.test.ts,extensions/web-search/test/settings.test.ts,extensions/web-search/test/registry.test.ts: 70 killed, 0 survived, 0 no coverage, 0 errors, 0 timeouts (100%).

Review, #344883, range 58186bdbd5418028252088a54cb8064b1bb44deb..b0dffa4e9ba309154d69d270c60011d577080e6f: NEEDS CHANGES
- [P2] README title line, extensions/web-search/README.md:8: fixed in 1458718e4d4fd5abfcf6c774e344ae57b4c422fe (the Markdown starts with `# <title>` after the provider line).
- [P2] base failure evidence, extensions/web-search/test/tools.test.ts:1115: fixed in 1458718e4d4fd5abfcf6c774e344ae57b4c422fe. The list action test now asserts `actions` is defined and the schema test asserts `provider` is defined, so the base revision fails on the expected assertion. Re-ran the updated tools.test.ts on an extracted 58186bdbd tree: 31 failed, 24 passed. New behavior tests failed as expected: schema test `expected undefined to be defined`; named-provider search `expected [other result] to deeply equal { provider: 'named', ... }`; named-provider extract `expected '# Other' to be 'Provider: named\n\n# Named'`; named-provider throw and unregistered-provider tests `Error: Expected the call to reject` because the provider parameter was ignored and the walk resolved; unregistered when empty `expected 'All web search providers failed: searxng: not registered' to be 'Unknown web search provider "missing". No providers are registered.'`; search-only/extract-only tests resolved instead of rejecting; fallback search output `expected [...] to deeply equal { provider: 'second', ... }`; extract fallback `expected '# Title' to be 'Provider: second\n\n# Title'`; list action `expected undefined to be defined`. Existing output-shape tests failed because `.results` was undefined or the output lacked the Provider line.
Decisions: none

Review follow-up, #344883, range 1458718e4d4fd5abfcf6c774e344ae57b4c422fe..16640a9bd0e617a7d14e54bf9baa3351ebad58c4: APPROVED
- [P2] base rejection assertion, extensions/web-search/test/tools.test.ts:35: fixed in 16640a9bd0e617a7d14e54bf9baa3351ebad58c4. `failureOf` now resolves the call outcome and asserts `outcome.rejected` is true before checking the Error and message.
- [P2] README title line, extensions/web-search/README.md:8: fixed in 1458718e4d4fd5abfcf6c774e344ae57b4c422fe.
- [P2] base failure evidence, extensions/web-search/test/tools.test.ts:1115: fixed in 1458718e4d4fd5abfcf6c774e344ae57b4c422fe and 16640a9bd0e617a7d14e54bf9baa3351ebad58c4.
Decisions: none. Whole range covered: 58186bdbd5418028252088a54cb8064b1bb44deb..16640a9bd0e617a7d14e54bf9baa3351ebad58c4.

Final base failing evidence at 16640a9bd, updated tools.test.ts on an extracted 58186bdbd tree: 31 failed, 24 passed (55 tests). New behavior tests failed on their expected assertions: schema test `expected undefined to be defined`; named-provider search `expected [other result] to deeply equal { provider: 'named', ... }`; named-provider extract `expected '# Other' to be 'Provider: named\n\n# Named'`; named-provider throw, sync throw and unregistered-provider tests `expected false to be true`; unregistered when empty `expected 'All web search providers failed: ...' to be 'Unknown web search provider "missing"....'`; search-only/extract-only `promise resolved ... instead of rejecting`; fallback search `expected [...] to deeply equal { provider: 'second', ... }`; extract fallback `expected '# Title' to be 'Provider: second\n\n# Title'`; list action `expected undefined to be defined`. Existing output-shape tests failed because `.results` was undefined or the output lacked the Provider line.

Final checks at 16640a9bd: pnpm test --run extensions/web-search/ 77 passed; pnpm exec vp check --no-fmt extensions/web-search pass; mutation on changed ranges 70 killed, 0 survived, 0 no coverage, 0 errors, 0 timeouts (100%). Criterion 12 is met by the approved review above.

Review follow-up, #344883, range 16640a9bd0e617a7d14e54bf9baa3351ebad58c4..0a90c69ae9e2ccd4edbaf048affaf74d58b2079f: APPROVED
- Formatting-only commit after the lander reported formatting issues in extensions/web-search/registry.ts and extensions/web-search/test/tools.test.ts; no findings.
Decisions: none. Whole range covered: 58186bdbd5418028252088a54cb8064b1bb44deb..0a90c69ae9e2ccd4edbaf048affaf74d58b2079f.

Final tip evidence at 0a90c69ae9e2ccd4edbaf048affaf74d58b2079f: pnpm test --run extensions/web-search/ 77 passed; pnpm exec vp check on extensions/web-search/registry.ts and extensions/web-search/test/tools.test.ts passes formatting, lint and types; mutation on changed ranges from pnpm test:mutation:ranges 58186bdbd HEAD: 70 killed, 0 survived, 0 no coverage, 0 errors, 0 timeouts (100%).
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-20T15:35:51Z

---

Landing audit #345085 checked 16640a9: passed.
- Criterion 1: met. Commit b0dffa4e9 adds the optional provider string parameter and the descriptions in server.ts. The tests 'registers the web_search and web_extract tools with their schemas' and 'describes the provider override and both output shapes on the tool schemas' assert the schemas, the omission and selection wording, the list action pointer and both output shapes, and passed in the 77-test run at the tip.
- Criterion 2: met. Commit b0dffa4e9 adds the test 'searches only the named provider even when webSearch.providers omits it'. It sets the list to 'other', asserts the 'named' result and asserts only 'named' ran. It passed.
- Criterion 3: met. Commit b0dffa4e9 adds the test 'extracts only the named provider even when webSearch.providers omits it'. It asserts 'Provider: named\n\n# Named' and that 'other' did not run. It passed.
- Criterion 4: met. Tests for both tools, plus the synchronous throw test, assert a rejection whose message names the ID and the error and that the second provider did not run. runNamed in registry.ts throws namedFailure. They passed.
- Criterion 5: met. Tests for both tools call 'missing', 'Both' and ' both '. They assert the requested ID, the sorted registered list with operations including 'empty (none)', and that no provider ran. They passed.
- Criterion 6: met. Tests name a search-only provider on web_extract and an extract-only provider on web_search. Each rejects with an error naming the ID and the missing operation, and no provider ran. They passed.
- Criterion 7: met. The test 'names the answering provider in web_search output after a fallback and on an override' parses the output and asserts provider and results for both a fallback and an override call. It passed.
- Criterion 8: met. The test 'hands web_extract to the next provider on a throw and names the answering provider' asserts 'Provider: second\n\n# Title' and the override output. It passed.
- Criterion 9: met. server.ts exports actions.list with ListProvidersAction of 'web-search'/'list'. tools.test.ts asserts the ref and the sorted list before and after a register and remove. registry.test.ts invokes the action on the fixture host. Both passed.
- Criterion 10: met. The existing search order, fallback, skipped-provider, unregistered-ID, empty-result and extract no-provider tests remain with only the new output-shape expectations, and a new extract fallback test exists. The tip run reported 77 passed.
- Criterion 11: met. The diff of extensions/web-search/README.md and docs/settings.md shows the optional provider on both tools, named-only execution when the list omits it, both output formats, the list action, both errors and the settings override. The old claims 'Neither tool takes a provider argument' and 'Both keys are read on each tool call' are removed.
- Criterion 12: met. Review #344883 covers 58186bdbd..b0dffa4e9 and its follow-up covers 1458718e4..16640a9bd, ending at the tip. Every P2 finding has a result with a commit in the target-to-tip range.

---

author: landing-audit
created: 2026-12-20T15:37:14Z

---

Landing audit #345085 checked 0a90c69: passed.
- Criterion 1: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 changed only formatting in registry.ts and tools.test.ts, so the schema and description assertions and the passing run it rested on did not change.
- Criterion 2: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 only reformats the test file's line breaks, so the named-provider search test and its result did not change.
- Criterion 3: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 changes no assertion in the named-provider extract test, so its verdict still holds.
- Criterion 4: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 reformats failureOf's callers only, with no change to the rejection assertions, so the criterion still holds.
- Criterion 5: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 changes only line breaks in the unregistered-provider tests, so the error content and no-provider checks did not change.
- Criterion 6: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 changes only line breaks in the search-only and extract-only tests, so their rejections and assertions did not change.
- Criterion 7: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 touches neither server.ts nor the output-shape test assertions, so the verdict still holds.
- Criterion 8: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 touches neither server.ts nor the extract output assertions, so the verdict still holds.
- Criterion 9: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 touches neither server.ts, refs.ts nor registry.test.ts, so the actions export and live-registry test results did not change.
- Criterion 10: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 re-wraps lines in several existing tests without changing expectations, and the tip note still records 77 passed.
- Criterion 11: met. Audit #345085 checked commit 16640a9. Commit 0a90c69 touches neither extensions/web-search/README.md nor docs/settings.md, so the documented items and removed claims did not change.
- Criterion 12: met. Review follow-up #344883 covers 16640a9..0a90c69 and approves it with no findings. The whole range 58186bdbd..0a90c69 ends at the tip, and every earlier P2 finding has a result with a commit in the target-to-tip range.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 9f1b61c86833f86e8a58fc7d166212f930001507 on ulti-agent-main (#24069), 5 commits.

Both web tools take an optional provider ID that runs only that provider, with clear errors for unknown, unsupported and failed named providers. Both outputs name the answering provider, and the web-search extension exports a list action. Fast tests in extensions/web-search passed at the tip (77 passed). README and docs/settings.md document the new behavior. A recorded review covers the tip with no open findings; the last commit reformats two files only.
<!-- SECTION:FINAL_SUMMARY:END -->
