---
id: ULT-120
title: Investigate and add the app icon feature from upstream
status: Done
assignee: []
created_date: '2026-12-13T22:37:52Z'
updated_date: '2026-12-14T01:53:18Z'
labels: []
milestone: m-7
dependencies: []
type: feature
ordinal: 152000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words (#18088): "create a task to investigate and add the app icon feature from upstream".

Origin: in the ULT-95.5 refinement, the user's note named an "App icon badge" among the items that the Inbox work left out, with "card links in transcripts" and "⌘K Show open questions". The user chose "Provided items point, ⌘K questions-only view" to join ULT-95.5, so the app icon badge stayed out as a follow-up idea.

The task is to read how the upstream source does its app icon, then add it here.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 While items wait, the app icon shows how many the Inbox lists, on any surface. Check: one fast test: with the Inbox surface not shown, and two open questions and one answered question delivered, the badge object receives `setAppBadge(2)`; answering one open question then records `setAppBadge(1)`.
- [x] #2 When the last item leaves, the app icon is cleared. Check: one fast test: from a shown count of 1, answering the last question calls `clearAppBadge` once; a first list that arrives empty also clears a count another window set.
- [x] #3 Nothing touches the app icon before the messages have arrived. Check: one fast test: before the messages arrive, neither badge method is called; after they arrive with two items, `setAppBadge(2)` is recorded.
- [x] #4 A browser without the Badging API sets no badge and raises no error. Check: one fast test: with an object that has neither method, delivering a waiting item and then none records no call and throws nothing.
- [x] #5 A project with no `app` settings serves the stock name and icons. Check: one fast test over the manifest and page that the extension serves: the manifest's `name` is `Ultimate`, the page's home-screen title is `Ultimate`, and the page's icon links are the stock `/icons/icon-180.png` and `/favicon.svg`.
- [x] #6 `app.name` names the installed app and changes nothing else. Check: one fast test: with only `app.name` set to `Ultimate - my-app`, the served manifest's `name` and `short_name` and the page's home-screen title read `Ultimate - my-app`, the icon links stay stock, and the page's `<title>` stays `Ultimate`.
- [x] #7 `app.icon` gives the installed app its own picture. Check: one fast test: with only `app.icon` set to the 180×180 PNG from `web/public/icons/icon-180.png`, the manifest lists one icon at `180x180` whose URL serves the file's bytes as `image/png`, and the page's favicon and apple-touch icon links point to that same URL.
- [x] #8 Only the unusable setting falls back. Check: one fast test: a blank `app.name` beside a valid `app.icon` keeps the stock name and uses the icon; a missing icon file and a file that is not a PNG each keep the stock icons beside a valid name.
- [x] #9 `docs/settings.md` documents the two keys, and the two READMEs state the behaviour. Check: read the files: `docs/settings.md` states each key's type, that a project's settings apply only once the project is chosen, that the icon path is inside the project, and what happens when a value is unset or unusable; `extensions/inbox/README.md` states when the badge updates; `extensions/web/README.md` states that Chrome applies a change at install or its next manifest update check.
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

A person who installs Ultimate as an app cannot see from its icon that something waits on them, and every project's installed app has the same name and picture. The Inbox count is visible only inside the app: the sidebar row `Inbox · N`, the Inbox header and its list. This fork ships the installable app (`web/public/manifest.webmanifest`, three PNG icons, `sw.js`) but neither of the two app-icon behaviours that upstream added in `2cdc8b6e4` (the waiting-count badge) and `b1012b4fb` (a project's own installed-app name and icon).

**Why:** the user asked to investigate and add the app icon feature from upstream, and chose both upstream app-icon features. Success: the installed app's icon shows how many questions wait, and a project can install under its own name and icon.

### Outcome

The installed app's icon carries the number of items waiting in the Inbox, and clears when none wait; a project's `.ultimate/settings.json` can name its installed app and give it its own icon.

### Approach

