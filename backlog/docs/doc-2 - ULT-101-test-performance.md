---
id: doc-2
title: ULT-101 test performance
type: other
created_date: '2026-12-12T17:16:54Z'
updated_date: '2026-12-13T12:09:13Z'
---
# ULT-101: fast-suite server starts and slow tests

> **Correction (ULT-102):** ULT-102 later moved the two checks that this document says moved to `test/e2e/` back into the fast suite: `test/extension-styles.test.ts` and the onboarding restart checks. `test/e2e/extension-styles.test.ts` and `extensions/onboarding/test/e2e/` no longer exist. The e2e suite does not run at landing; see `docs/testing.md`.

The fast suite (`pnpm test`) started a full Ultimate server, and often a source copy, in many files. Two lander
attempts failed only on a 30 s timeout, first in `test/extension-styles.test.ts` and then in
`extensions/onboarding/test/onboarding.test.ts`. This document records the inventory, the change and the result. It
holds evidence, not a decision.

Sources: conversation #139463 (entries 140042 and 140114 for the earlier counts and timings), #141581 for the trace of
starts through fixtures to base `8b2c83f5a`, and the focused runs of this branch.

## What a full start costs

`fauxServer()` calls `createServer()` in `server/main.ts`: it prepares the harness, loads every extension through Vite
in middleware mode, and opens storage. A `sourceCopy` of the checkout adds about 7 s, and each server keeps a cold Vite
cache in its own temporary home. The harness alone (`prepareHarness`) gives storage, documents, conversations and
extension registries without Vite, an HTTP listener or a web build.

## Before: identified from #139463

The clean run at 12-12 13:13 (4 workers) took 358.8 s with 1700 tests and 0 timeouts. 40 files started a real server;
415 of the 1700 tests were in them, at 2.05 s per test against 0.20 s elsewhere. Traced through fixtures, that base had
47 such files, 334 executed starts and 107 source copies. Files at or above 10 s, as reported there:

| file | s |
|---|---|
| `extensions/side-chat/test/side-chat.test.ts` | 88.3 |
| `test/ultimate.test.ts` | 74.0 |
| `extensions/conversations/test/conversations-summary.test.ts` | 71.9 |
| `test/profile-prompt.test.ts` | 53.7 |
| `extensions/subagents/test/subagents.test.ts` | 43.7 |
| `extensions/conversations/test/conversations.test.ts` | 43.0 |
| `test/extension-enablement.test.ts` | 40.9 |
| `extensions/lineage/test/lineage.test.ts` | 38.6 |
| `extensions/codemode/test/codemode.test.ts` | 30.5 |
| `test/server.test.ts` | 29.9 |
| `extensions/wire/test/wire.test.ts` | 29.7 |
| `extensions/lineage/test/lineage-rewind.test.ts` | 29.0 |
| `test/prompt.test.ts` | 28.9 |
| `extensions/lineage/test/lineage-abstracts.test.ts` | 28.7 |
| `test/extension-styles.test.ts` | 26.5 |
| `extensions/supercoordinator/test/binding.test.ts` | 23.6 |
| `extensions/lineage/test/lineage-memory.test.ts` | 22.6 |
| `extensions/lineage/test/lineage-notify.test.ts` | 21.5 |
| `extensions/messages/test/messages.test.ts` | 20.8 |
| `test/channel-host-lifecycle.test.ts` | 19.9 |
| `test/projects.test.ts` | 19.1 |
| `extensions/onboarding/test/onboarding.test.ts` | 18.0 |
| `test/history.test.ts` | 17.2 |
| `test/channel-host-parity.test.ts` | 15.7 |
| `test/conversations-reopen.test.ts` | 15.5 |
| `extensions/onboarding/test/onboarding-flow.test.ts` | 15.1 |
| `test/conversation-selection-http.test.ts` | 14.9 |
| `extensions/cloud/test/cloud-backup.test.ts` | 12.5 |
| `test/server-reload.test.ts` | 11.9 |
| `extensions/tailscale/test/tailscale.test.ts` | 11.9 |
| `extensions/automations/test/automations-scripts.test.ts` | 11.3 |
| `test/extension-relink.test.ts` | 10.9 |
| `test/fake-channel.test.ts` | 10.9 |

By extension the worst were lineage 161.8 s, conversations 116.0 s, side chat 88.3 s, subagents 59.6 s and onboarding
46.3 s.

## The change

### One fixture, smaller than a server

