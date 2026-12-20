---
id: ULT-182
title: One web search extension with several providers
status: Done
assignee: []
created_date: '2026-12-19T20:56:03Z'
updated_date: '2026-12-20T00:35:57Z'
labels: []
milestone: m-4
dependencies: []
ordinal: 219000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "I want to create a single web search plugin where we can potentially have multiple providers to power it, for example searxng, the ddgs, etc."

Today web search comes from two tools, `ddgs_search` and `ddgs_extract`. The user extension `ddgs-search` in `data/shared/extensions/ddgs-search` (mounted at `/shared/extensions/ddgs-search`) provides them. It runs the DDGS Python library through `pythonia` and reads the setting `ddgsSearch.python`. It also has the `ddgs-web-search` skill for the DDGS command.

A SearXNG service runs in `docker-compose-server.yml` at `http://searxng:8080` (`SEARXNG_BASE_URL`), with its settings in `data/agents/server/workspace/searxng/settings.yml`. No Ultimate extension calls it today.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The extension registers the tools `web_search` and `web_extract`. Check: fast test in `extensions/web-search/`: load the extension facet and assert its registered tools are `web_search` and `web_extract`.
- [x] #2 `web_search` calls `GET <base>/search?q=<query>&format=json` on the `searxng` provider, maps `title`, `url` and `content` to `{ title, url, snippet }`, and returns at most `maxResults` items (default 5). Check: fast test with a fake fetch: the request path is `/search` with `q` and `format=json`; seven results with default arguments return five mapped items; `maxResults: 3` returns three.
- [x] #3 `webSearch.searxng.url` selects the SearXNG base URL, a project value overrides a user value, and `SEARXNG_BASE_URL` applies when the setting is unset. Check: fast test: with both set, the request goes to the project URL; with only the env var, it goes to the env URL.
- [x] #4 With no SearXNG URL in the setting or the env, `web_search` fails with an error that names `webSearch.searxng.url` and `SEARXNG_BASE_URL`. Check: fast test: the call rejects with an error that names both.
- [x] #5 Another extension can register a provider through `WebSearchApi`, the tools use it, a duplicate ID throws, and the returned function removes it; a reload of the web-search facet keeps the provider registered. Check: fast test with the extension harness and a fake provider extension: a tool call uses the provider, a second registration with the same ID throws, a reload of web-search keeps the provider, and the remover makes a later call not find it.
- [x] #6 Providers run in the order of `webSearch.providers`; the first success ends the walk; a provider that throws hands the call to the next provider; an empty result list is a success and stops the walk. Check: fast test with fake providers: with two successful providers only the first runs; with the first throwing the second returns its result; reversed order returns the other result; an empty result from the first stops the second from running.
- [x] #7 An unregistered provider ID counts as a failed attempt. Check: fast test: `["missing", "ok"]` returns the result of `ok`, and `["missing"]` rejects with an error that names `missing` as not registered.
- [x] #8 When tried providers fail, the tool error names each tried provider ID and its error. Check: fast test with two failing providers: the error includes both IDs and both messages.
- [x] #9 A registered provider without the operation is skipped, and when no configured provider supports the operation the error says so. Check: fast test: `["readability", "ok"]` for `web_search` skips `readability` and returns the result of `ok`; `["searxng"]` for `web_extract` rejects with the no-provider error.
- [x] #10 With the default provider list, `web_extract` skips `searxng` and returns Markdown from the built-in `readability` provider for an HTML page. Check: fast test with a fake fetch returning a sample HTML page: the result starts with `# <title>`, contains the article text, and omits a script and a navigation block.
- [x] #11 `web_extract` rejects a URL that is not `http` or `https` with an error that names its scheme, and no fetch runs. Check: fast test with a fake fetch that records calls: `file:///tmp/x` rejects and the fake fetch records no call.
- [x] #12 A response with a non-HTML content type fails with an error that names the content type. Check: fast test with a fake fetch: a `text/plain` response rejects with an error that names `text/plain`.
- [x] #13 An HTML page where Readability finds no article fails with a clear error. Check: fast test with a fake fetch: an HTML page with an empty body rejects with an error that says no article was found.
- [x] #14 A page fetch response over 5 MB fails with a clear error. Check: fast test with a fake fetch returning a 6 MB body: the call rejects with an error that names the limit.
- [x] #15 A fetch that gets no answer by its deadline fails with a clear error. Check: fast test with a fake fetch that waits on the abort signal and a short injected timeout: the call rejects with a timeout error.
- [x] #16 Extract output over 50,000 characters is cut and ends with a truncation note. Check: fast test with a fake fetch returning a long HTML page: the result has the cut length and ends with the note.
- [x] #17 Settings are layered and defaulted: without settings `webSearch.providers` is `["searxng", "readability"]`; a project value overrides a user value; an invalid value in a layer gives one notice, falls through to the other layer or default, and the effective value applies; a change between two calls applies to the later call. Check: fast test with a fake host: default values, project override, one notice per invalid value with the user value or default applied, and a changed provider list used by the next call.
- [x] #18 The documentation lists the tools, both settings keys with defaults, the two built-in provider IDs and the registration call; `docs/settings.md` documents both keys and the env fallback, and `docs/extensions/registries.md` has the web search provider row. Check: read the README, settings page and registry table; each named item is present.
- [x] #19 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Ultimate's web search comes from the user extension `ddgs-search` in `data/shared/extensions/ddgs-search`. It supplies two DDGS-specific tools, `ddgs_search` and `ddgs_extract`, and it needs a Python environment with the DDGS library. No extension can add another search backend to those tools. The server stack also runs SearXNG at `http://searxng:8080`, and no extension calls it.

**Why:** "I want to create a single web search plugin where we can potentially have multiple providers to power it, for example searxng, the ddgs, etc." Success: one built-in web search extension supplies `web_search` and `web_extract`, uses SearXNG for search and a built-in extractor for pages, and lets another extension add a provider such as DDGS.