**Part 1, the badge**, belongs to the Inbox extension (`extensions/inbox`) and runs on every surface, not only the Inbox surface: the `overlay` web slot is rendered by `web/src/app/App.tsx` beside every surface. It reads the same items list that the Inbox draws and counts it. While the messages have not arrived it leaves the icon alone; while items wait it calls `navigator.setAppBadge(count)`; at zero it calls `navigator.clearAppBadge()`; a browser without the Badging API gets no call and no error. The arrived state is what `useDocOf` returns: `undefined` until the document is delivered (`web/src/sdk/hooks.ts`). The count follows the Inbox's list, so notices and failed runs from ULT-95.5 join it with no change here.

**Part 2, the installed app's identity**, follows upstream's design. The `web` extension already serves `manifest.webmanifest`, the favicon and the page from the bundle folder (`extensions/web/bundle.ts`), and its facet (`extensions/web/server.ts`) reads the project's settings with `host.projectSettings()`. When the project sets `app.name` or `app.icon`, it serves a manifest and a page that carry them: the name as the manifest's `name` and `short_name` and the home-screen title; the icon, served from a URL of the extension's own, as the manifest's only icon, the favicon and the apple-touch icon. A value that is absent or unusable, and an icon path outside the project, keep the stock name and icons. A project's settings apply only after the person chooses the project, as every project key does (`projectSettings()` returns `{}` otherwise). Chrome reads the manifest at install and at its daily update check, so a change appears after that check and the person's acceptance.

No mock: the badge is drawn by the browser or the operating system, and the icon is the person's own file.

### Scope

**Size:** one branch: two extensions and one document.

**Follow-up ideas** (not tasks yet):
- A `port` key in `.ultimate/settings.json` that pins the server's port, as upstream does. Left out because a fixed port already comes from `--port`, `ULTIMATE_PORT` and `local.sh --port`.

**Non-goals:**
- Do not add the `port` key.
- Do not add a section or fields to the Settings page: the keys are documented in `docs/settings.md`.
- Do not change the browser tab's title, the in-app title bar, the sidebar or the conversation names.
- Do not change the stock icons in `web/public`, or the service worker.
- Do not badge any count other than the Inbox's items, and do not update the badge while no page is open.
- Do not serve an icon from outside the project, and do not clear the badge when the Inbox extension is disabled.
- Do not change `bin/` or `server/`.

**Files:**
- `extensions/inbox/`: the badge and its test, the README.
- `extensions/web/`: the identity from project settings, the manifest and page it serves, its test, the README.
- `docs/settings.md`: the `app.name` and `app.icon` keys.

**Related tasks:**
- ULT-95.5 "Keep server notices and failed runs in Inbox" adds notices and failed runs to the Inbox list; the badge counts that list, so its number follows that task with no change here.

### Decisions

1. Which upstream app-icon features ULT-120 adds: both, the waiting-count badge and a project's own installed-app name and icon. [user]
2. Whether the `port` key joins the task: no; a fixed port already exists here. [user]
3. How a person sets the name and the icon: two keys in the project's `.ultimate/settings.json`, as upstream does. Rejected: a section in the Settings page, because it needs an upload path and a section to design. [user]

### Choices I made

- The badge counts the Inbox's own items, so the surface, the sidebar row and the icon show one number.
- The badge leaves the icon untouched until the messages have arrived, so a page load does not clear a count another window set.
- The badge lives in the Inbox extension: with that extension disabled, updates stop and the last count stays.
- The name becomes the manifest's `name` and `short_name` and the home-screen title; the browser tab keeps `Ultimate`.
- The icon is a PNG whose size is read from the file, so the manifest lists it at its real size.
- An icon path that resolves outside the project keeps the stock icons: the extension must not publish a file from anywhere on disk.
- The badge updates only while a page is open; the last count stays after the last window closes.

### Post-landing checks

Optional manual checks, not submission evidence, because the running host serves the installed application:

