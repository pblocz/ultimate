---
id: ULT-186
title: Make ddgs-search a provider of the web-search extension
status: Done
assignee: []
created_date: '2026-12-20T02:57:07Z'
updated_date: '2026-12-20T12:14:41Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `ddgs-search` registers the provider `ddgs` with `search` and `extract` through `WebSearchApi`, and supplies no tools. Check: fast test in `data/shared/extensions/ddgs-search/` with a fake host and a fake `WebSearchApi` service that stores the provider and returns a remover: after loading the extension and running `open`, `register` is called with `ddgs` and a provider whose `search` and `extract` functions exist, the returned extension registers no tools (`ddgs_search` and `ddgs_extract` are absent).
- [x] #2 The provider's `search` passes the query, `maxResults` and backend `auto` to the Python DDGS search, and returns each DDGS row `{ title, href, body }` as `{ title, url, snippet }`. Check: fast test with a stubbed Python search that records its arguments: a call with `{ query: 'cats', maxResults: 3 }` to the registered provider's `search` receives those values and `auto`, and two returned rows come back as two mapped `{ title, url, snippet }` items.
- [x] #3 The provider's `extract` passes the URL and format `text_markdown` to the Python DDGS extract and returns the content. Check: fast test with a stubbed Python extract that records its arguments: a call with `{ url: 'https://example.com/a' }` to the registered provider's `extract` receives the URL and `text_markdown`, and returns the stub content string.
- [x] #4 When no interpreter with `ddgs` is ready, the provider is still registered and a provider call rejects with the existing error that names `ddgsSearch.python` and says `ddgs` is not available. Check: fast test with an injected probe run that fails and the fake register: after `open`, `ddgs` is registered, and `search` and `extract` reject with an error that matches `ddgs is not available` and names `ddgsSearch.python`.
- [x] #5 The extension removes its registration when it closes. Check: fast test with the fake host: after `open` the `ddgs` provider is registered; after `close` it is removed.
- [x] #6 The status-line support is unchanged: the extension still exports the `status`, `check` and `help` actions, and `status` returns the result of the startup probe. Check: fast test with a fake host and an injected probe run: the exported actions include `status`, `check` and `help`, and a `status` call after `open` returns the probe result with ready, interpreter and source.
- [x] #7 The existing Python layer behavior is unchanged: `ddgsSearch.python` selects the interpreter, and a missing, broken or hanging interpreter reports data without a crash. Check: the tests in `data/shared/extensions/ddgs-search/test/ddgs-search.test.ts` run unchanged and pass on the base revision and after the change.
- [x] #8 This container's settings select the provider order: `data/agents/server/ultimate/settings.json` sets `webSearch.providers` to `["searxng", "ddgs", "readability"]` and keeps `ddgsSearch.python`. Check: read the file; both keys are present with these values.
- [x] #9 The documentation matches the change: the `ddgs-search` README describes the `ddgs` provider with search and extract and names `webSearch.providers`; the `ddgs-web-search` skill names `web_search` and `web_extract` and no `ddgs_search` or `ddgs_extract`; the `drive-browser` skill names `web_extract` and no `ddgs_extract`; `data/agents/server/ultimate/agents/ultimate.md` no longer exists. Check: read each file; each named item is present or absent as stated.
- [x] #10 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Web search has two owners today. The built-in extension `extensions/web-search` supplies the `web_search` and `web_extract` tools and the provider registry `WebSearchApi`. The user extension `ddgs-search` in `data/shared/extensions/ddgs-search` still supplies its own tools `ddgs_search` and `ddgs_extract`, which call the DDGS Python library through pythonia. An agent must choose between two tools for the same action, and the DDGS search backend cannot serve as a fallback in the `web-search` provider order.

**Why:** ULT-182 ("One web search extension with several providers") made `web-search` the one web search extension and recorded this change as its follow-up: register DDGS as a provider with search and extract, remove `ddgs_search` and `ddgs_extract`, and update its README, skill and tests. Success: agents use only `web_search` and `web_extract`, and those tools use DDGS in its place in the provider order.

### Outcome

`ddgs-search` registers the provider `ddgs` with `web-search` for search and extract and supplies no tools, and this container orders providers as `["searxng", "ddgs", "readability"]`.

### Approach

`ddgs-search` gets `WebSearchApi` with `host.need`, registers `ddgs` in `host.onOpen`, and removes the registration in `host.onClose`, as `extensions/web-search/README.md` shows. It keeps the Python bridge, the `ddgsSearch.python` setting, the status-line item and the `ddgs-web-search` skill. The provider registers even while no interpreter with `ddgs` is ready; a call then throws the existing clear error from `python.ts`, and the `web-search` provider walk tries the next provider.

The provider has both operations:
- `search` calls the Python DDGS search with `query`, `maxResults` and backend `auto`, and maps each DDGS row `{ title, href, body }` to `{ title, url, snippet }`.
- `extract` calls the Python DDGS extract with `url` and format `text_markdown` and returns the Markdown text.

The shared tools pass only `query`, `maxResults` and `url`, so the old `backend` and `format` tool arguments go away. The `ddgs-web-search` skill keeps the DDGS command line for those options.