### Outcome

Ultimate ships a built-in `web-search` extension. Its tools call providers in a configured order. SearXNG is built in for search, and Readability with linkedom and Turndown is built in for page extraction. Another extension can register a provider through the extension's service.

### Approach

The new built-in extension `extensions/web-search` owns the two tools and one provider registry. It follows the kind registry pattern: the owner runs the named contributions, and each provider supplies the operation. The extension publishes `WebSearchApi` in `api.ts`. A provider extension gets the service with `host.need`, calls `register(id, provider)` in `host.onOpen`, and calls the returned remover in `host.onClose`. The registry lives in a host resource, so it survives a reload of the web-search facet. A duplicate ID throws.

```mermaid
flowchart LR
  agent["agent"] -- "web_search / web_extract" --> ws["web-search extension"]
  ws -- "webSearch.providers order" --> reg["provider registry"]
  reg --> sx["searxng: search (built in)"]
  reg --> rd["readability: extract (built in)"]
  ext["provider extension"] -- "register(id, provider)" --> reg
```

A provider has an optional `search` operation and an optional `extract` operation. `search` takes `{ query, maxResults }` and returns items `{ title, url, snippet }`. `extract` takes `{ url }` and returns Markdown text.

The extension reads its settings on each call through `readLayeredSetting` in `lib/settings.ts`, so a settings change applies without a restart:
- `webSearch.providers`: provider IDs in priority order. Default: `["searxng", "readability"]`.
- `webSearch.searxng.url`: the SearXNG base URL. When it is unset, the SearXNG provider reads `SEARXNG_BASE_URL`.

The extension includes two built-in providers:
- `searxng` supports search. It sends `GET <base>/search?q=<query>&format=json` with a 30 s deadline, maps `title`, `url` and `content` to the result fields, and returns at most `maxResults` items.
- `readability` supports extract. It fetches any `http` or `https` URL with Node `fetch` (30 s deadline, 5 MB response limit), extracts the article with `@mozilla/readability` through linkedom, and converts it to Markdown with Turndown. When Readability finds a title, the output starts with `# <title>`. Output over 50,000 characters is cut and ends with a truncation note. A non-HTML response or a page with no article fails with a clear error. It does not check destination hosts or redirects; the destination policy follow-up owns that.

For one call, the extension walks `webSearch.providers` in order and skips registered providers that lack the operation. An unregistered ID is a failed attempt. A provider that throws is a failure, and the next provider runs. The first success ends the walk; an empty search result list is a success. If at least one configured ID was attempted and failed, the tool error names each tried provider ID and its error. If none was attempted because every configured ID lacks the operation, the error says that no configured provider supports the operation. The tools have no provider argument.

The extension adds `@mozilla/readability`, `linkedom` and `turndown` to its own `package.json`, and `pnpm-workspace.yaml` lists the package like the other extension packages. The `ddgs-search` extension does not change in this task.

### Scope

**Size:** one branch, `extensions/web-search` in `src`. One module.

**Tests:** fast tests in `extensions/web-search/` prove each criterion with an injected `fetch` and fake providers; no real network or server start. No e2e test is planned; the real SearXNG call is a post-landing check.

**Follow-up tasks (not filed in the ledger; user decision: not public work):**
- Make `ddgs-search` a provider of `web-search`: in `data/shared/extensions/ddgs-search` (parent repository `ulti-agent`), register DDGS as a provider with search and extract, remove its own `ddgs_search` and `ddgs_extract` tools, and update its README, skill and tests. This task stays with the new extension.
- Add destination policies to the web search extension: add a policy extension or extension policies that restrict the hosts and addresses the web tools and providers may reach (loopback, private, link-local and cloud metadata addresses) and check redirects. The user chose any `http` or `https` URL for this task.

**Non-goals:**
- Do not change `ddgs-search`, its tools or the `ddgs-web-search` skill.
- Do not restrict destination hosts or redirects in this task. The destination policy follow-up owns it.
- Do not add a settings page section, a status-line item or a command. Use settings files.
- Do not add a cache, retries or a remote extraction service such as Jina or Firecrawl.
- Do not add search providers other than SearXNG.
- Do not add search parameters beyond `query` and `maxResults`, and no extraction parameter beyond `url`.
- Do not run page JavaScript or extract PDFs and images.
- Do not add a provider argument to either tool.

**Files:**
- `extensions/web-search/`: the new extension, its `package.json`, `api.ts`, README and tests.
- `docs/settings.md`: document `webSearch.providers` and `webSearch.searxng.url`.
- `docs/extensions/registries.md`: add the web search provider registry row.
- `pnpm-workspace.yaml`: add `extensions/web-search`.
- `pnpm-lock.yaml`: update for the new dependencies.

### Decisions

1. The extension is a built-in general extension in Ultimate's source; other extensions can add providers; SearXNG is built in. [user]
2. The extension supplies `web_search` and `web_extract`, and extraction is an optional provider operation. [user]
3. Providers are tried in the order of `webSearch.providers` until one call succeeds; an unregistered ID is a failure; a provider without the operation is skipped; if all fail, the error names each provider and its error; the tools have no provider argument. [user]
4. The default provider list is `["searxng", "readability"]`. [user]
5. The built-in extract provider `readability` uses `@mozilla/readability`, `linkedom` and `turndown`. Rejected: `defuddle`, because it is younger and adds more dependencies; `ddg-kit`, because it is archived. [user]
6. This task changes only the new extension; the change to `ddgs-search` is a follow-up. [user]
7. The built-in extractor allows any `http` or `https` URL, with no host or redirect restriction; destination policies are a follow-up. [user]

### Choices I made

