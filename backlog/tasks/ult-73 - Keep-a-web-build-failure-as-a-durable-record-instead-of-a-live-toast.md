---
id: ULT-73
title: Keep a web build failure as a durable record instead of a live toast
status: To refine
assignee: []
created_date: '2026-12-08T23:01:49Z'
labels: []
milestone: m-3
dependencies: []
type: bug
ordinal: 88000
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
- [ ] #1 Checks pass
- [ ] #2 Docs updated
- [ ] #3 Final summary written
- [ ] #4 Scope map clean, or each scope change approved
<!-- DOD:END -->