- In an installed Chrome or Edge app of this project, with one question waiting on the user, the icon in the Dock or taskbar shows `1`, and answering it clears the badge.
- After the browser applies an update to an existing installation at the same address, that installation shows the configured name and icon.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #34502. Scope decision, user: ULT-120 adds both upstream app-icon features, not only the badge. From the investigation: upstream commit `2cdc8b6e4` "Inbox: show the waiting count as the installed app's icon badge" calls `navigator.setAppBadge(count)` from a small `extensions/inbox` overlay, clears it at zero and waits until the messages have loaded; upstream commit `b1012b4fb` "a project's own installed-app name, icon and port from .ultimate/settings.json" adds `app.name`, `app.icon` and `port`. Neither commit is in this fork's history: the fork split from upstream at `cba8151e2`. The fork already ships the installable app (`web/public/manifest.webmanifest`, three PNG icons and `sw.js`), and it serves the web files from `extensions/web/bundle.ts`, whose facet `extensions/web/server.ts` can read `host.projectSettings()`, so the name and icon fit inside the `web` extension without a core edit.

Refinement in progress, #34502. Scope decision, user: the `port` key stays out of ULT-120. The user asked whether a fixed port already exists here, and it does: `--port N`, `ULTIMATE_PORT=N` and `local.sh --port N` all fix it, and `extensions/web/server.ts` scans upward only when no port was requested (`scan` in `server/main.ts`). Upstream's `port` key only moves the same pin into the project's `.ultimate/settings.json`, so it is a follow-up idea, not part of the icon work.

Refinement in progress, #34502. Settings decision, user: a project's installed-app name and icon come from the project's `.ultimate/settings.json` keys `app.name` and `app.icon`, as upstream does, and no section is added to the Settings page. Rejected: a section in the Settings page that writes the same keys, because it needs an upload path for the icon and a section to design, and the keys stay documented in `docs/settings.md`. Established from the code for the draft: the `overlay` web slot is rendered by `web/src/app/App.tsx` on every surface, and `useDocOf` in `web/src/sdk/hooks.ts` returns `undefined` until the document arrives, so the badge can leave the icon alone until then; `extensions/web/server.ts` (facet) can read `host.projectSettings()` and `host.projectRoot`, so the manifest and page identity fits in that extension without a core edit.

Refinement in progress, #34502. Review findings on the badge criteria, resolved as draft fixes (not user decisions). Criterion 1 (waiting count): the test now delivers two open questions and one answered question with the Inbox surface not shown, so a count of the Inbox's own list is what it proves, not a helper that receives a number. Criterion 2 (clear at zero): the test starts from a shown count of 1 and answers the last question, so the leaving item is what clears the badge. Criterion 3 (nothing before the messages arrive): the test checks both badge methods before delivery and `setAppBadge(2)` after it, which `useDocOf`'s `undefined` tells apart from an empty list. Criterion 4 (no Badging API): the test delivers an item and then none with both methods absent, so it proves no call and no raised error rather than an early return.

Refinement in progress, #34502. Review findings on the identity criteria and the plan, resolved as draft fixes (not user decisions). Criterion 5 (stock name and icons) now asserts the manifest and page the extension serves, not a parsed settings object. Criterion 6 adds that the icon links and the page's `<title>` stay stock, so a name change cannot reach them. Criterion 7 uses a 180×180 PNG from `web/public/icons/icon-180.png`, so a hardcoded 512 cannot pass, and it asserts the icon URL serves the file's bytes as `image/png`. Criterion 8 sets one valid value beside each unusable one, so only the unusable one falls back. Criterion 9 now names the four facts `docs/settings.md` must state (each key's type, that project settings apply only once the project is chosen, that the icon path is inside the project, the fallback) and the two READMEs. Two lines were more than an implementer needs: the Approach no longer says the badge is a *second* overlay contribution (it says the badge is part of the Inbox extension and runs on every surface), and criterion 7 no longer fixes the URL name `/app-icon.png`. Agent choice, safety: a path that resolves outside the project keeps the stock icons, because the web extension must not publish a file from anywhere on disk; upstream's `resolve(projectRoot, app.icon)` accepts such a path and this fork does not. Agent choice: with the Inbox extension disabled, badge updates stop and the last count stays, because removing the contribution does not clear the system badge. The project-settings gating comes from `projectSettings()` in `server/project-setup.ts`, which returns `{}` unless the project is trusted. Both post-landing checks are labelled optional manual checks and are not submission evidence, and the second no longer promises a prompt or a deadline. The review found no finding that needs the user, and no architecture document becomes false.

