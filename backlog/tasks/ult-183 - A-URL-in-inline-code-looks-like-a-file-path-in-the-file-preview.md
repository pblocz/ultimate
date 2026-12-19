---
id: ULT-183
title: A URL in inline code looks like a file path in the file preview
status: Done
assignee: []
created_date: '2026-12-19T23:23:55Z'
updated_date: '2026-12-19T23:45:41Z'
labels: []
milestone: m-6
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

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A URL code span with a scheme stays plain code and does not look clickable. Check: one fast render test in `extensions/files/`: `PathInlineCode` renders `https://github.com/a/b.md`, `https://docs.example.com/guide.html`, `https://api.example.com/v1/items.json` and `ftp://example.com/a.txt` as plain code spans, with no `data-file-path` and no dotted underline; this test fails before the change and passes after it.
- [x] #2 A URL-shaped code span with no scheme stays plain code and does not look clickable. Check: one fast render test in `extensions/files/`: `PathInlineCode` renders `example.com/a.html`, `example.com:8080/a.html` and `a.b/c.ts` as plain code spans, with no `data-file-path`; this test fails before the change and passes after it.
- [x] #3 A file path code span still looks clickable. Check: one fast render test in `extensions/files/` that passes before and after the change on the base revision: `PathInlineCode` renders `web/src/a.ts`, `/etc/hosts`, `~/notes`, `./a/b.ts`, `../a/b.ts` and `.github/workflows/ci.yml` as a button with its `data-file-path` attribute and the dotted underline.
- [x] #4 A click on a file path code span opens the preview for that path. Check: the fast test in `extensions/files/` that clicks the code span `/repo/src/a.ts` and asserts the preview asks to read `/repo/src/a.ts`; it passes before and after the change on the base revision.
- [x] #5 The extension README states the URL rule next to the path rule and says why a URL is not a file path. Check: the observation of `extensions/files/README.md`: the paragraph that states which code spans name a file includes the URL rule and its reason.
- [x] #6 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

An inline code span in a message that writes a URL looks like a file path. `extensions/files` gives it the dotted underline and opens the file preview on a click. The dialog reads the URL text as a relative path and shows `No file at <URL>`. For example, `https://github.com/a/b.md`, `https://docs.example.com/guide.html`, `https://api.example.com/v1/items.json` and `example.com/a.html` all count as file paths today. Spans such as `https://example.com/a/b` and `http://localhost:4747/` already stay plain.

**Why:** The user's words: "we added a local file expansion extension, but it seems to be confusing urls with files?" Success: a URL in inline code stays plain code, and a file path in inline code still opens the preview.

### Outcome

A code span that looks like a URL stays plain code, and a code span that names a file path keeps the dotted underline and opens the preview as today.

### Approach

The file path check in `extensions/files/` gains the URL rule next to the path rule: a code span that starts with a URL scheme, or whose first part is a host name, is not a file path. Such a span keeps its code as written. A file path span keeps the dotted underline and opens the preview as today. `extensions/files/README.md` states the URL rule next to the path rule.

### Scope

**Size:** small change.

**Non-goals:**
- Do not make URL code spans links that open in the browser. They stay plain code.
- Do not change which Markdown links and bare URLs are clickable, or make text that is not inline code clickable.
- Do not handle protocol-relative URLs such as `//example.com/a.js` or SCP-style addresses such as `git@github.com:a/b.git`.
- Do not change what the preview dialog reads or how it shows a file.

**Files:**
- `extensions/files/`: the path check, the extension README and its tests.

### Decisions

1. A code span whose start is a URL stays plain code: it starts with a URL scheme or its first part looks like a host name, as in `example.com/a.html`. URL code spans do not open in the browser. [user]
2. A relative path through a folder name with a dot, such as `a.b/c.ts`, stops looking clickable. [user]

### Choices I made

- A host-like first part has two or more labels of letters, digits or hyphens joined by dots, with an optional numeric port. A leading dot does not match, so `.github/workflows/ci.yml`, `./a/b.ts` and `../a/b.ts` stay clickable.
- The URL rule covers every scheme before `://`, not only `http` and `https`: a span with a scheme is never a relative path.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #337449 — The user accepted the proposed scope with "ok" (question 1, message 3280). A code span whose start is a URL stays plain code: it starts with a URL scheme such as `https://` or its first part looks like a host name such as `example.com` in `example.com/a.html`. A file path span keeps the dotted underline and opens the preview as today. URL code spans do not open in the browser. The user accepted the trade-off that a relative path through a folder name with a dot, such as `a.b/c.ts`, stops looking clickable. The change stays in `extensions/files/` (the check, the README and the fast tests) and is a small change on one branch.

