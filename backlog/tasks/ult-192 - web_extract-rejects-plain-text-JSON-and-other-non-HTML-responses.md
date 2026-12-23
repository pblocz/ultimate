---
id: ULT-192
title: web_extract rejects plain-text, JSON and other non-HTML responses
status: To implement
assignee: []
created_date: '2026-12-23T10:37:06Z'
updated_date: '2026-12-23T11:29:33Z'
labels:
  - tools
  - web
milestone: m-4
dependencies: []
type: bug
ordinal: 229000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
`web_extract` on `https://raw.githubusercontent.com/NousResearch/hermes-agent/main/hermes_cli/env_loader.py` fails with:

```
Web search provider readability: Page response has unsupported content type text/plain; charset=utf-8: expected HTML
```

The `readability` provider in `extensions/web-search/readability.ts` accepts only `text/html` and `application/xhtml+xml`. Raw GitHub serves the file as `text/plain`, so the provider rejects the response before it reads the body.

The user's words: "I assume that web extracts should extract like anything. If for example is also JSON, it should return the JSON, etc."
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A plain-text response returns its decoded body unchanged, including a mixed-case media type and non-ASCII UTF-8 text. Check: one fast test in `extensions/web-search/` with a fake fetch returning a Python source snippet with non-ASCII UTF-8 text and `content-type: text/plain; charset=utf-8`, and a second case with `Text/Plain; Charset=UTF-8`; both output bodies equal the snippet. Fails before the change with the unsupported-content-type error and passes after it.
- [ ] #2 A JSON response returns its decoded body unchanged. Check: one fast test with a fake fetch returning a JSON object with `application/json; charset=utf-8`, `application/ld+json`, and `application/json; type=text/html`; each output body equals the response body. Fails before the change with the unsupported-content-type error and passes after it.
- [ ] #3 Other accepted text types return their decoded bodies unchanged. Check: one fast test with a fake fetch for `text/markdown`, `text/csv`, `application/xml`, `application/atom+xml`, `application/javascript`, `application/ecmascript`, `application/yaml`, `application/x-yaml` and `application/toml`; each output body equals the response body. Fails before the change with the unsupported-content-type error and passes after it.
- [ ] #4 HTML responses keep Readability extraction: `text/html` and `application/xhtml+xml` return the article as Markdown with `# <title>` when Readability finds a title, and an HTML page with no article still fails with the no-article error. Check: the existing `text/html` and no-article fast tests pass unchanged on the base revision and on the change, and a new `application/xhtml+xml` fast test returns the article Markdown on both the base revision and the change.
- [ ] #5 Binary and unsupported content types fail with the unsupported content-type error. Check: one fast test with a fake fetch for `image/png`, `application/pdf`, `application/octet-stream`, `application/x-protobuf` and a missing content type; each call rejects with `Page response has unsupported content type <type>: expected HTML or text` (`none` when missing). Fails before the change because the old error says `expected HTML`; passes after it.
- [ ] #6 A text response whose body stalls fails at the fetch deadline. Check: one fast test with fake timers and a stalled `text/plain` response body, timeout 20 ms; the call rejects with `Page fetch timed out after 20 ms`. Fails before the change because the old code rejects the content type immediately; passes after it.
- [ ] #7 A text response over 5 MB fails with the 5 MB limit error. Check: one fast test with a fake fetch returning a 6 MB `text/plain` body; the call rejects with the 5 MB limit message. Fails before the change with the unsupported-content-type error and passes after it.
- [ ] #8 A text response over 50,000 characters is cut to 50,000 characters and ends with the truncation note. Check: one fast test with a fake fetch returning a longer `text/plain` body; the output body has the cut text and ends with `\n[Output truncated at 50000 characters]`. Fails before the change with the unsupported-content-type error and passes after it.
- [ ] #9 The documentation states the new behavior. Check: read `extensions/web-search/README.md`; its Tools and Providers sections state the `readability` provider returns HTML article Markdown, returns accepted text types as the decoded body unchanged with the limits, and fails for unsupported or missing content types with the named error. Read the `web_extract` description in `extensions/web-search/server.ts` and the `extract` comment in `extensions/web-search/api.ts`; they describe the article Markdown and text body output shapes and do not claim every provider accepts text URLs.
- [ ] #10 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