```mermaid
flowchart LR
  agent["agent"] -- "web_search / web_extract" --> ws["web-search"]
  ws -- "webSearch.providers" --> reg["provider registry"]
  reg --> sx["searxng: search"]
  reg --> dd["ddgs: search + extract"]
  dd -- "pythonia" --> py["Python with ddgs"]
  reg --> rd["readability: extract"]
  d["ddgs-search extension"] -- "register('ddgs', provider)" --> reg
```

This container's `data/agents/server/ultimate/settings.json` sets `webSearch.providers` to `["searxng", "ddgs", "readability"]`. The built-in default stays `["searxng", "readability"]`.

Removing the tools makes two other files false. The overlay `data/agents/server/ultimate/agents/ultimate.md` names `ddgs_search` and `ddgs_extract` in `addTools` and in its text; since ULT-124 `@ultimate` inherits every tool, so the overlay is redundant and is deleted. The `drive-browser` skill in `/repo/src/extensions/browser/skills/drive-browser/SKILL.md` says to use `ddgs_extract`; it changes to `web_extract`.

### Scope

**Size:** one branch on `/repo` (with its `/repo/src` submodule). Two modules: the user extension `ddgs-search`, and the container settings and overlay; plus one skill file in `/repo/src`.

**Tests:** new fast tests in `data/shared/extensions/ddgs-search/` prove the provider registration, the two operations, the mapping and the missing-DDGS error, with stubbed Python operations, an injected probe run and a fake host; they start no process and need no Python install or server start. The existing suite `data/shared/extensions/ddgs-search/test/ddgs-search.test.ts` stays as the regression check for the unchanged Python layer and runs unchanged before and after the change. No e2e test is planned: the provider walk and the real registry belong to `web-search` and its fast tests cover them (ULT-182). A post-landing check runs the real tools in this container.

**Non-goals:**
- Do not change `extensions/web-search/`, its built-in default list, its providers or its README. The built-in default stays `["searxng", "readability"]`.
- Do not change the `ddgs-search` Python bridge, the `ddgsSearch.python` setting, the status-line item or the container startup script `data/shared/startup/20-install-ddgs.sh`.
- Do not add a `backend` or `format` argument to the shared tools or the provider contract.
- Do not change the `ddgs-web-search` skill's DDGS command-line options or its name.
- Do not add a destination policy (separate follow-up from ULT-182).
- Do not edit other stacks' settings under `data/agents/main/`.

**Files:**
- `data/shared/extensions/ddgs-search/`: the extension (`server.ts`, README, skill, tests and any new plain helper module).
- `data/agents/server/ultimate/settings.json`: add `webSearch.providers` with `["searxng", "ddgs", "readability"]`.
- `data/agents/server/ultimate/agents/ultimate.md`: delete the overlay.
- `src/extensions/browser/skills/drive-browser/SKILL.md`: change `ddgs_extract` to `web_extract`.

**Related tasks:**
- ULT-182 One web search extension with several providers: it added `web-search` and the `WebSearchApi` contract, and its notes name this change as the follow-up.

### Decisions

1. Where the provider order names `ddgs`: only in this container's `data/agents/server/ultimate/settings.json`, as `["searxng", "ddgs", "readability"]`; the built-in default stays `["searxng", "readability"]`. Rejected: changing the built-in default, because that default would name a provider that is not built in. [user]
2. The two files that become false: delete the `ultimate.md` overlay and change the `drive-browser` skill line to `web_extract`, in this task. [user]

### Choices I made

- Provider ID `ddgs`, matching the extension name and the built-in IDs.
- `host.need(WebSearchApi)`, as the `web-search` README shows: the provider is the extension's purpose, and a missing provider becomes an extension diagnostic.
- The provider registers in `host.onOpen` even while `ddgs` is missing, because a call throws the existing clear error and the provider walk moves to the next provider; registration does not wait for the Python check.
- Search uses DDGS backend `auto`; extract uses the `text_markdown` format. The shared tools take no other arguments.
- The extension keeps the status-line item, the `ddgsSearch.python` setting, the three actions and the Python bridge unchanged, because the provider still runs Python.
- The ddgs tests use a fake `WebSearchApi` service that stores the provider, returns a remover and calls the stored provider's operations with the contract inputs; the real registry and the provider walk belong to `web-search` and its fast tests cover them, so `/repo` tests do not import its internal modules.
- New provider tests inject stubbed Python operations and an injected probe run, so they start no process. The existing `test/ddgs-search.test.ts` remains the regression suite for the Python layer and runs unchanged before and after.
- The status, check and help actions get a focused regression test at the action boundary with a fake host and an injected probe, because the status-line item depends on them.
- One task, not a split: the parts are one concern and must land together; the settings entry and the doc fixes depend on the provider registration and tool removal.

### Post-landing check

