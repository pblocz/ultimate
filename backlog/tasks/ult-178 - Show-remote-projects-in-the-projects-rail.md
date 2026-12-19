---
id: ULT-178
title: Show remote projects in the projects rail
status: Done
assignee: []
created_date: '2026-12-19T16:07:57Z'
updated_date: '2026-12-19T18:27:17Z'
labels:
  - ui
dependencies: []
type: feature
ordinal: 213000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
User's words: "Let's create a task to extend the rails for projects with remote projects. We have two projects here in docker and would like a way to connect them".

Today the rail lists only the projects of the same machine. The `projects` extension's `list` action calls `host.projects()`, which reads the folders and lock files under `~/.ultimate/projects` (`server/project.ts`, `projects()`). Each Docker container has its own `~/.ultimate`, so a container's rail shows only its own project. A remote Ultimate is reachable by URL, and the rail's link rule already builds a link to the page's host on a project's port, but there is no setting or action that adds a remote project to the rail.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The list returns every running local project first, in its current order, then each valid remote project from the user setting `remoteProjects` in setting order, with its configured name, URL origin and remote marker; local rows carry neither the remote nor the offline marker. Check: one fast test in `extensions/projects/` with a fake host and a temporary user home whose `settings.json` holds two remote entries: the local rows come first unchanged, then the two remote rows in setting order with `remote: true`, their configured names and origins, and neither is current; rewriting `settings.json` to a third entry and calling `list` again shows the new row without a restart.
- [x] #2 Only valid entries from user settings add remote rows, and an invalid entry reports one notice naming its value, once while the server runs. A missing or unparseable settings file, a non-object `remoteProjects`, and any `remoteProjects` in project settings add no remote rows; a blank project name and a value that is not an `http:` or `https:` URL are skipped with that notice; valid entries remain. Check: one fast test in `extensions/projects/` with temporary settings files, a fake host and a fake notice collector: each bad source or entry adds no row, the valid entry appears, a second list call reports no second notice, and the local list still returns.
- [x] #3 A remote entry whose URL origin repeats a running local project's origin or an earlier remote entry is skipped, and the first valid entry stays. Check: one fast test in `extensions/projects/` with a local project and two remote entries sharing origins: only the first valid entry for each origin appears.
- [x] #4 For each remote project, the local server posts to `<origin>/api/extensions/status/actions/status` with `Origin: <origin>`, `Content-Type: application/json` and body `{ "args": {} }`, and `busy` and `questions.count` from the answer become the row's live state. Check: one fast test in `extensions/projects/` with a fake fetch: the request URL, method, headers and body are as stated, and an answer `{ busy: 2, questions: { count: 1 } }` gives a row with `busy: 2` and `waiting: 1`.
- [x] #5 A remote project whose status read fails or does not answer in time is still listed with an offline marker and no live state; the local rows still return and the next list call asks it again. Check: one fast test in `extensions/projects/` with a fake fetch and an injected aborted timeout, covering a timeout, a 403 refusal and a 200 answer without a usable `busy`: each remote row has `offline: true` and no busy or waiting, the local row is unchanged, and a second list call makes a second status request for each.
- [x] #6 The local link rule does not change: no link for the current project, an other local project links to its loopback URL on a loopback page, and on another page it links to the page's host and that project's port. Check: the existing fast tests for the local link rule pass unchanged on the base revision and after the change.
- [x] #7 A remote project links to its configured URL from every page: from a loopback page and from a page on another host it gives the configured URL origin plus `/`. Check: one fast test in `extensions/projects/`: a remote project at `https://laptop.tailnet:8443` gives `https://laptop.tailnet:8443/` from a loopback page and from a page on `192.0.2.10`, and a remote project at `https://metrics.example.com` gives `https://metrics.example.com/`.
- [x] #8 The rail shows local and remote rows in one flat list, with the local projects first and configured remote projects after them; a remote row shows its configured name and, on the second line, `host:port` or `host` when the URL has no explicit port, with `offline · ` before an offline address. One local project and one remote project show the rail with both rows, and the current local row stays the only current row with its brand bar. Check: one fast render test in `extensions/projects/` with a two-row list and a mixed list: both rows appear for the two-row case, the mixed order is local first then remote, the second-line text matches, and only the local current row has `aria-current` and the brand bar.
- [x] #9 A waiting remote row shows the amber ring and waiting count, a working remote row shows the glow, an offline remote row has a transparent dashed swatch and keeps its link, and the footer's waiting and working totals include remote rows. Check: one fast render test in `extensions/projects/` with a mixed list containing a waiting remote, a working remote and an offline remote: the existing ring, count, glow and dashed-swatch classes, the kept link, and the footer numbers are as stated, and no remote row has `aria-current`.
- [x] #10 The phone's Projects column shows the same flat rows and appears with one local project and one remote project. Remote rows follow local rows with their configured name, address, waiting count or working dot, and `offline · ` before an offline address; the current local row keeps `this tab` and no link, and every remote row keeps its link. Check: one fast render test in `extensions/projects/` with a two-row list and a mixed list containing working, waiting and offline remote rows: the column appears for the two-row case, the row order, names, addresses, state text and classes, current row's `aria-current` and missing link, and each remote link are as stated.
- [x] #11 The picker lists remote projects with local ones, filtered by name, shows each remote address in place of `:port` with `offline · ` when offline, and opens a remote project's configured URL in this tab and in a new tab. Check: one fast test in `extensions/projects/`: the picker renders a mixed list and its remote entry text includes the address and offline prefix, and choosing a remote entry assigns the configured URL in this tab and opens it in a new tab.
- [x] #12 The rail, phone Projects column and picker match the approved mock for local and remote rows in the open, collapsed and offline states. Check: screenshots recorded in the task notes before submission, from a running server built from the branch's worktree with a temporary user home holding local projects and remote entries plus a small stub HTTP server for a remote that answers `status` and one that does not, at desktop width for the open and collapsed rail and at phone width 390 px for the Projects column, show the configured names, second-line addresses, waiting ring and count, working glow, offline dashed swatch and `offline · ` prefix, with the existing row sizes and rail widths.
- [x] #13 The settings and projects documentation explains `remoteProjects` and the remote rows: `docs/settings.md` lists the key in the user-only list with the reason that a repository must not choose network destinations, its flat shape, its URL rule, its empty default and that changes apply without restart; `extensions/projects/README.md` updates its opening line, its "rows in the order of `host.projects()`" sentence and its "two or more" sentence for local plus remote rows, and describes the flat remote rows, the link rule, the offline row, the status read and the requirement that the remote URL is in that instance's `remoteAccess.origins`. Check: read both documents; each named point appears.
- [x] #14 The actions and root documentation record the narrow remote status read and its reason: `docs/extensions/actions.md` widens its loopback-only exception to a server read of another instance's `status` at a URL admitted by that instance's `remoteAccess.origins`, and the root `README.md` replaces its blanket statement that Ultimate does not read another running instance with this narrow read while still excluding codemode reads and project messages. Check: read both documents; each named point appears.
- [x] #15 The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.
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

The projects rail, the phone's Projects column and the "Go to project…" picker list only the running Ultimate instances that share this machine's `~/.ultimate/projects` folder (`host.projects()`). Each Docker stack has its own user home, so a stack's rail shows only its own project. When two projects run in separate Docker stacks, no rail shows the other project, and there is no setting or control that adds a remote project.

**Why:** The user's words: "Let's create a task to extend the rails for projects with remote projects. We have two projects here in docker and would like a way to connect them". Success: each stack's rail lists its local projects and the remote projects the user has configured, and one click opens a remote project.

### Outcome

The rail, the phone's Projects column and the "Go to project…" picker list every running local project and every project named in the user setting `remoteProjects`, in one flat list. Each remote row shows its configured name, opens its configured URL, and shows live state from that remote's `status` action. A remote project that does not answer stays in the list with an offline mark.

### Approach

