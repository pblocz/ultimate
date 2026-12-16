---
id: ULT-135
title: Port the upstream projects rail to React
status: Done
assignee: []
created_date: '2026-12-15T15:47:55Z'
updated_date: '2026-12-16T11:50:05Z'
labels: []
dependencies: []
type: feature
ordinal: 167000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The user's words: "create a task for porting this feature. We do not want the solid piece, but port it to react."

Problem. Ultimate runs one dedicated process for each project, and `host.projects()` lists them with the URL of each running instance. No screen shows that list, so the user cannot see the other running projects or switch to one. Upstream `HazAT/ultimate` has this feature: the `projects` extension (`extensions/projects/`, with its README), a project rail at the window's left edge and a Go to project picker in the command palette. This fork has no `projects` extension, and the fork's UI is React while upstream's is Solid. The port must be React. The Solid files must not come into the fork.

What upstream does (from its README, and from a run of upstream commit `97fccf5d` on scratch instances):
- The rail (`shell.rail`) shows one row for each running instance. It shows only while two or more instances run. Collapsed, it is a column of colour swatches. Hover opens it, and a pin keeps it open.
- A row links to that instance's own URL, opening its @ultimate. Each project stays a separate process with its own history. The rail is a switcher and does not merge conversations.
- It polls every 4 seconds and shows the live state of each project: working, a question waiting, and stats such as `3 running · 2 idle · 1 question`.
- The command palette entry "Go to project…" lists the same projects.
- On a page opened over Tailscale, a row goes to the host the page came from.
- Other machines come from the `remotes` user setting. `projects.order` sorts the list.

What this fork already has: the `shell.rail` slot (empty), `host.projects()`, and the `status` extension.

What this fork lacks, as found by comparing the code (not tried): upstream's UI is Solid (`*.solid.tsx`: rail 536 lines, picker 352 lines), and the fork would need a React version of both. Five helper files are missing: `lib/project-identity.ts`, `lib/remote.ts`, `lib/timers.shared.ts`, `lib/plural.web.ts`, `lib/errors.shared.ts`. The server code of the extension calls the `status` action and `host.system().process.url`; whether the fork has both in the needed form is not checked.