- Tool parameters and output: `web_search` takes `query` and optional `maxResults` (default 5) and returns a JSON array of `{ title, url, snippet }`; `web_extract` takes `url` and returns Markdown. The general names replace the provider-specific DDGS names.
- Names: extension `web-search`, service `WebSearchApi`, settings `webSearch.providers` and `webSearch.searxng.url`, provider IDs `searxng` and `readability`.
- An empty search result list is a success and stops the provider order, because the provider answered without an error.
- When a call has failed attempts and the rest of the configured IDs lack the operation, the error lists the failed attempts; the no-provider error applies only when no attempt ran.
- Invalid settings follow the layered setting rule: the value is ignored in its layer with one notice, and the other layer or the default applies.
- Settings are read on each call, so a change applies without a restart and without a reload of the extension.
- Built-in provider limits: SearXNG and page fetch deadline 30 s; page fetch response limit 5 MB; extract output cap 50,000 characters.
- The extension needs no credential or separate service, so it stays on by default with no `defaultOff` entry.
- No UI, cache, JavaScript rendering or remote extractor in this task.

### Post-landing check

After the landing, on the running host with `SEARXNG_BASE_URL=http://searxng:8080`, run one `web_search` call and one `web_extract` call on one result URL. Expected result: `web_search` returns results from SearXNG, and `web_extract` returns the article Markdown.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #336382. Decision (user): the web search extension is a built-in extension in Ultimate's source (`src/`, repository `/repo/src`), not a user extension. It is a general extension that owns the search tools and a provider contract, so other extensions can supply providers. SearXNG is a built-in provider inside the extension. The current user extension `ddgs-search` in `data/shared/extensions/ddgs-search` (repository `/repo`) changes to register DDGS as a provider instead of supplying its own tools. Reason: the user wants one general extension where other extensions provide other providers. Size check after this answer: the work spans two modules (built-in `extensions/web-search` and user extension `ddgs-search`) and two repositories (`/repo/src` and `/repo`); the implementation branch starts on `/repo`.

Refinement in progress, #336382. Decision (user): the extension tries providers in priority order until one call succeeds. The setting `webSearch.providers` lists provider IDs in order; without the setting the list is `["searxng"]`. A provider ID that is not registered counts as a failure. For extract, the extension skips providers without extract support. When all providers fail, the tool error names each provider and its error. The tools have no provider argument. Decision (user): this task changes only the new built-in extension. It does not change the `ddgs-search` user extension in `ulti-agent`; that change becomes a follow-up task. This replaces the earlier note that the branch starts on `/repo`: the implementation branch starts on `/repo/src` only. Size check after this answer: one module (`extensions/web-search`), one concern; no split is needed.

Refinement in progress, #336382. Decision (user): this task adds both `web_search` and `web_extract` to the new extension; extraction is an optional provider operation. A fast test can register a fake provider with extract to prove the path. The user then asked to look at a built-in Node extraction option (library research) before settling whether the extension also ships a built-in extraction provider; that point is still open. Research so far: `defuddle` + `linkedom` works on real pages; OpenClaw (Node, MIT) uses `@mozilla/readability` + `linkedom` in its `web-readability` plugin and keeps `web_fetch` separate from search providers.

Refinement in progress, #336382. Decision (user): the extension also ships a built-in extraction provider with ID `readability`. It uses `@mozilla/readability` 0.6.0, `linkedom` 0.18.15 and `turndown` 7.2.5 as dependencies. It fetches the URL with Node `fetch`, extracts the article with Readability, and converts it to Markdown with Turndown. The default `webSearch.providers` list is `["searxng", "readability"]` in this task, so `web_extract` works with the built-in extension alone. A later DDGS provider can sit before `readability` in the list. Maturity check (recorded for the decision): Readability 19.6M downloads/month, linkedom 44.5M, turndown 79.3M; OpenClaw uses Readability with linkedom in its built-in `web-readability` plugin and keeps `web_fetch` separate from search providers; `defuddle` was rejected for its younger status and more dependencies; `ddg-kit` is archived and was withdrawn.

Draft 1 (unapproved), #336382

Refinement progress note: Decision (user): the built-in extractor allows any `http` or `https` URL. It does not restrict hosts or redirects in this task. A follow-up task owns destination policies (a policy extension or extension policies) that restrict loopback, private, link-local and cloud metadata addresses and check redirects.

### Problem

Ultimate's web search comes from the user extension `ddgs-search` in `data/shared/extensions/ddgs-search`. It supplies two DDGS-specific tools, `ddgs_search` and `ddgs_extract`, and it needs a Python environment with the DDGS library. No extension can add another search backend to those tools. The server stack also runs SearXNG at `http://searxng:8080`, and no extension calls it.

**Why:** "I want to create a single web search plugin where we can potentially have multiple providers to power it, for example searxng, the ddgs, etc." Success: one built-in web search extension supplies `web_search` and `web_extract`, uses SearXNG for search and a built-in extractor for pages, and lets another extension add a provider such as DDGS.

### Outcome

Ultimate ships a built-in `web-search` extension. Its tools call providers in a configured order. SearXNG is built in for search, and Readability with linkedom and Turndown is built in for page extraction. Another extension can register a provider through the extension's service.

### Approach

The new built-in extension `extensions/web-search` owns the two tools and one provider registry. It follows the kind registry pattern: the owner runs the named contributions, and each provider supplies the operation. The extension publishes `WebSearchApi` in `api.ts`. A provider extension gets the service with `host.need`, calls `register(id, provider)` in `host.onOpen`, and calls the returned remover in `host.onClose`. The registry lives in a host resource, so it survives a reload of the web-search facet. A duplicate ID throws.

```mermaid
flowchart LR
  agent["agent"] -- "web_search / web_extract" --> ws["web-search extension"]
  ws -- "webSearch.providers order" --> reg["provider registry"]
  reg --> sx["searxng: search (built in)"]
  reg --> rd["readability: extract (built in)"]
  ext["provider extension"] -- "register(id, provider)" --> reg
```