The `projects` extension keeps ownership. Its `list` action returns the running local projects as today, then reads `remoteProjects` from `~/.ultimate/settings.json` and appends one row for each valid entry. The setting is a flat object from project name to URL, for example `{"assist": "https://host:8443"}`. Entries keep setting order. A value that is not an object counts as unset; a missing or unreadable settings file counts as unset too. An entry with a blank name or a value that is not an `http:` or `https:` URL is skipped and reports one notice naming the invalid value, once while the server runs; valid entries remain. A remote entry whose URL origin repeats a running local project's origin or an earlier remote entry is skipped. A valid URL is normalized to its origin. Project settings are never read for this key, so a repository cannot add network destinations. There is no new screen for adding or removing entries.

`RunningProject` in `refs.ts` gains `remote?: true` for a configured remote row and `offline?: true` when its status read got no usable answer; local rows do not set either. The rail and phone column keep their existing rule that shows them only with two or more projects, and the count includes local and remote rows: one local project and one configured remote project show both surfaces, and a configured offline remote still counts.

For each remote entry, the local server posts to `<origin>/api/extensions/status/actions/status` with `Origin: <origin>`, `Content-Type: application/json` and body `{ "args": {} }`, and gives it 1.5 seconds. `busy` and `questions.count` from the answer become the row's live state, as for another local instance. The remote instance must admit its own origin in `remoteAccess.origins`; otherwise the read is refused and the row shows offline. A failed or timed-out read, a refusal such as 403, or an answer without a usable `busy` marks that remote row offline and leaves its link in place. It does not delay or remove the local rows, and the next poll asks again. All remote reads run concurrently.

The existing link rule stays as it is for local projects. For a remote project, the link is the configured URL origin plus `/` from every page, whether the page is on loopback or on another host. A remote row uses the existing opening state and bar and is never the current project.

The look is a flat list with local projects first and configured remote projects after them, without machine labels or groups. A remote row uses the sidebar's colour rule for its configured name and the existing waiting ring, count and working glow. An offline remote row has a transparent dashed swatch, `offline · ` before its address, and keeps its link. On the open rail's second line, local rows keep `:port`; remote rows show `host:port`, or `host` when the URL has no explicit port. The phone's Projects column and the picker show the same rows, with the remote address in place of `:port` and `offline · ` when offline. The rail footer's waiting and working totals include remote rows. The mock below shows the intended look; it is a mock, not the built feature. The desktop image also contains the phone column; the phone image is at 390 px.

![Mock: open rail, collapsed rail and phone Projects column with remote projects](../assets/ULT-178/mock-rail-desktop.png)

![Mock: phone Projects column at 390 px with remote projects](../assets/ULT-178/mock-phone.png)

Reuse: the existing `projects` row components and poll; the existing `status` action shape; the existing sidebar colour rule; `readSettings` from `lib/settings.ts`; and the existing opening state. No new extension, dependency or stylesheet rule is added, and no `lib/remote.ts` peer layer is copied.

Documentation: `docs/settings.md` documents `remoteProjects`; `extensions/projects/README.md` describes the remote rows, links, offline rows, the two-or-more count, and the status read; `docs/extensions/actions.md` records the narrow server read of another instance's `status`; and the root `README.md` replaces its blanket statement that Ultimate does not read another running instance with this narrow read and the features it still excludes.

### Scope

**Size:** one branch, `extensions/projects` and three documentation files. The work stays in one module; tests and documentation do not add a module. No split is needed.

**Non-goals:**
- Do not add machine groups, machine labels or a setting shape with machine names. The user may ask for that later.
- Do not discover all projects on a remote machine (`projects/list { local: true }`). Only configured entries appear.
- Do not add controls to add, edit or remove remote projects. The user setting is the only configuration.
- Do not add upstream's other cross-machine features: codemode `{ project }` reads, project messages, update or launcher forwarding, or a shared `lib/remote.ts`. Full cross-instance communication stays deferred in `plans/cross-instance-communication.md`.
- Do not add Tailscale ports or a port registry; links use the configured URL.
- Do not change local project discovery, local status reads, or the link rule for local projects.
- Do not change the `status` action or another extension's actions; this task only reads `status`.
- Do not add new CSS, and do not change the rail, row or phone widths.

**Files:**
- `extensions/projects/`: the server list and setting read, the status read, the link rule, the rail, the phone Projects column, the picker, `README.md`, and tests.
- `docs/settings.md`: the `remoteProjects` key, in the user-only list with its reason.
- `docs/extensions/actions.md`: the narrow remote `status` read; the file currently permits only a loopback read of another local instance's `status`.
- `README.md`: the narrow remote read statement.

**Related tasks:**
- ULT-135 Port the upstream projects rail to React: built the rail and picker and left other machines out.
- ULT-150 Add a direct way to see and switch projects on a phone: built the Projects column, which shares the same list and shows remote rows.

No milestone change: the existing milestones do not fit the projects list.

### Decisions

1. The existing local project list stays and configured remote projects are added; both work together. Remote projects are configured one by one, each with its own name, and the list stays flat for now with no machine groups; grouping can come later. [user]
2. Configuration is a flat user setting in `~/.ultimate/settings.json`, each key a project name and each value its URL. There is no add or remove screen, and the name is explicit rather than `remotes` to avoid confusion with other remote settings. Draft key: `remoteProjects`. [user]
3. Remote rows show live state from the remote's `status` action. The local server posts to the remote URL's `/api/extensions/status/actions/status` with that URL's origin as `Origin`, waits at most 1.5 seconds, and reads `busy` and `questions.count`. A remote that does not answer stays listed with an offline mark and keeps its link. The README, `docs/extensions/actions.md` and settings docs record this narrow allowed read, and the remote URL must be in that instance's `remoteAccess.origins`. [user]
4. The task stays on the projects list. It does not bring back upstream's codemode reads, project messages, update or launcher forwarding. [user, by choosing the projects list scope]
5. An invalid `remoteProjects` entry is skipped with one notice naming the invalid value, once while the server runs, and valid entries remain. [user]

### Choices I made

- The setting key is `remoteProjects`, a flat object with project names as keys and URL strings as values. The key is explicit to match the user's request.
- Local running projects come first in their current order; configured remote projects follow in setting order.
- Only user settings are read for `remoteProjects`; trusted project settings never add remote rows. A repository must not choose network destinations for the rail.
- A remote entry whose URL origin repeats a running local project's origin or an earlier remote entry is skipped, and the first valid entry stays. Row keys stay unique and one destination appears once.
- The status read uses a 1.5 second limit per remote, runs concurrently for all remote entries, and has no long-lived cache: an unanswered remote is marked offline for that poll and asked again on the next poll. This matches the existing local other-instance read behavior.
- The configured URL is treated as the remote project's address; no path is kept, and the link opens the URL origin plus `/`. This matches how Ultimate serves a project at the root of its origin.
- The same flat list feeds the rail, the phone's Projects column and the picker, because all three read the existing `list` action. Remote rows appear in all three surfaces.
- Open rows show `:port` for local projects and `host:port` for remote projects, with `host` alone when the URL has no explicit port. A leading `offline · ` marks an offline remote in the second line and title. This makes the destination clear without a new label or column.
- No new CSS is added; row styles, rail widths and opening behavior stay as today.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Refinement in progress, #324186. Investigation only, no decision yet: upstream `HazAT/ultimate` `main` lists remote projects from the user setting `remotes` (`{ "<machine>": { "<project>": "<url>" } }`, `lib/remote.ts`). `projects/list` takes `{ local?: boolean }`: without it, the answer is local running projects then each remote machine's projects; with `local: true`, local only. The server asks each remote entry URL with `projects/list { local: true }` by POST to `/api/extensions/projects/actions/list` with `Origin` set to that URL's origin. A machine's first read waits up to 2 s; later reads refresh in the background every 3 s and return the last answer; an offline machine retries after 10 s. If no entry answers, the machine's configured entries show as offline rows. Upstream links a remote row with `https://<host>:<tailnetPort>/?conversation=` from `~/.ultimate/tailscale.json`, and leaves out remote projects without a `tailnetPort`. The rail groups rows by machine (initials collapsed; wide label with dot, machine name and offline), shows the machine beside repeated project names, and gives offline rows dashed swatches and no link. The picker groups by machine (`This machine` for local), filters by project or machine name, and marks offline groups. This fork has no Tailscale extension, port registry or `tailnetPort`; remote pages use `remoteAccess.origins` and reverse proxies, and a configured URL can map one project (for example port 8443 to one container). Open question: which adaptation to build.