Refinement in progress, #337449 — Resolved the findings of the independent refinement review for Draft 1 (refinement-review, isolate none). Draft fixes: Criterion 2 adds `a.b/c.ts` (user decision 2) and `example.com:8080/a.html`; Criterion 1 adds `ftp://example.com/a.txt` to prove the rule covers schemes other than HTTPS; a new Criterion 4 names the existing fast test that clicks a path code span and asserts the preview reads that path; Approach no longer names the rule order or says the renderer is unchanged. Settled as draft choices, not user decisions: a host-like first part is two or more labels of letters, digits or hyphens joined by dots, with an optional numeric port, and a leading dot does not match, so `.github/workflows/ci.yml`, `./a/b.ts` and `../a/b.ts` stay clickable (added to Criterion 3). Documentation gap: none; `extensions/files/README.md` is in Files and Criterion 5 checks it.

Draft 1 (unapproved), #337449

### Problem

An inline code span in a message that writes a URL looks like a file path. `extensions/files` gives it the dotted underline and opens the file preview on a click. The dialog reads the URL text as a relative path and shows `No file at <URL>`. For example, `https://github.com/a/b.md`, `https://docs.example.com/guide.html`, `https://api.example.com/v1/items.json` and `example.com/a.html` all count as file paths today. Spans such as `https://example.com/a/b` and `http://localhost:4747/` already stay plain.

**Why:** The user's words: "we added a local file expansion extension, but it seems to be confusing urls with files?" Success: a URL in inline code stays plain code, and a file path in inline code still opens the preview.

### Outcome

A code span that looks like a URL stays plain code, and a code span that names a file path keeps the dotted underline and opens the preview as today.

### Approach

The file path check in `extensions/files/` gains the URL rule next to the path rule: a code span that starts with a URL scheme, or whose first part is a host name, is not a file path. Such a span keeps its code as written. A file path span keeps the dotted underline and opens the preview as today. `extensions/files/README.md` states the URL rule next to the path rule.

### Scope

**Size:** small change.

**Non-goals:**
- Do not make URL code spans links that open in the browser. They stay plain code.
- Do not change which Markdown links and bare URLs are clickable, or make text that is not inline code clickable.
- Do not handle protocol-relative URLs such as `//example.com/a.js` or SCP-style addresses such as `git@github.com:a/b.git`.
- Do not change what the preview dialog reads or how it shows a file.

**Files:**
- `extensions/files/`: the path check, the extension README and its tests.

### Decisions

1. A code span whose start is a URL stays plain code: it starts with a URL scheme or its first part looks like a host name, as in `example.com/a.html`. URL code spans do not open in the browser. [user]
2. A relative path through a folder name with a dot, such as `a.b/c.ts`, stops looking clickable. [user]

### Choices I made

- A host-like first part has two or more labels of letters, digits or hyphens joined by dots, with an optional numeric port. A leading dot does not match, so `.github/workflows/ci.yml`, `./a/b.ts` and `../a/b.ts` stay clickable.
- The URL rule covers every scheme before `://`, not only `http` and `https`: a span with a scheme is never a relative path.

### Acceptance criteria

