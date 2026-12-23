---
id: ULT-192
title: web_extract rejects plain-text, JSON and other non-HTML responses
status: Done
assignee: []
created_date: '2026-12-23T10:37:06Z'
updated_date: '2026-12-23T11:47:30Z'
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
- [x] #1 A plain-text response returns its decoded body unchanged, including a mixed-case media type and non-ASCII UTF-8 text. Check: one fast test in `extensions/web-search/` with a fake fetch returning a Python source snippet with non-ASCII UTF-8 text and `content-type: text/plain; charset=utf-8`, and a second case with `Text/Plain; Charset=UTF-8`; both output bodies equal the snippet. Fails before the change with the unsupported-content-type error and passes after it.
- [x] #2 A JSON response returns its decoded body unchanged. Check: one fast test with a fake fetch returning a JSON object with `application/json; charset=utf-8`, `application/ld+json`, and `application/json; type=text/html`; each output body equals the response body. Fails before the change with the unsupported-content-type error and passes after it.
- [x] #3 Other accepted text types return their decoded bodies unchanged. Check: one fast test with a fake fetch for `text/markdown`, `text/csv`, `application/xml`, `application/atom+xml`, `application/javascript`, `application/ecmascript`, `application/yaml`, `application/x-yaml` and `application/toml`; each output body equals the response body. Fails before the change with the unsupported-content-type error and passes after it.
- [x] #4 HTML responses keep Readability extraction: `text/html` and `application/xhtml+xml` return the article as Markdown with `# <title>` when Readability finds a title, and an HTML page with no article still fails with the no-article error. Check: the existing `text/html` and no-article fast tests pass unchanged on the base revision and on the change, and a new `application/xhtml+xml` fast test returns the article Markdown on both the base revision and the change.
- [x] #5 Binary and unsupported content types fail with the unsupported content-type error. Check: one fast test with a fake fetch for `image/png`, `application/pdf`, `application/octet-stream`, `application/x-protobuf` and a missing content type; each call rejects with `Page response has unsupported content type <type>: expected HTML or text` (`none` when missing). Fails before the change because the old error says `expected HTML`; passes after it.
- [x] #6 A text response whose body stalls fails at the fetch deadline. Check: one fast test with fake timers and a stalled `text/plain` response body, timeout 20 ms; the call rejects with `Page fetch timed out after 20 ms`. Fails before the change because the old code rejects the content type immediately; passes after it.
- [x] #7 A text response over 5 MB fails with the 5 MB limit error. Check: one fast test with a fake fetch returning a 6 MB `text/plain` body; the call rejects with the 5 MB limit message. Fails before the change with the unsupported-content-type error and passes after it.
- [x] #8 A text response over 50,000 characters is cut to 50,000 characters and ends with the truncation note. Check: one fast test with a fake fetch returning a longer `text/plain` body; the output body has the cut text and ends with `\n[Output truncated at 50000 characters]`. Fails before the change with the unsupported-content-type error and passes after it.
- [x] #9 The documentation states the new behavior. Check: read `extensions/web-search/README.md`; its Tools and Providers sections state the `readability` provider returns HTML article Markdown, returns accepted text types as the decoded body unchanged with the limits, and fails for unsupported or missing content types with the named error. Read the `web_extract` description in `extensions/web-search/server.ts` and the `extract` comment in `extensions/web-search/api.ts`; they describe the article Markdown and text body output shapes and do not claim every provider accepts text URLs.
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

Implementation, #355594

Commits: b407d3810 Accept text responses in web_extract readability provider; 70840e10b Trim the media type before classifying web_extract responses. No drift from the approved plan: one branch, extensions/web-search only, no dependency or setting change, provider ID and order unchanged. Updated extensions/web-search/README.md (Tools and Providers), the web_extract description in server.ts, the extract comment in api.ts, and the provider header comment. Added extensions/web-search/test/content-types.test.ts and tools.test.ts XHTML/whitespace tests; removed two obsolete tools.test.ts rejection tests (text/plain and application/json; type=text/html) whose behavior is now accepted.