Refinement in progress, #324186. Investigation of upstream's other cross-machine features, no decision yet: upstream `HazAT/ultimate` `main` shares `lib/remote.ts` across several features, all driven by the same user `remotes` setting (`{ machine: { project: url } }`), with `locate()` resolving a project locally, over loopback or at a remote URL, and `postAction()` posting JSON to `<url>/api/extensions/<extension>/actions/<action>` with the target's own `Origin`, a 30 s timeout and a 1 MiB response cap. The features: (1) `projects` rail/picker list other machines' running projects; (2) codemode `{ project, machine? }` reads another running project read-only (`system`, `conversations`, `entries`, `search`, `trace`, `traceTree`, `doc`, `agents`) through the target's `codemode.read` action; (3) messages: `message {to: 'project:<name>', text, machine?}` sends a one-way message to another project's @ultimate through its `messages.remote` action, with a receipt key for dedup and sender labels; (4) `update` reads update status from one project per remote machine and requests a remote update; (5) `launcher` forwards `start`, `wake`, `stop` and `restart` to a machine in `remotes` when `launcher.allowRemote` is true on the destination; (6) cloud uses the machine name and satellites can be named in `remotes`. Upstream authenticates across machines through Tailscale Serve and `tailscale.allow`; it builds remote rail links from `tailnetPort`. Our fork has none of these features: no `lib/remote.ts`, no launcher or update extensions, no Tailscale extension. Cross-instance messages are removed (`extensions/messages/README.md`: old messages still render, answers fail, no network call), codemode reads with `{ project }` or `{ machine }` fail with `Reads of another project are not supported`, and `README.md` says Ultimate does not read or message another running instance; a future optional extension can add that. `plans/cross-instance-communication.md` in `/repo` is deferred and does not authorize implementation; its future design puts peer configuration, authentication, protocol and any listener in one optional cross-instance extension, with explicit operations and no arbitrary extension-action forwarding. Open questions: scope of ULT-178 (rail only versus broader remote communication, which would reopen that plan) and the URL adaptation for the rail.

Refinement in progress, #324186. Scope decision of the user (message 3200): ULT-178 keeps the existing list of all running projects on this machine and adds configured remote projects; both work at the same time. Remote projects are configured one by one, each with its own name. For now the project list stays flat, one name per project, with no machine groups or labels; that grouping can expand later. Draft direction proposed in the playback, not yet confirmed: the same flat list feeds the rail, the phone's Projects column and the Go to project picker; local projects stay first in their current order and configured remote projects follow; each remote row shows its configured name, opens its configured URL, and takes live state from the remote `status` action; a remote that does not answer stays listed with an offline mark. Open points: how remote projects are configured (user setting only or a UI control), the setting key and shape, and offline behavior.

Refinement in progress, #324186. Configuration decision of the user (message 3202): use a flat user setting in `~/.ultimate/settings.json`; each key is a project name and each value is its URL. The user asked for an explicit setting name, not `remotes`, because other settings already use remote names. Draft key: `remoteProjects`, a flat object `{ "<project name>": "<url>" }`. No UI control adds or removes entries. Local projects stay first, and configured remote projects follow in a flat list without machine groups. Draft details not yet confirmed by the user: a `remoteProjects` value that is not an object is treated as unset; entries without a non-empty name and an `http:` or `https:` URL are skipped; the URL is normalized to its origin; user settings only, never project settings. Open point: whether remote rows read the remote `status` action for live state, which conflicts with the README statement and the deferred cross-instance plan, or have no live state.

Refinement in progress, #324186. Review findings resolved on Draft 1 (unapproved). User decision (message 3216): an invalid `remoteProjects` entry is skipped with one notice naming the invalid value, once while the server runs, and valid entries remain; draft Decisions 5, Approach and criterion 2.
- Two-or-more threshold: Fixed. Approach says the count includes local and remote rows and one local plus one remote shows the rail and phone column; criteria 8 and 10 test it; criterion 13 names the projects README sentence. This follows the user's two-stack case and the existing list-length check.
- Row markers: Fixed. Approach names `RunningProject` fields `remote?: true` and `offline?: true`; criteria 1 and 5 assert them.
- Status failure cases: Fixed. Approach and criterion 5 cover a timeout, a 403 refusal and a 200 answer without a usable `busy`.
- Settings file and invalid entry cases: Fixed. Approach and criterion 2 cover missing or unparseable settings files and invalid entries.
- Duplicate origins: Fixed. Choices and criterion 3 skip a remote entry whose origin repeats a running local project or an earlier remote entry.
- Settings changes without restart: Fixed. Criterion 1 rewrites settings.json and calls list again.
- Screenshot rig and location: Fixed. Criterion 12 names a stub HTTP server for a remote that answers status and one that does not, and records screenshots in task notes before submission.
- Docs: Fixed in draft criterion 13 (docs/settings.md user-only list with the reason; projects README opening line, host.projects order sentence and two-or-more sentence; remote rows, link rule, offline row, status read and remoteAccess requirement) and criterion 14 (actions.md loopback-only exception widened to the admitted remote origin; root README blanket statement replaced and still excludes codemode reads and project messages). No change: `extensions/status/README.md` line 39 already states the remote status call and the remoteAccess.origins requirement.
- Too much: Fixed. Criterion 6 stays only as the local link regression guard; duplicate Choices bullets were removed (colour rule, footer totals, opacity, brand bar); criterion 9 names existing classes; no machine-label assertions remain in the render criteria and the visual criterion compares with the mock.

Draft 1 (unapproved), #324186

### Problem

The projects rail, the phone's Projects column and the "Go to project…" picker list only the running Ultimate instances that share this machine's `~/.ultimate/projects` folder (`host.projects()`). Each Docker stack has its own user home, so a stack's rail shows only its own project. When two projects run in separate Docker stacks, no rail shows the other project, and there is no setting or control that adds a remote project.

**Why:** The user's words: "Let's create a task to extend the rails for projects with remote projects. We have two projects here in docker and would like a way to connect them". Success: each stack's rail lists its local projects and the remote projects the user has configured, and one click opens a remote project.

### Outcome

The rail, the phone's Projects column and the "Go to project…" picker list every running local project and every project named in the user setting `remoteProjects`, in one flat list. Each remote row shows its configured name, opens its configured URL, and shows live state from that remote's `status` action. A remote project that does not answer stays in the list with an offline mark.

### Approach

The `projects` extension keeps ownership. Its `list` action returns the running local projects as today, then reads `remoteProjects` from `~/.ultimate/settings.json` and appends one row for each valid entry. The setting is a flat object from project name to URL, for example `{"assist": "https://host:8443"}`. Entries keep setting order. A value that is not an object counts as unset; a missing or unreadable settings file counts as unset too. An entry with a blank name or a value that is not an `http:` or `https:` URL is skipped and reports one notice naming the invalid value, once while the server runs; valid entries remain. A remote entry whose URL origin repeats a running local project's origin or an earlier remote entry is skipped. A valid URL is normalized to its origin. Project settings are never read for this key, so a repository cannot add network destinations. There is no new screen for adding or removing entries.

`RunningProject` in `refs.ts` gains `remote?: true` for a configured remote row and `offline?: true` when its status read got no usable answer; local rows do not set either. The rail and phone column keep their existing rule that shows them only with two or more projects, and the count includes local and remote rows: one local project and one configured remote project show both surfaces, and a configured offline remote still counts.

