---
id: ULT-192
title: web_extract rejects plain-text, JSON and other non-HTML responses
status: To refine
assignee: []
created_date: '2026-12-23T10:37:06Z'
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
