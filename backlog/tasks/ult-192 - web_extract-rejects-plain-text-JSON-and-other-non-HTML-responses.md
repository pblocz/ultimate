---
id: ULT-192
title: web_extract rejects plain-text, JSON and other non-HTML responses
status: To refine
assignee: []
created_date: '2026-12-23T10:37:06Z'
updated_date: '2026-12-23T11:27:13Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