For each remote entry, the local server posts to `<origin>/api/extensions/status/actions/status` with `Origin: <origin>`, `Content-Type: application/json` and body `{ "args": {} }`, and gives it 1.5 seconds. `busy` and `questions.count` from the answer become the row's live state, as for another local instance. The remote instance must admit its own origin in `remoteAccess.origins`; otherwise the read is refused and the row shows offline. A failed or timed-out read, a refusal such as 403, or an answer without a usable `busy` marks that remote row offline and leaves its link in place. It does not delay or remove the local rows, and the next poll asks again. All remote reads run concurrently.

The existing link rule stays as it is for local projects. For a remote project, the link is the configured URL origin plus `/` from every page, whether the page is on loopback or on another host. A remote row uses the existing opening state and bar and is never the current project.

The look is a flat list with local projects first and configured remote projects after them, without machine labels or groups. A remote row uses the sidebar's colour rule for its configured name and the existing waiting ring, count and working glow. An offline remote row has a transparent dashed swatch, `offline · ` before its address, and keeps its link. On the open rail's second line, local rows keep `:port`; remote rows show `host:port`, or `host` when the URL has no explicit port. The phone's Projects column and the picker show the same rows, with the remote address in place of `:port` and `offline · ` when offline. The rail footer's waiting and working totals include remote rows. The mock below shows the intended look; it is a mock, not the built feature. The desktop image also contains the phone column; the phone image is at 390 px.

![Mock: open rail, collapsed rail and phone Projects column with remote projects](/home/node/refine/ULT-178/c324186-mock-rail-desktop.png)

![Mock: phone Projects column at 390 px with remote projects](/home/node/refine/ULT-178/c324186-mock-phone.png)

Reuse: the existing `projects` row components and poll; the existing `status` action shape; the existing sidebar colour rule; `readSettings` from `lib/settings.ts`; and the existing opening state. No new extension, dependency or stylesheet rule is added, and no `lib/remote.ts` peer layer is copied.

Documentation: `docs/settings.md` documents `remoteProjects`; `extensions/projects/README.md` describes the remote rows, links, offline rows, the two-or-more count, and the status read; `docs/extensions/actions.md` records the narrow server read of another instance's `status`; and the root `README.md` replaces its blanket statement that Ultimate does not read another running instance with this narrow read and the features it still excludes.

### Scope

**Size:** one branch, `extensions/projects` and three documentation files. The work stays in one module; tests and documentation do not add a module. No split is needed.

**Non-goals:**
- Do not add machine groups, machine labels or a setting shape with machine names. The user may ask for that later.
- Do not discover all projects on a remote machine (`projects/list { local: true }`). Only configured entries appear.
- Do not add controls to add, edit or remove remote projects. The user setting is the only configuration.
- Do not add upstream's other cross-machine features: codemode `{ project }` reads, project messages, update or launcher forwarding, or a shared `lib/remote.ts`. Full cross-instance communication stays deferred in `plans/cross-instance-communication.md`.
- Do not add Tailscale ports or a port registry; links use the configured URL.
- Do not change local project discovery, local status reads, or the link rule for local projects.
- Do not change the `status` action or another extension's actions; this task only reads `status`.
- Do not add new CSS, and do not change the rail, row or phone widths.

**Files:**
- `extensions/projects/`: the server list and setting read, the status read, the link rule, the rail, the phone Projects column, the picker, `README.md`, and tests.
- `docs/settings.md`: the `remoteProjects` key, in the user-only list with its reason.
- `docs/extensions/actions.md`: the narrow remote `status` read; the file currently permits only a loopback read of another local instance's `status`.
- `README.md`: the narrow remote read statement.

**Related tasks:**
- ULT-135 Port the upstream projects rail to React: built the rail and picker and left other machines out.
- ULT-150 Add a direct way to see and switch projects on a phone: built the Projects column, which shares the same list and shows remote rows.

No milestone change: the existing milestones do not fit the projects list.

### Decisions

1. The existing local project list stays and configured remote projects are added; both work together. Remote projects are configured one by one, each with its own name, and the list stays flat for now with no machine groups; grouping can come later. [user]
2. Configuration is a flat user setting in `~/.ultimate/settings.json`, each key a project name and each value its URL. There is no add or remove screen, and the name is explicit rather than `remotes` to avoid confusion with other remote settings. Draft key: `remoteProjects`. [user]
3. Remote rows show live state from the remote's `status` action. The local server posts to the remote URL's `/api/extensions/status/actions/status` with that URL's origin as `Origin`, waits at most 1.5 seconds, and reads `busy` and `questions.count`. A remote that does not answer stays listed with an offline mark and keeps its link. The README, `docs/extensions/actions.md` and settings docs record this narrow allowed read, and the remote URL must be in that instance's `remoteAccess.origins`. [user]
4. The task stays on the projects list. It does not bring back upstream's codemode reads, project messages, update or launcher forwarding. [user, by choosing the projects list scope]
5. An invalid `remoteProjects` entry is skipped with one notice naming the invalid value, once while the server runs, and valid entries remain. [user]

### Choices I made

- The setting key is `remoteProjects`, a flat object with project names as keys and URL strings as values. The key is explicit to match the user's request.
- Local running projects come first in their current order; configured remote projects follow in setting order.
- Only user settings are read for `remoteProjects`; trusted project settings never add remote rows. A repository must not choose network destinations for the rail.
- A remote entry whose URL origin repeats a running local project's origin or an earlier remote entry is skipped, and the first valid entry stays. Row keys stay unique and one destination appears once.
- The status read uses a 1.5 second limit per remote, runs concurrently for all remote entries, and has no long-lived cache: an unanswered remote is marked offline for that poll and asked again on the next poll. This matches the existing local other-instance read behavior.
- The configured URL is treated as the remote project's address; no path is kept, and the link opens the URL origin plus `/`. This matches how Ultimate serves a project at the root of its origin.
- The same flat list feeds the rail, the phone's Projects column and the picker, because all three read the existing `list` action. Remote rows appear in all three surfaces.
- Open rows show `:port` for local projects and `host:port` for remote projects, with `host` alone when the URL has no explicit port. A leading `offline · ` marks an offline remote in the second line and title. This makes the destination clear without a new label or column.
- No new CSS is added; row styles, rail widths and opening behavior stay as today.

### Acceptance criteria