Acceptance evidence at tip 70840e10b:
1. Met: content-types.test.ts > 'returns a plain-text body unchanged for standard and mixed-case media types' asserts non-ASCII UTF-8 Python snippet equals output for text/plain; charset=utf-8 and Text/Plain; Charset=UTF-8. Failed at base cf24a3748 with the old unsupported content type error; passed at tip.
2. Met: content-types.test.ts > 'returns a JSON body unchanged for JSON and structured JSON media types' covers application/json; charset=utf-8, application/ld+json and application/json; type=text/html and asserts exact body. Failed at base; passed at tip.
3. Met: content-types.test.ts > 'returns other accepted text bodies unchanged' covers text/markdown, text/csv, application/xml, application/atom+xml, application/javascript, application/ecmascript, application/yaml, application/x-yaml and application/toml with exact body. Failed at base; passed at tip.
4. Met: existing tools.test.ts text/html extraction, no-title, no-article and long-output tests passed on base cf24a3748 and at tip; new tools.test.ts > 'extracts Markdown from an application/xhtml+xml page with Readability' passed on base and at tip. Review regression test tools.test.ts > 'extracts Markdown when the HTML content type has whitespace before its parameters' covers text/html ; charset=utf-8 and passed at tip.
5. Met: content-types.test.ts > 'rejects binary, unsupported and missing content types and names the type' covers image/png, application/pdf, application/octet-stream, application/x-protobuf, fooapplication/json, application/json-seq and missing content type; each rejects with the exact Page response has unsupported content type <type>: expected HTML or text (none when missing). Failed at base because old message said expected HTML; passed at tip. tools.test.ts missing-type test updated to expected HTML or text and passed.
6. Met: content-types.test.ts > 'fails a stalled text response body at the fetch deadline' uses fake timers, stalled text/plain body and timeout 20 ms; rejects Page fetch timed out after 20 ms. Failed at base because the old code rejected the content type immediately; passed at tip.
7. Met: content-types.test.ts > 'rejects a text response over the 5 MB limit' returns a 6 MB text/plain body and rejects Page response exceeds the 5 MB limit (5242880 bytes). Failed at base; passed at tip.
8. Met: content-types.test.ts > 'cuts a long text response to 50,000 characters with a truncation note' returns a 50,010-char text/plain body and asserts 50,000 chars plus \n[Output truncated at 50000 characters]. Failed at base; passed at tip.
9. Met: Read extensions/web-search/README.md Tools and Providers sections at tip: they state readability returns HTML article Markdown for text/html and application/xhtml+xml, returns accepted text types as decoded UTF-8 body unchanged under the 5 MB limit and 50,000-character truncation, and fails for binary, unsupported or missing content types with Page response has unsupported content type <type>: expected HTML or text (none when missing). Read the web_extract description in server.ts and extract comment in api.ts at tip: both state article Markdown and text body output shapes, qualify text responses by provider support and do not claim every provider accepts text URLs.
10. Met: Review sections below record #355820 on cf24a3748..b407d3810 and follow-up on b407d3810..70840e10b; all P2 findings fixed; whole range cf24a3748..70840e10b approved.

Checks at tip 70840e10b: pnpm test --run extensions/web-search/ -> 6 files, 84 tests passed; pnpm exec vp check extensions/web-search -> 17 files formatted, 15 files with no warnings, lint errors or type errors. Failing run at base cf24a3748 with new tests present: content-types.test.ts 7 failed with old expected HTML errors; tools.test.ts 56 passed including XHTML and existing HTML/no-article tests. Mutation: pnpm test:mutation --force --mutate extensions/web-search/readability.ts:61-76,extensions/web-search/readability.ts:98-99,extensions/web-search/readability.ts:101-101,extensions/web-search/readability.ts:103-105,extensions/web-search/server.ts:88-88,extensions/web-search/api.ts:32-32 --testFiles extensions/web-search/test/content-types.test.ts,extensions/web-search/test/tools.test.ts,extensions/web-search/test/readability.test.ts -> 36 killed, 0 survived, 0 timeout, 0 no coverage, 100% covered score (readability.ts 35, server.ts 1). Follow-up fix mutation on readability.ts:65-65 with the same test files -> line 65 mutants all killed (trim removal, upper-case and split pruning); report 36 killed, 0 survived, 0 timeout, 0 no coverage, 100% covered score.

Review, #355820, range cf24a37489ccbc52c04909c73b20efb64c0d9f6a..b407d381049a5d09aa644d43bc8bf0999ad14c3c: NEEDS CHANGES
- [P2] HTML responses can bypass article extraction, extensions/web-search/readability.ts:65-67: fixed in 70840e10bf502ff2e131f2bafd24333d9dc6cbb0 (trim the media type before classifying; add the spaced HTML content-type regression test)
- [P2] The task notes do not record a code review of the submitted tip, backlog/tasks/ult-192 - web_extract-rejects-plain-text-JSON-and-other-non-HTML-responses.md, Implementation Notes: fixed in this notes edit (records both review rounds)
Decisions: none