1. A URL code span with a scheme stays plain code and does not look clickable. Check: one fast render test in `extensions/files/`: `PathInlineCode` renders `https://github.com/a/b.md`, `https://docs.example.com/guide.html`, `https://api.example.com/v1/items.json` and `ftp://example.com/a.txt` as plain code spans, with no `data-file-path` and no dotted underline; this test fails before the change and passes after it.
2. A URL-shaped code span with no scheme stays plain code and does not look clickable. Check: one fast render test in `extensions/files/`: `PathInlineCode` renders `example.com/a.html`, `example.com:8080/a.html` and `a.b/c.ts` as plain code spans, with no `data-file-path`; this test fails before the change and passes after it.
3. A file path code span still looks clickable. Check: one fast render test in `extensions/files/` that passes before and after the change on the base revision: `PathInlineCode` renders `web/src/a.ts`, `/etc/hosts`, `~/notes`, `./a/b.ts`, `../a/b.ts` and `.github/workflows/ci.yml` as a button with its `data-file-path` attribute and the dotted underline.
4. A click on a file path code span opens the preview for that path. Check: the fast test in `extensions/files/` that clicks the code span `/repo/src/a.ts` and asserts the preview asks to read `/repo/src/a.ts`; it passes before and after the change on the base revision.
5. The extension README states the URL rule next to the path rule and says why a URL is not a file path. Check: the observation of `extensions/files/README.md`: the paragraph that states which code spans name a file includes the URL rule and its reason.
6. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review

Independent review by `refinement-review` with `isolate: none`.

1. Criterion 2 did not test the dotted-folder trade-off (minor). Fixed: Criterion 2 now includes `a.b/c.ts`.
2. Criterion 1 tested only HTTPS (minor). Fixed: Criterion 1 now includes `ftp://example.com/a.txt`.
3. Criterion 3 did not check that a click opens the preview (minor). Fixed: new Criterion 4 checks that a click on `/repo/src/a.ts` opens the preview, with the existing fast test.
4. The boundary of a host-like first part was undefined (the user). Settled as a draft choice: two or more labels of letters, digits or hyphens joined by dots, with an optional numeric port, and a leading dot does not match. Criterion 2 checks `example.com:8080/a.html`; Criterion 3 checks `.github/workflows/ci.yml`, `./a/b.ts` and `../a/b.ts`.
5. Approach named the internal rule order and said the renderer is unchanged (too much). Fixed: both removed from Approach.

Post-landing checks: none. Documentation gap: none; `extensions/files/README.md` is in Files and Criterion 5 checks it. No new design pattern: the existing inline code renderer and path check stay in `extensions/files`, and no dependency between modules changes.

The user answered the scope question "ok" (message 3280), which accepts the proposal, including that a relative path through a folder name with a dot such as `a.b/c.ts` stops looking clickable.

Approved by the user on 2026-12-19 in #337449. Approved draft: Draft 1 (unapproved), #337449. The approved plan and criteria are the task fields, not the draft notes. Rejected approaches: none; the task proposed one approach. Refinement review outcome for Draft 1: (1) Criterion 2 did not test the dotted-folder trade-off — Fixed: Criterion 2 includes `a.b/c.ts`. (2) Criterion 1 tested only HTTPS — Fixed: Criterion 1 includes `ftp://example.com/a.txt`. (3) Criterion 3 did not check that a click opens the preview — Fixed: new Criterion 4 checks the click on `/repo/src/a.ts` with the existing fast test. (4) Host-like boundary was undefined — settled as a draft choice: labels of letters, digits or hyphens joined by dots, with an optional numeric port, and a leading dot does not match; Criterion 2 checks `example.com:8080/a.html`, Criterion 3 checks `.github/workflows/ci.yml`, `./a/b.ts` and `../a/b.ts`. (5) Approach named the internal rule order and said the renderer is unchanged — Fixed: both removed. Post-landing checks: none. Documentation gap: none; `extensions/files/README.md` is in Files and Criterion 5 checks it. Milestone approved: m-6 Conversation improvements. Follow-up tasks: none.

Implementation, #337856, tip b6f72dc285035c460fd56f265111b482af785ed8