1. The list returns every running local project first, in its current order, then each valid remote project from the user setting `remoteProjects` in setting order, with its configured name, URL origin and remote marker; local rows carry neither the remote nor the offline marker. Check: one fast test in `extensions/projects/` with a fake host and a temporary user home whose `settings.json` holds two remote entries: the local rows come first unchanged, then the two remote rows in setting order with `remote: true`, their configured names and origins, and neither is current; rewriting `settings.json` to a third entry and calling `list` again shows the new row without a restart.
2. Only valid entries from user settings add remote rows, and an invalid entry reports one notice naming its value, once while the server runs. A missing or unparseable settings file, a non-object `remoteProjects`, and any `remoteProjects` in project settings add no remote rows; a blank project name and a value that is not an `http:` or `https:` URL are skipped with that notice; valid entries remain. Check: one fast test in `extensions/projects/` with temporary settings files, a fake host and a fake notice collector: each bad source or entry adds no row, the valid entry appears, a second list call reports no second notice, and the local list still returns.
3. A remote entry whose URL origin repeats a running local project's origin or an earlier remote entry is skipped, and the first valid entry stays. Check: one fast test in `extensions/projects/` with a local project and two remote entries sharing origins: only the first valid entry for each origin appears.
4. For each remote project, the local server posts to `<origin>/api/extensions/status/actions/status` with `Origin: <origin>`, `Content-Type: application/json` and body `{ "args": {} }`, and `busy` and `questions.count` from the answer become the row's live state. Check: one fast test in `extensions/projects/` with a fake fetch: the request URL, method, headers and body are as stated, and an answer `{ busy: 2, questions: { count: 1 } }` gives a row with `busy: 2` and `waiting: 1`.
5. A remote project whose status read fails or does not answer in time is still listed with an offline marker and no live state; the local rows still return and the next list call asks it again. Check: one fast test in `extensions/projects/` with a fake fetch and an injected aborted timeout, covering a timeout, a 403 refusal and a 200 answer without a usable `busy`: each remote row has `offline: true` and no busy or waiting, the local row is unchanged, and a second list call makes a second status request for each.
6. The local link rule does not change: no link for the current project, an other local project links to its loopback URL on a loopback page, and on another page it links to the page's host and that project's port. Check: the existing fast tests for the local link rule pass unchanged on the base revision and after the change.
7. A remote project links to its configured URL from every page: from a loopback page and from a page on another host it gives the configured URL origin plus `/`. Check: one fast test in `extensions/projects/`: a remote project at `https://laptop.tailnet:8443` gives `https://laptop.tailnet:8443/` from a loopback page and from a page on `192.0.2.10`, and a remote project at `https://metrics.example.com` gives `https://metrics.example.com/`.
8. The rail shows local and remote rows in one flat list, with the local projects first and configured remote projects after them; a remote row shows its configured name and, on the second line, `host:port` or `host` when the URL has no explicit port, with `offline · ` before an offline address. One local project and one remote project show the rail with both rows, and the current local row stays the only current row with its brand bar. Check: one fast render test in `extensions/projects/` with a two-row list and a mixed list: both rows appear for the two-row case, the mixed order is local first then remote, the second-line text matches, and only the local current row has `aria-current` and the brand bar.
9. A waiting remote row shows the amber ring and waiting count, a working remote row shows the glow, an offline remote row has a transparent dashed swatch and keeps its link, and the footer's waiting and working totals include remote rows. Check: one fast render test in `extensions/projects/` with a mixed list containing a waiting remote, a working remote and an offline remote: the existing ring, count, glow and dashed-swatch classes, the kept link, and the footer numbers are as stated, and no remote row has `aria-current`.
10. The phone's Projects column shows the same flat rows and appears with one local project and one remote project. Remote rows follow local rows with their configured name, address, waiting count or working dot, and `offline · ` before an offline address; the current local row keeps `this tab` and no link, and every remote row keeps its link. Check: one fast render test in `extensions/projects/` with a two-row list and a mixed list containing working, waiting and offline remote rows: the column appears for the two-row case, the row order, names, addresses, state text and classes, current row's `aria-current` and missing link, and each remote link are as stated.
11. The picker lists remote projects with local ones, filtered by name, shows each remote address in place of `:port` with `offline · ` when offline, and opens a remote project's configured URL in this tab and in a new tab. Check: one fast test in `extensions/projects/`: the picker renders a mixed list and its remote entry text includes the address and offline prefix, and choosing a remote entry assigns the configured URL in this tab and opens it in a new tab.
12. The rail, phone Projects column and picker match the approved mock for local and remote rows in the open, collapsed and offline states. Check: screenshots recorded in the task notes before submission, from a running server built from the branch's worktree with a temporary user home holding local projects and remote entries plus a small stub HTTP server for a remote that answers `status` and one that does not, at desktop width for the open and collapsed rail and at phone width 390 px for the Projects column, show the configured names, second-line addresses, waiting ring and count, working glow, offline dashed swatch and `offline · ` prefix, with the existing row sizes and rail widths.
13. The settings and projects documentation explains `remoteProjects` and the remote rows: `docs/settings.md` lists the key in the user-only list with the reason that a repository must not choose network destinations, its flat shape, its URL rule, its empty default and that changes apply without restart; `extensions/projects/README.md` updates its opening line, its "rows in the order of `host.projects()`" sentence and its "two or more" sentence for local plus remote rows, and describes the flat remote rows, the link rule, the offline row, the status read and the requirement that the remote URL is in that instance's `remoteAccess.origins`. Check: read both documents; each named point appears.
14. The actions and root documentation record the narrow remote status read and its reason: `docs/extensions/actions.md` widens its loopback-only exception to a server read of another instance's `status` at a URL admitted by that instance's `remoteAccess.origins`, and the root `README.md` replaces its blanket statement that Ultimate does not read another running instance with this narrow read while still excluding codemode reads and project messages. Check: read both documents; each named point appears.
15. The change passed a recorded code review. Check: the Review section in the task notes covers the submitted tip, and each P0 to P2 finding is fixed or has the user's decision.

### Refinement review (Draft 1)

Independent review by the `refinement-review` subagent on Draft 1. It answered the three questions: yes, the checks tell changed behavior from its absence except findings 3, 4 and 5, all fixed; every criterion can be proved before submission and none includes a post-landing check; every test is a fast test at the smallest boundary, and only criterion 12 is a browser visual check.

Findings and results:
1. Two-or-more threshold: Fixed. Approach states the count includes local and remote rows and one local plus one remote shows the rail and phone column; criteria 8 and 10 test it; criterion 13 names the projects README sentence. The user's two-stack case and the existing `projects.length < 2` check answer this, so no user question was needed.
2. Row markers for remote and offline: Fixed. Approach names `RunningProject` fields `remote?: true` and `offline?: true` in `refs.ts`; criteria 1 and 5 assert them.
3. Refused read and answer without usable `busy`: Fixed. Approach and criterion 5 cover timeout, 403 refusal and a 200 answer without usable `busy`, all giving an offline remote row.
4. Missing or unparseable settings file: Fixed. Approach and criterion 2 treat both as unset, with no remote rows and the local list still returned.
5. Silent skip of an invalid entry: User decision (message 3216): skip the entry and show one notice naming the invalid value, once while the server runs, while valid entries remain. Recorded in Decisions 5 and criterion 2.
6. Duplicate row keys: Fixed. Choices and criterion 3 skip a remote entry whose origin repeats a running local project or an earlier remote entry; the first valid entry stays.
7. Settings changes without restart untested: Fixed. Criterion 1 rewrites `settings.json` and calls `list` again, expecting the new row.
8. Screenshot rig and location: Fixed. Criterion 12 specifies a stub HTTP server that answers `status` and one that does not, and screenshots recorded in the task notes before submission.
9. Documentation gaps: Fixed in draft criterion 13 (`docs/settings.md` user-only list with the reason that a repository must not choose network destinations; projects README opening line, `host.projects()` order sentence and two-or-more sentence; remote rows, link rule, offline row, status read and `remoteAccess.origins` requirement) and criterion 14 (`docs/extensions/actions.md` loopback-only exception widened to the admitted remote origin; root `README.md` blanket statement replaced and still excludes codemode reads and project messages). No change: `extensions/status/README.md` line 39 already states the remote status call and the `remoteAccess.origins` requirement.
10. Too much: Fixed. Criterion 6 stays only as the local link regression guard; duplicate Choices bullets were removed (colour rule, footer totals, opacity, brand bar); criterion 9 names existing classes; no machine-label assertions remain in the render criteria and the visual check compares with the mock.

Final criteria check: every criterion has one evidence kind and can be proved before submission; there is no post-landing check. Changed behavior criteria name tests that fail before the change and pass after it; criterion 6 is the regression check for unchanged local links and passes before and after when run unchanged on the base revision; criterion 12 is the observation against the approved mock; criteria 13 and 14 are documentation observations. No e2e test is planned; fast tests cover the logic.

Documentation check: `docs/settings.md` holds the `remoteProjects` key, its user-only rule and reason, shape, URL rule, default and live application (criterion 13). `docs/extensions/actions.md` holds the widened narrow remote `status` read exception and reason; root `README.md` holds the narrow exception and what stays excluded (criterion 14). `extensions/projects/README.md` holds the remote rows, links, offline state, two-or-more count and status read (criterion 13). `extensions/status/README.md` already states the remote call and `remoteAccess.origins` requirement, so it needs no edit. `plans/cross-instance-communication.md` in the outer repository stays deferred and is not changed by this task.

Approved by the user on 2026-12-19 in #324186. Draft: "Draft 1 (unapproved), #324186".

