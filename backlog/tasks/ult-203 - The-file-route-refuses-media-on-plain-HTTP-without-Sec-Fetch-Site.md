---
id: ULT-203
title: The file route refuses media on plain HTTP without Sec-Fetch-Site
status: To implement
assignee: []
created_date: '2026-12-26T20:08:40Z'
updated_date: '2026-12-26T20:42:07Z'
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 On a plain-HTTP non-loopback origin, a file request without `Sec-Fetch-Site` and with a same-origin `Referer` answers 200 with the file bytes. Check: one fast test in `extensions/web/test/` calls `serveFile` with `Host: ultimate.example:4747`, no `Sec-Fetch-Site` header and `Referer: http://ultimate.example:4747/chat/1` (the shared `get` helper always sends `Sec-Fetch-Site: same-origin`, so the test omits it); it asserts 200 and the bytes, and fails before the change with 403.
- [ ] #2 On that origin, a file request without `Sec-Fetch-Site` and with a same-origin `Origin` answers 200 with the file bytes. Check: one fast test in `extensions/web/test/` calls `serveFile` with `Host: ultimate.example:4747`, no `Sec-Fetch-Site` header and `Origin: http://ultimate.example:4747`; it asserts 200 and the bytes, and fails before the change with 403.
- [ ] #3 A request without `Sec-Fetch-Site` whose origin evidence does not match the request's origin answers 403: a foreign `Origin`, `Origin: null`, a malformed or repeated `Origin`, a foreign `Referer`, a `Referer` on another port or scheme, a lookalike host (`http://ultimate.example.evil:4747/`, `http://evil-ultimate.example:4747/`, `http://ultimate.example:4747.evil.test/`), no `Host`, or neither header. Check: one fast test in `extensions/web/test/` calls `serveFile` with each header set and asserts 403 with an empty body; it passes before and after the change.
- [ ] #4 A present `Sec-Fetch-Site` decides the request by today's rule: `same-origin` and `none` answer 200, `cross-site` and `same-site` answer 403, also when a same-origin `Origin` or `Referer` is present. Check: one fast test in `extensions/web/test/` calls `serveFile` with `cross-site` and `same-site` and a same-origin `Origin` and `Referer` and asserts 403; the existing test of the `Sec-Fetch-Site` values passes unchanged; both pass before and after the change.
- [ ] #5 On a loopback target, a request without `Sec-Fetch-Site` still answers 403 even when it has a same-origin `Origin` or `Referer`. Check: one fast test in `extensions/web/test/` calls `serveFile` with each loopback `Host` (`127.0.0.1:4747`, `localhost:4747`, `[::1]:4747`, `ultimate.localhost:4747`) and a same-origin `Referer`, and with a same-origin `Origin`, and asserts 403; it passes before and after the change.
- [ ] #6 The **File route** section of `extensions/web/README.md` describes the check: `Sec-Fetch-Site` `same-origin` or `none`; without it on a plain-HTTP non-loopback origin, a same-origin `Origin` or else `Referer`; 403 otherwise; and the reason that Fetch Metadata headers go only to potentially trustworthy origins. Check: read that section and confirm it names each value, the fallback and the reason.
- [ ] #7 The file-route paragraphs of `docs/extensions/actions.md` and `docs/extensions/channel-host.md` point to the **File route** section of `extensions/web/README.md` for the browser check, instead of claiming the same browser check as extension actions. Check: read both paragraphs and confirm each links to that section and no longer claims the same browser check as extension actions.
- [ ] #8 The **Action** rule for file bytes in `docs/architecture/patterns.md` states the browser check: `Sec-Fetch-Site` `same-origin` or `none`, and on a plain-HTTP non-loopback origin a same-origin `Origin` or `Referer`, with the reason and a link to the **File route** section of `extensions/web/README.md`. Check: read the file-bytes bullet in the **Action** pattern and confirm it states the rule, its reason and the link.
- [ ] #9 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