Acceptance evidence:
1. Fail before: `pnpm test extensions/files/` on the working tree with the new tests and the old `extensions/files/path.ts` failed `leaves a URL code span with a scheme as plain code` in `extensions/files/test/web/path.test.ts`: `renderCode('https://github.com/a/b.md')` contained `data-file-path`. Pass after: the same test passes at tip b6f72dc285035c460fd56f265111b482af785ed8 (`pnpm test extensions/files/`, 23 tests in 3 files). It asserts each of `https://github.com/a/b.md`, `https://docs.example.com/guide.html`, `https://api.example.com/v1/items.json` and `ftp://example.com/a.txt` renders `<code>...</code>` with no `data-file-path` and no `decoration-dotted`.
2. Fail before: the same pre-change run failed `leaves a host-shaped code span with no scheme as plain code`: `renderCode('example.com/a.html')` contained `data-file-path`. Pass after: the same test passes at tip `b6f72dc285035c460fd56f265111b482af785ed8`. It asserts `example.com/a.html`, `example.com:8080/a.html` and `a.b/c.ts` render `<code>...</code>` with no `data-file-path`.
3. Pass before and after: `keeps making a file path code span a clickable path` in `extensions/files/test/web/path.test.ts` passed in the pre-change run (new test, old `path.ts`) and at tip b6f72dc285035c460fd56f265111b482af785ed8. It asserts each of `web/src/a.ts`, `/etc/hosts`, `~/notes`, `./a/b.ts`, `../a/b.ts` and `.github/workflows/ci.yml` renders a `<button>` with its `data-file-path` attribute, `decoration-dotted` and the code.
4. Pass before and after: `opens the preview of the path a code span names, and leaves an unrelated span its code` in `extensions/files/test/web/preview-control.test.ts` passed in the pre-change run and at tip b6f72dc285035c460fd56f265111b482af785ed8. It clicks the control for `/repo/src/a.ts` and asserts the preview asks the read for `{ path: '/repo/src/a.ts' }`.
5. Observed `extensions/files/README.md` at tip b6f72dc285035c460fd56f265111b482af785ed8: the bullet "A code span names a file" states the URL rule next to the path rule ("A span that starts with a URL is not a file: it starts with a scheme before `://`, or its first part is a host name, as in `example.com/a.html`") and its reason ("A URL stays plain code because the preview reads the span as a path, so it cannot open a URL.").
6. Review, #338026, range 573bdf7e83f544e9182b16419d63ac0e5c90273f..b6f72dc285035c460fd56f265111b482af785ed8: APPROVED
- [P3] The commit message calls the new file-path render test an unchanged base test; in fact `keeps making a file path code span a clickable path` is new in this commit, though it passed with the old `path.ts` in the working tree before the change. extensions/files/test/web/path.test.ts:89: no change in the tip: the description is corrected here, and the reviewed tip is kept. The recorded pre-change run covers the new test against the old source.
Decisions: none

Drift from the approved plan: none.
Checks: `pnpm test extensions/files/` (23 tests) and `pnpm check` passed. Mutation run killed 6, survived 0, no coverage 0; 14 ignored static mutants on lines 2 and 5 (regex constants) are covered by acceptance criteria 1 and 2 tests.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T23:37:38Z

---

Landing audit #338120 checked b6f72dc: passed.
- Criterion 1: met. Commit b6f72dc and the task notes record that `leaves a URL code span with a scheme as plain code` failed before the change and passes at the tip. The test asserts plain code with no `data-file-path` and no `decoration-dotted` for all four URLs.
- Criterion 2: met. Commit b6f72dc and the task notes record that `leaves a host-shaped code span with no scheme as plain code` failed before the change and passes at the tip. The test asserts plain code with no `data-file-path` for `example.com/a.html`, `example.com:8080/a.html` and `a.b/c.ts`.
- Criterion 3: met. The test `keeps making a file path code span a clickable path` asserts a button, `data-file-path` and `decoration-dotted` for all six spans. The recorded pre-change run passed it with the old `path.ts`, and it passes at the tip.
- Criterion 4: met. The preview-control test is unchanged by the commit. The recorded pre-change and post-change runs passed it, and it asserts the preview asks to read `/repo/src/a.ts`.
- Criterion 5: met. The diff of `extensions/files/README.md` adds the URL rule and the reason in the bullet `A code span names a file`.
- Criterion 6: met. The task notes hold `Review, #338026, range 573bdf7e..b6f72dc2: APPROVED`. The range ends at the submitted tip, and the only finding is P3.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 0a40ef91330408556448187aed0dd14ae873d291 on ulti-agent-main (#24069), 2 commits.

The change adds the URL rule to `isFilePath` in `extensions/files/path.ts` and documents it in `extensions/files/README.md`. Fast render tests cover URL code spans with and without a scheme, file path code spans, and a click on a path code span. The recorded runs prove the new URL tests failed before the change and pass after it. The recorded code review is APPROVED for the submitted tip with one P3 finding.
<!-- SECTION:FINAL_SUMMARY:END -->