Rejected: machine-grouped rows and upstream's nested `remotes` setting shape: the user wants a flat list of configured remote projects now and may add groups later.
Rejected: discovering every project on a remote machine through `projects/list { local: true }`: one proxied URL maps to one project in this setup, and the user chose configured entries.
Rejected: UI controls to add and remove remote projects: the user chose a flat user setting.
Rejected: the `remotes` setting name: the user asked for an explicit name to avoid confusion with other remote settings; the key is `remoteProjects`.
Rejected: no live state for remote rows: the user chose live state from the remote `status` action.
Rejected: skipping invalid entries silently: the user chose one notice naming the invalid value.
Rejected: bringing back upstream's codemode reads, project messages, update or launcher forwarding: the scope stays the projects list and the full cross-instance plan stays deferred.

Refinement review outcome (full report in the Draft 1 note):
- Two-or-more threshold: Fixed. Approach, criteria 8 and 10 test one local plus one remote; criterion 13 names the projects README sentence. Answered by the user's two-stack case and the existing list-length check.
- Row markers: Fixed. Approach names `RunningProject` fields `remote?: true` and `offline?: true`; criteria 1 and 5 assert them.
- Refused read and answer without usable `busy`: Fixed. Approach and criterion 5 cover timeout, 403 refusal and a 200 answer without usable `busy`.
- Missing or unparseable settings file: Fixed. Approach and criterion 2 treat both as unset.
- Silent skip of an invalid entry: User decision (message 3216). Decisions 5, Approach and criterion 2 record one notice for the invalid value, once while the server runs.
- Duplicate row keys: Fixed. Choices and criterion 3 skip a remote entry whose origin repeats a local project or an earlier remote entry.
- Settings changes without restart: Fixed. Criterion 1 rewrites settings.json and calls list again.
- Screenshot rig and location: Fixed. Criterion 12 uses a stub HTTP server that answers status and one that does not, and records screenshots in task notes before submission.
- Documentation gaps: Fixed in criteria 13 and 14. No change to `extensions/status/README.md`, which already states the remote status call and the `remoteAccess.origins` requirement.
- Too much: Fixed. Criterion 6 stays only as the local link regression guard; duplicate Choices bullets removed; criterion 9 names existing classes; no machine-label assertions remain in the render criteria.

Implementation evidence at commit e7cf0f635 (base 0b490f4).

Failing run before source change: base 0b490f4 with the new tests and old source, `pnpm test --run extensions/projects/test/server.test.ts extensions/projects/test/links.test.ts extensions/projects/test/web/rail.test.ts extensions/projects/test/web/menu.test.ts extensions/projects/test/web/picker.test.ts` gave 10 failed, 40 passed. The ten failures were the new tests: 5 in server.test.ts, 1 in links.test.ts, 2 in rail.test.ts, 1 in menu.test.ts, 1 in picker.test.ts.

Passing run at e7cf0f635: `pnpm test --run extensions/projects` gave 50 passed in 5 files. `pnpm exec vp check --no-fmt extensions/projects` passed (12 files, no lint or type errors).

Criterion 1 - met. Test: `extensions/projects/test/server.test.ts`, "lists remote projects from user settings after the running local ones, and reads the settings again on each call". With a temporary user home whose settings.json holds `assist: "https://laptop.tailnet:8443/some/path"` and `metrics: "https://metrics.example.com"`, the result is local `here` then `other` unchanged (no remote/offline marker), then `assist` and `metrics` in setting order with `remote: true`, configured names, normalized origins (the path is dropped), `current: false` and live state. Rewriting settings.json to `notes` and calling list again returns the new `notes` row without a restart. Passed at e7cf0f635.

Criterion 2 - met. Test: `server.test.ts`, "adds only valid user remoteProjects entries, reports each invalid entry once, and ignores project settings". Missing settings file, unparseable JSON, array, string and non-object remoteProjects add no row; project settings holding remoteProjects are never read (`projectSettings` call count 0); blank whitespace name, number, array value, ftp URL and non-URL are skipped with one notice each naming the value; valid `http://assist.tailnet:8443` remains; a second list call returns the local and valid rows and adds no notice (5 notices total, each invalid value once). Passed at e7cf0f635.

Criterion 3 - met. Test: `server.test.ts`, "skips a remote entry whose origin repeats a running local project or an earlier remote entry". With local `other` at `http://127.0.0.1:4748`, remote `localCopy` repeating that origin is skipped, and `assistAgain` repeating `assist`'s `https://laptop.tailnet:8443` origin is skipped; only local rows plus `assist` remain. Passed at e7cf0f635.

Criterion 4 - met. Test: `server.test.ts`, "reads each remote project status with its origin, and takes busy and waiting from its answer". Fake fetch records one request: URL `https://laptop.tailnet:8443/api/extensions/status/actions/status`, method POST, `Content-Type: application/json`, `Origin: https://laptop.tailnet:8443`, body `{ "args": {} }`. Answer `{ busy: 2, questions: { count: 1 } }` gives a remote row with `busy: 2, waiting: 1`. Passed at e7cf0f635.

Criterion 5 - met. Test: `server.test.ts`, "lists a remote whose status read fails as offline, keeps the local rows, and asks again on the next call". With an injected aborted timeout, a remote that hangs, one answering 403, and one answering 200 with no usable `busy` each come back `offline: true` with no busy or waiting; the local row is unchanged; a second list call makes a second status request for each remote. Passed at e7cf0f635.

Criterion 6 - met. Existing tests in `extensions/projects/test/links.test.ts` ("links no row for this project", "links to the loopback URL from a loopback page", "links to the page's own host on the project's port from any other page") passed unchanged at base 0b490f4 (`pnpm test --run extensions/projects/test/links.test.ts`: 3 passed) and pass unchanged at e7cf0f635 (same three tests plus the new remote link test). No assertion changed.

Criterion 7 - met. Test: `links.test.ts`, "links a remote project to its configured URL from every page". `https://laptop.tailnet:8443` gives `https://laptop.tailnet:8443/` from a loopback page (`127.0.0.1`) and from `192.0.2.10`; `https://metrics.example.com` gives `https://metrics.example.com/`. Passed at e7cf0f635.

Criterion 8 - met. Test: `extensions/projects/test/web/rail.test.ts`, "shows local and remote rows in one flat list, local first, with the remote address on the second line". A two-row list of one local and one remote renders both rows; a mixed list shows local `ulti-agent`, local `workspace` then remote `assist`; the open second line shows `:4747` for the local row and `laptop.tailnet:8443` for the remote row, and `metrics.example.com` when the URL has no explicit port; only local current `ulti-agent` has `aria-current="page"` and the `bg-brand` edge bar. Passed at e7cf0f635.

Criterion 9 - met. Test: `rail.test.ts`, "shows remote waiting, working and offline state in the rail and includes remote rows in the footer totals". A waiting remote shows the amber ring (`var(--color-warning)`) and count 2; a working remote shows `data-glow`; an offline remote has `border-dashed`, `bg-transparent` swatch classes and transparent background, keeps `href="https://metrics.example.com/"`, and shows `offline · metrics.example.com` in the second line and title; footer totals read `2 for you · 1 working`; no remote row has `aria-current` or `outline-1`. Passed at e7cf0f635.

Criterion 10 - met. Test: `extensions/projects/test/web/menu.test.ts`, "shows local and remote rows in one flat list, with remote addresses, state and links". One local plus one remote shows the Projects column with both rows. The mixed list renders in order `ulti-agent`, `workspace`, `builds`, `assist`, `metrics` (working, waiting, offline remotes after locals); current local has `aria-current="page"`, `this tab · :4797` and no `href`; each remote keeps its link (`https://.../`), address in place of `:port` (`builds.tailnet:9443`, `laptop.tailnet:8443`), waiting count/amber ring, working glow and offline dashed transparent swatch with `offline · metrics.example.com`. Passed at e7cf0f635.