Approved by the user on 2026-12-13 in #34502.

Rejected: a section in the Settings page that writes `app.name` and `app.icon`, because it needs an upload path for the icon and a section to design, and the keys stay documented in `docs/settings.md`.

Rejected: the `port` key in this task, because a fixed port already exists here through `--port`, `ULTIMATE_PORT` and `local.sh --port`; it stays a follow-up idea, and no follow-up task was created because the approved draft says "not tasks yet".

Refinement review (independent, `refinement-review`): no finding needed the user. Criterion 1 now counts the Inbox's own list, with an answered question excluded, on a surface other than the Inbox. Criterion 2 clears from a shown count of 1 when the last item leaves. Criterion 3 checks both badge methods before the messages arrive. Criterion 4 proves no call and no error with both methods absent. Criterion 5 asserts the served manifest and page, not parsed settings. Criterion 6 adds that the icon links and the page title stay stock. Criterion 7 uses a 180×180 PNG and asserts the icon URL serves the file's bytes as `image/png`. Criterion 8 sets each unusable value beside a valid one. Criterion 9 names the four facts `docs/settings.md` states and the two READMEs. Two lines were too much: the Approach no longer requires a second overlay contribution, and criterion 7 no longer fixes the URL name. Settled as agent choices, with reasons in the plan: an icon path outside the project keeps the stock icons (the extension must not publish a file from anywhere on disk), and disabling the Inbox extension stops badge updates without clearing the last count. The two post-landing checks are optional manual checks, not submission evidence.

Documentation check: `docs/settings.md`, `extensions/inbox/README.md` and `extensions/web/README.md` are in the Files list and criterion 9; no architecture document becomes false, and no lasting decision needs a separate document.

Implementation, #37649, tip 191a28400, cut from 82f92685b.