In this container after landing, with `webSearch.providers` temporarily set to `["ddgs"]`, call `web_search` and `web_extract` once; then restore the container order `["searxng", "ddgs", "readability"]` and read the tool list. Expected result: both calls succeed, which shows the `ddgs` provider serves search and extract, and `ddgs_search` and `ddgs_extract` are absent.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #341910. Decision (user): the `ddgs` provider enters the order only in this container, before `readability`: `data/agents/server/ultimate/settings.json` sets `webSearch.providers` to `["searxng", "ddgs", "readability"]`. The built-in default stays `["searxng", "readability"]`. Reason: the default of the built-in extension names only built-in providers; this installation opts in to the user extension. Size check after this answer: the work spans two modules in `/repo` (the user extension `data/shared/extensions/ddgs-search` and the container settings and overlay under `data/agents/server/ultimate/`) and one doc line in `/repo/src/extensions/browser/skills/drive-browser/SKILL.md`. All parts serve one concern: move DDGS from its own tools to a provider of `web-search`. There is no valid cut: the settings entry and the doc corrections depend on the provider registration and the tool removal that must land together. One task, one branch on `/repo`.

Refinement in progress, #341910. Decision (user): this task updates both files outside `ddgs-search` that the tool removal makes false. It deletes `data/agents/server/ultimate/agents/ultimate.md`, because `@ultimate` inherits every tool since ULT-124 and the overlay's `addTools` names and text become false. It changes `ddgs_extract` to `web_extract` in `/repo/src/extensions/browser/skills/drive-browser/SKILL.md`. The branch stays on `/repo`, which includes `/repo/src` as a submodule and can land both. Recorded choices: provider ID `ddgs`; the extension keeps the Python bridge, the `ddgsSearch.python` setting, the status-line item and the `ddgs-web-search` skill; it gets `WebSearchApi` with `host.need` and registers the provider in `host.onOpen`, removes it in `host.onClose`; the provider registers even while `ddgs` is missing, and a call then throws the existing clear error so the provider walk tries the next provider; search maps DDGS `title`, `href` and `body` to `{ title, url, snippet }`; extract calls DDGS with `text_markdown`.

Draft 1 (unapproved), #341910

### Problem

Web search has two owners today. The built-in extension `extensions/web-search` supplies the `web_search` and `web_extract` tools and the provider registry `WebSearchApi`. The user extension `ddgs-search` in `data/shared/extensions/ddgs-search` still supplies its own tools `ddgs_search` and `ddgs_extract`, which call the DDGS Python library through pythonia. An agent must choose between two tools for the same action, and the DDGS search backend cannot serve as a fallback in the `web-search` provider order.

**Why:** ULT-182 ("One web search extension with several providers") made `web-search` the one web search extension and recorded this change as its follow-up: register DDGS as a provider with search and extract, remove `ddgs_search` and `ddgs_extract`, and update its README, skill and tests. Success: agents use only `web_search` and `web_extract`, and those tools use DDGS in its place in the provider order.

### Outcome

`ddgs-search` registers the provider `ddgs` with `web-search` for search and extract and supplies no tools, and this container orders providers as `["searxng", "ddgs", "readability"]`.

### Approach

`ddgs-search` gets `WebSearchApi` with `host.need`, registers `ddgs` in `host.onOpen`, and removes the registration in `host.onClose`, as `extensions/web-search/README.md` shows. It keeps the Python bridge, the `ddgsSearch.python` setting, the status-line item and the `ddgs-web-search` skill. The provider registers even while no interpreter with `ddgs` is ready; a call then throws the existing clear error from `python.ts`, and the `web-search` provider walk tries the next provider.

The provider has both operations:
- `search` calls the Python DDGS search with `query`, `maxResults` and backend `auto`, and maps each DDGS row `{ title, href, body }` to `{ title, url, snippet }`.
- `extract` calls the Python DDGS extract with `url` and format `text_markdown` and returns the Markdown text.

The shared tools pass only `query`, `maxResults` and `url`, so the old `backend` and `format` tool arguments go away. The `ddgs-web-search` skill keeps the DDGS command line for those options.

```mermaid
flowchart LR
  agent["agent"] -- "web_search / web_extract" --> ws["web-search"]
  ws -- "webSearch.providers" --> reg["provider registry"]
  reg --> sx["searxng: search"]
  reg --> dd["ddgs: search + extract"]
  dd -- "pythonia" --> py["Python with ddgs"]
  reg --> rd["readability: extract"]
  d["ddgs-search extension"] -- "register('ddgs', provider)" --> reg
```

This container's `data/agents/server/ultimate/settings.json` sets `webSearch.providers` to `["searxng", "ddgs", "readability"]`. The built-in default stays `["searxng", "readability"]`.

Removing the tools makes two other files false. The overlay `data/agents/server/ultimate/agents/ultimate.md` names `ddgs_search` and `ddgs_extract` in `addTools` and in its text; since ULT-124 `@ultimate` inherits every tool, so the overlay is redundant and is deleted. The `drive-browser` skill in `/repo/src/extensions/browser/skills/drive-browser/SKILL.md` says to use `ddgs_extract`; it changes to `web_extract`.

### Scope

**Size:** one branch on `/repo` (with its `/repo/src` submodule). Two modules: the user extension `ddgs-search`, and the container settings and overlay; plus one skill file in `/repo/src`.