Criterion 11 - met. Test: `extensions/projects/test/web/picker.test.ts`, "lists remote projects with their addresses and opens them in this tab or a new tab". The mixed picker list includes `assist laptop.tailnet:8443` with its busy dot and `metrics offline · metrics.example.com`; selecting `assist` assigns `https://laptop.tailnet:8443/` in this tab and sets the opening state; `go` opens `https://metrics.example.com/` in a new tab and `https://laptop.tailnet:8443/` in this tab from a page at `192.0.2.10`. Passed at e7cf0f635.

Criterion 12 - met. Screenshots attached to the task, taken from a scratch server built from this worktree at commit e7cf0f635 (127.0.0.1:4797) with a temporary user home: local current `my-app` (:4797), local `workspace` (:4796) with a stub status answering one waiting question, remote `assist` (`http://127.0.0.1:4981`) with a stub status answering busy 2, and remote `metrics` (`http://127.0.0.1:4982`) whose stub holds the request until the 1.5 s timeout. Desktop 1200 px screenshots show the open rail (pinned) and the collapsed rail; the 390x844 phone screenshot shows the Views menu Projects column. They show the configured names, second-line addresses, waiting ring and count, working glow, offline dashed swatch and `offline · ` prefix, with the existing row heights and rail widths. Images: ![open rail](../assets/ULT-178/rail-open.png), ![collapsed rail](../assets/ULT-178/rail-collapsed.png), ![phone Projects column](../assets/ULT-178/phone-column.png). The test rig uses loopback addresses as the configured remote URLs; the mock used tailnet hostnames.

Criterion 13 - met. `docs/settings.md` lists `remoteProjects` in the user-only list with the reason that a repository must not choose network destinations, and describes its flat object shape, URL rule (`http:` or `https:`, normalized to origin, invalid entry skipped with one notice), empty default and that the file is read on each poll so changes apply without restart. `extensions/projects/README.md` updates its opening line, its "rows in the order of `host.projects()`" sentence, its "two or more" sentence for local and remote rows, and describes the flat remote rows, remote link rule, offline row, remote status read and the requirement that the URL is in that instance's `remoteAccess.origins`.

Criterion 14 - met. `docs/extensions/actions.md` widens the loopback-only server exception to reading another instance's `status` at a URL admitted by that instance's `remoteAccess.origins`, with the existing reason. Root `README.md` replaces the blanket "does not read or message another running instance" statement with the narrow `projects` rail status read, while stating that Ultimate does not read another project's conversations or memory in codemode and does not send messages to another project.

Mutation: `pnpm test:mutation --mutate <changed ranges from pnpm test:mutation:ranges 0b490f4 HEAD> --testFiles <five extensions/projects test files> --ignoreStatic` gave 103 mutants, 102 killed, 0 timeouts, 0 no coverage, 1 survived (the host resource key string at server.ts:79:34, checked by hand as equivalent), and 1 ignored static mutant (the `shownPort` arrow at links.ts:12, asserted by the local link test and the local `:port` row tests). Details are in the commit message of e7cf0f635.

Drift from the approved plan: None. Changed files are inside `extensions/projects/`, `docs/settings.md`, `docs/extensions/actions.md` and `README.md`, plus the task assets.