`test/extension-harness.ts` opens the real durable runtime and the real extension manager, and serves the real JSON and
event routes from a temporary listener only when a test uses the web API. It loads facets through the test runner's own
imports instead of a Vite server, so it proves no source reload; `watchSources: true` adds a real Vite server for the
files whose subject is a reload. Every check keeps its assertions: the same actions, documents, tools, prompts, events
and error messages.

### One source copy per run

`sharedSource()` in `test/helpers.ts` copies the checkout once for the whole run, into a directory the global setup
(`test/sweep-temp.ts`) passes to every worker through `project.provide`. The first user copies and the others wait on a
marker file. Tests that change the checkout under test keep their own copy. Every server still gets its own project,
user home and state directory.

### Files changed

- Onboarding: one fast start for the critical path (`onboarding-flow.test.ts`), the rest over a real harness and a
  stand-in host (`extensions/onboarding/test/fixture.ts`); restarts and a corrupt trust store moved to
  `extensions/onboarding/test/e2e/onboarding-restart.test.ts`.
- `test/extension-styles.test.ts` moved to `test/e2e/extension-styles.test.ts`: its subject is a bundle build from a
  new folder while the host runs, which needs the real process.
- Side chat, Conversations, Codemode, Messages, Cloud, Automations, Wire, Subagents and Supercoordinator run over the
  harness; the transport tests keep one real start each.
- `test/ultimate.test.ts`, `test/profile-prompt.test.ts`, `test/prompt.test.ts` and `test/extension-enablement.test.ts`
  no longer start a server or copy the checkout, except one copy where a test edits the checkout.
- `extensions/cloud/test/cloud-snapshot.test.ts` batches its Git commands and uses one transaction for its bulk insert.

## After: full starts per extension

| extension | before | after |
|---|---|---|
| onboarding | 10 | 1 |
| side-chat | 22 | 0 |
| conversations | 58 | 1 (transport) |
| codemode | 23 | 1 (transport) |
| messages | 5 | 1 (small source, Codemode boundary) |
| cloud | 3 | 1 (Join through the web routes) |
| automations | 2 | 1 (scripts and watchers) |
| tailscale | 2 | 1 (real CLI process) |
| wire | 5 | 0 |
| subagents | 2 | 1 (release and reopen) |
| supercoordinator | 1 | 0 |
| lineage | 55 | see the lineage section |

`test/` files are not extensions; `test/server.test.ts`, `test/server-reload.test.ts`, `test/web-channel.test.ts` and
`test/extension-close.test.ts` keep one start per test through `test/server-fixture.ts`, because each proves a separate
startup, reload or listener.

## Timeouts

On 12-12 the diagnostic four-worker run of this base reproduced both named failures at 30 s: `extension-styles` and
`onboarding.test.ts`. `extension-styles` now runs in the process suite, where the limit is 60 s and only this check
runs; it passed in 21.6 s. Onboarding's first test, which booted three servers, now takes 0.3 s without a server, and
its one server test passed in 4.4 s, against 18.0 s. No timeout was raised and no test is skipped.

`extensions/cloud/test/cloud-snapshot.test.ts` also timed out in its 5 s `beforeAll` under load. It now needs about
0.7 s for its Git setup.

## After: a comparable full run

