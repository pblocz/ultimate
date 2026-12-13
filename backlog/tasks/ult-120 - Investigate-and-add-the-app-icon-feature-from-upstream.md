---
id: ULT-120
title: Investigate and add the app icon feature from upstream
status: To implement
assignee: []
created_date: '2026-12-13T22:37:52Z'
updated_date: '2026-12-13T23:19:51Z'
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
- [ ] #1 While items wait, the app icon shows how many the Inbox lists, on any surface. Check: one fast test: with the Inbox surface not shown, and two open questions and one answered question delivered, the badge object receives `setAppBadge(2)`; answering one open question then records `setAppBadge(1)`.
- [ ] #2 When the last item leaves, the app icon is cleared. Check: one fast test: from a shown count of 1, answering the last question calls `clearAppBadge` once; a first list that arrives empty also clears a count another window set.
- [ ] #3 Nothing touches the app icon before the messages have arrived. Check: one fast test: before the messages arrive, neither badge method is called; after they arrive with two items, `setAppBadge(2)` is recorded.
- [ ] #4 A browser without the Badging API sets no badge and raises no error. Check: one fast test: with an object that has neither method, delivering a waiting item and then none records no call and throws nothing.
- [ ] #5 A project with no `app` settings serves the stock name and icons. Check: one fast test over the manifest and page that the extension serves: the manifest's `name` is `Ultimate`, the page's home-screen title is `Ultimate`, and the page's icon links are the stock `/icons/icon-180.png` and `/favicon.svg`.
- [ ] #6 `app.name` names the installed app and changes nothing else. Check: one fast test: with only `app.name` set to `Ultimate - my-app`, the served manifest's `name` and `short_name` and the page's home-screen title read `Ultimate - my-app`, the icon links stay stock, and the page's `<title>` stays `Ultimate`.
- [ ] #7 `app.icon` gives the installed app its own picture. Check: one fast test: with only `app.icon` set to the 180×180 PNG from `web/public/icons/icon-180.png`, the manifest lists one icon at `180x180` whose URL serves the file's bytes as `image/png`, and the page's favicon and apple-touch icon links point to that same URL.
- [ ] #8 Only the unusable setting falls back. Check: one fast test: a blank `app.name` beside a valid `app.icon` keeps the stock name and uses the icon; a missing icon file and a file that is not a PNG each keep the stock icons beside a valid name.
- [ ] #9 `docs/settings.md` documents the two keys, and the two READMEs state the behaviour. Check: read the files: `docs/settings.md` states each key's type, that a project's settings apply only once the project is chosen, that the icon path is inside the project, and what happens when a value is unset or unusable; `extensions/inbox/README.md` states when the badge updates; `extensions/web/README.md` states that Chrome applies a change at install or its next manifest update check.
- [ ] #10 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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
<!-- SECTION:NOTES:END -->
