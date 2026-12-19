---
id: ULT-183
title: A URL in inline code looks like a file path in the file preview
status: To refine
assignee: []
created_date: '2026-12-19T23:23:55Z'
updated_date: '2026-12-19T23:29:55Z'
labels: []
dependencies: []
type: bug
ordinal: 220000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "we added a local file expansion extension, but it seems to be confusing urls with files?"

`isFilePath` in `extensions/files/path.ts` decides whether a code span in a message names a file. A code span is a file path when it has no space, contains `/`, and either starts with `/` or `~/`, or its last segment contains a `.`. `extensions/files/web.tsx` gives this check to the Markdown `inlineCode` renderer, so a matching code span gets the dotted underline and opens the file preview on a click. The check has no rule for a URL. These code spans currently count as file paths: `https://github.com/a/b.md`, `https://docs.example.com/guide.html`, `https://api.example.com/v1/items.json`, `example.com/a.html`. These do not: `https://example.com/a/b`, `http://localhost:4747/`.

A click on such a URL opens the preview dialog, which reads the text as a relative path, so it shows a missing file. Normal Markdown links and bare URLs are not code spans and do not reach this renderer.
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
Refinement in progress, #337449 — The user accepted the proposed scope with "ok" (question 1, message 3280). A code span whose start is a URL stays plain code: it starts with a URL scheme such as `https://` or its first part looks like a host name such as `example.com` in `example.com/a.html`. A file path span keeps the dotted underline and opens the preview as today. URL code spans do not open in the browser. The user accepted the trade-off that a relative path through a folder name with a dot, such as `a.b/c.ts`, stops looking clickable. The change stays in `extensions/files/` (the check, the README and the fast tests) and is a small change on one branch.

Refinement in progress, #337449 — Resolved the findings of the independent refinement review for Draft 1 (refinement-review, isolate none). Draft fixes: Criterion 2 adds `a.b/c.ts` (user decision 2) and `example.com:8080/a.html`; Criterion 1 adds `ftp://example.com/a.txt` to prove the rule covers schemes other than HTTPS; a new Criterion 4 names the existing fast test that clicks a path code span and asserts the preview reads that path; Approach no longer names the rule order or says the renderer is unchanged. Settled as draft choices, not user decisions: a host-like first part is two or more labels of letters, digits or hyphens joined by dots, with an optional numeric port, and a leading dot does not match, so `.github/workflows/ci.yml`, `./a/b.ts` and `../a/b.ts` stay clickable (added to Criterion 3). Documentation gap: none; `extensions/files/README.md` is in Files and Criterion 5 checks it.
<!-- SECTION:NOTES:END -->