**Tests:** new fast tests in `data/shared/extensions/ddgs-search/` prove the provider registration, the two operations, the mapping and the missing-DDGS error, with stubbed Python operations, an injected probe run and a fake host; they start no process and need no Python install or server start. The existing suite `data/shared/extensions/ddgs-search/test/ddgs-search.test.ts` stays as the regression check for the unchanged Python layer and runs unchanged before and after the change. No e2e test is planned: the provider walk and the real registry belong to `web-search` and its fast tests cover them (ULT-182). A post-landing check runs the real tools in this container.

**Non-goals:**
- Do not change `extensions/web-search/`, its built-in default list, its providers or its README. The built-in default stays `["searxng", "readability"]`.
- Do not change the `ddgs-search` Python bridge, the `ddgsSearch.python` setting, the status-line item or the container startup script `data/shared/startup/20-install-ddgs.sh`.
- Do not add a `backend` or `format` argument to the shared tools or the provider contract.
- Do not change the `ddgs-web-search` skill's DDGS command-line options or its name.
- Do not add a destination policy (separate follow-up from ULT-182).
- Do not edit other stacks' settings under `data/agents/main/`.

**Files:**
- `data/shared/extensions/ddgs-search/`: the extension (`server.ts`, README, skill, tests and any new plain helper module).
- `data/agents/server/ultimate/settings.json`: add `webSearch.providers` with `["searxng", "ddgs", "readability"]`.
- `data/agents/server/ultimate/agents/ultimate.md`: delete the overlay.
- `src/extensions/browser/skills/drive-browser/SKILL.md`: change `ddgs_extract` to `web_extract`.

**Related tasks:**
- ULT-182 One web search extension with several providers: it added `web-search` and the `WebSearchApi` contract, and its notes name this change as the follow-up.

### Decisions

1. Where the provider order names `ddgs`: only in this container's `data/agents/server/ultimate/settings.json`, as `["searxng", "ddgs", "readability"]`; the built-in default stays `["searxng", "readability"]`. Rejected: changing the built-in default, because that default would name a provider that is not built in. [user]
2. The two files that become false: delete the `ultimate.md` overlay and change the `drive-browser` skill line to `web_extract`, in this task. [user]

### Choices I made

- Provider ID `ddgs`, matching the extension name and the built-in IDs.
- `host.need(WebSearchApi)`, as the `web-search` README shows: the provider is the extension's purpose, and a missing provider becomes an extension diagnostic.
- The provider registers in `host.onOpen` even while `ddgs` is missing, because a call throws the existing clear error and the provider walk moves to the next provider; registration does not wait for the Python check.
- Search uses DDGS backend `auto`; extract uses the `text_markdown` format. The shared tools take no other arguments.
- The extension keeps the status-line item, the `ddgsSearch.python` setting, the three actions and the Python bridge unchanged, because the provider still runs Python.
- The ddgs tests use a fake `WebSearchApi` service that stores the provider, returns a remover and calls the stored provider's operations with the contract inputs; the real registry and the provider walk belong to `web-search` and its fast tests cover them, so `/repo` tests do not import its internal modules.
- New provider tests inject stubbed Python operations and an injected probe run, so they start no process. The existing `test/ddgs-search.test.ts` remains the regression suite for the Python layer and runs unchanged before and after.
- The status, check and help actions get a focused regression test at the action boundary with a fake host and an injected probe, because the status-line item depends on them.
- One task, not a split: the parts are one concern and must land together; the settings entry and the doc fixes depend on the provider registration and tool removal.

### Acceptance criteria

1. `ddgs-search` registers the provider `ddgs` with `search` and `extract` through `WebSearchApi`, and supplies no tools. Check: fast test in `data/shared/extensions/ddgs-search/` with a fake host and a fake `WebSearchApi` service that stores the provider and returns a remover: after loading the extension and running `open`, `register` is called with `ddgs` and a provider whose `search` and `extract` functions exist, the returned extension registers no tools (`ddgs_search` and `ddgs_extract` are absent).
2. The provider's `search` passes the query, `maxResults` and backend `auto` to the Python DDGS search, and returns each DDGS row `{ title, href, body }` as `{ title, url, snippet }`. Check: fast test with a stubbed Python search that records its arguments: a call with `{ query: 'cats', maxResults: 3 }` to the registered provider's `search` receives those values and `auto`, and two returned rows come back as two mapped `{ title, url, snippet }` items.
3. The provider's `extract` passes the URL and format `text_markdown` to the Python DDGS extract and returns the content. Check: fast test with a stubbed Python extract that records its arguments: a call with `{ url: 'https://example.com/a' }` to the registered provider's `extract` receives the URL and `text_markdown`, and returns the stub content string.
4. When no interpreter with `ddgs` is ready, the provider is still registered and a provider call rejects with the existing error that names `ddgsSearch.python` and says `ddgs` is not available. Check: fast test with an injected probe run that fails and the fake register: after `open`, `ddgs` is registered, and `search` and `extract` reject with an error that matches `ddgs is not available` and names `ddgsSearch.python`.
5. The extension removes its registration when it closes. Check: fast test with the fake host: after `open` the `ddgs` provider is registered; after `close` it is removed.
6. The status-line support is unchanged: the extension still exports the `status`, `check` and `help` actions, and `status` returns the result of the startup probe. Check: fast test with a fake host and an injected probe run: the exported actions include `status`, `check` and `help`, and a `status` call after `open` returns the probe result with ready, interpreter and source.
7. The existing Python layer behavior is unchanged: `ddgsSearch.python` selects the interpreter, and a missing, broken or hanging interpreter reports data without a crash. Check: the tests in `data/shared/extensions/ddgs-search/test/ddgs-search.test.ts` run unchanged and pass on the base revision and after the change.
8. This container's settings select the provider order: `data/agents/server/ultimate/settings.json` sets `webSearch.providers` to `["searxng", "ddgs", "readability"]` and keeps `ddgsSearch.python`. Check: read the file; both keys are present with these values.
9. The documentation matches the change: the `ddgs-search` README describes the `ddgs` provider with search and extract and names `webSearch.providers`; the `ddgs-web-search` skill names `web_search` and `web_extract` and no `ddgs_search` or `ddgs_extract`; the `drive-browser` skill names `web_extract` and no `ddgs_extract`; `data/agents/server/ultimate/agents/ultimate.md` no longer exists. Check: read each file; each named item is present or absent as stated.
10. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Post-landing check