The scope is open: a minimal version first (one swatch for each running project, linked to its running URL) or the full feature. The user has not chosen. Decide in refinement.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 `list` returns each running project on this machine with its URL, marks the current one, and leaves out a project that does not run. Check: a fast test of `list` with a fake host whose `projects()` gives one current, one running and one stopped project: the answer holds the first two with their URLs, and only the first has `current: true`.
- [x] #2 `list` adds `busy` and `waiting` from each other instance's `status`, read with that instance's own `Origin`, and lists an instance that does not answer in time without them. Check: a fast test with a fake `fetch` and an injected time limit: an instance that answers 403 when `Origin` is missing and `busy: 2, questions.count: 1` otherwise gives a row with `busy: 2, waiting: 1`; an instance that never answers gives a row with neither, and the call returns without a real wait.
- [x] #3 The pin is shared by every instance on the machine, and a value that is not a boolean fails. Check: a fast test with two fake hosts on one temporary user home: `pin {pinned: true}` on the first, then `pin {}` on the second answers `{pinned: true}`; `pin {pinned: 'yes'}` fails with `pinned must be a boolean`.
- [x] #4 A row's link follows decision 2. Check: a fast test of the link rule: no link for the current project; `http://127.0.0.1:4748/` from a page on `http://localhost:4747`; `http://192.168.1.151:4748/` from a page on `http://192.168.1.151:4747`.
- [x] #5 The rail renders nothing with fewer than two projects or on a phone viewport. Check: a fast render test (`renderToStaticMarkup`) for each of the two cases.
- [x] #6 The collapsed rail shows one swatch per project in list order with the sidebar's colour, marks the current one, shows the amber ring on a project with `waiting` > 0 and the glow on a project with `busy` > 0 and nothing waiting. Check: a fast render test with four projects (current, waiting, working, waiting and working): four swatches in order, each with the colour of the sidebar rule for its name, and the states of the table, with the ring and no glow on the fourth.
- [x] #7 The open rail shows the header "Projects N", each row's folder name and `:port`, the amber count beside a waiting project, and the footer `1 for you · 2 working` for one waiting and two working projects. Check: a fast render test of the open rail.
- [x] #8 The command "Go to project…" opens a picker with one entry per running project. Check: a fast test that the command is registered and that its list holds one entry per project with its name.
- [x] #9 Enter opens the chosen project in this tab, and ⌘/Ctrl+Enter in a new tab. Check: a fast test of the key rule: Enter gives this tab, mod+Enter a new tab.
- [x] #10 The rail looks as the table shows. Check: on three supervised scratch servers that share one scratch `ULTIMATE_USER_HOME` (each with its own `ULTIMATE_HOME` under it), two screenshots: the rail collapsed and the rail open by hover, next to `rail-collapsed.png` and `rail-open.png`.
- [x] #11 The picker filters by name and opens the chosen project. Check: on the same scratch servers, a screenshot of ⌘K "Go to project…" with a filter typed, then Enter opens the other project's page.
- [x] #12 A click shows "opening…" on the row and the brand bar at the top of the window. Check: on the scratch servers, a screenshot after a click while the target's response is held back.
- [x] #13 Back clears the opening state. Check: a fast test that the opening state clears on `pageshow` with `persisted: true`.
- [x] #14 The extension README says what the rail and the picker do, the link rule of decision 2 and its reason, the two actions with their arguments, the pin file, and that `list` reads other instances' `status` over loopback. Check: read `extensions/projects/README.md`.
- [x] #15 `docs/extensions/actions.md` permits one instance's server to read another local instance's `status` over loopback with that instance's own origin, and gives the reason. Check: read the document near its browser-only rule.
- [x] #16 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

Ultimate runs one process for each project. `host.projects()` knows which projects run and on which URL, but no screen shows that list. The user cannot see the other running projects, whether one of them waits on an answer, or switch to one in one click. Today three run on this machine: `ulti-agent` :4747, `workspace` :4748 and `migration-tooling` :4749.

**Why:** the user wants upstream's project switcher (`HazAT/ultimate`, `extensions/projects/`) in this fork, "but port it to react". The Solid files must not come into the fork. Success: a rail at the left edge shows each running project with its live state, and one click opens it.

### Outcome

A new React `projects` extension fills the empty `shell.rail` slot with a rail of the running projects on this machine, and adds the command palette entry "Go to project…".

### Approach

Port upstream's `projects` extension at commit `97fccf5d` (the reference) to React, limited to scope B.

- **Server:** the `list` action returns each project that `host.projects()` reports as running, with its URL. It adds the live state from each instance's `status` action: `busy` (working) and `questions.count` (waiting). The current instance answers in process. Every other instance answers over loopback, with that instance's own origin as the `Origin` header and a time limit of 1.5 s. Without that header an instance refuses with 403 "Extension actions require a browser request" (checked on :4748). The `pin` action reads and writes the shared pin in `~/.ultimate/projects-rail.json`.
- **Rail:** it shows only while two or more projects run, and not on a phone. Collapsed, it is a column of colour swatches. Hover opens it to 272 px over the app, with the header "Projects N" and the pin button. The pin keeps it open beside the app. It reads `list` every 4 s while the tab is visible, and stops while the tab is hidden.
- **Picker:** ⌘K "Go to project…" lists the same projects and filters them by name. Enter opens one in this tab, ⌘/Ctrl+Enter in a new tab.
- **Links:** on a loopback page (`127.0.0.1`, `localhost`, `[::1]`, `*.localhost`), a row links to the project's loopback URL. On any other page, a row links to the page's own protocol and host, on the project's port, for example `http://192.168.1.151:4748/`.
- **Colour:** the sidebar header's rule (`projectSwatch` in `extensions/lineage/sidebar.tsx`), so a project has the same colour in the sidebar and the rail. Rows show the folder name, as the sidebar header does.

