---
id: ULT-120
title: Investigate and add the app icon feature from upstream
status: To refine
assignee: []
created_date: '2026-12-13T22:37:52Z'
updated_date: '2026-12-13T23:18:22Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #34502. Scope decision, user: ULT-120 adds both upstream app-icon features, not only the badge. From the investigation: upstream commit `2cdc8b6e4` "Inbox: show the waiting count as the installed app's icon badge" calls `navigator.setAppBadge(count)` from a small `extensions/inbox` overlay, clears it at zero and waits until the messages have loaded; upstream commit `b1012b4fb` "a project's own installed-app name, icon and port from .ultimate/settings.json" adds `app.name`, `app.icon` and `port`. Neither commit is in this fork's history: the fork split from upstream at `cba8151e2`. The fork already ships the installable app (`web/public/manifest.webmanifest`, three PNG icons and `sw.js`), and it serves the web files from `extensions/web/bundle.ts`, whose facet `extensions/web/server.ts` can read `host.projectSettings()`, so the name and icon fit inside the `web` extension without a core edit.

Refinement in progress, #34502. Scope decision, user: the `port` key stays out of ULT-120. The user asked whether a fixed port already exists here, and it does: `--port N`, `ULTIMATE_PORT=N` and `local.sh --port N` all fix it, and `extensions/web/server.ts` scans upward only when no port was requested (`scan` in `server/main.ts`). Upstream's `port` key only moves the same pin into the project's `.ultimate/settings.json`, so it is a follow-up idea, not part of the icon work.

Refinement in progress, #34502. Settings decision, user: a project's installed-app name and icon come from the project's `.ultimate/settings.json` keys `app.name` and `app.icon`, as upstream does, and no section is added to the Settings page. Rejected: a section in the Settings page that writes the same keys, because it needs an upload path for the icon and a section to design, and the keys stay documented in `docs/settings.md`. Established from the code for the draft: the `overlay` web slot is rendered by `web/src/app/App.tsx` on every surface, and `useDocOf` in `web/src/sdk/hooks.ts` returns `undefined` until the document arrives, so the badge can leave the icon alone until then; `extensions/web/server.ts` (facet) can read `host.projectSettings()` and `host.projectRoot`, so the manifest and page identity fits in that extension without a core edit.

Refinement in progress, #34502. Review findings on the badge criteria, resolved as draft fixes (not user decisions). Criterion 1 (waiting count): the test now delivers two open questions and one answered question with the Inbox surface not shown, so a count of the Inbox's own list is what it proves, not a helper that receives a number. Criterion 2 (clear at zero): the test starts from a shown count of 1 and answers the last question, so the leaving item is what clears the badge. Criterion 3 (nothing before the messages arrive): the test checks both badge methods before delivery and `setAppBadge(2)` after it, which `useDocOf`'s `undefined` tells apart from an empty list. Criterion 4 (no Badging API): the test delivers an item and then none with both methods absent, so it proves no call and no raised error rather than an early return.

Refinement in progress, #34502. Review findings on the identity criteria and the plan, resolved as draft fixes (not user decisions). Criterion 5 (stock name and icons) now asserts the manifest and page the extension serves, not a parsed settings object. Criterion 6 adds that the icon links and the page's `<title>` stay stock, so a name change cannot reach them. Criterion 7 uses a 180×180 PNG from `web/public/icons/icon-180.png`, so a hardcoded 512 cannot pass, and it asserts the icon URL serves the file's bytes as `image/png`. Criterion 8 sets one valid value beside each unusable one, so only the unusable one falls back. Criterion 9 now names the four facts `docs/settings.md` must state (each key's type, that project settings apply only once the project is chosen, that the icon path is inside the project, the fallback) and the two READMEs. Two lines were more than an implementer needs: the Approach no longer says the badge is a *second* overlay contribution (it says the badge is part of the Inbox extension and runs on every surface), and criterion 7 no longer fixes the URL name `/app-icon.png`. Agent choice, safety: a path that resolves outside the project keeps the stock icons, because the web extension must not publish a file from anywhere on disk; upstream's `resolve(projectRoot, app.icon)` accepts such a path and this fork does not. Agent choice: with the Inbox extension disabled, badge updates stop and the last count stays, because removing the contribution does not clear the system badge. The project-settings gating comes from `projectSettings()` in `server/project-setup.ts`, which returns `{}` unless the project is trusted. Both post-landing checks are labelled optional manual checks and are not submission evidence, and the second no longer promises a prompt or a deadline. The review found no finding that needs the user, and no architecture document becomes false.
<!-- SECTION:NOTES:END -->