In this container after landing, with `webSearch.providers` temporarily set to `["ddgs"]`, call `web_search` and `web_extract` once; then restore the container order `["searxng", "ddgs", "readability"]` and read the tool list. Expected result: both calls succeed, which shows the `ddgs` provider serves search and extract, and `ddgs_search` and `ddgs_extract` are absent.

### Refinement review

Independent `refinement-review` run on Draft 1:
- Criterion 1 and Tests: a fake `WebSearchApi` could accept a registration that the real service cannot use; it suggested composing both real extensions. Fixed in criterion 1: the fake service stores the provider and returns a remover, and criteria 1 to 3 call the stored provider's `search` and `extract` with the contract inputs, which is the call `web-search`'s walk makes. No composed test of the internal registry: it belongs to `web-search` and its fast tests cover the registry and walk (ULT-182 criterion 5); `/repo` tests do not import internal modules of another extension.
- Criterion 4 asserted only that the error names `ddgsSearch.python`. Fixed: criterion 4 now also asserts that `ddgs` is registered after the failed probe and that the error says `ddgs is not available`.
- Retained status-line item and actions had no check. Fixed: added criterion 6, a fast regression test at the action boundary with a fake host and injected probe.
- Post-landing check could pass through SearXNG. Fixed: the post-landing check now runs both calls with `webSearch.providers` temporarily set to `["ddgs"]`, which identifies DDGS as the provider, and restores the container order.
- The existing regression suite spawns fake interpreter processes and has a real wait, so it is not a fast suite under `src/docs/testing.md`. No change: criterion 7 is the regression check for unchanged behavior that must run unchanged before and after, not a check for new behavior, and it runs in about 0.5 s. The new provider tests start no process and inject the probe run.

Documentation check: `ddgs-search` README and skill are in Files (`data/shared/extensions/ddgs-search/`) and checked by criterion 9; `src/extensions/browser/skills/drive-browser/SKILL.md` is in Files and checked by criterion 9; `data/agents/server/ultimate/agents/ultimate.md` is deleted and checked by criterion 9. The provider contract and the registration pattern stay as ULT-182 documented them in `extensions/web-search/README.md`; no lasting decision needs a new document. No other document becomes false.

Milestone: m-4 Improvements to tools fits (unchanged). Dependencies: none. Dependents: none. Overlaps: only ULT-182 (Done, context).

Approved by the user on 2026-12-20 in #341910. Approved draft: Draft 1 (unapproved), #341910. The approved plan and criteria are the task fields, not the draft notes.

Rejected approaches:
- Changing the built-in default provider list in `extensions/web-search` to include `ddgs`: the built-in default would name a provider that is not built in; the user chose this container's settings only.
- Putting `ddgs` after `readability` in the provider order `["searxng", "readability", "ddgs"]`: the user chose `ddgs` before `readability`, so search tries SearXNG then DDGS and extract tries DDGS then Readability.
- Updating only the `ultimate.md` overlay, only the `drive-browser` skill, or neither: the user chose to update both files in this task.

Refinement review outcome for Draft 1 (4 minor findings, 0 user decisions):
- Criterion 1 and Tests: a fake `WebSearchApi` could accept a registration the real service cannot use. Fixed in criterion 1 and Choices I made: the fake service stores the provider and returns a remover, and criteria 1 to 3 call the stored provider's `search` and `extract` with the contract inputs; the real registry and walk stay owned and tested by `web-search` (ULT-182 criterion 5).
- Criterion 4 asserted only that the error names `ddgsSearch.python`. Fixed: criterion 4 also asserts that `ddgs` is registered after the failed probe and that the error says `ddgs is not available`.
- Retained status-line item and actions had no check. Fixed: added criterion 6, a fast regression test at the action boundary with a fake host and injected probe.
- Post-landing check could pass through SearXNG. Fixed: the post-landing check runs both calls with `webSearch.providers` temporarily set to `["ddgs"]`, then restores the container order.
- Criterion 7 uses the existing `test/ddgs-search.test.ts`, which spawns fake interpreter processes and has a real wait. No change: it is the regression check for unchanged behavior that runs unchanged before and after the change (about 0.5 s), not a check for new behavior; the new provider tests start no process.