A provider has an optional `search` operation and an optional `extract` operation. `search` takes `{ query, maxResults }` and returns items `{ title, url, snippet }`. `extract` takes `{ url }` and returns Markdown text.

The extension reads its settings on each call through `readLayeredSetting` in `lib/settings.ts`, so a settings change applies without a restart:
- `webSearch.providers`: provider IDs in priority order. Default: `["searxng", "readability"]`.
- `webSearch.searxng.url`: the SearXNG base URL. When it is unset, the SearXNG provider reads `SEARXNG_BASE_URL`.

The extension includes two built-in providers:
- `searxng` supports search. It sends `GET <base>/search?q=<query>&format=json` with a 30 s deadline, maps `title`, `url` and `content` to the result fields, and returns at most `maxResults` items.
- `readability` supports extract. It fetches any `http` or `https` URL with Node `fetch` (30 s deadline, 5 MB response limit), extracts the article with `@mozilla/readability` through linkedom, and converts it to Markdown with Turndown. When Readability finds a title, the output starts with `# <title>`. Output over 50,000 characters is cut and ends with a truncation note. A non-HTML response or a page with no article fails with a clear error. It does not check destination hosts or redirects; the destination policy follow-up owns that.

For one call, the extension walks `webSearch.providers` in order and skips registered providers that lack the operation. An unregistered ID is a failed attempt. A provider that throws is a failure, and the next provider runs. The first success ends the walk; an empty search result list is a success. If at least one configured ID was attempted and failed, the tool error names each tried provider ID and its error. If none was attempted because every configured ID lacks the operation, the error says that no configured provider supports the operation. The tools have no provider argument.

The extension adds `@mozilla/readability`, `linkedom` and `turndown` to its own `package.json`, and `pnpm-workspace.yaml` lists the package like the other extension packages. The `ddgs-search` extension does not change in this task.

### Scope

**Size:** one branch, `extensions/web-search` in `src`. One module.

**Tests:** fast tests in `extensions/web-search/` prove each criterion with an injected `fetch` and fake providers; no real network or server start. No e2e test is planned; the real SearXNG call is a post-landing check.

**Follow-up tasks:**
- Make `ddgs-search` a provider of `web-search`: in `data/shared/extensions/ddgs-search` (parent repository `ulti-agent`), register DDGS as a provider with search and extract, remove its own `ddgs_search` and `ddgs_extract` tools, and update its README, skill and tests. This task stays with the new extension.
- Add destination policies to the web search extension: add a policy extension or extension policies that restrict the hosts and addresses the web tools and providers may reach (loopback, private, link-local and cloud metadata addresses) and check redirects. The user chose any `http` or `https` URL for this task.

**Non-goals:**
- Do not change `ddgs-search`, its tools or the `ddgs-web-search` skill.
- Do not restrict destination hosts or redirects in this task. The destination policy follow-up owns it.
- Do not add a settings page section, a status-line item or a command. Use settings files.
- Do not add a cache, retries or a remote extraction service such as Jina or Firecrawl.
- Do not add search providers other than SearXNG.
- Do not add search parameters beyond `query` and `maxResults`, and no extraction parameter beyond `url`.
- Do not run page JavaScript or extract PDFs and images.
- Do not add a provider argument to either tool.

**Files:**
- `extensions/web-search/`: the new extension, its `package.json`, `api.ts`, README and tests.
- `docs/settings.md`: document `webSearch.providers` and `webSearch.searxng.url`.
- `docs/extensions/registries.md`: add the web search provider registry row.
- `pnpm-workspace.yaml`: add `extensions/web-search`.
- `pnpm-lock.yaml`: update for the new dependencies.

### Decisions

1. The extension is a built-in general extension in Ultimate's source; other extensions can add providers; SearXNG is built in. [user]
2. The extension supplies `web_search` and `web_extract`, and extraction is an optional provider operation. [user]
3. Providers are tried in the order of `webSearch.providers` until one call succeeds; an unregistered ID is a failure; a provider without the operation is skipped; if all fail, the error names each provider and its error; the tools have no provider argument. [user]
4. The default provider list is `["searxng", "readability"]`. [user]
5. The built-in extract provider `readability` uses `@mozilla/readability`, `linkedom` and `turndown`. Rejected: `defuddle`, because it is younger and adds more dependencies; `ddg-kit`, because it is archived. [user]
6. This task changes only the new extension; the change to `ddgs-search` is a follow-up. [user]
7. The built-in extractor allows any `http` or `https` URL, with no host or redirect restriction; destination policies are a follow-up. [user]

### Choices I made

- Tool parameters and output: `web_search` takes `query` and optional `maxResults` (default 5) and returns a JSON array of `{ title, url, snippet }`; `web_extract` takes `url` and returns Markdown. The general names replace the provider-specific DDGS names.
- Names: extension `web-search`, service `WebSearchApi`, settings `webSearch.providers` and `webSearch.searxng.url`, provider IDs `searxng` and `readability`.
- An empty search result list is a success and stops the provider order, because the provider answered without an error.
- When a call has failed attempts and the rest of the configured IDs lack the operation, the error lists the failed attempts; the no-provider error applies only when no attempt ran.
- Invalid settings follow the layered setting rule: the value is ignored in its layer with one notice, and the other layer or the default applies.
- Settings are read on each call, so a change applies without a restart and without a reload of the extension.
- Built-in provider limits: SearXNG and page fetch deadline 30 s; page fetch response limit 5 MB; extract output cap 50,000 characters.
- The extension needs no credential or separate service, so it stays on by default with no `defaultOff` entry.
- No UI, cache, JavaScript rendering or remote extractor in this task.

### Acceptance criteria