Review round 1 (reviewer #331277, range 0b490f4..e7cf0f635): NEEDS CHANGES with three P2 findings.

1. P2 slow remote delays local rows (server.ts list). No change: the `list` action returns one `RunningProject[]` response. Criteria 1 and 4 require that response to include the configured remote rows with live `busy` and `waiting` from their `status` answers, and criterion 5 requires a failed or timed-out remote in that same response as `offline: true`. Returning before the remote reads settle cannot tell which remote row has live state and which is offline: marking it offline early would fail criterion 4, and omitting remote rows would fail criterion 1. The plan gives each remote read 1.5 s and says all remote reads run concurrently; local and remote reads start together in one Promise.all, so no remote read waits behind another and the local rows are always kept. The added evidence for finding 2 also shows the local read starting before the remote reads.

2. P2 a refused response can appear online (server.ts remoteStatus). Fixed in commit e45d9da39: `if (!response.ok) return undefined` before reading the body. Failing run without it: server.test.ts one failed, 11 passed (the 403 response with `{ result: { busy: 3, questions: { count: 1 } } }` showed the refused row as busy 3, waiting 1 instead of offline). Passing run after: 50 passed. Mutation rerun on the changed ranges: 106 mutants, 105 killed, 1 equivalent survivor (the hand-checked resource key), 0 timeout, 0 no coverage, 0 errors.

3. P2 screenshot evidence missing the picker and a remote waiting row. Fixed: the rig now also has remote `review` (`http://127.0.0.1:4983`, stub status answers `{ busy: 0, questions: { count: 2 } }`), and screenshots were retaken at commit e7cf0f635 (plus the e45d9da39 behavior): the open rail, collapsed rail and 390 px phone Projects column show the remote waiting row with amber ring and count 2, the working remote glow with count, and the offline remote dashed swatch and `offline · 127.0.0.1:4982` prefix; a desktop picker screenshot shows the mixed list with remote addresses in place of `:port` and `offline · ` before the offline address. Assets: ![open rail](../assets/ULT-178/rail-open.png), ![collapsed rail](../assets/ULT-178/rail-collapsed.png), ![picker](../assets/ULT-178/picker.png), ![phone Projects column](../assets/ULT-178/phone-column.png).

Review follow-up round 1 (reviewer #331277, range e7cf0f635..e45d9da39, whole range 0b490f4..e45d9da39): NEEDS CHANGES with finding 1 still open, finding 2 fixed, finding 3 partly fixed.

Finding 1 (P2 slow remote delays local rows): user decision (message 3239, answer 1a): keep the single list answer with a 1.5 s limit. The list reads all local and remote status concurrently and waits at most 1.5 s for each remote; a failed or timed-out remote is returned offline in the same answer, and the local rows are kept. The approved plan and criteria 1, 4 and 5 stay as they are.

Finding 2 (P2 refused response can appear online): fixed in e45d9da39 as recorded above.

Finding 3 (P2 screenshot evidence): fixed. The 5-row phone Projects column scrolls four rows at 176 px, so the top `phone-column.png` stops before the offline row. Added `phone-column-offline.png` taken at 390x844 with the rows scrolled by 44 px, showing `workspace 1 for you · :4796`, `assist 127.0.0.1:4981`, `review 2 for you · 127.0.0.1:4983` and `metrics offline · 127.0.0.1:4982` with the dashed swatch. The top image shows the current `my-app` row, the waiting ring and count and the working glow; the scrolled image shows the remote waiting row and the offline row. Assets: ![phone Projects column top](../assets/ULT-178/phone-column.png), ![phone Projects column offline row](../assets/ULT-178/phone-column-offline.png).

Review, #331277, range 0b490f4310118c131fdbfbb4fa080909a1e1a40d..e45d9da394ff016f2720531eb3e952d2eb1c2f41: APPROVED
- [P2] slow remote delays local rows, extensions/projects/server.ts:137: user decision: keep the single list answer with a 1.5 s limit (message 3239, answer 1a)
- [P2] refused response can appear online, extensions/projects/server.ts:45: fixed in e45d9da39
- [P2] screenshot evidence missing the picker and a phone row with the offline remote, backlog/assets/ULT-178: fixed in the notes and assets (picker.png added, phone-column-offline.png added in ledger commit 2cf65d377, rail and phone screenshots replaced with the remote waiting row)
Decisions: keep the single list answer with a 1.5 s limit (user message 3239, answer 1a).

Review follow-up, #331277, range e7cf0f635a9d056d4858f99ae98e4a8dc3fbcab6..e45d9da394ff016f2720531eb3e952d2eb1c2f41: APPROVED (no new findings; findings 1 to 3 resolved as above, whole range 0b490f4..e45d9da39 reviewed).

Criterion 15 - met. The Review section covers the submitted tip e45d9da39, each P0 to P2 finding is fixed or has the user's decision, and the reviewer approved the whole range.

Final tip e45d9da39 checks: `pnpm test --run extensions/projects` 50 passed in 5 files; `pnpm exec vp check --no-fmt extensions/projects` passed (12 files); changed-range mutation run 106 mutants, 105 killed, 1 hand-checked equivalent survivor, 0 timeouts, 0 no coverage, 0 errors, 1 ignored static mutant with named tests. Failing and passing runs, mutation details and the hand check are in the commits e7cf0f635 and e45d9da39.

Lander check reported formatting issues in extensions/projects/server.ts and extensions/projects/test/server.test.ts. `pnpm exec vp check --fix` formatted those two files with no behavior change; commit 9e7ebc82e (new tip). Checks at 9e7ebc82e: `pnpm exec vp fmt --check` on the two files passed; `pnpm exec vp check --no-fmt extensions/projects` passed; `pnpm test --run extensions/projects` 50 passed; changed-range mutation 106 mutants, 105 killed, 1 hand-checked equivalent survivor, 0 timeouts, 0 no coverage, 0 errors, 1 ignored static mutant as before. The earlier review approved e45d9da39..e45d9da39; this formatting commit changes only whitespace and line wrapping.

Review follow-up, #331277, range e45d9da394ff016f2720531eb3e952d2eb1c2f41..9e7ebc82efbc6160809172cab47d00237693bf27: APPROVED. Formatting-only change in server.ts and server.test.ts; no new findings. Whole range reviewed: 0b490f4310118c131fdbfbb4fa080909a1e1a40d..9e7ebc82efbc6160809172cab47d00237693bf27 (submitted tip 9e7ebc82e). Criterion 15 - met at the submitted tip; final tip checks as recorded above.
<!-- SECTION:NOTES:END -->

## Comments

<!-- COMMENTS:BEGIN -->
author: landing-audit
created: 2026-12-19T18:18:26Z

---

Landing audit #332040 checked e45d9da: passed.
- Criterion 1: met. The server test 'lists remote projects from user settings after the running local ones' asserts local rows first without remote or offline fields, then the two remote rows in setting order with remote true and origins, neither current, and a rewritten settings.json adds a new row on the next list call.
- Criterion 2: met. The server test 'adds only valid user remoteProjects entries' covers the missing file, unparseable JSON, non-object values and project settings, skips a blank name and invalid values with one notice each, keeps the valid row, reports no second notice, and checks project settings are never read.
- Criterion 3: met. The server test 'skips a remote entry whose origin repeats a running local project or an earlier remote entry' keeps only the local rows and the first valid remote entry for each origin.
- Criterion 4: met. The server test 'reads each remote project status with its origin' asserts the URL, POST method, Content-Type, Origin header and body { args: {} }, and busy 2 with waiting 1 from the answer.
- Criterion 5: met. The server test 'lists a remote whose status read fails as offline' covers an aborted timeout, a 403 with a usable body and a 200 without a usable busy. Each row has offline true and no busy or waiting, the local row stays unchanged, and the second call makes a second request for each remote.
- Criterion 6: met. The diff of links.test.ts only appends the remote test. The three local link tests are unchanged, and commit e7cf0f635 records them passing at base 0b490f4 and after the change.
- Criterion 7: met. The links test 'links a remote project to its configured URL from every page' gives https://laptop.tailnet:8443/ from 127.0.0.1 and 192.0.2.10, and https://metrics.example.com/.
- Criterion 8: met. The rail test 'shows local and remote rows in one flat list' renders both rows for one local and one remote, checks local first then remote, the second-line host:port and host text, and the single current row with aria-current and the brand bar.
- Criterion 9: met. The rail test 'shows remote waiting, working and offline state' asserts the amber ring and count, the glow, the dashed transparent swatch, the kept link, the footer totals '2 for you · 1 working', and no aria-current on remote rows.
- Criterion 10: met. The menu test 'shows local and remote rows in one flat list' shows the column for one local and one remote, checks the row order, names, addresses, state classes and text, the current row's aria-current and missing link, and each remote link.
- Criterion 11: met. The picker test 'lists remote projects with their addresses' checks the mixed entry text with the address and offline prefix, and that selecting a remote assigns its URL in this tab and opens it in a new tab.
- Criterion 12: met. The task notes hold the five screenshots as image links, and the files exist in backlog/assets/ULT-178/. I opened rail-open.png and phone-column-offline.png: both show the configured names, addresses, waiting ring and counts, working glow, dashed offline swatch and offline prefix. The notes record the rig, the desktop and 390 px widths, and the stub servers.
- Criterion 13: met. docs/settings.md lists remoteProjects in the user-only list with the reason, its flat shape, the URL rule, the empty default and live application. extensions/projects/README.md updates the opening line, the host.projects() order sentence and the two-or-more sentence, and describes the flat remote rows, the link rule, the offline row, the status read and the remoteAccess.origins requirement.
- Criterion 14: met. docs/extensions/actions.md widens the server exception to a remote status read at a URL admitted by remoteAccess.origins. The root README.md replaces the blanket statement with this narrow read and still excludes codemode reads of another project and messages to another project.
- Criterion 15: met. The Review section is 'Review, #331277, range 0b490f4..e45d9da39: APPROVED' and the follow-up covers e7cf0f635..e45d9da39. Finding 1 has a user decision, finding 2 is fixed in e45d9da39, and finding 3 is fixed in the notes and ledger assets, which exist.

---

author: landing-audit
created: 2026-12-19T18:20:30Z

---

Landing audit #332040 checked 9e7ebc8: passed.
- Criterion 1: met. Audit #332040 checked commit e45d9da. The formatter commit 9e7ebc82 changes only whitespace in server.ts and server.test.ts, so the test and setting read that criterion 1 rests on are unchanged.
- Criterion 2: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 only re-wraps the localRow literal in server.test.ts; the assertions that cover the bad sources, invalid entries and single notice are unchanged.
- Criterion 3: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 changes only whitespace in the two files, so the duplicate-origin test and source are unchanged.
- Criterion 4: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 changes only line wrapping in server.ts and server.test.ts; the request assertions and remoteStatus call stay the same.
- Criterion 5: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 only re-wraps the expected hangs row and the asked filter assertion; the timeout, 403 and unusable-busy cases stay the same.
- Criterion 6: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 does not touch links.ts or links.test.ts.
- Criterion 7: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 does not touch links.ts or links.test.ts.
- Criterion 8: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 does not touch rail.tsx, links.ts or rail.test.ts.
- Criterion 9: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 does not touch rail.tsx, links.ts or rail.test.ts.
- Criterion 10: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 does not touch menu.tsx, links.ts or menu.test.ts.
- Criterion 11: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 does not touch picker.tsx, links.ts or picker.test.ts.
- Criterion 12: met. Audit #332040 checked commit e45d9da and opened rail-open.png and phone-column-offline.png. Commit 9e7ebc82 changes no style, layout or rendered text, so the screenshots still match the code.
- Criterion 13: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 does not touch docs/settings.md or extensions/projects/README.md.
- Criterion 14: met. Audit #332040 checked commit e45d9da. Commit 9e7ebc82 does not touch docs/extensions/actions.md or README.md.
- Criterion 15: met. The task notes add 'Review follow-up, #331277, range e45d9da..9e7ebc82: APPROVED', so the reviewed ranges end at the submitted tip. The three P2 findings keep a user decision, a fix in e45d9da39, and a fix in the notes and ledger assets.

---
<!-- COMMENTS:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as 03382c376ad23dec495735d1401f168e4b4b9974 on ulti-agent-main (#24069), 4 commits.

ULT-178 adds configured remote projects to the projects list, the rail, the phone Projects column and the picker, with live state from the remote status action and an offline mark on a failed read. The only commit since the previous audit reformats two files without a behavior change. Fast tests in extensions/projects cover criteria 1 to 11, the documentation covers criteria 13 and 14, the ledger screenshots cover criterion 12, and the recorded review covers the submitted tip for criterion 15. The landing and the lander's checks have not happened yet.
<!-- SECTION:FINAL_SUMMARY:END -->