Documentation check: `ddgs-search` README and skill are in Files and checked by criterion 9; `src/extensions/browser/skills/drive-browser/SKILL.md` is in Files and checked by criterion 9; `data/agents/server/ultimate/agents/ultimate.md` is deleted and checked by criterion 9. The provider contract and registration pattern stay as ULT-182 documented them in `extensions/web-search/README.md`; no lasting decision needs a new document. No other document becomes false.

Milestone: m-4 Improvements to tools (unchanged). Dependencies: none. Dependents: none. Overlaps: ULT-182 (Done, context). No follow-up tasks.

## Implementation, #342279

Branch `ultimate/2d418b-342279` on `/repo`, commits:
- `4bf66a8d` Make ddgs-search a provider of web-search (ULT-186)
- `60d625ca` Address review of ULT-186: test assertions and mutation
- `f140f3d5` Split the ddgs-search provider tests so each base run fails at its behavior assertion
Submodule `src` commit `cc73ea3fa3b3b534627a04b70a2dc7f62bf85f52` Point the drive-browser skill at web_extract (ULT-186), based on `0a201f1328d7d9347b0b9329f8c0af0f5cf0c0f5`; the parent branch advances the `src` pointer from `19df50d1c` to `cc73ea3fa`.

### What changed

- `data/shared/extensions/ddgs-search/server.ts`: `host.need(WebSearchApi)`, registers provider `ddgs` in `host.onOpen` with `search` and `extract`, removes it in `host.onClose`; no tools. Search calls DDGS with `{ query, maxResults, backend: 'auto' }` and maps each `{ title, href, body }` to `{ title, url, snippet }`. Extract calls DDGS with `{ url, format: 'text_markdown' }`. Default export takes optional `DdgsSeams` (`run`, `search`, `extract`) so tests inject the probe run and stubs while Ultimate calls it with one argument.
- `data/shared/extensions/ddgs-search/test/server.test.ts`: new fast tests with a fake host, fake `WebSearchApi` service storing the provider and returning a remover, and injected Python stubs/probe run.
- `data/shared/extensions/ddgs-search/README.md`, `skills/ddgs-web-search/SKILL.md`: document the `ddgs` provider and `webSearch.providers`; name `web_search` and `web_extract` and no old tool names.
- `data/agents/server/ultimate/settings.json`: adds `webSearch.providers` `["searxng", "ddgs", "readability"]` and keeps `ddgsSearch.python`.
- `data/agents/server/ultimate/agents/ultimate.md`: deleted.
- `src/extensions/browser/skills/drive-browser/SKILL.md`: `ddgs_extract` to `web_extract` (submodule commit `cc73ea3fa`).

Drift from approved plan: none. The tests split the search and extract criteria into argument and result tests and add a registration-failure close test; these serve the same approved criteria. No files outside the approved Files list except the required `src` submodule pointer advance.

### Acceptance criteria evidence

1. `test/server.test.ts` "registers the ddgs provider with search and extract and supplies no tools": asserts `needed` is `['web-search']` (the host received `WebSearchApi`), `registered` is `['ddgs']`, provider `search` and `extract` are functions, extension name is `ddgs-search`, and complete tool name list is `[]`. On base `2f5e4ce2` failed at `f.needed` assertion; passes at `f140f3d5`.
2. `test/server.test.ts` "search passes query, maxResults and backend auto to DDGS" asserts recorded call `[{ query: 'cats', maxResults: 3, backend: 'auto' }]`; "search maps each DDGS row to title, url and snippet" asserts two returned rows map to two `{ title, url, snippet }` items. Both failed at those assertions on base and pass at tip.
3. `test/server.test.ts` "extract passes the URL and text_markdown to DDGS" asserts recorded call `[{ url: 'https://example.com/a', format: 'text_markdown' }]`; "extract returns the DDGS content" asserts `'# Example article'`. Both failed at those assertions on base and pass at tip.
4. `test/server.test.ts` "search rejects with the missing-ddgs error when the probe fails" and "extract rejects with the missing-ddgs error when the probe fails" use an injected failing probe, assert `NotAvailableError` with message matching `/ddgs is not available.*ddgsSearch\.python/s`, and assert `registered` is `['ddgs']`. On base both failed with `Missing expected rejection (NotAvailableError)`; pass at tip.
5. `test/server.test.ts` "removes the provider registration when the extension closes": after `open` and `close`, asserts provider is undefined, `removed` is `['ddgs']`, `registered` is `['ddgs']`. Failed at `removed` assertion on base; passes at tip.
6. `test/server.test.ts` "keeps the status, check and help actions and reports the probe result from status": asserts `Object.keys(actions).sort()` is `['check', 'help', 'status']` and `actions.status` returns ready `true`, python `/fake/python`, source `setting`, version `9.16.1`. Failed at `result.ready` assertion on base; passes at tip.
7. `test/ddgs-search.test.ts` is unchanged (no diff). Passed 7 tests on base `2f5e4ce2` in the base copy and 7 tests in the full `npm test` run at tip `f140f3d5`.
8. Read `data/agents/server/ultimate/settings.json`: `"webSearch": { "providers": ["searxng", "ddgs", "readability"] }` and `"ddgsSearch": { "python": "/home/node/.local/venvs/ddgs/bin/python" }`; `JSON.parse` succeeded.
9. Read docs: `data/shared/extensions/ddgs-search/README.md` describes provider `ddgs` with search and extract and names `webSearch.providers`; `skills/ddgs-web-search/SKILL.md` names `web_search` and `web_extract`; grep over the README, skill and `src/extensions/browser/skills/drive-browser/SKILL.md` found no `ddgs_search` or `ddgs_extract`; `src/extensions/browser/skills/drive-browser/SKILL.md` names `web_extract`; `data/agents/server/ultimate/agents/ultimate.md` is absent.
10. Review below covers tip `f140f3d5` and gives APPROVED.