1. The extension registers the tools `web_search` and `web_extract`. Check: fast test in `extensions/web-search/`: load the extension facet and assert its registered tools are `web_search` and `web_extract`.
2. `web_search` calls `GET <base>/search?q=<query>&format=json` on the `searxng` provider, maps `title`, `url` and `content` to `{ title, url, snippet }`, and returns at most `maxResults` items (default 5). Check: fast test with a fake fetch: the request path is `/search` with `q` and `format=json`; seven results with default arguments return five mapped items; `maxResults: 3` returns three.
3. `webSearch.searxng.url` selects the SearXNG base URL, a project value overrides a user value, and `SEARXNG_BASE_URL` applies when the setting is unset. Check: fast test: with both set, the request goes to the project URL; with only the env var, it goes to the env URL.
4. With no SearXNG URL in the setting or the env, `web_search` fails with an error that names `webSearch.searxng.url` and `SEARXNG_BASE_URL`. Check: fast test: the call rejects with an error that names both.
5. Another extension can register a provider through `WebSearchApi`, the tools use it, a duplicate ID throws, and the returned function removes it; a reload of the web-search facet keeps the provider registered. Check: fast test with the extension harness and a fake provider extension: a tool call uses the provider, a second registration with the same ID throws, a reload of web-search keeps the provider, and the remover makes a later call not find it.
6. Providers run in the order of `webSearch.providers`; the first success ends the walk; a provider that throws hands the call to the next provider; an empty result list is a success and stops the walk. Check: fast test with fake providers: with two successful providers only the first runs; with the first throwing the second returns its result; reversed order returns the other result; an empty result from the first stops the second from running.
7. An unregistered provider ID counts as a failed attempt. Check: fast test: `["missing", "ok"]` returns the result of `ok`, and `["missing"]` rejects with an error that names `missing` as not registered.
8. When tried providers fail, the tool error names each tried provider ID and its error. Check: fast test with two failing providers: the error includes both IDs and both messages.
9. A registered provider without the operation is skipped, and when no configured provider supports the operation the error says so. Check: fast test: `["readability", "ok"]` for `web_search` skips `readability` and returns the result of `ok`; `["searxng"]` for `web_extract` rejects with the no-provider error.
10. With the default provider list, `web_extract` skips `searxng` and returns Markdown from the built-in `readability` provider for an HTML page. Check: fast test with a fake fetch returning a sample HTML page: the result starts with `# <title>`, contains the article text, and omits a script and a navigation block.
11. `web_extract` rejects a URL that is not `http` or `https` with an error that names its scheme, and no fetch runs. Check: fast test with a fake fetch that records calls: `file:///tmp/x` rejects and the fake fetch records no call.
12. A response with a non-HTML content type fails with an error that names the content type. Check: fast test with a fake fetch: a `text/plain` response rejects with an error that names `text/plain`.
13. An HTML page where Readability finds no article fails with a clear error. Check: fast test with a fake fetch: an HTML page with an empty body rejects with an error that says no article was found.
14. A page fetch response over 5 MB fails with a clear error. Check: fast test with a fake fetch returning a 6 MB body: the call rejects with an error that names the limit.
15. A fetch that gets no answer by its deadline fails with a clear error. Check: fast test with a fake fetch that waits on the abort signal and a short injected timeout: the call rejects with a timeout error.
16. Extract output over 50,000 characters is cut and ends with a truncation note. Check: fast test with a fake fetch returning a long HTML page: the result has the cut length and ends with the note.
17. Settings are layered and defaulted: without settings `webSearch.providers` is `["searxng", "readability"]`; a project value overrides a user value; an invalid value in a layer gives one notice, falls through to the other layer or default, and the effective value applies; a change between two calls applies to the later call. Check: fast test with a fake host: default values, project override, one notice per invalid value with the user value or default applied, and a changed provider list used by the next call.
18. The documentation lists the tools, both settings keys with defaults, the two built-in provider IDs and the registration call; `docs/settings.md` documents both keys and the env fallback, and `docs/extensions/registries.md` has the web search provider row. Check: read the README, settings page and registry table; each named item is present.
19. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Post-landing check

After the landing, on the running host with `SEARXNG_BASE_URL=http://searxng:8080`, run one `web_search` call and one `web_extract` call on one result URL. Expected result: `web_search` returns results from SearXNG, and `web_extract` returns the article Markdown.

### Refinement review

Independent `refinement-review` run on Draft 1:
- Tool registration check could pass without runtime registration. Fixed: criterion 1 now loads the extension facet and checks the registered tools.
- SearXNG check did not assert `/search` or custom `maxResults`. Fixed: criterion 2 asserts the path and both default and explicit counts.
- Provider registration check did not use the real service or lifecycle. Fixed: criterion 5 uses the extension harness, checks the duplicate throw, reload persistence and removal.
- Order check did not prove the first success stops the walk. Fixed: criterion 6 uses two successful providers and checks the later one does not run.
- Skipped provider check covered only the no-provider error. Fixed: criterion 9 adds a skipped provider before a successful one.
- Invalid settings check did not prove fallthrough. Fixed: criterion 17 checks the effective values and the notice.
- No check for live settings or empty search results. Fixed: criterion 6 covers empty results; criterion 17 covers a change between two calls.
- No checks for deadline, response limit and output cap. Fixed: criteria 14, 15 and 16 check them with injected limits and fake fetch.
- Post-landing check finding. No change: the refine-task rule puts a check that needs the real app in the plan as a post-landing check, not in a criterion, and the draft already does so.
- Network destination choice. User decision: the user chose any `http` or `https` URL; destination policies are a follow-up. Recorded in Decision 7 and Non-goals.
- Error precedence with an unregistered ID and providers without the operation. Fixed: recorded in Approach and Choices I made.
- Excess "one fast test" wording. Fixed: criteria now say "fast test" without a fixed count.
- Documentation gap. None found.

Documentation check: `docs/settings.md` (in Files, criterion 18) holds both new settings keys with defaults and the env fallback. `docs/extensions/registries.md` (in Files, criterion 18) holds the new registry row. The extension README (in Files, criterion 18) holds the provider contract. No other document becomes false.