On a plain-HTTP origin whose host is not loopback (this installation's `http://ultimate.angler-pinecone.ts.net:4747`), browsers send no Fetch Metadata headers (`Sec-Fetch-*`), because the origin is not potentially trustworthy. `serveFile` in `extensions/web/file-route.ts` requires `Sec-Fetch-Site: same-origin` or `none`, so every `/api/files/<handle>` request for an image, video, download or new tab answers 403. The UI then shows "File no longer available" although the files exist. Other pages and routes work because they do not require the missing header.

**Why:** the user's bug report: this is our implementation fault. Success: files load on the plain-HTTP origin as they do locally and over HTTPS, while cross-origin requests stay refused.

### Outcome

On a plain-HTTP non-loopback origin, the file route admits a request from the app's own page using its same-origin `Origin` or `Referer` in place of the missing `Sec-Fetch-Site`; cross-origin requests and requests without origin evidence still answer 403, and loopback and HTTPS behavior stays as today.

### Approach

`serveFile` has one browser check, taken before the method and handle checks; today it reads only `Sec-Fetch-Site`. The listener is plain HTTP and the request's `Host` header names the origin the browser used. Fetch Metadata headers go only to potentially trustworthy origins (HTTPS and loopback hosts), so the fallback belongs on the plain-HTTP, non-loopback origin.

```mermaid
flowchart TD
  req["GET/HEAD /api/files/:handle"] --> site{"Sec-Fetch-Site present?"}
  site -- "same-origin or none" --> allow["serve the file"]
  site -- "same-site or cross-site" --> deny["403"]
  site -- "absent" --> loop{"loopback target?"}
  loop -- "yes" --> deny
  loop -- "no: plain HTTP" --> origin{"Origin present?"}
  origin -- "matches request origin" --> allow
  origin -- "other or null" --> deny
  origin -- "absent" --> referer{"Referer origin matches?"}
  referer -- "yes" --> allow
  referer -- "no or absent" --> deny
```

- A present `Sec-Fetch-Site` keeps today's rule: `same-origin` and `none` pass, `same-site` and `cross-site` fail.
- On a loopback target, a missing `Sec-Fetch-Site` stays a 403: a trustworthy origin sends the header.
- On a plain-HTTP non-loopback target, a missing `Sec-Fetch-Site` falls back to standard origin verification, as the OWASP CSRF Prevention Cheat Sheet requires for a Fetch Metadata implementation: the `Origin` header must equal the request's origin; when `Origin` is absent, the `Referer` header must have that origin. A foreign, malformed or `null` `Origin`, a foreign `Referer`, and a request with neither answer 403. Compare origins as URL origins, so default ports and letter case follow the URL standard; a missing, malformed or repeated value refuses.
- An HTTPS page reaches this listener through a TLS proxy and its browser sends `Sec-Fetch-Site`; a request without the header cannot match an HTTPS `Referer` against the plain `http://<Host>` origin and stays refused.

This reuses the single decision in `serveFile`; it adds no route, setting, helper module or dependency. `admit` (`server/request-security.ts`) and the action endpoint already admit the plain-HTTP origin through `remoteAccess.origins` and do not change. `extensions/web/README.md`, `docs/extensions/actions.md`, `docs/extensions/channel-host.md` and `docs/architecture/patterns.md` state the rule and its reason.

### Scope

**Size:** small change. One extension module, `extensions/web`, and three documentation paragraphs.

**Non-goals:**
- Do not change `admit` in `server/request-security.ts`, the action endpoint's browser check in `extensions/web/routes.ts`, or the `remoteAccess` rules. They already admit the plain-HTTP origin.
- Do not admit a request that has neither `Origin` nor `Referer` on a plain-HTTP origin, such as a bookmark or a typed URL; a foreign page can suppress `Referer`.
- Do not relax the `Sec-Fetch-Site` rule for loopback or HTTPS requests.
- Do not change Range, validators, disposition, the safe headers, handle lookup, the deny list or the file URL helpers of the route.
- Do not change any UI component or the file links' `rel` attribute; the existing "File no longer available" message disappears once the route answers.

**Files:**
- `extensions/web/`: the browser check in `file-route.ts`, its README and its fast tests.
- `docs/extensions/actions.md`, `docs/extensions/channel-host.md`: the file-route paragraphs point to the File route section of the web README for the browser check.
- `docs/architecture/patterns.md`: the browser-check rule and its reason in the Action pattern's file-bytes bullet.

**Related tasks:**
- ULT-193.1 Add the core file registry and the file route: it added the route and the browser check this task amends.
- ULT-202 Add the open-in-new-tab link to an image media tile: its link opens the handle URL from the app's page, one of the requests the check refused on plain HTTP.

### Choices I made

- The fallback applies only to a plain-HTTP, non-loopback target. The request asks for origins that do not receive `Sec-Fetch-*` and to preserve local and HTTPS behavior; browsers on loopback and HTTPS send the header, so a missing header there stays a 403.
- A loopback target is a `Host` whose host name is `127.0.0.1`, `localhost`, `[::1]` or a `*.localhost` name, as `server/request-security.ts` uses for loopback authority. The route compares the host name only, because `serveFile` has no port.
- `Origin` decides when present and `Referer` is checked only when `Origin` is absent. OWASP names `Origin` as the primary source and `Referer` as its fallback. Real image, video and link requests send `Referer` and no `Origin`, so the `Referer` branch carries the fix.
- `Sec-Fetch-Site: none` stays admitted, as today. It marks a user-driven top-level navigation on a trustworthy origin, which OWASP permits.
- A request with neither `Origin` nor `Referer`, or with `Origin: null`, is refused. OWASP treats missing headers and `null` as no evidence of a same-origin request, and a foreign page can hide `Referer` with `referrerpolicy="no-referrer"`.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #382018: Independent refinement-review findings resolved in Draft 1. Evidence gaps (minor): criterion 3 now gives the three lookalike host values, a malformed value, a repeated Origin, a request with no Host and neither header; criterion 5 covers the loopback hosts 127.0.0.1, localhost, [::1] and ultimate.localhost; criteria 1 and 2 state that the shared get helper adds Sec-Fetch-Site: same-origin, so the new tests omit it; criterion 7 requires the doc paragraphs to link to the web README. Gaps (minor): loopback is decided from the Host host name (127.0.0.1, localhost, [::1], *.localhost); a missing, malformed or repeated Host, Origin or Referer answers 403, and origins compare as URL origins. Documentation gaps: docs/extensions/actions.md and docs/extensions/channel-host.md are in the Files list and criterion 7 points their file-route paragraphs to the web README; the lasting browser-check rule goes in the file-bytes bullet of the Action pattern in docs/architecture/patterns.md, in the Files list and criterion 8. No finding asked for a change of scope. Kept: the Origin branch and the file links' rel="noopener" (no noreferrer).

Draft 1 (unapproved), #382018

### Problem

On a plain-HTTP origin whose host is not loopback (this installation's `http://ultimate.angler-pinecone.ts.net:4747`), browsers send no Fetch Metadata headers (`Sec-Fetch-*`), because the origin is not potentially trustworthy. `serveFile` in `extensions/web/file-route.ts` requires `Sec-Fetch-Site: same-origin` or `none`, so every `/api/files/<handle>` request for an image, video, download or new tab answers 403. The UI then shows "File no longer available" although the files exist. Other pages and routes work because they do not require the missing header.

**Why:** the user's bug report: this is our implementation fault. Success: files load on the plain-HTTP origin as they do locally and over HTTPS, while cross-origin requests stay refused.

### Outcome

On a plain-HTTP non-loopback origin, the file route admits a request from the app's own page using its same-origin `Origin` or `Referer` in place of the missing `Sec-Fetch-Site`; cross-origin requests and requests without origin evidence still answer 403, and loopback and HTTPS behavior stays as today.

### Approach

`serveFile` has one browser check, taken before the method and handle checks; today it reads only `Sec-Fetch-Site`. The listener is plain HTTP and the request's `Host` header names the origin the browser used. Fetch Metadata headers go only to potentially trustworthy origins (HTTPS and loopback hosts), so the fallback belongs on the plain-HTTP, non-loopback origin.

```mermaid
flowchart TD
  req["GET/HEAD /api/files/:handle"] --> site{"Sec-Fetch-Site present?"}
  site -- "same-origin or none" --> allow["serve the file"]
  site -- "same-site or cross-site" --> deny["403"]
  site -- "absent" --> loop{"loopback target?"}
  loop -- "yes" --> deny
  loop -- "no: plain HTTP" --> origin{"Origin present?"}
  origin -- "matches request origin" --> allow
  origin -- "other or null" --> deny
  origin -- "absent" --> referer{"Referer origin matches?"}
  referer -- "yes" --> allow
  referer -- "no or absent" --> deny
```

- A present `Sec-Fetch-Site` keeps today's rule: `same-origin` and `none` pass, `same-site` and `cross-site` fail.
- On a loopback target, a missing `Sec-Fetch-Site` stays a 403: a trustworthy origin sends the header.
- On a plain-HTTP non-loopback target, a missing `Sec-Fetch-Site` falls back to standard origin verification, as the OWASP CSRF Prevention Cheat Sheet requires for a Fetch Metadata implementation: the `Origin` header must equal the request's origin; when `Origin` is absent, the `Referer` header must have that origin. A foreign, malformed or `null` `Origin`, a foreign `Referer`, and a request with neither answer 403. Compare origins as URL origins, so default ports and letter case follow the URL standard; a missing, malformed or repeated value refuses.
- An HTTPS page reaches this listener through a TLS proxy and its browser sends `Sec-Fetch-Site`; a request without the header cannot match an HTTPS `Referer` against the plain `http://<Host>` origin and stays refused.

This reuses the single decision in `serveFile`; it adds no route, setting, helper module or dependency. `admit` (`server/request-security.ts`) and the action endpoint already admit the plain-HTTP origin through `remoteAccess.origins` and do not change. `extensions/web/README.md`, `docs/extensions/actions.md`, `docs/extensions/channel-host.md` and `docs/architecture/patterns.md` state the rule and its reason.

### Scope

**Size:** small change. One extension module, `extensions/web`, and three documentation paragraphs.

**Non-goals:**
- Do not change `admit` in `server/request-security.ts`, the action endpoint's browser check in `extensions/web/routes.ts`, or the `remoteAccess` rules. They already admit the plain-HTTP origin.
- Do not admit a request that has neither `Origin` nor `Referer` on a plain-HTTP origin, such as a bookmark or a typed URL; a foreign page can suppress `Referer`.
- Do not relax the `Sec-Fetch-Site` rule for loopback or HTTPS requests.
- Do not change Range, validators, disposition, the safe headers, handle lookup, the deny list or the file URL helpers of the route.
- Do not change any UI component or the file links' `rel` attribute; the existing "File no longer available" message disappears once the route answers.

**Files:**
- `extensions/web/`: the browser check in `file-route.ts`, its README and its fast tests.
- `docs/extensions/actions.md`, `docs/extensions/channel-host.md`: the file-route paragraphs point to the File route section of the web README for the browser check.
- `docs/architecture/patterns.md`: the browser-check rule and its reason in the Action pattern's file-bytes bullet.

**Related tasks:**
- ULT-193.1 Add the core file registry and the file route: it added the route and the browser check this task amends.
- ULT-202 Add the open-in-new-tab link to an image media tile: its link opens the handle URL from the app's page, one of the requests the check refused on plain HTTP.

### Choices I made

- The fallback applies only to a plain-HTTP, non-loopback target. The request asks for origins that do not receive `Sec-Fetch-*` and to preserve local and HTTPS behavior; browsers on loopback and HTTPS send the header, so a missing header there stays a 403.
- A loopback target is a `Host` whose host name is `127.0.0.1`, `localhost`, `[::1]` or a `*.localhost` name, as `server/request-security.ts` uses for loopback authority. The route compares the host name only, because `serveFile` has no port.
- `Origin` decides when present and `Referer` is checked only when `Origin` is absent. OWASP names `Origin` as the primary source and `Referer` as its fallback. Real image, video and link requests send `Referer` and no `Origin`, so the `Referer` branch carries the fix.
- `Sec-Fetch-Site: none` stays admitted, as today. It marks a user-driven top-level navigation on a trustworthy origin, which OWASP permits.
- A request with neither `Origin` nor `Referer`, or with `Origin: null`, is refused. OWASP treats missing headers and `null` as no evidence of a same-origin request, and a foreign page can hide `Referer` with `referrerpolicy="no-referrer"`.

### Acceptance criteria

1. On a plain-HTTP non-loopback origin, a file request without `Sec-Fetch-Site` and with a same-origin `Referer` answers 200 with the file bytes. Check: one fast test in `extensions/web/test/` calls `serveFile` with `Host: ultimate.example:4747`, no `Sec-Fetch-Site` header and `Referer: http://ultimate.example:4747/chat/1` (the shared `get` helper always sends `Sec-Fetch-Site: same-origin`, so the test omits it); it asserts 200 and the bytes, and fails before the change with 403.
2. On that origin, a file request without `Sec-Fetch-Site` and with a same-origin `Origin` answers 200 with the file bytes. Check: one fast test in `extensions/web/test/` calls `serveFile` with `Host: ultimate.example:4747`, no `Sec-Fetch-Site` header and `Origin: http://ultimate.example:4747`; it asserts 200 and the bytes, and fails before the change with 403.
3. A request without `Sec-Fetch-Site` whose origin evidence does not match the request's origin answers 403: a foreign `Origin`, `Origin: null`, a malformed or repeated `Origin`, a foreign `Referer`, a `Referer` on another port or scheme, a lookalike host (`http://ultimate.example.evil:4747/`, `http://evil-ultimate.example:4747/`, `http://ultimate.example:4747.evil.test/`), no `Host`, or neither header. Check: one fast test in `extensions/web/test/` calls `serveFile` with each header set and asserts 403 with an empty body; it passes before and after the change.
4. A present `Sec-Fetch-Site` decides the request by today's rule: `same-origin` and `none` answer 200, `cross-site` and `same-site` answer 403, also when a same-origin `Origin` or `Referer` is present. Check: one fast test in `extensions/web/test/` calls `serveFile` with `cross-site` and `same-site` and a same-origin `Origin` and `Referer` and asserts 403; the existing test of the `Sec-Fetch-Site` values passes unchanged; both pass before and after the change.
5. On a loopback target, a request without `Sec-Fetch-Site` still answers 403 even when it has a same-origin `Origin` or `Referer`. Check: one fast test in `extensions/web/test/` calls `serveFile` with each loopback `Host` (`127.0.0.1:4747`, `localhost:4747`, `[::1]:4747`, `ultimate.localhost:4747`) and a same-origin `Referer`, and with a same-origin `Origin`, and asserts 403; it passes before and after the change.
6. The **File route** section of `extensions/web/README.md` describes the check: `Sec-Fetch-Site` `same-origin` or `none`; without it on a plain-HTTP non-loopback origin, a same-origin `Origin` or else `Referer`; 403 otherwise; and the reason that Fetch Metadata headers go only to potentially trustworthy origins. Check: read that section and confirm it names each value, the fallback and the reason.
7. The file-route paragraphs of `docs/extensions/actions.md` and `docs/extensions/channel-host.md` point to the **File route** section of `extensions/web/README.md` for the browser check, instead of claiming the same browser check as extension actions. Check: read both paragraphs and confirm each links to that section and no longer claims the same browser check as extension actions.
8. The **Action** rule for file bytes in `docs/architecture/patterns.md` states the browser check: `Sec-Fetch-Site` `same-origin` or `none`, and on a plain-HTTP non-loopback origin a same-origin `Origin` or `Referer`, with the reason and a link to the **File route** section of `extensions/web/README.md`. Check: read the file-bytes bullet in the **Action** pattern and confirm it states the rule, its reason and the link.
9. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

One round of the independent `refinement-review` agent on this draft. It found four minor evidence gaps, three minor gaps, no "too much" finding, and two documentation gaps. Every finding has a result.

- Evidence gap (minor), criterion 3: the lookalike host case named no value. Fixed: criterion 3 lists `http://ultimate.example.evil:4747/`, `http://evil-ultimate.example:4747/` and `http://ultimate.example:4747.evil.test/`, and also a malformed or repeated `Origin` and a request with no `Host`.
- Evidence gap (minor), criterion 5: only `127.0.0.1` was covered. Fixed: criterion 5 now covers `127.0.0.1`, `localhost`, `[::1]` and `ultimate.localhost`.
- Evidence gap (minor), criteria 1 and 2: the shared `get` helper always adds `Sec-Fetch-Site: same-origin`. Fixed: criteria 1 and 2 now state that the test calls `serveFile` without the header.
- Evidence gap (minor), criterion 7: "states the fallback, or links" accepted two results. Fixed: criterion 7 now requires the link to the web README's File route section.
- Gap (minor): how `serveFile` decides loopback without a port. Fixed: Choices I made names the host-name list (`127.0.0.1`, `localhost`, `[::1]`, `*.localhost`) and compares the host name only.
- Gap (minor): missing, malformed or repeated `Host`, `Origin` or `Referer`. Fixed: the Approach states refusal and URL-origin comparison, and criterion 3 covers those header sets.
- Gap (minor): whether the `Origin` branch stays and whether links keep `Referer`. Resolved: keep `Origin`, because OWASP names it first and image, video and link requests send only `Referer`; the file links keep `rel="noopener"` and the app sets no `Referrer-Policy`.
- Documentation gap: `docs/extensions/channel-host.md` says the file route uses "the same admission and browser check". Fixed: added to the Files list and criterion 7, together with `docs/extensions/actions.md`.
- Documentation gap: the lasting browser-check rule had no design document. Fixed: the file-bytes bullet of the Action pattern in `docs/architecture/patterns.md` states the rule and its reason with a link to the web README; added to the Files list and criterion 8.

Documentation check: the lasting decision is the browser-check fallback rule (Fetch Metadata reaches only potentially trustworthy origins; fall back to `Origin`, then `Referer`, and refuse any request without a same-origin match). Only the implementation makes it true, so it belongs in `docs/architecture/patterns.md` and `extensions/web/README.md`, both in the Files list and checked by criteria 6 and 8. The change makes false the file-route paragraphs of `docs/extensions/actions.md` and `docs/extensions/channel-host.md`; both are in the Files list and checked by criterion 7. No document can be made true before the implementation.

Approved by the user on 2026-12-26 in #382018. The approved draft is Draft 1 (unapproved), #382018. The approved plan and criteria are the task fields, not the draft notes. The user chose Approve and request implementation.

Rejected approaches: none.

Refinement review outcome for Draft 1 (independent refinement-review, #382018): four minor evidence gaps fixed in criteria 1, 2, 3, 5 and 7; three minor gaps settled in the Approach and Choices (the loopback host list, refusing missing/malformed/repeated Host/Origin/Referer, and keeping the Origin branch with the file links' rel="noopener"); two documentation gaps fixed by adding docs/extensions/actions.md, docs/extensions/channel-host.md and docs/architecture/patterns.md with criteria 7 and 8. No finding asked for a change of scope. Documentation check: the browser-check rule goes in docs/architecture/patterns.md and extensions/web/README.md, checked by criteria 6 and 8; the false file-route claims in docs/extensions/actions.md and docs/extensions/channel-host.md are checked by criterion 7. No milestone or dependency changed.
<!-- SECTION:NOTES:END -->
