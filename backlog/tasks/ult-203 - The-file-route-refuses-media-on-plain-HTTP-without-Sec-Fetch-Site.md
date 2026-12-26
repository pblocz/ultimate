---
id: ULT-203
title: The file route refuses media on plain HTTP without Sec-Fetch-Site
status: To refine
assignee: []
created_date: '2026-12-26T20:08:40Z'
labels:
  - files
  - web
milestone: m-6
dependencies: []
type: bug
ordinal: 246000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
On a plain-HTTP origin (`http://ultimate.angler-pinecone.ts.net:4747`), Firefox and Chromium send no `Sec-Fetch-*` headers because the origin is not a potentially trustworthy URL. `serveFile` in `extensions/web/file-route.ts` requires `Sec-Fetch-Site: same-origin` or `none`, so every `/api/files/<handle>` image or video request answers 403 and the UI says "File no longer available" although the files exist. Other pages and routes work because they do not require the missing header.

This is our implementation fault. The W3C Fetch Metadata spec says user agents append Fetch Metadata headers only to potentially trustworthy URLs. The W3C Secure Contexts spec excludes plain HTTP on non-loopback hosts. MDN states the same. The OWASP CSRF Prevention Cheat Sheet says a fallback to standard Origin/Referer verification is mandatory for any Fetch Metadata implementation, and gives the fail-safe and fail-open options.

Amend the file-route browser check to follow the accepted best practice for origins that do not receive `Sec-Fetch-*`, while keeping cross-origin requests refused and preserving the existing local and HTTPS behavior. Keep the documentation and tests with the change.

Sources:
- https://w3c.github.io/webappsec-fetch-metadata/#fetch-integration
- https://w3c.github.io/webappsec-secure-contexts/#is-origin-trustworthy
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Site
- https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Fetch_metadata
- https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#fetch-metadata-headers
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
