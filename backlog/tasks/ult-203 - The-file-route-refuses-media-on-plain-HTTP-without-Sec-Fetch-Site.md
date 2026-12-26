---
id: ULT-203
title: The file route refuses media on plain HTTP without Sec-Fetch-Site
status: To refine
assignee: []
created_date: '2026-12-26T20:08:40Z'
updated_date: '2026-12-26T20:19:12Z'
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #382018: Independent refinement-review findings resolved in Draft 1. Evidence gaps (minor): criterion 3 now gives the three lookalike host values, a malformed value, a repeated Origin, a request with no Host and neither header; criterion 5 covers the loopback hosts 127.0.0.1, localhost, [::1] and ultimate.localhost; criteria 1 and 2 state that the shared get helper adds Sec-Fetch-Site: same-origin, so the new tests omit it; criterion 7 requires the doc paragraphs to link to the web README. Gaps (minor): loopback is decided from the Host host name (127.0.0.1, localhost, [::1], *.localhost); a missing, malformed or repeated Host, Origin or Referer answers 403, and origins compare as URL origins. Documentation gaps: docs/extensions/actions.md and docs/extensions/channel-host.md are in the Files list and criterion 7 points their file-route paragraphs to the web README; the lasting browser-check rule goes in the file-bytes bullet of the Action pattern in docs/architecture/patterns.md, in the Files list and criterion 8. No finding asked for a change of scope. Kept: the Origin branch and the file links' rel="noopener" (no noreferrer).
<!-- SECTION:NOTES:END -->
