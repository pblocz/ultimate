---
id: ULT-192
title: web_extract rejects plain-text, JSON and other non-HTML responses
status: To refine
assignee: []
created_date: '2026-12-23T10:37:06Z'
updated_date: '2026-12-23T11:25:34Z'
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
<!-- SECTION:NOTES:END -->