Review follow-up, #355820, range b407d381049a5d09aa644d43bc8bf0999ad14c3c..70840e10bf502ff2e131f2bafd24333d9dc6cbb0:
- [P2] HTML responses can bypass article extraction: fixed in 70840e10bf502ff2e131f2bafd24333d9dc6cbb0, verified by the new whitespace regression test and mutation run.
- [P2] The task notes do not record a code review of the submitted tip: fixed in this notes edit.
- New findings: none.
- Verdict: APPROVED; reviews cover cf24a37489ccbc52c04909c73b20efb64c0d9f6a..70840e10bf502ff2e131f2bafd24333d9dc6cbb0.
Decisions: none
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-23T11:41:49Z

---

Landing audit #356011 checked 70840e1: passed.
- Criterion 1: met. `content-types.test.ts` asserts the non-ASCII UTF-8 Python snippet equals the output for `text/plain; charset=utf-8` and `Text/Plain; Charset=UTF-8`. Commit `b407d3810` records the failing run at base `cf24a3748` and the passing run at the tip.
- Criterion 2: met. `content-types.test.ts` asserts the exact JSON body for `application/json; charset=utf-8`, `application/ld+json` and `application/json; type=text/html`. Commit `b407d3810` records the failing run at base and the passing run at the tip.
- Criterion 3: met. `content-types.test.ts` covers all nine listed types and asserts the exact body. Commit `b407d3810` records the failing run at base and the passing run at the tip.
- Criterion 4: met. Commit `b407d3810` records that the existing `text/html` and no-article tests in `tools.test.ts` and the new `application/xhtml+xml` extraction test passed at base `cf24a3748` and at the tip. Commit `70840e10b` adds the spaced `text/html` content-type regression test.
- Criterion 5: met. `content-types.test.ts` covers the four binary types, `application/x-protobuf` and a missing content type, and asserts `Page response has unsupported content type <type>: expected HTML or text`. Commit `b407d3810` records the failing run at base with the old message and the passing run at the tip.
- Criterion 6: met. The stalled `text/plain` test uses fake timers with a 20 ms timeout and expects `Page fetch timed out after 20 ms`. Commit `b407d3810` records the failing run at base and the passing run at the tip.
- Criterion 7: met. The 6 MB `text/plain` test expects `Page response exceeds the 5 MB limit (5242880 bytes)`. Commit `b407d3810` records the failing run at base and the passing run at the tip.
- Criterion 8: met. The 50,010-character `text/plain` test expects the 50,000-character output with `\n[Output truncated at 50000 characters]`. Commit `b407d3810` records the failing run at base and the passing run at the tip.
- Criterion 9: met. I read `extensions/web-search/README.md` Tools and Providers sections, the `web_extract` description in `server.ts` and the `extract` comment in `api.ts` at the tip. They state the HTML article Markdown output, the accepted text types as the decoded body unchanged with the limits, and the named error. The tool description and the comment qualify text output by provider support.
- Criterion 10: met. The task notes hold `Review, #355820, range cf24a37489ccbc52c04909c73b20efb64c0d9f6a..b407d381049a5d09aa644d43bc8bf0999ad14c3c` and `Review follow-up, #355820, range b407d381049a5d09aa644d43bc8bf0999ad14c3c..70840e10bf502ff2e131f2bafd24333d9dc6cbb0`. Together they cover the tip. Both P2 findings have results and the follow-up approves the range.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as cc44c6a222db60c7fb92ceae1a99e0d8d15a010c on ulti-agent-main (#24069), 3 commits.

The readability provider in `extensions/web-search/readability.ts` now classifies the response media type before it reads the body. HTML and XHTML responses keep Readability article extraction. Accepted text types return the decoded UTF-8 body unchanged under the existing 5 MB limit, 30 s deadline and 50,000-character truncation. Binary, unsupported and missing content types fail with `expected HTML or text`. The README, the `web_extract` tool description and the provider contract comment describe the new behavior. New fast tests in `content-types.test.ts` and `tools.test.ts` prove criteria 1 to 8, and the committed runs show they fail at the base revision and pass at the tip. The two review rounds cover the range to the tip and approve it. The landing and the push have not happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