### Checks

- Passing run at tip `f140f3d5`: `cd data/shared/extensions/ddgs-search && npm test` -> 17 tests passed, 0 failed.
- Base failing run: copy of the extension with `server.ts` from `2f5e4ce2` and new `test/server.test.ts`; `node --test test/` -> 7 existing tests passed, 10 new tests failed at their behavior assertions: registration `needed`, search arguments `calls`, mapped search `results`, extract arguments `calls`, extract `content`, search `Missing expected rejection (NotAvailableError)`, extract `Missing expected rejection (NotAvailableError)`, removal `removed`, registration-failure `/duplicate provider/`, status `ready`.
- Type check: `node src/scripts/check-extension.ts <the extension>` from `/repo` -> `1 extension(s) type-check.`
- Mutation at `f140f3d5`: Stryker 10.1.1 from `src/node_modules` in a temporary directory with core's command runner (`node --test data/shared/extensions/ddgs-search/test/server.test.ts`, `inPlace: true`, `coverageAnalysis: 'perTest'`, `ignoreStatic: true`) on changed ranges `server.ts:4-7,9-9,13-13,26-26,29-35,83-89,91-103,105-105,107-107,111-114,116-116` -> 16 mutants, 16 killed, 0 survived, 0 no coverage, 0 errors (run with `--force` after the final test split). The first run had one `OptionalChaining` survivor at `server.ts:112:5`; the registration-failure close test kills it.

### Review

Review, #342667, range 2f5e4ce2d9e3fd9a4c23b6c52887304cd0c37a9d..f140f3d5eb3ba7833793655ef26ada3c89952f2b: APPROVED
- [P2] Recorded failures do not prove the changed behavior, test/server.test.ts:116-191: fixed in 60d625ca and f140f3d5 (seams on default export; split tests fail at each behavior assertion on base; 17 pass at tip)
- [P2] Registration test does not assert the complete tool list is empty, test/server.test.ts:125-127: fixed in 60d625ca (`assert.deepEqual(names, [])`)
- [P2] Mutation check missing for changed source, server.ts:88-120: fixed in 60d625ca and f140f3d5 (changed-range Stryker command-runner run: 16 mutants, 16 killed, 0 survived; registration-failure test kills the OptionalChaining survivor)
Decisions: none
Earlier rounds: round 1 range 2f5e4ce2..4bf66a8d NEEDS CHANGES (findings fixed in 60d625ca/f140f3d5); follow-up range 4bf66a8d..60d625ca NEEDS CHANGES (finding 1 fixed in f140f3d5); final follow-up range 60d625ca..f140f3d5 APPROVED, whole range 2f5e4ce2..f140f3d5 covered.

Landing blocker resolution, #342279: the first submit failed because `/repo` main checkout had uncommitted changes in `data/agents/server/ultimate/settings.json`. User decision in #342279: commit those main settings changes. Main commit `f6bc150b` saves only `data/agents/server/ultimate/settings.json` (disables `pi-genie-bridge`, adds `remoteProjects.assist`) before resubmitting this branch.

Review follow-up, #342667, range f140f3d5eb3ba7833793655ef26ada3c89952f2b..51c14cf4f5f3cb02c307748595d3af0c5b2adcad: APPROVED
- No new findings; the merge commit's first-parent diff updates `data/agents/server/ultimate/settings.json` only, bringing main commit `f6bc150b` (disable `pi-genie-bridge`, add `remoteProjects.assist`) and keeping both that key and `webSearch.providers` `["searxng", "ddgs", "readability"]`. Earlier findings remain fixed.
Decisions: user approved committing the main checkout's `settings.json` changes in #342279 (main commit `f6bc150b`).
Whole parent range now covered: 2f5e4ce2d9e3fd9a4c23b6c52887304cd0c37a9d..51c14cf4f5f3cb02c307748595d3af0c5b2adcad; source range unchanged: 0a201f1328d7d9347b0b9329f8c0af0f5cf0c0f5..cc73ea3fa3b3b534627a04b70a2dc7f62bf85f52.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-20T04:04:45Z

---