Approved by the user on 2026-12-19 in #336382. Approved draft: Draft 1 (unapproved), #336382. The approved plan and criteria are the task fields, not the draft notes.

Rejected approaches:
- User extension in `data/shared/extensions`: the user chose a built-in general extension in Ultimate's source.
- One active provider, with or without a per-call provider argument: the user chose an ordered list with fallback and no provider argument.
- No built-in extractor, or a separate built-in `web_fetch` tool: the user chose provider `web_extract` with a built-in `readability` provider.
- `defuddle` with `linkedom`: younger project and more dependencies; `ddg-kit`: archived.
- Host restrictions (public addresses only, or a setting to allow private hosts): the user chose any `http` or `https` URL, with destination policies as a follow-up.
- Changing `ddgs-search` in this task: the user moved it to a follow-up.

Follow-ups: the user agreed that `ddgs-search` becomes a provider and that destination policies follow. The user directed that no task for them goes into the public ledger, because they are not public work.

Refinement review outcome: 8 minor check gaps fixed in criteria 1 to 17; the "one fast test" wording was cut (criteria now say "fast test"); the network destination point was the user's decision (Decision 7); the unregistered-ID and no-capable-provider error precedence was fixed in Approach and Choices; the post-landing check finding needed no change because the refine-task rule puts it in the plan, not a criterion; documentation gap none.

Milestone: m-4 Improvements to tools (approved proposal).

Acceptance evidence for 402e35478bc5a4c6c3d75b5ce934992758ee7bbc (base ac6dbf0711d0ca6500262aef1c5ededc57071e55); test commands ran in this worktree.

Checks:
- pnpm test --run extensions/web-search/ -> 5 files, 63 tests passed.
- pnpm exec vp lint extensions/web-search -> 0 warnings, 0 errors.
- pnpm exec vp check --no-fmt extensions/web-search -> pass, 0 warnings, lint or type errors.
- node scripts/deps.ts -> 55 extensions, 108 edges, no cycles.
- Pre-change failing runs: stub state with token '' and no-op tools/providers/settings -> pnpm test --run extensions/web-search/ --reporter=json --outputFile=/tmp/web-search-stub3.json -> 63 failed, 0 passed, every failure an assertion or unresolved-rejection expectation (detailed mapping in commit 402e35478). Earlier-implementation deadline run -> 3 failed at assertions, 40 skipped (exact messages in 402e35478).
- Mutation (incremental, --force, all five covering test files including registry.test.ts): 257 killed, 2 timeout (readability.ts:18 endless-loop mutant; server.ts:23 short-timeout ignored mutant), 0 survived, 0 no coverage, 1 ignored (registry.ts:10 resource key Stryker disable comment; equivalent private key). Runs recorded in commits 05b81a8c1 and 402e35478.

Acceptance criteria:
1. tools.test.ts > 'registers the web_search and web_extract tools with their schemas' asserts extension name web-search, tools ['web_search','web_extract'] and both schemas. Passed at 402e35478.
2. tools.test.ts > 'searches SearXNG at /search with q and format=json and maps the requested count' asserts pathname /search, q and format=json, origin, 7 results default -> 5 mapped items, maxResults 3 -> 3. Passed.
3. tools.test.ts > 'takes the project SearXNG URL over the user URL and uses SEARXNG_BASE_URL when unset' asserts project wins with user+env set and env applies with no setting; settings.test.ts > 'takes a valid project SearXNG URL over the user URL' and 'uses SEARXNG_BASE_URL when webSearch.searxng.url is unset'. Passed.
4. tools.test.ts > 'fails web_search without a SearXNG URL and names both configuration sources' asserts rejection /webSearch\.searxng\.url.*SEARXNG_BASE_URL/ and no fetch. Passed.
5. registry.test.ts > 'registers a provider from another extension, survives a web-search reload and removes it' with extensionHarness and fake provider extension asserts token name, tool returns fake result, duplicate action rejects /fake.*already registered/, reload keeps provider, remover makes later call reject /fake: not registered/. tools.test.ts > 'keeps a newer provider when an old remover runs', 'rejects a duplicate provider id', 'clears the provider registry when the harness releases'. Passed.
6. tools.test.ts > 'runs only the first provider when it succeeds', 'falls through to the next provider when the first throws', 'tries providers in the configured order', 'treats an empty result list as success and stops the walk'. Passed.
7. tools.test.ts > 'passes over an unregistered provider ID to the next provider' returns ok; 'treats an unregistered provider ID as failed when no provider remains' rejects /missing: not registered/i. Passed.
8. tools.test.ts > 'names each tried provider ID and error when all tried providers fail' rejects /one: first failed; two: second failed/ (Error and string throws). Passed.
9. tools.test.ts > 'skips a registered provider without search and uses the next provider'; 'reports no supporting provider when every configured provider lacks extract' rejects /no configured provider supports extract/ with no fetch; 'reports failed attempts when the remaining configured providers lack the operation'; 'reports no supporting provider when no configured provider supports search'. Passed.
10. tools.test.ts > 'extracts Markdown with the default provider list through readability' sample HTML starts '# Sample Article', contains EXTRACTMARKER, omits SCRIPTMARKER and navigation text. Passed.
11. tools.test.ts > 'rejects a non-HTTP URL and names its scheme without calling fetch': file:///tmp/x rejects /file:/, fetch calls 0. Passed.
12. tools.test.ts > 'rejects a page response with a non-HTML content type and names the type': text/plain rejects /text\/plain/; prefix and missing-type tests also pass.
13. tools.test.ts > 'fails web_extract when Readability finds no article': empty body rejects /no article was found/i. Passed.
14. tools.test.ts > 'fails web_extract when the page response is over 5 MB': 6 MB response rejects /5 MB limit \(5242880 bytes\)/; readability.test.ts > 'rejects a response body over the byte limit'. Passed.
15. tools.test.ts > 'fails web_extract when the fetch gets no answer by its deadline' and 'fails web_search when SearXNG gets no answer by its deadline' reject timeout messages with abort signal set and timeoutMs 20; body-stall tests 'fails web_extract when the response body does not arrive by the deadline' and 'fails web_search when the SearXNG response body does not arrive by the deadline' reject with timeout via fake timers; http.test.ts checks deadline cleared after completion and active during body read. Passed; deadline tests failed at assertions against earlier implementation (402e35478).
16. tools.test.ts > 'cuts extract output over 50,000 characters and ends with a truncation note' asserts end note, length 50000+note, title start; readability.test.ts > 'keeps extract output of exactly 50,000 characters and cuts one more with a truncation note'. Passed.
17. settings.test.ts > 'defaults webSearch.providers to searxng and readability', 'takes a valid project provider list over the user list', 'ignores an invalid project provider list with one notice and applies the user list' (two reads, one notice), 'ignores an invalid user provider list with one notice and uses the default list', 'reports each invalid layer once and falls back to the default provider list', 'uses a changed provider list on the next tool call' (first -> second provider); tools.test.ts env fallback. Passed.
18. Read files in 402e35478: extensions/web-search/README.md lists web_search/web_extract, webSearch.providers default ["searxng","readability"] and webSearch.searxng.url default unset with SEARXNG_BASE_URL fallback, built-in searxng/readability, and register(id, provider) with onOpen/remover; docs/settings.md documents both keys and env fallback; docs/extensions/registries.md has the Web search row with WebSearchApi.register(id, provider). Present.
19. Review below approved at 402e35478; all P0-P2 findings fixed.