`web_extract` fails on non-HTML URLs such as `https://raw.githubusercontent.com/NousResearch/hermes-agent/main/hermes_cli/env_loader.py`. The built-in `readability` provider in `extensions/web-search/readability.ts` accepts only `text/html` and `application/xhtml+xml`. It rejects every other response before it reads the body:

```
Web search provider readability: Page response has unsupported content type text/plain; charset=utf-8: expected HTML
```

This failure affects raw text files, JSON APIs, YAML and TOML files, Markdown, CSV, XML and scripts.

**Why:** "I assume that web extracts should extract like anything. If for example is also JSON, it should return the JSON, etc." Success: `web_extract` returns the decoded body text of a supported text response, while HTML pages keep their extracted article.

### Outcome

`web_extract` returns accepted text-based non-HTML responses unchanged (as decoded UTF-8 text), keeps Readability article extraction for HTML, and still fails with a clear error for binary, unsupported or untyped responses.

### Approach

In `extensions/web-search/readability.ts`, classify the response media type before reading the body. Use the media type before `;` and match it without case.

- `text/html` and `application/xhtml+xml` use the current path: read the body under the 5 MB limit and 30 s deadline, extract the article with Readability and linkedom, and convert it to Markdown with Turndown. A page with no article keeps the current error.
- Accepted text-based types are `text/*` (except HTML), `application/json` and `application/*+json`, `application/xml` and `application/*+xml` (except XHTML, checked first), `application/javascript`, `application/ecmascript`, `application/yaml`, `application/x-yaml` and `application/toml`. They use the same 5 MB limit, 30 s deadline and 50,000-character truncation. The provider returns the decoded body text unchanged, with no pretty-printing or code fences.
- Binary types, other application types and missing content types fail with `Page response has unsupported content type <type>: expected HTML or text` (`<type>` is `none` when the header is missing).

The HTML and text paths decode bodies as UTF-8 through the existing `readResponseText`. Support for declared non-UTF-8 charsets is out of scope.

The provider ID `readability`, provider order, settings and registry do not change. No dependency is added. Update the `web_extract` tool description in `extensions/web-search/server.ts`, the `extract` comment in `extensions/web-search/api.ts`, and `extensions/web-search/README.md`.

### Scope

**Size:** one branch, `extensions/web-search`.

**Non-goals:**
- Do not extract PDFs, images, archives or other binary responses. The user chose to keep binary as an error.
- Do not add non-UTF-8 charset decoding. The provider keeps the current UTF-8 decoder.
- Do not change HTML extraction or the no-article error.
- Do not change the `readability` provider ID, provider order, settings keys or provider registry.
- Do not change other extract providers in `/repo/data/shared/extensions/`.
- Do not add a cache, retries, JavaScript rendering, or host and redirect restrictions.

**Files:**
- `extensions/web-search/`: the `readability` provider, `web_extract` tool description, provider comments, README and tests.

### Decisions

1. `web_extract` returns text-based non-HTML responses unchanged instead of rejecting them. [user]
2. Binary responses (PDFs, images, archives, `application/octet-stream`) and responses without a content type still fail with an error that names the content type. [user]
3. Accepted text-based content types are `text/*`, JSON and `+json`, XML and `+xml` (except XHTML), JavaScript and ECMAScript, YAML (`application/yaml`, `application/x-yaml`) and TOML (`application/toml`). Other application types fail with the unsupported content type error. [user]

### Choices I made

- `application/xhtml+xml` stays on the HTML path, not the raw-text path.
- The content-type match reads the media type before `;` and ignores case, so `text/plain; charset=utf-8` and `Text/Plain; Charset=UTF-8` classify the same.
- Text bodies are decoded as UTF-8 through the existing reader, as HTML bodies are today. A declared non-UTF-8 charset is out of scope.
- Text responses return the decoded body verbatim, with no pretty-printing or code fences, and keep the existing 5 MB limit and 50,000-character truncation note.
- The HTML path and no-article error stay unchanged.
- The provider ID stays `readability`; the tool description, provider comment and README state the output shapes, and the README scopes the content-type rules to `readability`.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #354997. Decision (user): binary responses such as PDFs, images, archives and `application/octet-stream`, and responses without a content type, still fail with an error that names the content type. `web_extract` returns text-based non-HTML responses unchanged and keeps the Readability HTML extraction. Reason: the user chose to keep binary as an error.