Acceptance criteria and their evidence:
1. Badge count. `extensions/inbox/test/web/app-badge.test.ts`, "shows how many items wait on the icon, and the smaller count after one is answered": two open questions and one answered give `setAppBadge(2)`, then `setAppBadge(1)`. `extensions/inbox/test/web/app-badge-overlay.test.ts`, "shows the waiting count on the app icon with the Inbox closed, and clears it at zero": renders the registered `overlay` component, so the count comes from the badge App.tsx draws beside every surface, not from the Inbox surface; it asserts 2, then 1. "draws the badge beside every surface" asserts the overlay list holds `AppBadge`.
2. Clear at zero. `app-badge.test.ts`, "clears the icon when the last item leaves" (from a shown 1, the answer clears it once) and "clears a count another window set when the first list arrives empty".
3. Nothing before the messages arrive. `app-badge.test.ts`, "leaves the icon alone until the messages arrive": neither method before `undefined`, `setAppBadge(2)` after; the overlay test asserts the same through the component.
4. No Badging API. `app-badge.test.ts`, "sets nothing and raises nothing in a browser without the Badging API" (a proxy with neither method records nothing and raises nothing) and "clears nothing on an icon that cannot be cleared".
5. Stock name and icons. `extensions/web/test/served-identity.test.ts`, "serves the stock name and icons for a project with no app settings": the served page has the home-screen title `Ultimate`, `/favicon.svg` and `/icons/icon-180.png`, the manifest body equals `web/public/manifest.webmanifest` byte for byte, and `/app-icon.png` is 404. `app-identity.test.ts`, "serves the stock name and icons for a project with no app settings".
6. `app.name` alone. `served-identity.test.ts`, "serves app.name alone in the manifest and the page, with the stock icons": `name` and `short_name` are `Ultimate - my-app`, the page's home-screen title is too, the icon links stay `/favicon.svg` and `/icons/icon-180.png`, and the manifest keeps three icons. `app-identity.test.ts`, "serves app.name as the installed app name, and changes nothing else" adds that the page's `<title>` stays `Ultimate`.
7. `app.icon` alone. `served-identity.test.ts`, "serves app.icon alone as the manifest icon, the icon file and both page links": the manifest lists one icon at `180x180` at `/app-icon.png`, that URL answers `image/png` with the file's bytes, and the page's favicon and apple-touch links point there. `app-identity.test.ts`, "serves app.icon as the only icon, with the PNG size read from the file" (the stock `icon-180.png` gives `180x180`, so a hardcoded size cannot pass).
8. Only the unusable setting falls back. `app-identity.test.ts`, "keeps the one setting that is unusable stock, beside the one that works": a blank name beside a valid icon keeps the stock name; a missing file, a text file, a 3-byte signature, a 4-byte signature, a 40-byte non-PNG, a PNG cut after its dimensions, one cut before IEND, one with an empty IDAT, one with bytes after IEND, one with an IEND declaring bytes, one with no image data, one whose IHDR length is wrong, a chunk that is no IHDR, a folder, a path outside the project, and a link that leads outside it each keep the stock icons beside the valid name. Also "trims the name and the icon path", "escapes the name in the page attribute" and "keeps a $1 in the name literal in the page attribute".
9. Documentation. `docs/settings.md` states `app.name` and `app.icon` as strings, that both go through the gated `host.projectSettings()` so they apply only once the project is chosen, that the icon path is inside the project, and what unset or unusable values do; `extensions/inbox/README.md` states when the badge updates; `extensions/web/README.md` states that Chrome reads the manifest at install and at its next manifest update check.
10. Review. The Review sections below.

Checks: `pnpm test --run extensions/web/ extensions/inbox/` passes 25 tests in 6 files; `pnpm exec vp check --no-fmt extensions/web extensions/inbox` and `pnpm check` report no warnings, lint errors or type errors. Mutation with `--force` over the branch's changed lines and the five test files: 186 killed, 0 timeout, 1 survived, 0 with no coverage; `extensions/web/identity.ts` is at 100 per cent. The survivor is `bundle.ts:349`'s `'utf8'`, which returns a Buffer of the same bytes, so `JSON.parse` reads the same manifest.

Drift from the approved plan:
- The badge component is in a new `extensions/inbox/badge.tsx` rather than inside `web.tsx`, so a fast test can render it. Same behaviour and same slot.
- `extensions/web/identity.ts` is a new module in the extension the plan names; the plan named the extension, not the file.
- New test files the plan did not name: `extensions/inbox/test/web/app-badge-overlay.test.ts`, `extensions/web/test/served-identity.test.ts` and `extensions/web/test/facet-identity.test.ts` (the facet's `host.projectSettings()` connection, which the plan's Approach describes). All are inside the two extensions the plan lists.
- The PNG check validates the whole PNG (signature, IHDR of length 13, image data, IEND ending the file) rather than only reading the size. Same outcome for every real PNG; it makes "a file that is not a PNG keeps the stock icons" true.
- `/app-icon.png` is the URL the icon is served at. The plan left the URL name free.
- Race hardening on the icon path was built over five review rounds and removed at the user's decision. The icon path is still resolved with `realpath` and must sit inside the canonical project root, so a link that leads outside the project keeps the stock icons.

