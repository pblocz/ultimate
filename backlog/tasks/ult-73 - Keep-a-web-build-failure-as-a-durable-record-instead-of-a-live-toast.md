---
id: ULT-73
title: Keep a web build failure as a durable record instead of a live toast
status: Done
assignee: []
created_date: '2026-12-08T23:01:49Z'
updated_date: '2026-12-16T21:56:00Z'
labels: []
milestone: m-3
dependencies: []
type: bug
ordinal: 88000
complexity: 3
effort: 3
uncertainty: 4
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Filed as a bug on the user's instruction in conversation #45452: "file both as task, as bugs specifically."

## Symptom

A web bundle build failure leaves no durable record. The failure exists only as a toast for the browsers open at that moment and as a line in the host's standard output, which Docker keeps outside the container. A person who looks later, or an agent that reads the ledger and the events, cannot find out that a facet did not build, or why.

## Cause

`extensions/web/server.ts:71-73` defines the web channel's notice:

```
const notice = (message: string) => {
  console.error(message)
  runtime.events.emit('notice', { level: 'error', message })
}
```

That is the host's standard output plus a live message on the browser channel. It is not `host.notice`, so it never becomes a durable `ultimate.notice` event, and it never reaches a conversation.

The build uses it for each failure: `extensions/web/bundle.ts:165` (`The web UI did not build …`) and `:171` (`<path>/web.tsx did not build: …`). A broken facet keeps the previous bundle and shows its error on the extension card only.

## Evidence

- After ULT-33 landed `mermaid` at 22:53 on 2026-12-08, the diagram facet could not resolve the package until it was installed. The build error was shown once and lost: `debug` lists no `ultimate.notice` event for it, only Telegram's notices, and `~/.ultimate` holds no host log.
- The next successful bundle, `4ac991b2ae2e` at 22:59:10, records `broken: []`, so the failure is invisible in the durable state.

## What the refinement settles

- Which record a build failure leaves: a durable `ultimate.notice` event, a note in a conversation, an entry in the build manifest, or several of them.
- Whether a person can reach the error after the toast is gone, and from where.
- How long the record is kept, and whether a successful rebuild clears it.
- Whether a failed facet should be visible in a surface the person already watches, such as the status line or the extension card.

Refine this task before implementation.
<!-- SECTION:DESCRIPTION:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Checks pass
- [x] #2 Docs updated
- [x] #3 Final summary written
- [x] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## Triage 2026-12-09, checked at d3e5c0fd

Origin: #45452, "file both as task, as bugs specifically.", quoted in the description, which names the conversation. Created in acb3e56c7. Siblings: ULT-72, the other task of "file both", created in dfa6490d9 by the same message.

Record: type bug; no criteria and no plan; 4 open points in the task.

Estimate: complexity 3, effort 3, uncertainty 4; likely split.
- extensions/web holds the notice (server.ts:71-73, bundle.ts:165, :171, :244), with no test folder. A record that a person can reach after the toast adds one web surface owner folder (extensions/self or extensions/notices), and the four open points choose which record.