Refinement in progress, #354997. Decision (user): the accepted text-based content types are `text/*`, `application/json` and `application/*+json`, `application/xml` and `application/*+xml` (except `application/xhtml+xml`, which stays on the HTML path), `application/javascript`, `application/ecmascript`, `application/yaml`, `application/x-yaml` and `application/toml`. Other content types fail with the unsupported content type error. Reason: the user chose the common text types option.

Refinement in progress, #354997. Review findings resolved.

First `refinement-review` run (Draft 1):
- Case-insensitive media types (minor): Fixed in criterion 1, which now tests `Text/Plain; Charset=UTF-8` as well as `text/plain; charset=utf-8`.
- Text response deadline (minor): Fixed in criterion 6, which now tests a stalled `text/plain` body with fake timers and a 20 ms timeout.
- HTML regression evidence (minor): Fixed in criterion 4, which now requires the existing `text/html` and no-article tests to pass on the base revision and on the change, and the new `application/xhtml+xml` test to pass on both.
- Character encodings (user): No change to scope. The existing `readResponseText` decodes UTF-8 for HTML too, so this task keeps UTF-8 decoding and records non-UTF-8 charset support as a non-goal. The draft now says "decoded body text" instead of raw bytes.
- Media type set (user): User chose the common text types option. Decision 3, Approach and criteria 2, 3 and 5 now cover `text/*`, JSON and `+json`, XML and `+xml` (except XHTML), JavaScript, ECMAScript, YAML, `x-yaml` and TOML.
- Documentation provider scope (minor): Fixed in criterion 9. The README rules are scoped to the `readability` provider, and the tool description and `api.ts` comment state the output shapes without claiming every provider accepts text URLs.

Second `refinement-review` run (Draft 1 revised):
- Non-ASCII UTF-8 decoding (minor): Fixed in criterion 1, which now includes a non-ASCII UTF-8 value in the response body and asserts its decoded output.
- README Providers section (minor): Fixed in criterion 9, which now requires both the Tools and Providers sections of `extensions/web-search/README.md` to describe the updated output contract.

Draft 1 (unapproved), #354997

### Problem

`web_extract` fails on non-HTML URLs such as `https://raw.githubusercontent.com/NousResearch/hermes-agent/main/hermes_cli/env_loader.py`. The built-in `readability` provider in `extensions/web-search/readability.ts` accepts only `text/html` and `application/xhtml+xml`. It rejects every other response before it reads the body:

```
Web search provider readability: Page response has unsupported content type text/plain; charset=utf-8: expected HTML
```

This failure affects raw text files, JSON APIs, YAML and TOML files, Markdown, CSV, XML and scripts.

**Why:** "I assume that web extracts should extract like anything. If for example is also JSON, it should return the JSON, etc." Success: `web_extract` returns the decoded body text of a supported text response, while HTML pages keep their extracted article.

### Outcome

`web_extract` returns accepted text-based non-HTML responses unchanged (as decoded UTF-8 text), keeps Readability article extraction for HTML, and still fails with a clear error for binary, unsupported or untyped responses.

### Approach

In `extensions/web-search/readability.ts`, classify the response media type before reading the body. Use the media type before `;` and match it without case.

- `text/html` and `application/xhtml+xml` use the current path: read the body under the 5 MB limit and 30 s deadline, extract the article with Readability and linkedom, and convert it to Markdown with Turndown. A page with no article keeps the current error.
- Accepted text-based types are `text/*` (except HTML), `application/json` and `application/*+json`, `application/xml` and `application/*+xml` (except XHTML, checked first), `application/javascript`, `application/ecmascript`, `application/yaml`, `application/x-yaml` and `application/toml`. They use the same 5 MB limit, 30 s deadline and 50,000-character truncation. The provider returns the decoded body text unchanged, with no pretty-printing or code fences.
- Binary types, other application types and missing content types fail with `Page response has unsupported content type <type>: expected HTML or text` (`<type>` is `none` when the header is missing).