Review, #39504, range 82f92685b..e512a0171: NEEDS CHANGES
- [P1] an icon could come from outside the project through a link, `extensions/web/identity.ts`: fixed in 9c6724097 by resolving the file and the project with `realpath`.
- [P2] a non-PNG file could replace the stock icons: fixed in 9c6724097 and c9c468b1c (IHDR check, then the chunk walk).
- [P2] a `$1` in `app.name` changed the page markup: fixed in 9c6724097 with a replacer function.
- [P2] the badge tests did not render the overlay: fixed in 9c6724097 by moving the component to `badge.tsx` and adding the overlay test.
- [P2] the served tests missed the icon-only case and the `host.projectSettings()` connection: fixed in c9c468b1c (icon-only served test) and 309f1d96f (`facet-identity.test.ts`).
- [P2] the recorded failing runs were imports rather than assertions: fixed in c9c468b1c and 95102b263 by recording assertion failures.
- [P3] a shared temporary path in the test: fixed in 9c6724097. [P3] the docs implied a size limit: fixed in 9c6724097.
Review follow-up, #39504, range e512a0171..9c6724097: NEEDS CHANGES
- [P1] the read after the link check could be swapped: partly fixed in c9c468b1c, 95102b263, 2d26a5a2f and 6374bb718, then removed by the user's decision see below.
- [P2] the PNG check still accepted a truncated file: fixed in c9c468b1c and 95102b263.
- [P2] the badge test missed the step from two items to one: fixed in c9c468b1c. [P2] the settings connection untested: fixed in 309f1d96f.
Review follow-up, #39504, range 9c6724097..c9c468b1c: NEEDS CHANGES
- [P1] parent-directory swap: answered in 95102b263 to 6374bb718, then removed by the user's decision below.
- [P2] an empty IDAT and a nonzero IEND accepted: fixed in 95102b263. [P2] a metadata error skipped the close: fixed in 309f1d96f.
Review follow-up, #39504, range c9c468b1c..95102b263: NEEDS CHANGES
- [P1] the open and the `stat` can follow one swapped parent: answered in 2d26a5a2f with the descriptor's own path, then removed by the user's decision below. [P2] a metadata error skipped the close: fixed in 2d26a5a2f.
Review follow-up, #39504, range 95102b263..2d26a5a2f: NEEDS CHANGES
- [P1] the descriptor path decoded as UTF-8: fixed in 6374bb718 (bytes). [P2] macOS publishes no `/proc/self/fd`: fixed in 6374bb718 with a path and inode fallback. [P2] three guard mutants not equivalent: addressed in 6374bb718 with tests for the open, the metadata failure and the unopened outside path.
Review follow-up, #39504, range 2d26a5a2f..6374bb718: NEEDS CHANGES
- [P1] containment still not proven against a directory swap: user decision, see Decisions: simplify and accept it.
- [P2] macOS `/dev/fd` may not support `readlink`: user decision, the same.
Review, #39504, range 82f92685b..191a28400: APPROVED
- No blocking or non-blocking findings. The review records that the remaining risk is accepted by the user.
Decisions:
- The user decided, in #37649, to simplify the icon checks and to accept that a local writer who swaps a directory inside the project between the path check and the read is out of scope for now, in these words: "simplify it, we do not care about that level of hardening for an icon right now". 191a28400 keeps the canonical-path containment and the PNG checks and removes the descriptor-path checks, the device and inode fallback, the open-file guards and their two test files.
- The user's plan decisions (both upstream app-icon features; the `port` key left out; `app.name` and `app.icon` in the project's `.ultimate/settings.json` with no Settings page section) are unchanged.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-14T01:52:18Z

---