Same machine, same worker count as the reference run: `pnpm test --run --maxWorkers=4 --hookTimeout 15000`
(the lander's own command), with no other suite active.

| | before (12-12 13:13) | after (12-12 17:24) |
|---|---|---|
| elapsed | 358.8 s | 234.3 s |
| files | 246, 1 failed | 246, 0 failed |
| tests | 1700 passed, 11 skipped | 1714 passed |

The 14 extra tests are the two new restart tests and the ones the moved checks now hold in the process suite.

Files at or above 10 s in the after run, with the earlier figure:

| file | before s | after s |
|---|---|---|
| `extensions/subagents/test/subagents.test.ts` | 43.7 | 41.3 |
| `extensions/side-chat/test/side-chat.test.ts` | 88.3 | 33.9 |
| `test/ultimate.test.ts` | 74.0 | 29.6 |
| `extensions/codemode/test/codemode.test.ts` | 30.5 | 23.7 |
| `extensions/conversations/test/conversations-summary.test.ts` | 71.9 | 19.9 |
| `extensions/messages/test/messages.test.ts` | 20.8 | 19.2 |
| `extensions/conversations/test/conversations.test.ts` | 43.0 | 18.9 |
| `test/server.test.ts` | 29.9 | 16.8 |
| `test/projects.test.ts` | 19.1 | 16.7 |
| `test/extension-enablement.test.ts` | 40.9 | 16.6 |
| `test/conversations-reopen.test.ts` | 15.4 | 14.3 |
| `test/channel-host-parity.test.ts` | 15.7 | 14.1 |
| `test/conversation-selection-http.test.ts` | 14.9 | 13.3 |
| `extensions/tailscale/test/tailscale.test.ts` | 11.9 | 12.6 |
| `test/profile-prompt.test.ts` | 53.7 | 11.2 |
| `test/channel-host-lifecycle.test.ts` | 19.9 | 10.9 |
| `extensions/onboarding/test/onboarding-flow.test.ts` | 15.1 | 10.8 |

Per extension by summed file time: subagents 50.5 s, conversations 39.9 s, lineage 38.0 s, side chat 33.9 s,
codemode 25.0 s, messages 19.4 s, cloud 17.8 s, automations 17.0 s, tailscale 12.6 s, onboarding 12.5 s. Before, the
same measure gave lineage 161.8 s, conversations 116.0 s, side chat 88.3 s, subagents 59.6 s and onboarding 46.3 s.

Lineage fell from 161.8 s to 38.0 s and from 57 full starts to 1: its fixtures now open the core harness and install
the extensions they assert by hand, and the branch through the browser route, the manager's trace and the history
route keep one real server in `extensions/lineage/test/lineage-server.test.ts`.

## Above the 10 s target, and why

- `extensions/subagents/test/subagents.test.ts` (41.3 s) starts no server. Two provider-recovery tests each wait
  14 s for a watchdog retry, which is the subject, not a fixture cost.
- `test/server.test.ts` (16.8 s) proves 28 separate startups, reloads and listeners, one per test, through
  `test/server-fixture.ts`; joining them would stop them proving separate starts.
- `extensions/messages/test/messages.test.ts` (19.2 s) holds one real start for the installed Codemode boundary.
- The remaining 10 to 17 s files are transport tests (parity, reopen, selection, lifecycle), Tailscale's real CLI
  process, and projects' several homes. Each needs the behavior it proves.

## Measured timings

Each row is one focused run of this branch on the same machine, at one or two workers, taken while other work ran. The
earlier figure is from the clean 4-worker run of #139463. These are indicative per-file times from focused runs, not a comparable
full-suite result; the comparable numbers are in the section above.

| file | before s | after s |
|---|---|---|
| `extensions/side-chat/test/side-chat.test.ts` | 88.3 | 12.8 |
| `test/ultimate.test.ts` | 74.0 | 12.8 |
| `extensions/conversations/test/conversations-summary.test.ts` | 71.9 | 14.4 |
| `test/profile-prompt.test.ts` | 53.7 | 5.8 |
| `extensions/conversations/test/conversations.test.ts` | 43.0 | 12.3 |
| `test/extension-enablement.test.ts` | 40.9 | 23.4 |
| `extensions/codemode/test/codemode.test.ts` | 30.5 | 13.1 |
| `extensions/wire/test/wire.test.ts` | 29.7 | 2.6 |
| `test/prompt.test.ts` | 28.9 | 3.5 |
| `extensions/supercoordinator/test/binding.test.ts` | 23.6 | 3.9 |
| `extensions/onboarding/test/onboarding.test.ts` | 18.0 | 0.3 |
| `test/projects.test.ts` | 19.1 | 11.6 |
| `test/history.test.ts` | 17.2 | 7.9 |
| `extensions/onboarding/test/onboarding-flow.test.ts` | 15.1 | 4.7 |
| `test/conversation-selection-http.test.ts` | 14.9 | 9.1 |
| `test/channel-host-parity.test.ts` | 15.7 | 8.4 |
| `extensions/cloud/test/cloud-backup.test.ts` | 12.5 | 4.1 |
| `extensions/automations/test/automations-scripts.test.ts` | 11.3 | 3.4 |
| `test/extension-relink.test.ts` | 10.9 | 3.3 |
| `extensions/tailscale/test/tailscale.test.ts` | 11.9 | 8.6 |
| `extensions/cloud/test/cloud-snapshot.test.ts` | 5.5 | 2.0 |

`extensions/subagents/test/subagents.test.ts` (43.7 s) starts no server; its 50 tests use the harness directly. It is
still above the 10 s target and stays a candidate for investigation.

## How to check the result

Run `pnpm test --run --maxWorkers=4` on a quiet machine and compare its elapsed time with the 358.8 s run above. Keep
the worker count and the idle machine, or the comparison means nothing: the same base varied from 281 s to 666 s with
load alone. Per extension, `pnpm test --run extensions/<name>/` three times and take the median, as
`docs/testing.md` says.