The HTML and text paths decode bodies as UTF-8 through the existing `readResponseText`. Support for declared non-UTF-8 charsets is out of scope.

The provider ID `readability`, provider order, settings and registry do not change. No dependency is added. Update the `web_extract` tool description in `extensions/web-search/server.ts`, the `extract` comment in `extensions/web-search/api.ts`, and `extensions/web-search/README.md`.

### Scope

**Size:** one branch, `extensions/web-search`.

**Non-goals:**
- Do not extract PDFs, images, archives or other binary responses. The user chose to keep binary as an error.
- Do not add non-UTF-8 charset decoding. The provider keeps the current UTF-8 decoder.
- Do not change HTML extraction or the no-article error.
- Do not change the `readability` provider ID, provider order, settings keys or provider registry.
- Do not change other extract providers in `/repo/data/shared/extensions/`.
- Do not add a cache, retries, JavaScript rendering, or host and redirect restrictions.

**Files:**
- `extensions/web-search/`: the `readability` provider, `web_extract` tool description, provider comments, README and tests.

### Decisions

1. `web_extract` returns text-based non-HTML responses unchanged instead of rejecting them. [user]
2. Binary responses (PDFs, images, archives, `application/octet-stream`) and responses without a content type still fail with an error that names the content type. [user]
3. Accepted text-based content types are `text/*`, JSON and `+json`, XML and `+xml` (except XHTML), JavaScript and ECMAScript, YAML (`application/yaml`, `application/x-yaml`) and TOML (`application/toml`). Other application types fail with the unsupported content type error. [user]

### Choices I made

- `application/xhtml+xml` stays on the HTML path, not the raw-text path.
- The content-type match reads the media type before `;` and ignores case, so `text/plain; charset=utf-8` and `Text/Plain; Charset=UTF-8` classify the same.
- Text bodies are decoded as UTF-8 through the existing reader, as HTML bodies are today. A declared non-UTF-8 charset is out of scope.
- Text responses return the decoded body verbatim, with no pretty-printing or code fences, and keep the existing 5 MB limit and 50,000-character truncation note.
- The HTML path and no-article error stay unchanged.
- The provider ID stays `readability`; the tool description, provider comment and README state the output shapes, and the README scopes the content-type rules to `readability`.

### Acceptance criteria