Landing audit #42772 checked 191a284: passed.
- Criterion 1: met. `extensions/inbox/test/web/app-badge.test.ts` delivers two open questions and one answered question and records `setAppBadge(2)`, then `setAppBadge(1)` after one is answered. `app-badge-overlay.test.ts` renders the registered `overlay` component with the Inbox closed and asserts the same count, and asserts the overlay list holds `AppBadge` beside `InboxLink`, which is the slot `App.tsx` draws on every surface.
- Criterion 2: met. `app-badge.test.ts`, 'clears the icon when the last item leaves': from a shown count of 1, the answer calls `clearAppBadge` once. 'clears a count another window set when the first list arrives empty': an empty first list calls `clearAppBadge` once and never `setAppBadge`.
- Criterion 3: met. `app-badge.test.ts`, 'leaves the icon alone until the messages arrive': `undefined` calls neither method, and two items then record `setAppBadge(2)`. `app-badge-overlay.test.ts` asserts the same through the component.
- Criterion 4: met. `app-badge.test.ts`, 'sets nothing and raises nothing in a browser without the Badging API': a proxy that has neither method records no call and throws nothing for a waiting item and for none. 'clears nothing on an icon that cannot be cleared' covers the half API.
- Criterion 5: met. `extensions/web/test/served-identity.test.ts`, 'serves the stock name and icons for a project with no app settings': the served page's home-screen title is `Ultimate`, its icon links are `/favicon.svg` and `/icons/icon-180.png`, and the served manifest equals `web/public/manifest.webmanifest`, whose `name` is `Ultimate`, byte for byte. `app-identity.test.ts` asserts the manifest `name` is `Ultimate` directly.
- Criterion 6: met. `served-identity.test.ts`, 'serves app.name alone in the manifest and the page, with the stock icons': the served manifest's `name` and `short_name` and the page's home-screen title read `Ultimate - my-app`, the favicon link stays `/favicon.svg` and the manifest keeps three icons. `app-identity.test.ts`, 'serves app.name as the installed app name, and changes nothing else' asserts both icon links stay stock and the page's `<title>` stays `Ultimate`, and the served combined test shows the served page's `<title>` stays `Ultimate` with a name set.
- Criterion 7: met. `served-identity.test.ts`, 'serves app.icon alone as the manifest icon, the icon file and both page links': the manifest lists one icon at `180x180` at `/app-icon.png`, that URL answers `image/png` with the file's bytes, and the favicon and apple-touch links point to that URL.
- Criterion 8: met. `app-identity.test.ts`, 'keeps the one setting that is unusable stock, beside the one that works': a blank name beside a valid icon keeps the stock name and uses the icon; a missing file and nineteen other unusable icons, a file that is no PNG among them, each keep the stock icons beside a valid name.
- Criterion 9: met. `docs/settings.md` states both keys as strings, that they go through the gated `host.projectSettings()` and apply only once the project is chosen, that the icon path is inside the project, and what an unset or unusable value does. `extensions/inbox/README.md` states when the badge updates and clears. `extensions/web/README.md` states that Chrome reads the manifest at install and at its next manifest update check.
- Criterion 10: met. Review #39504's last record covers range `82f92685b..191a28400`, which ends at the tip, and is APPROVED; conversation #39504 confirms the same range. Every earlier P0 to P2 finding names a commit in `ulti-agent-main..191a28400`, or points to the Decisions section, which records the user's decision in #37649 with the user's words: 'simplify it, we do not care about that level of hardening for an icon right now'.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as adc5e7d313f230a94b5c413a1fdca5ce3aaf7b73 on ulti-agent-main (#23144), 9 commits.

The branch adds the Inbox waiting count as the installed app's icon badge, on every surface, and lets a project set `app.name` and `app.icon` for its installed app from its `.ultimate/settings.json`. The fast tests cover each acceptance criterion, and the tip commit records 25 passing tests and a clean lint and type check. Review #39504 covers the tip and is APPROVED; the remaining icon path swap is accepted by the user's decision in this branch. The two post-landing checks on an installed Chrome or Edge app are optional manual checks, so they stay open after the landing. No file lies outside the Files list.
<!-- SECTION:FINAL_SUMMARY:END -->
