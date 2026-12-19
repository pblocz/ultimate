---
id: ULT-178
title: Show remote projects in the projects rail
status: To refine
assignee: []
created_date: '2026-12-19T16:07:57Z'
updated_date: '2026-12-19T17:35:24Z'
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

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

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
<!-- SECTION:NOTES:END -->