1. A plain-text response returns its decoded body unchanged, including a mixed-case media type and non-ASCII UTF-8 text. Check: one fast test in `extensions/web-search/` with a fake fetch returning a Python source snippet with non-ASCII UTF-8 text and `content-type: text/plain; charset=utf-8`, and a second case with `Text/Plain; Charset=UTF-8`; both output bodies equal the snippet. Fails before the change with the unsupported-content-type error and passes after it.
2. A JSON response returns its decoded body unchanged. Check: one fast test with a fake fetch returning a JSON object with `application/json; charset=utf-8`, `application/ld+json`, and `application/json; type=text/html`; each output body equals the response body. Fails before the change with the unsupported-content-type error and passes after it.
3. Other accepted text types return their decoded bodies unchanged. Check: one fast test with a fake fetch for `text/markdown`, `text/csv`, `application/xml`, `application/atom+xml`, `application/javascript`, `application/ecmascript`, `application/yaml`, `application/x-yaml` and `application/toml`; each output body equals the response body. Fails before the change with the unsupported-content-type error and passes after it.
4. HTML responses keep Readability extraction: `text/html` and `application/xhtml+xml` return the article as Markdown with `# <title>` when Readability finds a title, and an HTML page with no article still fails with the no-article error. Check: the existing `text/html` and no-article fast tests pass unchanged on the base revision and on the change, and a new `application/xhtml+xml` fast test returns the article Markdown on both the base revision and the change.
5. Binary and unsupported content types fail with the unsupported content-type error. Check: one fast test with a fake fetch for `image/png`, `application/pdf`, `application/octet-stream`, `application/x-protobuf` and a missing content type; each call rejects with `Page response has unsupported content type <type>: expected HTML or text` (`none` when missing). Fails before the change because the old error says `expected HTML`; passes after it.
6. A text response whose body stalls fails at the fetch deadline. Check: one fast test with fake timers and a stalled `text/plain` response body, timeout 20 ms; the call rejects with `Page fetch timed out after 20 ms`. Fails before the change because the old code rejects the content type immediately; passes after it.
7. A text response over 5 MB fails with the 5 MB limit error. Check: one fast test with a fake fetch returning a 6 MB `text/plain` body; the call rejects with the 5 MB limit message. Fails before the change with the unsupported-content-type error and passes after it.
8. A text response over 50,000 characters is cut to 50,000 characters and ends with the truncation note. Check: one fast test with a fake fetch returning a longer `text/plain` body; the output body has the cut text and ends with `\n[Output truncated at 50000 characters]`. Fails before the change with the unsupported-content-type error and passes after it.
9. The documentation states the new behavior. Check: read `extensions/web-search/README.md`; its Tools and Providers sections state the `readability` provider returns HTML article Markdown, returns accepted text types as the decoded body unchanged with the limits, and fails for unsupported or missing content types with the named error. Read the `web_extract` description in `extensions/web-search/server.ts` and the `extract` comment in `extensions/web-search/api.ts`; they describe the article Markdown and text body output shapes and do not claim every provider accepts text URLs.
10. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent `refinement-review` run on Draft 1 (before the user's media-type decision):
- Case-insensitive media types (minor). Fixed: criterion 1 now tests `Text/Plain; Charset=UTF-8` with `text/plain; charset=utf-8`.
- Text response deadline (minor). Fixed: criterion 6 now tests a stalled `text/plain` body with fake timers and a 20 ms timeout.
- HTML regression evidence (minor). Fixed: criterion 4 now requires the existing HTML and no-article tests on the base revision and the change, and the new XHTML test on both.
- Character encodings (user). No change: existing `readResponseText` decodes UTF-8 for HTML too. Recorded as a choice and non-goal, and the draft says "decoded body text" instead of raw bytes.
- Media type set (user). User decision: common text types chosen (Decision 3). Approach, criteria 2, 3 and 5 updated.
- Documentation provider scope (minor). Fixed: criterion 9 scopes the README content-type rules to `readability` and keeps the tool description and `api.ts` comment about output shapes only.
- Documentation gaps: none found.
- Excess detail: none found.

Second independent `refinement-review` run on the revised draft (after the user's media-type decision):
- Non-ASCII UTF-8 decoding (minor). Fixed: criterion 1 now includes non-ASCII UTF-8 text and asserts its decoded output.
- README Providers section (minor). Fixed: criterion 9 now requires both the Tools and Providers sections of `extensions/web-search/README.md` to state the updated output contract.

Documentation check: `extensions/web-search/README.md` (Tools and Providers sections), the `web_extract` description in `extensions/web-search/server.ts`, and the `extract` comment in `extensions/web-search/api.ts` hold the new behavior and are in the Files list with criterion 9. No other document becomes false. No design pattern, module boundary, dependency rule or setting changes, so no design document needs an update.

Post-landing check: none. All criteria can be proved before submission.

Approved by the user on 2026-12-23 in #354997. Approved draft: Draft 1 (unapproved), #354997. The approved plan and criteria are the task fields, not the draft notes.

Rejected: Extract PDF text: the user chose to keep binary responses as an error.
Rejected: Minimal text type set: the user chose the common text types set, which adds YAML and TOML.
Rejected: Any non-binary type: the user chose the common text types set, which keeps unknown application types as errors.

Refinement review outcome:
- Case-insensitive media types (minor): Fixed in criterion 1.
- Text response deadline (minor): Fixed in criterion 6.
- HTML regression evidence (minor): Fixed in criterion 4.
- Character encodings: No change; existing `readResponseText` decodes UTF-8 for HTML too, recorded as a choice and non-goal.
- Media type set: User decision; common text types chosen, recorded in Decision 3 and criteria 2, 3 and 5.
- Documentation provider scope (minor): Fixed in criterion 9.
- Non-ASCII UTF-8 decoding (minor): Fixed in criterion 1.
- README Providers section (minor): Fixed in criterion 9.
- Documentation gaps: none. Excess detail: none.
<!-- SECTION:NOTES:END -->