Drift: Added @types/turndown 5.0.6 devDependency (turndown ships no types) in extensions/web-search/package.json and lockfile; internal helper files inside extensions/web-search/. No scope change; ddgs-search unchanged. Post-landing check (real SearXNG web_search/web_extract) pending after landing per plan.

Review, #338702, range ac6dbf0711d0ca6500262aef1c5ededc57071e55..402e35478bc5a4c6c3d75b5ce934992758ee7bbc: APPROVED
- [P1] Deadline did not cover response bodies, extensions/web-search/http.ts:18-21: fixed in 05b81a8c1
- [P2] Recorded pre-change run did not prove assertions could fail, extensions/web-search/test/tools.test.ts:40-43: fixed in 05b81a8c1, 402e35478
- [P2] Mutation run omitted a covering test and --force, extensions/web-search/test/registry.test.ts:43-97: fixed in 05b81a8c1
- [P2] New body-deadline tests had no recorded failing run, extensions/web-search/test/tools.test.ts:601-628: fixed in 402e35478
- [P2] Assertion-failure evidence incomplete for original behavior, extensions/web-search/test/registry.test.ts:43-99 and tools.test.ts: fixed in 402e35478
Decisions: none

Final formatting-only tip 479696f33eb5d240844b1069ce2a7e7d77a04228 after the approved reviews: vp fmt on five web-search files, no behavior change. Checks at this tip: pnpm test --run extensions/web-search/ -> 5 files, 63 tests passed in 4.38 s; pnpm exec vp check extensions/web-search -> all 15 files correctly formatted, no warnings/lint/type errors; pnpm exec vp lint extensions/web-search -> 0 warnings, 0 errors; node scripts/deps.ts -> 55 extensions, 108 edges, no cycles. Mutation rerun for readability.ts:1-94, searxng.ts:1-43 and server.ts:1-75 with --force and all five covering test files including registry.test.ts -> 100% covered score: 257 killed, 2 timeout, 0 survived, 0 no coverage, 1 ignored (registry resource-key StringLiteral Stryker disable comment). Acceptance evidence from 402e35478 still applies; file contents differ only by formatting and 19 is approved below.

Review follow-up, #338702, range 402e35478bc5a4c6c3d75b5ce934992758ee7bbc..479696f33eb5d240844b1069ce2a7e7d77a04228: APPROVED. Whole range covered: ac6dbf0711d0ca6500262aef1c5ededc57071e55..479696f33eb5d240844b1069ce2a7e7d77a04228. No new findings; earlier fixes remain in place; no decisions outside the task.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-20T00:25:22Z

---