Landing audit #342998 checked f140f3d: passed.
- Criterion 1: met. test/server.test.ts checks that host.need got WebSearchApi, that register was called with 'ddgs' and a provider with search and extract functions, and that the tool list is []. Commit f140f3d5 records 17 tests passed at the tip and a base run where this test failed at its assertion.
- Criterion 2: met. server.ts calls the Python search with query, maxResults and backend 'auto' and maps title, href, body to title, url, snippet. Two tests assert the recorded call and the two mapped rows; commit f140f3d5 records them passing at the tip and failing at their assertions on the base commit.
- Criterion 3: met. server.ts calls the Python extract with url and format 'text_markdown' and returns the content. Two tests assert the recorded call and the returned content; commit f140f3d5 records them passing at the tip and failing at their assertions on the base commit.
- Criterion 4: met. With an injected failing probe, two tests assert that 'ddgs' is registered and that search and extract reject with NotAvailableError whose message matches /ddgs is not available.*ddgsSearch\.python/s. python.ts holds that message, and commit f140f3d5 records both tests passing and failing on base.
- Criterion 5: met. server.ts calls the stored remover in host.onClose. The close test asserts the provider is gone and 'ddgs' is in the removed list; commit f140f3d5 records it passing at the tip and failing at its assertion on the base commit.
- Criterion 6: met. The status test asserts the exported actions are check, help and status, and that status returns ready true, python '/fake/python', source 'setting' and version '9.16.1'. Commit f140f3d5 records it passing at the tip and failing at its assertion on base.
- Criterion 7: met. The diff from main to the tip leaves test/ddgs-search.test.ts unchanged. Commit messages record its 7 tests passing on the base copy and in the 17-test run at the tip.
- Criterion 8: met. data/agents/server/ultimate/settings.json sets webSearch.providers to [searxng, ddgs, readability] and keeps ddgsSearch.python as /home/node/.local/venvs/ddgs/bin/python.
- Criterion 9: met. The ddgs-search README describes provider ddgs with search and extract and names webSearch.providers. The ddgs-web-search skill names web_search and web_extract only. drive-browser SKILL.md names web_extract only. data/agents/server/ultimate/agents/ultimate.md is deleted.
- Criterion 10: met. The Review section of the notes, conversation #342667, covers range 2f5e4ce2..f140f3d5, which ends at the submitted tip. Each P2 finding has 'fixed in 60d625ca and f140f3d5', and both commits are in main..f140f3d5.

---

author: landing-audit
created: 2026-12-20T12:14:37Z

---

Landing audit #342998 checked 51c14cf: passed.
- Criterion 1: met. Audit #342998 checked commit f140f3d. The merge commit 51c14cf4 changes only settings.json, so the test, server.ts and commit messages this criterion rests on are unchanged.
- Criterion 2: met. Audit #342998 checked commit f140f3d. The merge commit 51c14cf4 changes only settings.json, so server.ts and the search tests are unchanged.
- Criterion 3: met. Audit #342998 checked commit f140f3d. The merge commit 51c14cf4 changes only settings.json, so server.ts and the extract tests are unchanged.
- Criterion 4: met. Audit #342998 checked commit f140f3d. The merge commit 51c14cf4 changes only settings.json, so python.ts and the failing-probe tests are unchanged.
- Criterion 5: met. Audit #342998 checked commit f140f3d. The merge commit 51c14cf4 changes only settings.json, so server.ts and the close test are unchanged.
- Criterion 6: met. Audit #342998 checked commit f140f3d. The merge commit 51c14cf4 changes only settings.json, so server.ts and the status action test are unchanged.
- Criterion 7: met. Audit #342998 checked commit f140f3d. The diff from main to the tip still leaves test/ddgs-search.test.ts unchanged, and the merge commit touches only settings.json.
- Criterion 8: met. Read again at the tip 51c14cf4, where the merge changed the file: data/agents/server/ultimate/settings.json sets webSearch.providers to [searxng, ddgs, readability] and keeps ddgsSearch.python as /home/node/.local/venvs/ddgs/bin/python, beside main's pi-genie-bridge and remoteProjects.assist entries.
- Criterion 9: met. Audit #342998 checked commit f140f3d. The merge commit 51c14cf4 changes only settings.json, so the README, the skills and the deleted ultimate.md overlay are unchanged.
- Criterion 10: met. The Review follow-up in #342667 covers range f140f3d5..51c14cf4, which ends at the submitted tip, with no new findings. The original review covers 2f5e4ce2..f140f3d5, and the P2 fixes 60d625ca and f140f3d5 are in main..51c14cf4 and were verified in audit #342998.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as c9ca64e0dd58eed53e8ca37c3372f2f1e2e3565b on main (#30170), 5 commits.

The branch makes ddgs-search a provider of the web-search extension: it registers provider ddgs with search and extract through WebSearchApi, removes the ddgs_search and ddgs_extract tools, removes the registration on close, and keeps the Python layer, the ddgsSearch.python setting and the status actions. The container settings order providers as searxng, ddgs, readability, the docs are updated, the ultimate.md overlay is deleted, and the src submodule advances to the drive-browser skill change. The merge of main commit f6bc150b into the branch resolves the settings.json conflict and keeps both sides. Fast tests with a fake host, a fake WebSearchApi and injected Python stubs pass at the tip and fail at their assertions on the base commit; the existing Python suite is unchanged and passes. The recorded code review covers the submitted tip and every P2 finding is fixed. Nothing has landed yet.
<!-- SECTION:FINAL_SUMMARY:END -->