Claims tested:
- "It is not `host.notice`, so it never becomes a durable `ultimate.notice` event, and it never reaches a conversation": holds. Evidence: `grep -n "webChannel" -A 40 server/extensions.ts` gives `WebChannelRuntime.events`, and `cat server/web-channel.ts` shows `Events.emit` calls listeners only; `sed -n '505,535p' server/extensions.ts` calls `log.notice(name, message)` only inside `host.notice`, and `grep -n NoticeEvent shared/events.ts` gives `'ultimate.notice'` at 55.
- "The failure exists only as a toast for the browsers open at that moment and as a line in the host's standard output": false. Evidence: `grep -n "web.error" extensions/self/web.tsx` returns 207, a status-line button that reads "build failed" or "N facets left out" with the error in a popover, from `SystemInfo.web.error` and `web.left` (`shared/protocol.ts:171-176`).
- "A broken facet keeps the previous bundle and shows its error on the extension card only": false. Evidence: `grep -rn "did not build" --include=*.tsx .` returns only `extensions/self/web.tsx:231`, so no extension card renders it; `grep -n "broken" extensions/web/bundle.ts` returns 206, which writes the folder into the manifest `broken` list.
- "The build uses it for each failure: `extensions/web/bundle.ts:165` and `:171`": holds. Evidence: `grep -n "notice" extensions/web/bundle.ts` returns 165, 171 and 244, and `extensions/web/server.ts` returns 152.
- "`~/.ultimate` holds no host log": holds. Evidence: `ls ~/.ultimate` shows `startup.log` and no log folder; the bundle manifest is `~/.ultimate/projects/workspace-c52ddf65/web/manifest.json`.
- "The next successful bundle, `4ac991b2ae2e` at 22:59:10, records `broken: []`": not tested. That folder is gone; `cat ~/.ultimate/projects/workspace-c52ddf65/web/manifest.json` shows the current id `d1a2fa19e410` with `"broken":[]`.
- "`debug` lists no `ultimate.notice` event for it": not tested. `grep -n "name: 'debug'" extensions/debug/server.ts` returns 168, but a read of today's events cannot prove the state of 2026-12-08.
- Title: claims more than the description or the code shows, because a build failure is not only a live toast today: the status line shows it, and the manifest keeps the broken folder.

Paths checked: `extensions/web/server.ts`, `extensions/web/bundle.ts`, `extensions/self/web.tsx`, `server/web-channel.ts`, `server/extensions.ts`, `server/events.ts`, `shared/protocol.ts`.

Context:
- Today: a web build failure calls a notice of its own, which is `console.error` plus a live message on the browser channel, so no durable `ultimate.notice` event is written and no conversation sees it. A facet that fails is left out of the bundle, its folder goes into the manifest `broken`, and its message lives in `SystemInfo.web.left`, which the status line shows in a popover until the next build or a restart. `host.notice`, which records the durable event, is not used here.
- related: ULT-72, the sibling bug filed by the same message; ULT-28 (Done), which names `extensions/web` and is the status-line chip.
- Milestone: m-3; it does not fit, because its description is the remote server UI ("how a person connects to it, which server is active"), and no milestone description mentions a web bundle build.

Suggestions:
- milestone: m-4, because it holds ULT-72, the other bug filed by the same message, and it is the only open milestone that covers a UI failure.

Questions for the user:
- Which record a build failure must leave: a durable `ultimate.notice` event, a note in a conversation, an entry in the manifest, or several of them? The code offers all three and the task does not choose.
- How long is the record kept, and does a successful rebuild clear it? The manifest `broken` list today is overwritten by the next successful build.
- Where does a person reach the error once the toast is gone? The status line holds it only while the host runs.
- Does a failed facet need to show in a surface the person already watches, such as the status line or the extension card? `extensions/self/web.tsx:207` already shows it in the status line.

Not checked: the runtime repro of a failed build, because a build runs the whole Vite bundle and needs more than two minutes; the two evidence lines of 2026-12-08, because the bundle folder and the event log of that time are gone.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed without its own branch: the fix came in two commits of other tasks' landings on ulti-agent-main. 705ce372d (2026-12-14, a review follow-up of ULT-95.5) raises the web build and listener notices through `host.notice` (`extensions/web/server.ts:74`), so the host records each failure as one durable `ultimate.notice` event. bafe9860d keeps the failure at the `error` level. The Inbox reacts to the event (`extensions/inbox/server.ts:48`), lists one item per distinct text until the user dismisses it, and keeps it across a reload or restart (`extensions/inbox/README.md`). The status line still shows a build failure with its error (`extensions/self/web.tsx:207`), and the bundle manifest keeps the folders that did not build. This answers the task's four open points: the record is a durable `ultimate.notice` event shown in the Inbox; a person reaches it there and on the status line; the record waits until dismissal, and a successful rebuild does not clear it; the failed facet shows on the status line. User decision (2026-12-16, via #264553): close ULT-73 as done, because the work landed; leave the task text as it is. Evidence basis: the commit messages of 705ce372d and bafe9860d record the checks (`pnpm test --run test/events.test.ts extensions/inbox/ server`: 118 passed; `vp check`, `vp lint`), not a fresh run in this conversation.
<!-- SECTION:FINAL_SUMMARY:END -->