Landing audit #339925 checked 402e354: passed.
- Criterion 1: met. tools.test.ts > 'registers the web_search and web_extract tools with their schemas' asserts extension name web-search and tools ['web_search','web_extract']; registry.test.ts loads the facet in the extension harness and calls the registered web_search tool. Commit 402e35478 records the suite passing.
- Criterion 2: met. tools.test.ts > 'searches SearXNG at /search with q and format=json and maps the requested count' asserts pathname /search, params q and format=json, 7 results into 5 mapped { title, url, snippet } items with default arguments, and maxResults 3 into 3 items. Passed at the tip per commit 402e35478.
- Criterion 3: met. tools.test.ts > 'takes the project SearXNG URL over the user URL and uses SEARXNG_BASE_URL when unset' asserts the project origin while the user value and env var are set, and the env origin with no setting. Passed at the tip.
- Criterion 4: met. tools.test.ts > 'fails web_search without a SearXNG URL and names both configuration sources' asserts rejection /webSearch\.searxng\.url.*SEARXNG_BASE_URL/ with no fetch call. Passed at the tip.
- Criterion 5: met. registry.test.ts > 'registers a provider from another extension, survives a web-search reload and removes it' uses extensionHarness with a fake provider extension: the tool returns the fake result, a duplicate registration throws /fake.*already registered/, a reload of web-search keeps the provider, and the remover makes a later call reject /fake: not registered/. Passed at the tip.
- Criterion 6: met. tools.test.ts has 'runs only the first provider when it succeeds', 'falls through to the next provider when the first throws', 'tries providers in the configured order' and 'treats an empty result list as success and stops the walk', each asserting which providers ran. Passed at the tip.
- Criterion 7: met. tools.test.ts > 'passes over an unregistered provider ID to the next provider' returns the result of ok; 'treats an unregistered provider ID as failed when no provider remains' rejects /missing: not registered/i. Passed at the tip.
- Criterion 8: met. tools.test.ts > 'names each tried provider ID and error when all tried providers fail' asserts /one: first failed; two: second failed/. Passed at the tip.
- Criterion 9: met. tools.test.ts > 'skips a registered provider without search and uses the next provider' proves the skip with ['readability','ok']; 'reports no supporting provider when every configured provider lacks extract' rejects /no configured provider supports extract/i for ['searxng'] with no fetch. Passed at the tip.
- Criterion 10: met. tools.test.ts > 'extracts Markdown with the default provider list through readability' asserts the output starts with '# Sample Article', contains EXTRACTMARKER, and omits SCRIPTMARKER and the navigation text. Passed at the tip.
- Criterion 11: met. tools.test.ts > 'rejects a non-HTTP URL and names its scheme without calling fetch' asserts file:///tmp/x rejects /file:/ and the recording fetch has no call. Passed at the tip.
- Criterion 12: met. tools.test.ts > 'rejects a page response with a non-HTML content type and names the type' asserts rejection /text\/plain/. Passed at the tip.
- Criterion 13: met. tools.test.ts > 'fails web_extract when Readability finds no article' asserts an empty body rejects /no article was found/i. Passed at the tip.
- Criterion 14: met. tools.test.ts > 'fails web_extract when the page response is over 5 MB' asserts a 6 MB body rejects /5 MB limit \(5242880 bytes\)/. Passed at the tip.
- Criterion 15: met. tools.test.ts has deadline tests for the fetch and for a stalled response body in both providers, with timeoutMs 20, rejecting /Page fetch timed out after 20 ms/ or /SearXNG search timed out after 20 ms/. Commit 402e35478 records that the three deadline tests failed at assertions against the earlier implementation. Passed at the tip.
- Criterion 16: met. tools.test.ts > 'cuts extract output over 50,000 characters and ends with a truncation note' asserts the output ends with the note and has length 50000 plus the note. Passed at the tip.
- Criterion 17: met. settings.test.ts covers the default ['searxng','readability'], project over user, one notice per invalid value with the user list or default applied, and 'uses a changed provider list on the next tool call'. Passed at the tip.
- Criterion 18: met. extensions/web-search/README.md names web_search, web_extract, both settings keys with defaults, the searxng and readability IDs and register(id, provider) with onOpen and the remover; docs/settings.md documents both keys and the SEARXNG_BASE_URL fallback; docs/extensions/registries.md has the Web search row with WebSearchApi.register(id, provider).
- Criterion 19: met. The task notes hold 'Review, #338702, range ac6dbf0711d0ca6500262aef1c5ededc57071e55..402e35478bc5a4c6c3d75b5ce934992758ee7bbc: APPROVED'. The range ends at the tip, there is no P0, and each P1 and P2 finding is fixed in 05b81a8c1 or 402e35478, both inside the target-to-tip range.

---

author: landing-audit
created: 2026-12-20T00:28:58Z

---

Landing audit #339925 checked 479696f: passed.
- Criterion 1: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines of the same tests and source, so the tool registration evidence still holds.
- Criterion 2: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the SearXNG mapping test is logically unchanged.
- Criterion 3: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the URL precedence and env fallback tests are logically unchanged.
- Criterion 4: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the missing-URL error test is logically unchanged.
- Criterion 5: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines in registry.test.ts and the other files; the provider registration, duplicate, reload and remover checks are unchanged.
- Criterion 6: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the provider order tests are logically unchanged.
- Criterion 7: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the unregistered-ID tests are logically unchanged.
- Criterion 8: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the failure-naming test is logically unchanged.
- Criterion 9: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the skipped-provider and no-provider tests are logically unchanged.
- Criterion 10: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the default extract test is logically unchanged.
- Criterion 11: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the non-HTTP URL test is logically unchanged.
- Criterion 12: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the content-type tests are logically unchanged.
- Criterion 13: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the no-article test is logically unchanged.
- Criterion 14: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the 5 MB limit test is logically unchanged.
- Criterion 15: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it reformat the timeout messages in readability.ts and searxng.ts without changing their text, so the deadline tests still hold.
- Criterion 16: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it only reformat lines; the 50,000 character truncation test is logically unchanged.
- Criterion 17: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it change no file that the settings tests or settings.ts rely on.
- Criterion 18: met. Audit #339925 checked commit 402e354 and met this criterion. The commits since it change no documentation file, and the delta diff shows no documentation change.
- Criterion 19: met. Checked again because a new review record was added. The task notes hold 'Review follow-up, #338702, range 402e35478bc5a4c6c3d75b5ce934992758ee7bbc..479696f33eb5d240844b1069ce2a7e7d77a04228: APPROVED. Whole range covered: ac6dbf0711d0ca6500262aef1c5ededc57071e55..479696f33eb5d240844b1069ce2a7e7d77a04228' with no new findings. The combined range ends at the tip, and each earlier P1 and P2 finding is fixed in 05b81a8c1 or 402e35478.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 9f1adc986a80853cc6523726cca17d879d813188 on ulti-agent-main (#24069), 5 commits.

The branch adds the built-in web-search extension with the web_search and web_extract tools, the WebSearchApi provider registry, the searxng and readability providers, the layered settings and the documentation updates. The last commit applies formatting only, and commit 479696f records 63 passing tests, lint, type check and a mutation run at the tip. The code review covers the whole range to the tip, and each P0 to P2 finding has a fixing commit. The real SearXNG call on the running host stays a post-landing check per the plan. The work has not landed or pushed yet.
<!-- SECTION:FINAL_SUMMARY:END -->