The look follows upstream for the parts in scope. The reference mocks [rail-collapsed.png](../assets/ULT-135/rail-collapsed.png) and [rail-open.png](../assets/ULT-135/rail-open.png) are attached to this task. They also show parts that are out of scope, and they use upstream's colours, not the sidebar's.

| State | Collapsed swatch | Open row |
| --- | --- | --- |
| Current project | wider, full colour, ringed, brand bar on the edge | same swatch, no link |
| Other project | slightly faded until hover | folder name, `:port` |
| Waiting (`questions.count` > 0) | amber ring with a faint halo | amber count beside the name |
| Working (`busy` > 0, nothing waiting) | soft glow of its own colour that rises and falls | same |
| `status` did not answer | plain swatch | folder name, `:port`, no state |

Footer: `N for you · M working` in the open rail, and an amber dot in the collapsed rail while a project waits.

A click pulses the swatch, the row says "opening…", and a thin brand bar runs along the top of the window until the new page paints. Back clears it, and it clears after 15 s if the page never paints.

### Scope

**Size:** one branch, one new extension and one sentence in a design document.

**Non-goals:**
- Do not list other machines (`remotes` in user settings) or show machine groups.
- Do not show GitHub `owner/repo` labels or read `gh`.
- Do not show the stats bar (`3 running · 2 idle · 1 waiting`), the problem line (failed, behind, broken extensions) or the stats tooltip.
- Do not add the phone button or show the rail on a phone.
- Do not add "+ New project" (upstream's `launcher` extension, absent here), the row menu, or upstream's extension points (`RailKeepOpen`, `RailEnd`, `RowActions`, `PickerItems`).
- Do not use upstream's colour rule, the brand purple for Ultimate, or joined strips for related projects.
- Do not use the Tailscale port registry for links, and do not change the `tailscale` extension.
- Do not add a `projects.order` setting. The order is the order of `host.projects()`.
- Do not change the `status` or `lineage` extensions, `web/` or `server/`.
- Do not copy any `*.solid.tsx` file or add `solid-js`.

**Files:**
- `extensions/projects/`: the new extension (server, refs, web components, `README.md`, `test/`).
- `docs/extensions/actions.md`: one sentence that permits one instance's server to read another local instance's `status` over loopback with that instance's own origin, and why.

### Decisions

1. Scope B: the rail with swatches, the hover panel with names and ports, the shared pin, the working glow and the amber waiting ring, the footer sum, and ⌘K "Go to project…". [user]
2. On a page that is not on loopback, a row links to the page's own host on the project's port. Rejected: upstream's rule (a Tailscale port or no link), because Tailscale is off here and the user reaches the UI through `remoteAccess.origins`. A project whose origin `remoteAccess.origins` does not list opens a 403 page; that is accepted. [user]
3. No follow-up task for the parts that scope B leaves out. They are the non-goals above. The five mocks of the full feature are attached to this task as reference. [user]
4. The rail uses the sidebar's colour rule. Rejected: upstream's rule, because the current project would show two colours on one screen. [user]
5. The server reads the other instances' `status` over loopback, and `docs/extensions/actions.md` says that this is permitted. Rejected: no live state for other projects, because the live state is the main value of scope B. [user]

### Choices I made

- The extension is on by default, as upstream's is. It shows nothing while fewer than two projects run.
- The pin is one value for every instance on this machine, as upstream does, so a jump keeps the rail as it was.
- A click keeps upstream's "opening…" feedback, because otherwise a click shows nothing for seconds while the target builds its web bundle.
- A row is a plain link, so mod-click or middle-click opens a new tab.
- The glow uses an animation that the web core already has, such as `animate-pulse`. The extension adds no CSS (`docs/extensions/styling.md`).
- The five upstream helper files are not copied. The extension keeps the few lines it needs in its own folder.
- The rail shows nothing until the first `list` answer. Upstream's loading skeleton is left out.
- No preview approval gate: the project instructions land a larger UI feature as usual. The branch report carries the screenshots of criteria 10 to 12.

**Reference mocks of the full upstream feature** (scope C, made in #6376 from upstream `97fccf5d`; they use upstream colours): [rail-collapsed.png](../assets/ULT-135/rail-collapsed.png), [rail-open.png](../assets/ULT-135/rail-open.png), [rail-stats.png](../assets/ULT-135/rail-stats.png), [picker.png](../assets/ULT-135/picker.png), [phone.png](../assets/ULT-135/phone.png).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #6376. Scope decision of the user: option B, "Rail, live state and picker". In scope: a new React `projects` extension that fills the `shell.rail` slot with one swatch for each running project on this machine (shown only while two or more run), the hover panel with names and ports, the shared pin, the working glow and the amber waiting ring from the `status` action, the footer sum, and the command palette entry "Go to project…". Out of scope: other machines (`remotes`), GitHub repo labels, the failed, behind and broken-extension stats, the phone button, and "+ New project" (upstream `launcher`, absent in this fork). The user also asked for a mock of upstream with all features, for future reference.

Refinement in progress, #6376. Link decision of the user: on a page that is not on loopback, a rail row links to the page's own host on the other project's port (for example `http://192.168.1.151:4748/` from a page on `192.168.1.151:4747`). This replaces upstream's rule (Tailscale port or no link), because the `tailscale` extension is off and the user reaches the UI through `remoteAccess.origins`. On a loopback page a row links to the project's loopback URL, as upstream does. A project whose origin `remoteAccess.origins` does not list opens a 403 page; that is accepted.

Refinement in progress, #6376. Follow-up decision of the user: no follow-up task for the upstream parts that scope B leaves out (other machines through `remotes`, GitHub labels, the failed, behind and broken-extension stats bar, the phone button, "+ New project"). They go into the Non-goals of ULT-135. The five mocks of the full upstream feature (`/tmp/ult-135-mock/*.png`, made in #6376 from upstream commit 97fccf5d) are attached to ULT-135 as reference after approval. Verified fact: another instance's `status` action answers over loopback when the request has an `Origin` header (tested on :4748); without one it answers 403 "Extension actions require a browser request".

Refinement in progress, #6376. Colour decision of the user (review finding 1, the swatch colour clash): the rail uses the sidebar's existing rule (`projectSwatch` in `extensions/lineage/sidebar.tsx`: one cool hue from the folder name, `hsl(190 + hash % 90, 55%, 58%)`), so a project has one colour everywhere. This replaces my draft choice to copy upstream's `colourOf` (brand purple for Ultimate's family, joined shades for a shared name stem). No brand purple and no joined strips in the rail. `extensions/lineage/` does not change.

Refinement in progress, #6376. Refinement review (refinement-review subagent #6875) of the first draft: 12 findings and 4 "too much" findings. Two went to the user (the colour rule, decided above; the loopback `status` call against `docs/extensions/actions.md:103-104`, asked). Draft fixes for the minor findings (agent choices, not user decisions):
- Evidence server: a preview sees only its own home, so the screenshots use three supervised scratch servers on one scratch `ULTIMATE_USER_HOME`, each with its own `ULTIMATE_HOME` under `$U/.ultimate/projects/<name>-<8hex>` and `"onboarding": false` (source: `docs/running.md`, `server/project.ts:41-47`).
- Picker check split: a fast test that the picker offers one entry per running project, a fast test of the key rule (Enter this tab, mod+Enter new tab), and a browser check on the scratch servers for the filter and Enter. The filter itself is the command library's.
- "opening…" check: a fast test that the state clears on `pageshow` with `persisted: true`, and a screenshot with the target's response held back. The state also clears after 15 s, as upstream (`NAVIGATION_EXPIRY_MS`).
- Pin check reads the shared file through a second fake host on the same user home, so an in-memory pin fails it.
- The status time limit is injected, so the fast test does not wait in real time (`docs/testing.md`).
- Polling stops while the tab is hidden; `useAction` `every` does not do this alone (`web/src/sdk/reads.ts`), so the extension gates it.
- The glow uses an existing animation only, such as Tailwind `animate-pulse`; no style or CSS file in the extension (`docs/extensions/styling.md:12`).
- Mock parts: include the "Projects N" header with the pin and the amber dot in the collapsed footer. Rows show the folder name, as the sidebar header does (the fork has no `prettyName`). Leave out the row menu, the stats tooltip, the loading skeleton and upstream's four extension points.
- Link rule: the page's own protocol; loopback means `127.0.0.1`, `localhost`, `[::1]` and `*.localhost`, as upstream `links.web.ts`.
- Removed as too much: the command-dialog helper and `useAction` mechanism lines, the "another rail wins" case (no extension fills `shell.rail` here; AGENTS.md forbids fallbacks for absent cases), and the separate `Origin` header criterion (merged into the status criterion).

Refinement in progress, #6376. Status-read decision of the user (review finding 3, the conflict with `docs/extensions/actions.md:103-104`): the server calls each other local instance's `status` action over loopback with that instance's own origin, as upstream does. `docs/extensions/actions.md` joins the Files list with one sentence that permits one instance's server to read another local instance's `status` this way, with the reason (no other read path: `host.projects()` never reads another project's SQLite). Only the implementation makes that sentence true, so it is a criterion of this task, not a landing from the refinement branch. Rejected: no live state for other projects, because the live state is the main value of scope B.

Approved by the user on 2026-12-16 in #6376.
Rejected: scope A (minimal swatches only): the user chose scope B with live state and the picker.
Rejected: scope C (full port with remotes, GitHub labels, stats bar, phone button): the user chose scope B.
Rejected: upstream's link rule (Tailscale port or no link): Tailscale is off and the user reaches the UI through remoteAccess.origins.
Rejected: upstream's colour rule (colourOf): the current project would show two colours next to the sidebar's swatch.
Rejected: no live state for other projects: the live state is the main value of scope B.
Rejected: a follow-up task for the parts that scope B leaves out: the user declined it; they are non-goals.

Refinement review (refinement-review #6875, 12 findings, 4 too-much findings):
- Colour clash with the sidebar swatch: User decision, Decision 4, Non-goal on upstream's colour rule, criterion 6.
- Loopback status call against docs/extensions/actions.md:103-104: User decision, Decision 5, Files line for actions.md, criterion 15.
- A preview sees only its own home: Fixed, criteria 10 to 12 use three supervised scratch servers on one scratch ULTIMATE_USER_HOME.
- Picker check did not test Enter and tested the command library filter: Fixed, split into criteria 8, 9 and 11.
- Opening check could pass without the pageshow handler: Fixed, criteria 12 and 13; the state also clears after 15 s (Approach).
- Pin check did not prove sharing: Fixed, criterion 3 uses two fake hosts on one user home.
- Status check waited in real time: Fixed, criterion 2 uses an injected time limit.
- useAction every does not stop while hidden: Fixed, Approach states the behavior without the mechanism.
- Glow style inside the extension conflicts with docs/extensions/styling.md: Fixed, Choices: an existing animation, no CSS.
- Mock parts without stated scope: Fixed, header and footer dot in Approach; row menu, stats tooltip, skeleton and extension points in Non-goals and Choices; folder names as the sidebar.
- Link rule protocol and loopback hosts unnamed: Fixed, Approach Links line.
- Opening state without expiry: Fixed, 15 s in Approach.
- Too much (helper names, useAction mechanism, another-rail case, separate Origin criterion): Fixed, removed; Origin merged into criterion 2.
Final criteria check: each criterion has one evidence kind and can be proved before submission; no post-landing check. Documentation check: the link rule goes in extensions/projects/README.md (criterion 14), the loopback status read in docs/extensions/actions.md (criterion 15); both need the implementation, so the branch writes them.

Implementation, #7912, commit 72e3fcaf.

Evidence per criterion (fast tests: `pnpm test extensions/projects/`, 4 files, 30 tests passed at 72e3fcaf; failing run on base 9fc5c677 with only the tests: 4 files failed, modules missing):
1. `extensions/projects/test/server.test.ts` "lists each running project with its URL, marks this one, and leaves out a stopped one": current, running and stopped project; the answer holds the first two with their URLs, only the first `current: true`. Passed.
2. server.test.ts "reads each other instance's status with its own origin, and lists one that does not answer in time without it": fake fetch answers 403 unless `Origin` is the instance's own origin, else `busy: 2, questions.count: 1`; injected time limit `() => AbortSignal.abort()`; row `busy: 2, waiting: 1`, the hung instance's row has neither; the request is POST `/api/extensions/status/actions/status`, JSON, `{ args: {} }`. Passed. Also "lists this instance without live state while its status fails" and "takes only counts from a status answer".
3. server.test.ts "shares the pin between the instances on one machine, and refuses a pin that is not a boolean": two fake hosts on one temp user home; `pin {pinned: true}` on the first, `pin {}` on the second answers `{pinned: true}`; the file `~/.ultimate/projects-rail.json` holds it; `pinned: 'yes'` fails with `pinned must be a boolean`. Passed.
4. `test/links.test.ts`: no link for the current project; `http://127.0.0.1:4748/` from `localhost` (and `127.0.0.1`, `[::1]`, `*.localhost`); `http://192.168.1.151:4748/` from `192.168.1.151`; names that only look like loopback go to the page host. Passed.
5. `test/web/rail.test.ts` "renders nothing with fewer than two projects" and "renders nothing on a phone" (renderToStaticMarkup). Passed.
6. rail.test.ts "shows one swatch per project in list order, in the sidebar colour, with its live state": four projects; order, `background-color` equal to the sidebar rule, `aria-current` only on the current one, the amber ring on rows 2 and 4, the glow only on row 3, the wider ringed current swatch. Passed.
7. rail.test.ts "shows the header, each name and port, the waiting count and the footer sum when open": "Projects 4", `workspace :4748 1`, `1 for you · 2 working`. Passed.
8. `test/web/picker.test.ts` "registers Go to project…, which opens the picker" and "offers one entry per running project, by its name, with its state". Passed.
9. picker.test.ts "opens the chosen project in this tab on Enter and in a new tab on mod+Enter" (`openWith`, `newTabChoice`) and "goes to the project in this tab with the opening state, or in a new tab" (`go`). Passed.
10. Three supervised scratch servers (`my-app` :4791, `billing-service` :4792, `docs-portal` :4793) from this worktree, `ULTIMATE_USER_HOME=/tmp/ult135-scratch`, each with its default `ULTIMATE_HOME` under `$U/.ultimate/projects/<name>-<8hex>`, `"onboarding": false`. Real `list` across them: each instance lists all three, with `busy` and `waiting` read over loopback. Screenshots `c7912-rail-collapsed.png` and `c7912-rail-open.png` (hover), with live states from a browser route that set `waiting: 1` on billing-service and `busy: 2` on docs-portal in the real answer: amber ring and count, footer `1 for you · 1 working`, amber dot. `c7912-zoom-a.png`/`-b.png`: the glow rises and falls. Light theme: `c7912-light.png`.
11. ⌘K "Go to project…", typed `docs`: only docs-portal (`c7912-picker.png`); Enter opened `http://127.0.0.1:4793/` in this tab. ⌘+Enter on `billing` opened `http://127.0.0.1:4792/` in a new tab, this tab stayed, the picker closed.
12. `c7912-opening.png`: the clicked row says "opening…", its swatch and edge bar pulse, and the brand bar runs along the top. Method drift: a held response (Playwright route that never answers) freezes the old page for CDP in headless Chromium, so no screenshot could be taken; the check instead stopped the link's default navigation with a window click listener after the rail's click handler ran, which leaves the page in the same state as a held response.
13. rail.test.ts "clears the opening state when Back restores the page" (`pageshow` with `persisted: true` clears it, `persisted: false` does not, and the removal works) and "clears the opening state 15 s after the latest click" (fake timers). Passed.
14. `extensions/projects/README.md` written.
15. `docs/extensions/actions.md`: one paragraph after the browser-only rule.
Also checked in the browser: the pin keeps the rail open at 272 px after the pointer leaves, and another instance's `pin {}` answered `{pinned: true}`; unpin wrote `false`.

Screenshots are in `/tmp/playwright-cli/` on this machine (c7912-*.png).

Drift from the plan:
- `tsconfig.web.json` (outside the Files list) gains `extensions/projects/links.ts`: the web type check lists each browser-safe `.ts` file, as it does `extensions/instance/links.ts`. Without it `vp check` fails with TS6307.
- Criterion 12 method, above.
- The code keeps a copy of the sidebar's `projectSwatch` in `rail.tsx`, because `extensions/lineage/` must not change and does not export it.

Mutation: 352 killed, 40 survived, 30 no coverage; server.ts and links.ts 100 percent. The rest are Tailwind class strings (look, screenshots) and DOM event wiring (no DOM in the fast suite; the logic is in tested functions; wiring checked in the browser). Correction to the commit message: picker.tsx:85 `useState('')` is not equivalent; it is browser-verified (the picker highlights the first entry). The two `formatKeys(...)[0]?.join` mutants were applied by hand with it and the 30 tests passed.

Evidence screenshots attached (#7912): [rail collapsed](../assets/ULT-135/evidence-rail-collapsed.png), [rail open by hover](../assets/ULT-135/evidence-rail-open.png), [working glow frame a](../assets/ULT-135/evidence-glow-a.png) and [frame b](../assets/ULT-135/evidence-glow-b.png), [picker with filter](../assets/ULT-135/evidence-picker-filter.png), [opening state](../assets/ULT-135/evidence-opening.png), [pinned rail](../assets/ULT-135/evidence-pinned.png).

Review, #9323, range 9fc5c677..72e3fcaf: APPROVED
- [P3] Real LAN IP in the README, extensions/projects/README.md:13: fixed in c5c91f9f (192.0.2.10). The tests keep the address that criterion 4 names.
- [P3] Ignored static `pollActions` with no named test, extensions/projects/server.ts:89: fixed in c5c91f9f (server.test.ts asserts both actions are polls).
- [P3] Equivalent mutants without hand-applied proof, picker.tsx:74 and 124: fixed in c5c91f9f (run recorded in its message: applied by hand, 30/30 passed); picker.tsx:85 reclassified as browser-verified, not equivalent.
- [P3] Back wiring unverified, extensions/projects/rail.tsx:65: no change: browser check recorded in c5c91f9f; Back reloads the page (no back-forward cache restore), and no opening state shows; the `pageshow` path cannot be observed in Chromium today.
- [P3] Surviving mutant on the pinned width, extensions/projects/rail.tsx:152: fixed in c5c91f9f (rail.test.ts asserts `w-14` and `w-68`).
Decisions: none on findings. Open: the user's approval of the `tsconfig.web.json` line (outside the Files list), asked on a card.

Review follow-up, #9323, range 72e3fcaf..c5c91f9f: APPROVED. Earlier findings 1, 2, 3 and 5 fixed; finding 4 closed with the recorded Back check, the cache-restore path accepted as unobservable. No new finding. The reviews cover 9fc5c677..c5c91f9f.

Back check (#7912): on the scratch servers, a real row click from :4791 to :4792, then Back: the page reloaded (`restoredFromCache: false`), no opening bar, no "opening…".

Scope decision of the user (#7912, card 73): approved the `tsconfig.web.json` line `"extensions/projects/links.ts"`, outside the Files list. Rejected: rename `links.ts` to `links.tsx`.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-16T11:48:17Z

---

Landing audit #9654 checked c5c91f9: passed.
- Criterion 1: met. The notes name the passing server.test.ts test that covers current, running and stopped projects. The commit shows 30 tests passed at 72e3fcaf and 32 at c5c91f9f.
- Criterion 2: met. server.test.ts uses a fake fetch with Origin-dependent 403, busy 2 and waiting 1, and an injected abort signal for the hung instance. The tests passed.
- Criterion 3: met. server.test.ts uses two fake hosts on one temporary user home and checks the `pinned must be a boolean` failure. The tests passed.
- Criterion 4: met. links.test.ts covers the three link cases of the criterion and passed.
- Criterion 5: met. rail.test.ts has renderToStaticMarkup tests for fewer than two projects and for a phone. They passed.
- Criterion 6: met. rail.test.ts renders four projects and checks order, colour, current marker, amber ring and glow. It passed.
- Criterion 7: met. rail.test.ts checks the open rail for 'Projects 4', `workspace :4748 1` and `1 for you · 2 working`. It passed.
- Criterion 8: met. picker.test.ts checks that the command is registered and that the list holds one entry per project. It passed.
- Criterion 9: met. picker.test.ts checks Enter for this tab and mod+Enter for a new tab. It passed.
- Criterion 10: met. The notes link evidence-rail-collapsed.png and evidence-rail-open.png. The commit and notes say they came from three scratch servers that share one scratch ULTIMATE_USER_HOME. The files exist in the ledger assets.
- Criterion 11: met. The notes link evidence-picker-filter.png and record that Enter opened the other project's page in this tab. The commit and notes record the ⌘Enter new-tab check as well.
- Criterion 12: met. The notes link evidence-opening.png, which shows the 'opening…' row and the brand bar. The held-back response was simulated by stopping navigation, and the notes and divergence disclose this. The screenshot shows the required state.
- Criterion 13: met. rail.test.ts has a test that the opening state clears on `pageshow` with `persisted: true` and does not clear with `persisted: false`. It passed.
- Criterion 14: met. I read extensions/projects/README.md at the tip. It covers the rail, the picker, the link rule with its reason, the two actions with arguments, the pin file and the loopback `status` read.
- Criterion 15: met. The diff to docs/extensions/actions.md adds a paragraph after the browser-only rule. It permits the loopback `status` read with the instance's own Origin and gives the reason.
- Criterion 16: met. The Review sections cover 9fc5c677..72e3fcaf and 72e3fcaf..c5c91f9f, so they end at the tip. All findings are P3; the notes record four as 'fixed in c5c91f9f' and one as 'no change' with a reason. The commit c5c91f9f is in the range.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 191fadf171f1e22f20c9d8bd803dbe1797b0b6f3 on ulti-agent-main (#4903), 3 commits.

The new React `projects` extension fills the `shell.rail` slot and adds the command palette entry "Go to project…". `list` reports each running project with its URL and, from loopback `status` reads, its `busy` and `waiting` state. `pin` is shared through `~/.ultimate/projects-rail.json`. The README and `docs/extensions/actions.md` document the link rule and the loopback `status` read. The fast tests passed (32 tests at the tip, 30 at the first commit). Screenshots from three scratch servers show the rail, the picker and the opening state. A recorded code review covers the tip and has only P3 findings, all closed. Limits: the held-back response in criterion 12 was simulated by stopping the navigation, and the `pageshow` cache-restore path cannot be observed in Chromium, so only a fast test covers it.
<!-- SECTION:FINAL_SUMMARY:END -->
